import { createWorker, OEM, PSM } from "tesseract.js";
import { characterErrorRate, normalizeOcrText } from "./cer.mjs";

type Fixture = {
  id: string;
  file: string;
  orientation: "horizontal" | "vertical";
  reference: string;
  reading: string;
};

const logEl = document.querySelector<HTMLPreElement>("#log")!;
const fixturesEl = document.querySelector<HTMLDivElement>("#fixtures")!;
const runAllBtn = document.querySelector<HTMLButtonElement>("#runAll")!;
const runUploadBtn = document.querySelector<HTMLButtonElement>("#runUpload")!;
const uploadInput = document.querySelector<HTMLInputElement>("#upload")!;

let uploadedFile: File | null = null;
let fixtures: Fixture[] = [];

function log(msg: string) {
  logEl.textContent += `\n${msg}`;
  logEl.scrollTop = logEl.scrollHeight;
}

function resetLog(msg = "Pronto.") {
  logEl.textContent = msg;
}

async function loadFixtures() {
  const res = await fetch("/fixtures/manifest.json");
  fixtures = await res.json();
  fixturesEl.innerHTML = "";
  for (const f of fixtures) {
    const card = document.createElement("article");
    card.className = "card";
    card.id = `card-${f.id}`;
    card.innerHTML = `
      <div class="meta">${f.id} · ${f.orientation}</div>
      <img src="/fixtures/${f.file}" alt="${f.id}" />
      <div>Ref: <code>${f.reference}</code></div>
      <div class="result meta">Aguardando OCR…</div>
    `;
    fixturesEl.appendChild(card);
  }
}

async function recognize(
  source: string | File | HTMLImageElement,
  orientation: "horizontal" | "vertical" | "auto",
) {
  const isVert = orientation === "vertical";
  const lang = isVert ? "jpn_vert" : "jpn";
  const psm = isVert ? PSM.SINGLE_BLOCK_VERT_TEXT : PSM.SINGLE_BLOCK;
  const started = performance.now();

  const worker = await createWorker(lang, OEM.LSTM_ONLY, {
    langPath: "/models",
    gzip: false,
    cacheMethod: "none",
    logger: () => {},
  });

  try {
    await worker.setParameters({
      tessedit_pageseg_mode: psm,
      user_defined_dpi: "300",
    });
    const {
      data: { text, confidence },
    } = await worker.recognize(source);
    return {
      text: text.trim(),
      confidence,
      lang,
      psm,
      ms: Math.round(performance.now() - started),
    };
  } finally {
    await worker.terminate();
  }
}

async function runFixtures() {
  runAllBtn.disabled = true;
  resetLog("Carregando modelos locais e rodando fixtures…");
  try {
    for (const f of fixtures) {
      log(`→ ${f.id} (${f.orientation})`);
      const result = await recognize(`/fixtures/${f.file}`, f.orientation);
      const cer = characterErrorRate(f.reference, result.text);
      const pass = cer.cer <= 0.15;
      const card = document.querySelector(`#card-${f.id} .result`);
      if (card) {
        card.innerHTML = `
          Hyp: <code>${cer.hypothesis || "(vazio)"}</code><br/>
          CER: <span class="${pass ? "ok" : "bad"}">${(cer.cer * 100).toFixed(1)}%</span>
          · ${result.lang}/PSM${result.psm} · ${result.ms}ms · conf ${result.confidence.toFixed(1)}
        `;
      }
      log(
        `  hyp=${normalizeOcrText(result.text)} CER=${(cer.cer * 100).toFixed(1)}% ${pass ? "PASS" : "FAIL"} (${result.ms}ms)`,
      );
    }
    log("Concluído.");
  } catch (err) {
    console.error(err);
    log(`ERRO: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    runAllBtn.disabled = false;
  }
}

async function runUpload() {
  if (!uploadedFile) return;
  runUploadBtn.disabled = true;
  resetLog(`OCR upload: ${uploadedFile.name}`);
  try {
    // Try horizontal first, then vertical — report both
    for (const orientation of ["horizontal", "vertical"] as const) {
      log(`→ tentativa ${orientation}`);
      const result = await recognize(uploadedFile, orientation);
      log(
        `  [${result.lang}] ${normalizeOcrText(result.text) || "(vazio)"} (${result.ms}ms, conf ${result.confidence.toFixed(1)})`,
      );
    }
  } catch (err) {
    console.error(err);
    log(`ERRO: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    runUploadBtn.disabled = !uploadedFile;
  }
}

runAllBtn.addEventListener("click", () => void runFixtures());
runUploadBtn.addEventListener("click", () => void runUpload());
uploadInput.addEventListener("change", () => {
  uploadedFile = uploadInput.files?.[0] ?? null;
  runUploadBtn.disabled = !uploadedFile;
  if (uploadedFile) resetLog(`Arquivo pronto: ${uploadedFile.name}`);
});

void loadFixtures().catch((err) => {
  resetLog(`Falha ao carregar fixtures: ${err}`);
});
