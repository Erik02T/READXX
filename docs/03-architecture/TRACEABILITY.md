# Architecture Traceability — Manga Translator MVP

Relaciona requisitos, drivers, decisões, componentes, contratos e critérios de aceitação. Atualizado conforme Fase 02/04.

---

## Mapa de origem e destino

| PRB/OBJ | Requisito | BR / ASR | ADR / CMPN / MOD | AC | Método / evidência | Canônico / versão | Estado |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OBJ-p1 | FR-001..013 | — | ADR-001, M01, M06 | AC-01/02/08/17 | Teste/demonstração | SRS §3.1, DEV_PLAN.md §8 | Proposto |
| OBJ-p2 | FR-005/006 | BR-001/002 | ADR-002, ADR-006, M04 | AC-05/06/07 | Análise CER | SRS §3.1/3.2; PoC 0.2 | Condicional (C1) |
| OBJ-p3 | FR-009/010/011/014/015, IR-001 | BR-003/005 | ADR-004, M05 | AC-09/10/11/12/13/14 | Teste API | HYP-01, PoC 0.3 | Condicional (C2) |
| OBJ-p4 | CST-001/002/004, IR-002/003 | BR-004 | ADR-001, ADR-005, M01, M07 | AC-01/02/15 | Inspeção | EVD-01..08 | Confirmado (base READXX) |
| OBJ-p5 | NFR-MAINT-001, NFR-PERF-001/002 | — | ADR-002, ADR-004, ADR-006 | AC-05 (perf), AC-05/06/07 | Análise/timing | SRS §3.2 | Proposto (C3 pendente) |
| OBJ-p6 | SEC-001/004/005 | BR-001 | ADR-004, M05, M07 | AC-13/15 | Inspeção | SRS §3.6 | Confirmado |

## Requisitos → Componentes

| Requisito | Componente(s) | Interface | ADR vinculado |
| --- | --- | --- | --- |
| FR-001 (ativar pela extensão) | M01 (Shell) | Popup → SW | ADR-001 |
| FR-002 (ativar seleção) | M02 (Selection) | Popup → Content | ADR-003 |
| FR-003 (selecionar região) | M02 | User → Overlay | ADR-003 |
| FR-004 (capturar região) | M03 (Capture) | Content → Blob | EVID-01 |
| FR-005 (OCR local) | M04 (OCR) | Content → M05 | ADR-002, ADR-006 |
| FR-006 (OCR vertical) | M04 | — | ADR-002 (DEC-03 pendente) |
| FR-009 (tradução) | M05 (Translation) | M04 → FreeLLMAPI | ADR-004, ADR-006 |
| FR-010 (PT-BR/EN) | M05 | — | — |
| FR-011 (idiomas configuráveis) | M05 | — | — |
| FR-014 (configurar API) | M05, M07 | Popup ↔ SW | ADR-004 |
| FR-015 (tratamento falhas) | M05 | — | — |
| NFR-PERF-001 (OCR Web Worker) | M04 | — | ADR-002 |
| NFR-COMPAT-001 (MV3 Opera) | M01, M02, M07 | Manifest | ADR-003 |
| NFR-MAINT-001 (plugável) | M04, M05 | Interface | ADR-006 |
| NFR-SEC-001 (chave privada) | M07 | — | ADR-005 |
| SEC-004 (CSP localhost) | Manifest (M01) | — | ADR-004 |

## ARKs / ADRs / Riscos / Dívida

| ID | Tipo | Origem | Consequência | Status | Evidência |
| --- | --- | --- | --- | --- | --- |
| ARK-01 | ASR | NFR-PERF-001 | Escolha do mecanismo OCR | Proposto | PoC 0.2 (TSK-002) |
| ARK-02 | ASR | NFR-PERF-002 | Meta CER ≤ 15% | Proposto | AC-05/06/07 |
| ARK-03 | ASR | NFR-COMPAT-001 | Validar no Opera | Proposto | TSK-006 |
| ARK-04 | ASR | NFR-SEC-001/004 | CSP + chave | Proposto | ADR-004 |
| ARK-05 | ASR | IR-001 | FreeLLMAPI contrato | Hipótese | HYP-01, PoC 0.3 |
| ADK-001..006 | ADR | DEC-01/03/04 | Todos | Propostos | Este diretório |
| ARK | Risco | RSK-01/02 | PoC 0.2/0.3 | Aberto | MILESTONES.md MLS-01 |
| TD-01 | Dívida técnica | OCR bundle pesado? | Otimizar se necessário | Registrado | — |
| TD-02 | Dívida técnica | i18n da UI fora do MVP | Folhar | Registrado | AC §cobertura |

## Link para documentos Fase 02

- `docs/02-requirements/SRS.md` §3 (catálogo canônico)
- `docs/02-requirements/ACCEPTANCE_CRITERIA.md`
- `docs/02-requirements/REQUIREMENTS_TRACEABILITY.md`
- `docs/02-requirements/SOURCES_AND_DECISIONS.md`
- `docs/02-requirements/VALIDATION_REPORT.md` (gate CONDITIONAL GO)

## Link para documentos Fase 04

- `docs/04-implementation/DEVELOPMENT_PLAN.md`
- `docs/04-implementation/BACKLOG.md`
- `docs/04-implementation/PLANNING_REVIEW.md` (Gate A: CONDITIONAL GO)