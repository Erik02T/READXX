# Especificação de Componentes — Manga Translator MVP

Documentação de componentes M01–M07 com fronteiras, contratos e dependências. IDs canônicos e responsabilidades.

## Índice de componentes

| ID | Nome | Arquivo | Estado |
| --- | --- | --- | --- |
| CMPN-01 | Shell Core | `src/` (manifest, popup, content.ts) | Proposto |
| CMPN-02 | Selection Overlay | `src/features/selection/` | Proposto |
| CMPN-03 | Capture & Crop | `src/features/capture/` | Proposto |
| CMPN-04 | OCR Engine | `src/features/ocr/` | Proposto |
| CMPN-05 | FreeLLMAPI Client | `src/features/translation/` | Proposto |
| CMPN-06 | Results UI | `src/features/results/` | Proposto |
| CMPN-07 | Config & Security | `src/features/config/` | Proposto |

---

## M01 — Shell Core (CMPN-01)

| Campo | Valor |
| --- | --- |
| **Nome** | Shell Core |
| **Owner** | eriks |
| **Estado** | Proposto |
| **Responsabilidade** | Orquestrar a extensão: build (Vite), manifest MV3, service worker, popup React, roteamento de mensagens |
| **Limites in/out** | Não gera OCR; delega a M04; não salva dados; delega a M07 |
| **Requisitos / BR / ASR** | FR-001, FR-012, FR-013, IR-002, IR-003, CST-001, NFR-MAINT-001 |
| **Dados próprios** | — |
| **Acesso a dados** | Delega para M02 (seleção), M05 (chave via M07), M06 (resultados) |
| **Interfaces públicas** | - `selectRegion()` → Promise\<Blob\> <br> - `translate(text)` → Promise\<string\> <br> - `getConfig()` → Config <br> - Eventos de máquina de estados (IDLE→SELECTING…) |
| **Consumidores / assinaturas** | Popup (UI), Content Script (overlay), Service Worker (mensagens) |
| **Dependências** | M02, M03, M04, M05, M06, M07 |
| **Ciclos** | Nenhum (arquitetura layerd) |
| **Falhas / retry** | Build falha → erro no console; runtime = fallback a estado IDLE |
| **Testes** | Unitário (Vitest): snapshot do popup; integração (mensagens SW↔popup) |
| **ADR** | ADR-001 (reaproveitamento READXX) |

---

## M02 — Selection Overlay (CMPN-02)

| Campo | Valor |
| --- | --- |
| **Nome** | Selection Overlay |
| **Owner** | eriks |
| **Estado** | Proposto |
| **Responsabilidade** | Gerenciar seleção de região retangular com suporte a zoom; emitir coordenadas; validar cancelamento |
| **Limites in/out** | Só lê a página ativa; não salva; não exporta |
| **Requisitos / ASR** | FR-002, FR-003, AC-03/04/16, NFR-COMPAT-001 |
| **Dados próprios** | Estado de seleção (x, y, w, h, zoom) |
| **Acesso a dados** | Lê dimensões da página via `document` (content script isolado) |
| **Interfaces públicas** | - `startSelection()` → inicia overlay <br> - `onConfirm(coords)` → [x, y, w, h, scale] <br> - `onCancel()` → IDLE |
| **Consumidores** | M03 (Capture), M01 (Shell) |
| **Dependências** | — (content script isolado, não depende de M03) |
| **Ciclos** | — |
| **Falhas** | Mouse lift fora → considerar cancelamento; zoom dinâmico requer recalcular coordenadas |
| **Testes** | E2E no Opera: overlay aparece, coordenadas válidas |
| **ADR** | ADR-003 (inject via content script declarado) |
| **Verificado em** | PoC 0.1 (TSK-001) |

---

## M03 — Capture & Crop (CMPN-03)

| Campo | Valor |
| --- | --- |
| **Nome** | Capture & Crop |
| **Owner** | eriks |
| **Estado** | Proposto |
| **Responsabilidade** | Usar `captureVisibleTab` + `activeTab` para capturar região selecionada; gerar Blob processável |
| **Limite in/out** | Somente a área visual (não scroll, não PDF); zoom 100%/150% respeitado |
| **Requisitos / ASR** | FR-004, AC-04 |
| **Dados próprios** | — |
| **Acesso a dados** | Blob da captura |
| **Interfaces** | - `capture(coords, zoom)` → Blob (image/png) <br> - `validate(blob)` → boolean |
| **Consumidores** | M04 (OCR) |
| **Dependências** | M02 (coordenadas) |
| **ADR** | EVID-01 (READXX usa `activeTab`) |

---

## M04 — Motor OCR (CMPN-04)

| Campo | Valor |
| --- | --- |
| **Nome** | Motor OCR |
| **Owner** | eriks |
| **Estado** | Proposto — **DEC-03 pendente** |
| **Responsabilidade** | Converter imagem em texto japonês (horizontal/vertical); gerar texto limpo para tradução |
| **Limite in/out** | 100% local; imagem nunca enviada externamente (BR-001); output string editável |
| **Requisitos / ASR** | FR-005, FR-006, AC-05/06/07, NFR-PERF-001, NFR-PERF-002, BR-002 |
| **Dados próprios** | Modelo OCR carregado (WASM); cache efêmero de reconhecimento |
| **Acesso a dados** | Blob (M03) → string (M05) |
| **Interfaces** | - `initialize()` → carrega modelo <br> - `recognize(blob)` → string <br> - `getStats()` → {CER?, timing?} |
| **Consumidores** | M05 (texto para tradução), M06 (texto exibido) |
| **Dependências** | M03 (imagem), Web Worker API |
| **ADR** | ADR-006 (plugável — Tesseract.js ou PaddleOCR.js) |
| **Pendência** | PoC 0.2 (TSK-002) decide mecanismo; CER ≤ 15% (C3) |

---

## M05 — FreeLLMAPI Client (CMPN-05)

| Campo | Valor |
| --- | --- |
| **Nome** | FreeLLMAPI Client |
| **Owner** | eriks |
| **Estado** | Proposto — **HYP-01 não verificado** |
| **Responsabilidade** | Comunicar-se com FreeLLMAPI local (`localhost:3001/v1`) para tradução; suportar endpoints `/models` e `chat/completions` |
| **Limite in/out** | Contexto privilegiado (SW); nunca imagem; apenas texto (BR-001); mensagens logadas sem chave (SEC-005) |
| **Requisitos / ASR** | FR-009, FR-010, FR-011, FR-014, FR-015, IR-001, BR-001/003/005, SEC-001/005 |
| **Dados próprios** | Endpoint, chave, modelo selecionado |
| **Acesso a dados** | — (é o produtor) |
| **Interfaces** | - `setConfig({endpoint, apiKey, model})` <br> - `listModels()` → string[] <br> - `translate(text, targetLang)` → string <br> - `testConnection()` → boolean |
| **Consumidores** | M06 (texto traduzido), M07 (config persistida) |
| **Dependências** | CSP ajustada (TSK-005), host_permissions (`localhost:3001`) |
| **ADR** | ADR-004 (contexto privilegiado, CSP) |
| **Pendência** | PoC 0.3 (TSK-003) valida contrato IR-001 |

---

## M06 — Results UI (CMPN-06)

| Campo | Valor |
| --- | --- |
| **Nome** | Results UI |
| **Owner** | eriks |
| **Estado** | Proposto |
| **Responsabilidade** | Exibir texto original editável + tradução; permitir cópia; gerenciar estados (carregando, erro, vazio) |
| **Limite in/out** | Não persiste texto de tradução (fora do MVP); editável localmente até tradução |
| **Requisitos / ASR** | FR-007, FR-008, FR-012, FR-013, AC-08/09/17 |
| **Dados** | Texto original (editável), texto traduzido, idioma selecionado |
| **Interfaces** | - `show(original, translated, lang)` <br> - `onCopy(text)` → clipboard <br> - `onEdit(newText)` |
| **Consumidores** | M01 (Shell) |
| **Dependências** | M04 (texto), M05 (tradução) |
| **ADR** | Reaproveita `FloatingToolbar.tsx` do READXX (EVD-05) |

---

## M07 — Config & Security (CMPN-07)

| Campo | Valor |
| --- | --- |
| **Nome** | Config & Security |
| **Owner** | eriks |
| **Estado** | Proposto |
| **Responsabilidade** | Persistir configurações (endpoint, chave, modelo, idioma); restringir acesso à chave; validar permissões/manifest |
| **Limite in/out** | Chave só acessível em SW/contexto privilegiado (SEC-001); CSP `connect-src http://localhost:3001` |
| **Requisitos / ASR** | DR-001, FR-014, AC-13/15, SEC-001/002/003/004/005, CST-005 |
| **Dados** | Config (endpoint, chave, modelo, idioma, preferências OCR) — sensível (chave) |
| **Interfaces** | - `saveConfig(config)` → boolean (chrome.storage.local) <br> - `loadConfig()` → Config <br> - `getApiKey()` → string (SW apenas) |
| **Consumidores** | M05 (FreeLLMAPI), popup (UI config) |
| **Dependências** | chrome.storage.local API |
| **ADR** | ADR-005 (`chrome.storage.local` R$0, persiste), ADR-004 (chave SW) |
| **Pendência** | TSK-026 (validar restrição chave) |