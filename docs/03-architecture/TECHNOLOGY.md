# Technology Selection — Manga Translator MVP

Tabela consolidada de tecnologias atual/postrada, com fontes e justificativa (adaptada de `docs/requirements/SOURCES_AND_DECISIONS.md`).

| Papel / tecnologia | Atual / proposto | Versão | Suporte / EOL | Requisitos / compatibilidade | Licença / custo | Fonte oficial |
| --- | --- | --- | --- | --- | --- | --- |
| **Runtime navegador** | Opera <br> **(baseline)** | Chromium 129+ (verificar versão real) | Equiv. a Chromium; atualização automática | MV3 obrigatório; APIs compatíveis com Opera (NFR-COMPAT-001) | Gratuito (navegador) | Opera docs / Chromium |
| **Framework frontend** | React  | 18.3.1 (baseline READXX) | LTS até 2027+ | TS, Vite, `vite-plugin-web-extension` | MIT (preservar aviso) | react.dev |
| **Linguagem** | TypeScript | 5.7+ (baseline READXX) | 6.x em desenvolvimento | ES2022; strict mode | Apache 2.0 | typescriptlang.org |
| **Build tool** | Vite | 6.0+ (baseline READXX) | Atualizado regularmente | HMR, plugin web-extension | MIT | vite.dev |
| **Plugin build** | vite-plugin-web-extension | 1.3+ (baseline READXX) | Ativo | Compatível com Opera MV3 | MIT | npm |
| **OCR (mecanismo)** | **A definir:** <br> - Tesseract.js **ou** <br> - PaddleOCR.js (WASM) | — | — | FR-005/006, NFR-PERF-001/002, BR-002; PoC 0.2 decide | ? (a definir) | PoC 0.2 (TSK-002) |
| **FreeLLMAPI client** | OpenAI-compatible HTTP client (fetch) | — | — | IR-001; localhost:3001/v1 | Gratuito (endpoint local) | Plano técnico (DEC-04) |
| **Armazenamento** | chrome.storage.local | MV3 | Definido | DR-001, R$0, sem sync | N/A (browser) | Chrome Extension API |
| **Messaging** | chrome.runtime.sendMessage / onMessage | MV3 | Definido | IR-002, isolado/página/SW | N/A | Chrome Extension API |
| **Web Worker** | Worker API nativa (sem biblioteca) | Browser | Definido | NFR-PERF-001 (não bloquear UI) | N/A | MDN |
| **UI componentes** | React components (popup, overlay) | Reutilizar READXX | — | FR-001/007/012 | MIT | READXX (Erik02T) |
| **Shadow DOM** | browser API nativa | — | Definido | Isolamento content script | N/A | MDN |

> **Notas de baseline:**
> - Todas as tecnologias acima (exceto OCR) são reaproveitadas do READXX com licença MIT preservada (CST-001, EVD-06).
> - Nenhuma dependência adicional sobre backend, banco de dados ou serviços externos foi introduzida (CST-002).
> - **OCR e FreeLLMAPI são pendentes validação PoC** (DEC-03, HYP-01, C1/C2) — versões e suporte não podem ser declarados por este documento.
> - **ADR-001, ADR-005** justificam a reutilização do stack READXX; mudanças exigem CR para Fase 02/03.

### Custos e limites

| Item | Custo operacional | Limite / risco |
| --- | --- | --- |
| Vite + React + TypeScript | R$ 0 (open source) | Nenhum |
| Extensão Opera (instalação) | R$ 0 | Nenhum |
| Storage local (`chrome.storage`) | R$ 0 | Limite de dados = quota do navegador |
| OCR local (WASM) | R$ 0 | Bundle maior que 8MB pode exceder limite Opera; peso a validar |
| FreeLLMAPI (endpoint local) | R$ 0 | Cota do provedor gratuito (RSK-03); sem SLA |