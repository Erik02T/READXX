# PoC 0.2 / TSK-002 — OCR japonês (h+v) local

Spike bloqueante (FR-005/006, AC-05/06, BR-002). Valida OCR **no navegador** via WASM, sem upload de imagem.

## Resultado (2026-12-29)

| Orientação | CER médio (4 fixtures sintéticas) | Config vencedora |
| --- | --- | --- |
| Horizontal | **0.0%** | `jpn` + PSM 6 |
| Vertical | **0.0%** | `jpn_vert` + PSM 5 |

- Motor: **Tesseract.js 5** + `tessdata_fast` (`jpn`, `jpn_vert`)
- Evidência: `RESULTS.md`, `RESULTS.json`, PNGs em `fixtures/`
- **DEC-03 preliminar:** adotar Tesseract.js; PaddleOCR.js só se CER em manga real degradar (TSK-007/015)
- Limite: fixtures são tipografia limpa — **não** substituem o conjunto de homologação (≥20 imgs)

## Setup (uma vez)

```bash
cd poc/ocr
npm install

# Modelos (~5.4 MB) — ignorados no git
curl -L -o models/jpn.traineddata https://github.com/tesseract-ocr/tessdata_fast/raw/main/jpn.traineddata
curl -L -o models/jpn_vert.traineddata https://github.com/tesseract-ocr/tessdata_fast/raw/main/jpn_vert.traineddata

# Fonte só para gerar fixtures (~16 MB)
curl -L -o fixtures/NotoSansJP-Regular.otf \
  https://github.com/googlefonts/noto-cjk/raw/main/Sans/OTF/Japanese/NotoSansCJKjp-Regular.otf
```

## Rodar

```bash
npm run poc          # gera fixtures + CER (Node/WASM)
npm run dev          # UI em http://localhost:5174 — OCR no Web Worker do browser
```

Upload de crop real (ex.: saída do TSK-001) na UI para checagem manual.

## PoC 0.3 / TSK-003 — Texto para FreeLLMAPI

Depois que o FreeLLMAPI estiver ativo em `127.0.0.1:31415`, configure a chave apenas
como variável de ambiente (não coloque a chave em arquivos):

```powershell
$env:FREELLMAPI_API_KEY = Read-Host "API key"
npm run translation -- --text "漫画の翻訳" --lang "pt-BR"
Remove-Item Env:FREELLMAPI_API_KEY
```

O runner valida `GET /models`, seleciona o primeiro modelo disponível (ou um modelo
informado por `--model`), chama `POST /chat/completions` e grava:

- `TRANSLATION_RESULTS.json`
- `TRANSLATION_RESULTS.md`

A chave nunca é escrita nos resultados ou registrada no console.

Também é possível manter `FREELLMAPI_KEY=...` na raiz do projeto em `.env`;
o runner carrega o arquivo sem imprimir o segredo. Não faça commit do `.env`.

## Achado crítico

`jpn` + PSM 6 **falhou** em um vertical (CER 42.9%). Vertical **exige** `jpn_vert` + PSM 5. O produto (TSK-012) deve selecionar idioma/PSM pela orientação.
