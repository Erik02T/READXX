/**
 * PoC 0.3 / TSK-003 - Text to FreeLLMAPI translation.
 *
 * Configure the secret through FREELLMAPI_API_KEY or FREELLM_API_KEY.
 * The key is never written to evidence files or printed to stdout.
 */
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(ROOT, "../..");

try {
  process.loadEnvFile(path.join(PROJECT_ROOT, ".env"));
} catch (err) {
  if (err?.code !== "ENOENT") throw err;
}

function readArg(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

const endpoint =
  readArg("--endpoint") ||
  process.env.FREELLMAPI_ENDPOINT ||
  "http://127.0.0.1:31415/v1";
const apiKey =
  process.env.FREELLMAPI_API_KEY ||
  process.env.FREELLM_API_KEY ||
  process.env.FREELLMAPI_KEY ||
  "";
const model = readArg("--model") || process.env.FREELLMAPI_MODEL || "";
const targetLang = readArg("--lang") || "pt-BR";
const text =
  readArg("--text") ||
  process.env.FREELLMAPI_TEST_TEXT ||
  "漫画の翻訳";

function headers(includeApiKey = false) {
  const value = { Accept: "application/json" };
  if (includeApiKey && apiKey) {
    value.Authorization = `Bearer ${apiKey}`;
  }
  return value;
}

async function requestJson(url, options = {}) {
  const response = await fetch(url, options);
  const raw = await response.text();
  let body;
  try {
    body = raw ? JSON.parse(raw) : null;
  } catch {
    body = raw;
  }

  if (!response.ok) {
    const detail =
      body && typeof body === "object"
        ? body.error?.message || body.message || JSON.stringify(body)
        : String(body || "");
    throw new Error(`HTTP ${response.status}${detail ? `: ${detail}` : ""}`);
  }
  return body;
}

async function main() {
  if (!apiKey) {
    throw new Error(
      "Missing API key. Set FREELLMAPI_API_KEY or FREELLM_API_KEY in the environment.",
    );
  }

  const modelsUrl = `${endpoint.replace(/\/$/, "")}/models`;
  const startedModels = Date.now();
  const modelsBody = await requestJson(modelsUrl, {
    method: "GET",
    headers: headers(true),
  });
  const models = (modelsBody.data || [])
    .map((item) => item.id)
    .filter(Boolean);
  const modelsMs = Date.now() - startedModels;

  if (!models.length) {
    throw new Error("The models endpoint returned no usable model IDs.");
  }

  const selectedModel =
    model && models.includes(model)
      ? model
      : model
        ? (() => {
            throw new Error(
              `Requested model "${model}" is not in /models. Available models: ${models.join(", ")}`,
            );
          })()
        : models[0];

  const chatUrl = `${endpoint.replace(/\/$/, "")}/chat/completions`;
  const body = {
    model: selectedModel,
    messages: [
      {
        role: "system",
        content: `Traduza o texto japonês a seguir para ${targetLang}. Preserve nomes próprios e contexto de mangá. Responda somente com a tradução.`,
      },
      { role: "user", content: text },
    ],
    temperature: 0.3,
  };

  const startedChat = Date.now();
  const chatBody = await requestJson(chatUrl, {
    method: "POST",
    headers: {
      ...headers(true),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const chatMs = Date.now() - startedChat;

  const translatedText =
    chatBody.choices?.[0]?.message?.content?.trim() || "";
  if (!translatedText) {
    throw new Error("The chat completion returned no translated text.");
  }

  const summary = {
    task: "TSK-003 / PoC 0.3",
    date: new Date().toISOString(),
    environment: {
      node: process.version,
      platform: process.platform,
    },
    endpoint,
    modelsEndpoint: "/models",
    chatEndpoint: "/chat/completions",
    models,
    selectedModel,
    targetLang,
    inputText: text,
    translatedText,
    usage: chatBody.usage || null,
    timingsMs: {
      models: modelsMs,
      chat: chatMs,
    },
    pass:
      models.includes(selectedModel) &&
      typeof translatedText === "string" &&
      translatedText.length > 0,
  };

  const outJson = path.join(ROOT, "TRANSLATION_RESULTS.json");
  await writeFile(outJson, JSON.stringify(summary, null, 2), "utf8");

  const md = `# PoC 0.3 / TSK-003 — Tradução real FreeLLMAPI

| Metadado | Valor |
| --- | --- |
| Data | ${summary.date} |
| Endpoint | \`${endpoint}\` |
| Modelo selecionado | \`${selectedModel}\` |
| Idioma destino | ${targetLang} |
| GET /models | ${modelsMs}ms |
| POST /chat/completions | ${chatMs}ms |
| Resultado | **${summary.pass ? "PASS" : "FAIL"}** |

## Entrada

\`\`\`text
${text}
\`\`\`

## Saída

\`\`\`text
${translatedText}
\`\`\`

## Modelos disponíveis

${models.map((item) => `- \`${item}\``).join("\n")}

## Segurança

- A chave não foi registrada neste arquivo, no console ou no JSON.
- A imagem não foi enviada; somente o texto OCR foi usado.

## Como reproduzir

\`\`\`powershell
$env:FREELLMAPI_API_KEY = Read-Host "API key"
npm run translation -- --text "漫画の翻訳" --lang "pt-BR"
Remove-Item Env:FREELLMAPI_API_KEY
\`\`\`
`;

  await writeFile(path.join(ROOT, "TRANSLATION_RESULTS.md"), md, "utf8");

  console.log("=== PoC 0.3 summary ===");
  console.log(`Models: ${models.join(", ")}`);
  console.log(`Selected model: ${selectedModel}`);
  console.log(`Translation: ${translatedText}`);
  console.log(`PASS=${summary.pass}`);
  console.log(`Evidence: ${outJson}`);
}

main().catch((err) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`PoC 0.3 FAIL: ${message}`);
  process.exit(1);
});
