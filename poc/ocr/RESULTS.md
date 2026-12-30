# PoC 0.2 / TSK-002 — Resultados OCR JP (local)

| Metadado | Valor |
| --- | --- |
| Data | 2026-12-29T20:06:23.530Z |
| Motor | tesseract.js (WASM) + tessdata_fast |
| Node | v24.24.0 / win32 |
| Limiar CER (proposto C3) | ≤ 15% |
| CER médio horizontal | **0.0%** (pass=true) |
| CER médio vertical | **0.0%** (pass=true) |
| CER médio geral | **0.0%** |

## Tabela por fixture

| ID | Orientação | Referência | Hipótese (melhor) | CER | Config | Tempo |
| --- | --- | --- | --- | --- | --- | --- |
| horizontal | horizontal | `これはテストです` | `これはテストです` | 0.0% | jpn/PSM6 | 433ms |
| vertical | vertical | `こんにちは世界` | `こんにちは世界` | 0.0% | jpn_vert/PSM5 | 385ms |
| horizontal_kanji | horizontal | `漫画の翻訳` | `漫画の翻訳` | 0.0% | jpn/PSM6 | 251ms |
| vertical_kanji | vertical | `物語は続く` | `物語は続く` | 0.0% | jpn_vert/PSM5 | 279ms |

## Decisão preliminar (DEC-03)

- **Candidato validado neste spike:** Tesseract.js + `jpn` / `jpn_vert` (`tessdata_fast`).
- Horizontal: viável no limiar proposto.
- Vertical: viável com `jpn_vert` + PSM 5.
- PaddleOCR.js **não** foi executado neste spike (sem pacote WASM estável empacotável no prazo); fica como alternativa se CER real (manga) degradar.

## Como reproduzir

```bash
cd poc/ocr
python generate_fixtures.py
node run_ocr.mjs
npm run dev   # UI no navegador (mesma lógica WASM)
```

> Evidência de "OCR em navegador": a página Vite carrega o mesmo WASM via Web Worker.
> Este runner Node prova o mesmo pipeline de forma automatizada (CI/agente).
