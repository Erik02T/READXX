# TSK-015 — Homologação OCR JP no conjunto de 24 fixtures

| Metadado | Valor |
| --- | --- |
| Data | 2026-12-30T15:06:55.305Z |
| Motor | tesseract.js (WASM) + tessdata_fast |
| Node | v24.13.0 / win32 |
| Limiar CER (proposto C3) | ≤ 15% |
| Tipo do conjunto | Fixtures sintéticas originais (não são manga real) |
| Aprovação formal | **Pendente** — exige ≥20 recortes reais autorizados |
| CER médio horizontal | **1.8%** (pass=true) |
| CER médio vertical | **1.6%** (pass=true) |
| CER médio geral | **1.7%** |

## Tabela por fixture

| ID | Orientação | Referência | Hipótese (melhor) | CER | Config | Tempo |
| --- | --- | --- | --- | --- | --- | --- |
| clean-horizontal-01 | horizontal | `これはテストです` | `これはテストです` | 0.0% | jpn/PSM6 | 391ms |
| clean-horizontal-02 | horizontal | `朝日は東から昇ります` | `朝日は東から昇ります` | 0.0% | jpn/PSM6 | 295ms |
| clean-horizontal-03 | horizontal | `今日は学校へ行きます` | `今日は学校へ行きます` | 0.0% | jpn/PSM6 | 302ms |
| clean-horizontal-04 | horizontal | `彼は本を読みました` | `彼は本を読みました` | 0.0% | jpn/PSM6 | 287ms |
| clean-horizontal-05 | horizontal | `電車が駅に到着しました` | `電車が駅に到着しました` | 0.0% | jpn/PSM6 | 296ms |
| clean-horizontal-06 | horizontal | `明日は晴れるでしょう` | `明日は晴れるでしょう` | 0.0% | jpn/PSM6 | 288ms |
| clean-vertical-01 | vertical | `こんにちは世界` | `こんにちは世界` | 0.0% | jpn_vert/PSM5 | 312ms |
| clean-vertical-02 | vertical | `物語は続く` | `物語は続く` | 0.0% | jpn_vert/PSM5 | 287ms |
| clean-vertical-03 | vertical | `静かに扉を閉めた` | `静かに扉を閉めた` | 0.0% | jpn/PSM6 (baseline) | 276ms |
| clean-vertical-04 | vertical | `もう一度会いたい` | `もう一度会いたい` | 0.0% | jpn_vert/PSM5 | 286ms |
| clean-vertical-05 | vertical | `夜明けまで走る` | `夜明けまで走る` | 0.0% | jpn_vert/PSM5 | 291ms |
| clean-vertical-06 | vertical | `ここから始まる` | `ここから始まる` | 0.0% | jpn_vert/PSM5 | 290ms |
| kanji-dense-01 | horizontal | `漫画の翻訳` | `漫画の翻訳` | 0.0% | jpn/PSM6 | 256ms |
| kanji-dense-02 | vertical | `物語の始まり` | `物語の始まり` | 0.0% | jpn_vert/PSM5 | 295ms |
| kanji-dense-03 | horizontal | `異世界転生` | `異世界転生` | 0.0% | jpn/PSM6 | 270ms |
| kanji-dense-04 | vertical | `黒猫探偵事件簿` | `黒猫探偵事件筐` | 14.3% | jpn_vert/PSM5 | 287ms |
| kanji-dense-05 | horizontal | `最後の魔法使い` | `最後の魔法使い` | 0.0% | jpn/PSM6 | 267ms |
| kanji-dense-06 | vertical | `未来都市英雄伝` | `未来都市英雄伝` | 0.0% | jpn_vert/PSM5 | 288ms |
| low-quality-01 | horizontal | `少し暗い部屋です` | `少し暗い部屋です` | 0.0% | jpn/PSM6 | 286ms |
| low-quality-02 | horizontal | `彼女は急いで逃げた` | `彼女は急いで逃げた` | 0.0% | jpn/PSM6 | 282ms |
| low-quality-03 | horizontal | `待ってください` | `待つてください` | 14.3% | jpn/PSM6 | 279ms |
| low-quality-04 | horizontal | `約束を忘れないで` | `約束を忘れないで` | 0.0% | jpn/PSM6 | 279ms |
| low-quality-05 | horizontal | `音が聞こえますか` | `斉が聞こえますか` | 12.5% | jpn/PSM6 | 290ms |
| low-quality-06 | horizontal | `次の角を右へ曲がる` | `次の角を右へ曲がる` | 0.0% | jpn/PSM6 | 283ms |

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
