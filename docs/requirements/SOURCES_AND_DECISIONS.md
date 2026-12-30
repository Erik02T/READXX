# Fontes, Evidências e Decisões — Manga Translator

| Metadado | Valor |
| --- | --- |
| Projeto / incremento | Manga Translator — MVP (reutilização READXX) |
| Versão / status | v0.1 — Draft |
| Data | 2026-12-28 |
| Limites | Não se fabrica acesso/entrevista. Código READXX verificado em **leitura** (raw GitHub, branch `master`, commit 938978e). FreeLLMAPI **não verificado independentemente** (HYP-01). |

## Registro de evidências (EVD)

| EVD | Origem / localizador | Data / versão | Afirmação | Classe | Alcance / limite | IDs afetados |
| --- | --- | --- | --- | --- | --- | --- |
| **EVD-01** | `Erik02T/READXX` → `manifest.json` (raw) | master / v0.1.0 | MV3; permissões `activeTab, storage, unlimitedStorage, alarms, sidePanel`; `content_scripts` ISOLATED; **CSP `connect-src` fixado em `https://api.readxx.app`**; sem permissão `scripting` | **Confirmada** | Só este commit; Opera pode diferir | FR-001/002, SEC-002/004, CST-001 |
| **EVD-02** | `Erik02T/READXX` → `package.json` (raw) | master / v0.1.0 | React 18, TS 5.7, Vite 6, `vite-plugin-web-extension`, `dexie`, `dompurify`; **nenhuma dependência de OCR** | **Confirmada** | Só este commit | CST-001, FR-005 |
| **EVD-03** | `Erik02T/READXX` → `backend/.../ocr/OcrService.java` (raw) | master | Valida base64/magic-bytes/dimensões e retorna UUID; **não executa reconhecimento de caracteres** | **Confirmada** | É o backend Java, fora do escopo | FR-005 (não reaproveitar) |
| **EVD-04** | `Erik02T/READXX` → `src/background/ApiClient.ts` (raw) | master | `resolveBaseUrl` força `https:` e faz fallback p/ `api.readxx.app`; tradução via `/translate` do backend | **Confirmada** | `http://localhost` não alcançável por este cliente | FR-009 (substituir p/ FreeLLMAPIClient) |
| **EVD-05** | `Erik02T/READXX` → árvore (174 arquivos, `src/content/overlay/FloatingToolbar.tsx`, `src/content/content.ts`) | master | Interface flutuante e Shadow DOM existem | **Confirmada** | Só leitura da árvore | FR-012 |
| **EVD-06** | `Erik02T/READXX` → `LICENSE` | master | MIT | **Confirmada** | Mantém aviso de copyright | CST-001 |
| **EVD-07** | Plano técnico colado (§7); não verificado de forma independente | 2026-12-28 | FreeLLMAPI é OpenAI-compatible em `http://localhost:3001/v1` com `/models` e chat-completions, chave unificada | **Hipótese** | Não validado; PoC 0.3 decide | IR-001, FR-009/014, HYP-01 |
| **EVD-08** | Plano técnico colado (§2/§15) | 2026-12-28 | Escopo F01–F15, exclusões, DoD, matriz QA01–QA17 | **Inferida (plano, não validado)** | Autoria do usuário; ainda sem PoC | Todo o MVP |

## Decisões (DEC)

| DEC | Questão / alternativas | Estado real | Autoridade / data | Impacto / pendência |
| --- | --- | --- | --- | --- |
| **DEC-01** | Novo repositório vs. modificar READXX | **Confirmada**: repositório novo; READXX intacto | Plano técnico (autor do pedido), 2026-12-28 | BR-004, CST-001 |
| **DEC-02** | Reaproveitar backend Spring Boot? | **Confirmada**: descartado | Plano §4 | CST-002 |
| **DEC-03** | Mecanismo OCR: Tesseract.js vs. PaddleOCR.js vs. outro | **Preliminar (PoC 0.2):** Tesseract.js + `jpn`/`jpn_vert` (`tessdata_fast`); formalizar em F03/ADR após manga real | PoC 0.2 (`poc/ocr/RESULTS.md`), 2026-12-29; sujeito a BR-002 | ASR NFR-PERF-001/002; RSK-01 mitigado em tipografia limpa |
| **DEC-04** | Injeção do seletor: `scripting` vs. content script existente | **Proposta (aberta)** | Plano §4 (pede `scripting`); READXX usa content script ISOLATED (EVD-01) | ASR FR-002; validar compatibilidade Opera |

## Riscos (RSK) e Hipóteses (HYP)

| ID | Tipo | Descrição | Prob./Impacto (qualitativo) | Mitigação / estado |
| --- | --- | --- | --- | --- |
| **RSK-01** | Risco | OCR vertical japonês não funciona no navegador | Alto / Alto | PoC 0.2 + BR-002 (não aprovar por documentação) |
| **RSK-02** | Risco | Bloqueio Opera→`localhost` (CSP/origin) | Alto / Alto | SEC-004 (ajuste CSP) + PoC 0.3 |
| **RSK-03** | Risco | Cota/indisponibilidade do provedor gratuito | Médio / Médio | FR-015 trata falha; não há garantia de ilimitado |
| **RSK-04** | Risco | Compatibilidade Opera com APIs MV3 | Médio / Alto | NFR-COMPAT-001; validação em F01 |
| **HYP-01** | Hipótese | Contrato do FreeLLMAPI (`/models`, chat-completions, chave) | — | Validar em PoC 0.3 (IR-001) |

> **Nota de integridade:** as classes Confirmada/Inferida/Hipótese/Pendente/Contraditória refletem a fonte que sustenta. "O usuário escreveu no plano" = **Inferida/Plano**, não **Confirmada** por execução. Nada acima declara teste executado.
