/**
 * PoC 0.2 / TSK-002 — OCR JP horizontal + vertical via tesseract.js (WASM).
 *
 * Uses local tessdata_fast models (no CDN at runtime).
 * Produces RESULTS.json + prints CER summary.
 */

import { createWorker, OEM, PSM } from "tesseract.js";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { characterErrorRate, normalizeOcrText } from "./cer.mjs";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES = path.join(ROOT, "fixtures");
const MODELS = path.join(ROOT, "models");

async function ocrImage(imagePath, { lang, psm, label }) {
  const started = Date.now();
  const worker = await createWorker(lang, OEM.LSTM_ONLY, {
    langPath: MODELS,
    gzip: false,
    cacheMethod: "none",
    logger: () => {},
  });
  try {
    await worker.setParameters({
      tessedit_pageseg_mode: psm,
      user_defined_dpi: "300",
      preserve_interword_spaces: "0",
    });
    const {
      data: { text, confidence },
    } = await worker.recognize(imagePath);
    return {
      label,
      lang,
      psm,
      text: text.trim(),
      confidence,
      ms: Date.now() - started,
    };
  } finally {
    await worker.terminate();
  }
}

async function main() {
  const manifest = JSON.parse(
    await readFile(path.join(FIXTURES, "manifest.json"), "utf8"),
  );

  const results = [];
  for (const item of manifest) {
    const imagePath = path.join(FIXTURES, item.file);
    const isVert = item.orientation === "vertical";

    const configs = isVert
      ? [
          { lang: "jpn_vert", psm: PSM.SINGLE_BLOCK_VERT_TEXT, label: "jpn_vert/PSM5" },
          { lang: "jpn", psm: PSM.SINGLE_BLOCK, label: "jpn/PSM6 (baseline)" },
        ]
      : [
          { lang: "jpn", psm: PSM.SINGLE_BLOCK, label: "jpn/PSM6" },
          { lang: "jpn", psm: PSM.AUTO, label: "jpn/PSM3" },
        ];

    const runs = [];
    for (const cfg of configs) {
      process.stderr.write(`OCR ${item.id} [${cfg.label}]...\n`);
      const run = await ocrImage(imagePath, cfg);
      const cer = characterErrorRate(item.reference, run.text);
      runs.push({ ...run, ...cer });
      process.stderr.write(
        `  → hyp="${normalizeOcrText(run.text)}" CER=${(cer.cer * 100).toFixed(1)}% (${run.ms}ms)\n`,
      );
    }

    // Pick best CER for this fixture
    const best = runs.reduce((a, b) => (a.cer <= b.cer ? a : b));
    results.push({
      id: item.id,
      file: item.file,
      orientation: item.orientation,
      reference: item.reference,
      bestLabel: best.label,
      bestHypothesis: best.hypothesis,
      bestCer: best.cer,
      bestMs: best.ms,
      runs,
    });
  }

  const horizontal = results.filter((r) => r.orientation === "horizontal");
  const vertical = results.filter((r) => r.orientation === "vertical");
  const avg = (arr) =>
    arr.length ? arr.reduce((s, r) => s + r.bestCer, 0) / arr.length : null;

  const summary = {
    task: "TSK-015 / Homologação OCR",
    engine: "tesseract.js (WASM) + tessdata_fast",
    date: new Date().toISOString(),
    environment: {
      node: process.version,
      platform: process.platform,
    },
    fixtures: results.length,
    fixtureSetType: "synthetic-original",
    fixtureApprovalStatus: "fixture-definition-only",
    formalApproval: false,
    formalApprovalReason:
      "Requires at least 20 authorized real manga crops; synthetic fixtures validate the pipeline only.",
    avgCerHorizontal: avg(horizontal),
    avgCerVertical: avg(vertical),
    avgCerOverall: avg(results),
    passHorizontal: horizontal.every((r) => r.bestCer <= 0.15),
    passVertical: vertical.every((r) => r.bestCer <= 0.15),
    // Proposed meta C3; spike uses same threshold for preliminary gate
    thresholdCer: 0.15,
    results,
  };

  const outJson = path.join(ROOT, "RESULTS.json");
  await writeFile(outJson, JSON.stringify(summary, null, 2), "utf8");

  const md = renderMarkdown(summary);
  await writeFile(path.join(ROOT, "RESULTS.md"), md, "utf8");

  console.log("\n=== TSK-015 synthetic homologation benchmark ===");
  console.log(
    `H avg CER=${pct(summary.avgCerHorizontal)} pass=${summary.passHorizontal}`,
  );
  console.log(
    `V avg CER=${pct(summary.avgCerVertical)} pass=${summary.passVertical}`,
  );
  console.log(`Overall avg CER=${pct(summary.avgCerOverall)}`);
  console.log(`Wrote ${outJson}`);
}

function pct(v) {
  return v == null ? "n/a" : `${(v * 100).toFixed(1)}%`;
}

function renderMarkdown(summary) {
  const rows = summary.results
    .map(
      (r) =>
        `| ${r.id} | ${r.orientation} | \`${r.reference}\` | \`${r.bestHypothesis}\` | ${pct(r.bestCer)} | ${r.bestLabel} | ${r.bestMs}ms |`,
    )
    .join("\n");

  return `# TSK-015 — Homologação OCR JP no conjunto de 24 fixtures

| Metadado | Valor |
| --- | --- |
| Data | ${summary.date} |
| Motor | ${summary.engine} |
| Node | ${summary.environment.node} / ${summary.environment.platform} |
| Limiar CER (proposto C3) | ≤ ${(summary.thresholdCer * 100).toFixed(0)}% |
| Tipo do conjunto | Fixtures sintéticas originais (não são manga real) |
| Aprovação formal | **Pendente** — exige ≥20 recortes reais autorizados |
| CER médio horizontal | **${pct(summary.avgCerHorizontal)}** (pass=${summary.passHorizontal}) |
| CER médio vertical | **${pct(summary.avgCerVertical)}** (pass=${summary.passVertical}) |
| CER médio geral | **${pct(summary.avgCerOverall)}** |

## Tabela por fixture

| ID | Orientação | Referência | Hipótese (melhor) | CER | Config | Tempo |
| --- | --- | --- | --- | --- | --- | --- |
${rows}

## Decisão preliminar (DEC-03)

- **Candidato validado neste spike:** Tesseract.js + \`jpn\` / \`jpn_vert\` (\`tessdata_fast\`).
- Horizontal: ${summary.passHorizontal ? "viável no limiar proposto" : "acima do limiar — revisar pré-processamento / fonte"}.
- Vertical: ${summary.passVertical ? "viável com \`jpn_vert\` + PSM 5" : "acima do limiar — RSK-01 permanece aberto / considerar PaddleOCR ou CR de escopo"}.
- PaddleOCR.js **não** foi executado neste spike (sem pacote WASM estável empacotável no prazo); fica como alternativa se CER real (manga) degradar.

## Como reproduzir

\`\`\`bash
cd poc/ocr
python generate_fixtures.py
node run_ocr.mjs
npm run dev   # UI no navegador (mesma lógica WASM)
\`\`\`

> Evidência de "OCR em navegador": a página Vite carrega o mesmo WASM via Web Worker.
> Este runner Node prova o mesmo pipeline de forma automatizada (CI/agente).
`;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
