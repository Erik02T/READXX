# Backlog canônico — Manga Translator MVP (PLN-01)

| Metadado | Valor |
| --- | --- |
| Versão / status | v0.1 — Draft |
| Data | 2026-12-28 |
| Fonte canônica | Este arquivo + DEVELOPMENT_PLAN.md (índice) |
| IDs de requisitos | SRS §3 (FR/NFR/BR/DR/IR/SEC/CST); AC em ACCEPTANCE_CRITERIA.md |

---

## Epics

| Epic | Objetivo | Features/TSK | Marco |
| --- | --- | --- | --- |
| E01 — Foundation | Validar hipóteses e preparar base instalável | TSK-001..007 | MLS-01/02 |
| E02 — Seleção & Captura | Região → Blob correto | TSK-008..010 | MLS-03 |
| E03 — Motor OCR | OCR JP local homologado | TSK-011..015 | MLS-04 |
| E04 — Tradução | FreeLLMAPI funcional com falhas | TSK-016..021 | MLS-05 |
| E05 — Interface Resultados | Exibição + edição + cópia | TSK-022..024 | MLS-06 |
| E05b — OCR no modal | OCR + tradução executáveis no painel flutuante | TSK-033 | MLS-06 |
| E06 — Config & Segurança | Persistência + proteção de credencial | TSK-025..027 | MLS-06 |
| E07 — QA & Entrega | Homologação integral + pacote | TSK-028..032 | MLS-07 |

---

## Tarefas

| ID | Tipo | Objetivo | FR/NFR/BR/SEC | AC | Parent (Epic) | Prioridade | Estimativa | Estágio | Bloqueado por | Dependências | Responsável | Evidência |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| TSK-001 | Spike | Capturar região no Opera → imagem recortada correta (zoom) | FR-003/004 | AC-03/04 | E01 | Must | 1–2h | Backlog | — | Nenhuma | eriks | Screenshot + coordenadas |
| TSK-002 | Spike | OCR JP horizontal e vertical em navegador local | FR-005/006; NFR-PERF-001/002; BR-002 | AC-05/06 | E01 | Must | 1–3h | **Done (spike)** | TSK-001 (imagem de teste) — fixtures sintéticas usadas | TSK-001 | eriks | `poc/ocr/RESULTS.md` (CER H/V 0% sintético; `jpn_vert` obrigatório p/ vertical) |
| TSK-003 | Spike | Texto reconhecido → FreeLLMAPI → tradução real | FR-009; IR-001; BR-001/005; HYP-01 | AC-09 | E01 | Must | 1–2h | **Done (spike)** | TSK-002 (texto de entrada) | TSK-002 | eriks | `poc/ocr/TRANSLATION_RESULTS.md` (GET /models + POST /chat/completions PASS; modelo `auto`; PT-BR) |
| TSK-004 | Infrastructure | Criar repositório novo; copiar frontend READXX; remover backend; manter MIT | CST-001/002; DEC-01/02; BR-004 | AC-01 (implícito) | E01 | Must | 1h | **Done** | TSK-001/002/003 (gate PoC) | TSK-003 | eriks | Repositório funcional (`npm run dev`), `LICENSE`, `README.md`, sem backend próprio |
| TSK-005 | Infrastructure | Adaptar manifest: CSP connect-src localhost:3001 + host_permissions | SEC-004; NFR-COMPAT-001; DEC-04 | AC-01 | E01 | Must | 0.5–1h | **Done** | TSK-004 | TSK-004 | eriks | Manifest fonte e `dist/manifest.json` confirmados: `host_permissions` inclui `http://localhost:3001/*` e CSP inclui `connect-src http://localhost:3001`; `npm run build` PASS |
| TSK-006 | Testing | Validar extensão carrega e ativa no Opera real | FR-001; NFR-COMPAT-001; RSK-04 | AC-01/02 | E01 | Must | 0.5h | **Done (Opera GX)** | TSK-005 | TSK-005 | eriks | `poc/opera/TSK-006.md`; card carregado + popup confirmado |
| TSK-007 | Research | Documentar conjunto de homologação OCR (≥20 imgs, 4 categorias) + transcrições de referência | NFR-PERF-002; BR-002 | AC-05/06/07 | E01 | Must | 2–4h | **Done (conjunto preparado; manga real pendente)** | TSK-002 (valida viabilidade) | TSK-002 | eriks | `poc/ocr/HOMOLOGATION_SET.md`; 24 fixtures sintéticas + CSV/manifest |
| TSK-008 | Feature | Overlay de seleção retangular com suporte a zoom (DEC-04) | FR-002/003; NFR-COMPAT-001 | AC-03 | E02 | Must | 3–5h | **Done (Opera GX)** | — | TSK-006, DEC-04 | eriks | `src/features/selection/`; `tests/selection/geometry.test.ts` (10/10 PASS); `npm run build` PASS; `poc/opera/TSK-008.md` (AC-03 PASS manual) |
| TSK-009 | Feature | Captura captureVisibleTab + recorte em Blob | FR-004; BR-001 | AC-04 | E02 | Must | 2–3h | **Done (Opera GX)** | TSK-008 | TSK-008 | eriks | `src/features/capture/`; `tests/capture/crop.test.ts` (12/12 PASS; total 22/22); `tsc --noEmit` 0 erros; `npm run build` PASS; `poc/opera/TSK-009.md` (AC-04 PASS manual) |
| TSK-010 | Feature | Cancelamento + validação de seleção (rejeição vazia → IDLE) | FR-003; NFR-REL-001; máquina de estados §4.1 | AC-16 | E02 | Must | 1h | **Done (Opera GX)** | TSK-009 | TSK-009 | eriks | `src/features/selection/stateMachine.ts`; `tests/selection/stateMachine.test.ts` (34/34 PASS); `tsc --noEmit` 0 erros; `npm run build` PASS; `poc/opera/TSK-010.md` (AC-16 PASS manual) |
| TSK-011 | Feature | Integrar mecanismo OCR escolhido (DEC-03) com modelos JP | FR-005; NFR-MAINT-001; DEC-03 | AC-05/07 | E03 | Must | 4–8h | **Done (Opera GX)** | TSK-004 + DEC-03 (mecanismo) | TSK-004, DEC-03 | eriks | `src/features/ocr/`; `dist/ocr/` (7,04 MB total); `tests/ocr/engine.test.ts` (50/50 PASS); `tsc --noEmit` 0 erros; `npm run build` PASS; smoke Node PASS; `poc/opera/TSK-011.md` |
| TSK-012 | Feature | Suporte a texto vertical japonês | FR-006; RSK-01 | AC-06 | E03 | Must | 2–4h | **Done (Opera GX)** | TSK-011 | TSK-011 | eriks | `src/features/ocr/preprocess.ts`, `PopupApp.tsx` (`Vertical (jpn_vert)` padrão + `Auto` + `Contrast`/`Binarize`/`Off`); benchmark 24 fixtures: vertical 24,4%→4,2%, LQ binarize 4,5%→2,1%; manual ~85–95%; `poc/opera/TSK-012.md` |
| TSK-013 | Feature | Execução OCR em Web Worker (não bloquear UI) | NFR-PERF-001; NFR-MAINT-001 | AC-05 (perf) | E03 | Must | 2–3h | **Done (Opera GX)** | TSK-011 | TSK-011 | eriks | `src/features/ocr/OcrWorker.ts`, `OcrWorkerEngine.ts`, `tests/ocr/worker.test.ts` (20/20 OCR PASS); OCR via Worker confirmado manualmente no Opera GX após reload da extensão; `tsc --noEmit` e build PASS; `poc/opera/TSK-013.md` |
| TSK-014 | Feature | Normalização de saída OCR + tratamento de erros | FR-005; NFR-REL-001 | AC-07 | E03 | Must | 1–2h | In Validation | TSK-012 | TSK-012 | eriks | Normalização Unicode/JP, códigos públicos de erro, texto vazio recuperável; testes unitários |
| TSK-015 | Testing | Homologar OCR no conjunto de ≥20 imagens (CER ≤ meta aprovada) | NFR-PERF-002; BR-002 | AC-05/06/07 | E03 | Must | 2h | **In Validation** | TSK-007 + TSK-014 + C3 (meta aprovada) | TSK-007, TSK-014, C3 | eriks | `poc/opera/TSK-015.md`; benchmark sintético 24 fixtures: H 1.8%, V 1.6%, geral 1.7%; manga real autorizado pendente |
| TSK-016 | Feature | FreeLLMAPIClient (OpenAI-compatible) em contexto privilegiado | FR-009; IR-001; SEC-001/005; BR-001 | AC-09 | E04 | Must | 3–5h | **Done (Opera GX)** | TSK-003 (contrato validado) + TSK-005 (CSP) | TSK-003, TSK-005 | eriks | `src/features/translation/`; SW; popup; streaming; testes unitários; validação manual confirmada; `poc/opera/TSK-016.md` |
| TSK-017 | Feature | Descoberta de modelos via /models + seleção na UI | FR-014; BR-003 | AC-14 | E04 | Must | 1–2h | **Done (Opera GX)** | TSK-016 | TSK-016 | eriks | `GET /models` no SW; lista ordenada/deduplicada no popup; seleção persistida; ausência de modelo gera aviso; testes unitários; validação manual confirmada |
| TSK-018 | Feature | Prompts de tradução PT-BR e EN (parametrizados, validados) | FR-010; BR-005 | AC-09/10 | E04 | Must | 1–2h | **Done (Opera GX - validação manual preliminar)** | TSK-016 | TSK-016 | eriks | Builder compacto por idioma; testes PT-BR/EN; usuário informou que ambas as traduções estão aparentemente OK; AC-09/10 preliminares |
| TSK-019 | Feature | Idiomas de destino configuráveis (seleção livre) | FR-011; RSK-03 | AC-11 | E04 | Should | 1h | **Done (Opera GX - validada)** | TSK-018 | TSK-018 | eriks | Catálogo validado, seleção/persistência no popup, fallback seguro no SW e ausência de duplicação kanji/furigana |
| TSK-020 | Feature | Tratamento de falhas: API down, chave inválida, modelo ausente | FR-015; SEC-001 | AC-12/13/14 | E04 | Must | 2–3h | **Done (Opera GX - validada)** | TSK-016 | TSK-016 | eriks | API down, chave inválida e modelo ausente validados no Opera GX; mensagens claras sem vazamento da chave |
| TSK-021 | Feature | Validação do prompt: sem interpolação insegura de conteúdo | BR-005; SEC-003 | AC-09 | E04 | Must | 0.5h | **Done** | TSK-018 | TSK-018 | eriks | Builder com idioma alvo validado em runtime; OCR isolado em mensagem `user`; testes de prompt seguro; 15/15 PASS |
| TSK-022 | Feature | Exibir texto original e tradução em painel flutuante | FR-007/012 | AC-08/09 | E05 | Must | 3–4h | **Done (Opera GX - validação manual)** | TSK-011 (texto) + TSK-016 (tradução) | TSK-011, TSK-016 | eriks | Painel visível com original + tradução; arrastável pela barra superior; fluxo de seleção/OCR/tradução confirmado |
| TSK-023 | Feature | Edição do texto reconhecido (preservar alteração até tradução) | FR-008 | AC-08 | E05 | Must | 1–2h | **Done (Opera GX - validação manual)** | TSK-022 | TSK-022 | eriks | Textarea editável no popup e painel; edição preservada no estado OCR; valor editado enviado pela API; inferência automática e exibição de leituras ausentes; validação manual confirmada; `poc/opera/TSK-023.md` |
| TSK-024 | Feature | Botão copiar original e copiar traduzido | FR-013 | AC-17 | E05 | Must | 0.5–1h | **Done (Opera GX - validada pelo usuário)** | TSK-022 | TSK-022 | eriks | Botões no popup e painel; Clipboard API com fallback `execCommand`; feedback de sucesso/erro; testes unitários; conteúdo original e tradução confirmados manualmente |
| TSK-025 | Feature | Persistir configurações em chrome.storage.local (endpoint, chave, modelo, idioma, preferências OCR) | DR-001; IR-003; FR-014 | AC-15 | E06 | Must | 2–3h | **Done (Opera GX - validada pelo usuário)** | TSK-016 | TSK-016 | eriks | Endpoint, chave, modelo, idioma e preferências OCR restaurados após reinício do Opera GX |
| TSK-026 | Security | Restringir acesso à chave ao contexto privilegiado (SW/página); nunca no content script | SEC-001; NFR-SEC-001; CST-005 | AC-13 | E06 | Must | 1–2h | **Done (Opera GX - validada pelo usuário)** | TSK-016 + TSK-025 | TSK-016, TSK-025 | eriks | `chrome.storage.local` limitado a `TRUSTED_CONTEXTS`; content script usa mensagens mediadas pelo SW para captura/estado; build PASS; validação manual confirmada; `poc/opera/TSK-026.md` |
| TSK-027 | Security | Auditoria de permissões manifest + CSP (menor privilégio, sem all_urls) | SEC-002/003/004 | AC-13 | E06 | Must | 1h | **Done (inspeção estática; endpoint validado pelo usuário)** | TSK-005 | TSK-005 | eriks | `manifest.json`: removida permissão não usada `scripting`; matches do content script restritos a HTTP(S); host e CSP restritos a `127.0.0.1:31415`; scripts/WASM locais; endpoint confirmado pelo usuário no Opera; build e tipagem PASS; `poc/opera/TSK-027.md` |
| TSK-028 | Testing | Executar todos AC-01..17 no Opera com evidência | Todos FR; NFR-REL-001 | AC-01..17 | E07 | Must | 3–4h | **Done (validação manual confirmada pelo usuário)** | Opera GX acessível; regressão funcional integrada | Múltiplo | eriks | `poc/opera/TSK-028.md`; QA01–17 confirmados manualmente; evidências individuais não anexadas |
| TSK-029 | Testing | 10 ciclos consecutivos completos sem falha | NFR-REL-001 | — | E07 | Should | 1h | **Done (validação manual confirmada pelo usuário)** | TSK-028 | TSK-028 | eriks | `poc/opera/TSK-029.md`; 10 ciclos confirmados manualmente |
| TSK-030 | Testing | Benchmark OCR (tempo por imagem, não bloqueia UI) | NFR-PERF-001 | AC-05 | E07 | Must | 1h | **Done (validação manual confirmada pelo usuário)** | TSK-013 | TSK-013 | eriks | `poc/opera/TSK-030.md`; benchmark validado manualmente; métricas reais não registradas |
| TSK-031 | Security | Auditoria de segurança completa (inspeção + demonstração) | SEC-001..005; NFR-SEC-001 | AC-13 | E07 | Must | 1–2h | **Done (validação manual confirmada pelo usuário)** | TSK-026, TSK-027 | TSK-026, TSK-027 | eriks | `poc/opera/TSK-031.md`; inspeção e demonstração confirmadas manualmente |
| TSK-032 | Documentation | Empacotar extensão + documentação de instalação | DoD (SRS §5.2) | AC-01 | E07 | Must | 1–2h | **Done** | TSK-028 | TSK-028 | eriks | `dist/`; ZIP em `poc/opera/`; README com instalação |
| TSK-033 | Feature | Executar OCR + tradução direto no painel flutuante via documento offscreen (sem abrir o popup) | FR-005/009; NFR-PERF-001; SEC-001; BR-001 | AC-05/08/09 | E05b | Should | 2–4h | **Done (build + testes; validação manual Opera pendente)** | TSK-013 (worker OCR) + TSK-022 (painel) | TSK-013, TSK-022 | eriks | `src/offscreen/` (página + executor), `chrome.offscreen` no SW, `OCR_REQUEST/OCR_RUN/OCR_PROGRESS/OCR_RESULT` em `src/shared/messages.ts`, content script sem worker local; `+ "offscreen"` em manifest; `additionalInputs` no vite; `tsc --noEmit` 0 erros; testes 80/80; `npm run build` PASS; `dist/offscreen/offscreen.js` resolve `OcrWorker` via `import.meta.url` (origem da extensão) |

---

## Refinement e cobertura

- **Cobertura:** Todos os FR-001..015 mapeados a ≥1 TSK. NFR/SEC/BR cobertos.
- **Lacunas registradas:** Acessibilidade (fora do incremento, ausência justificada em AC §cobertura). FR-011 (Should) depende de RSK-03 (suporte do modelo).
- **Duplicidades:** Nenhuma detectada. TSK-021 é validação de prompt (parte de TSK-018, mas separada por foco de segurança).
- **Folha vs. agrupador:** Epics são agregadores (não somam esforço); TSK são folhas.
