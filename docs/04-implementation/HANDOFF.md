# Handoff A — Implementation Execution (Fase 04 → Executor)

| Metadado | Valor |
| --- | --- |
| Projeto / incremento / ID | Manga Translator — MVP / PLN-01 |
| Versão do plano | v0.1 Draft |
| Responsável / autoridade | eriks (autor + executor) |
| Data | 2026-12-28 |
| Destinatário | Executor (eriks ou agente de IA coordenado) |
| Estado da transferência | **Condicionada** — Gate A = CONDITIONAL GO (4 condições C-P1..P4) |

---

## Contrato 1.0

### Identificação
- **Projeto:** READXX_2.0 (repositório novo; READXX original `Erik02T/READXX` intacto — BR-004)
- **Incremento:** MVP Manga Translator (extensão Opera; OCR JP local; tradução FreeLLMAPI)
- **Versão do plano:** PLN-01 v0.1 Draft
- **Manifesto de fontes:** SRS v0.1, AC v0.1, RTM v0.1, Fontes v0.1, Validação v0.1 (gate RG CONDITIONAL GO), Handoff Fase 02 v0.1

### Objetivos / Escopo
- **IN (autorizado):** FR-001..015, NFR-PERF/REL/SEC/COMPAT/MAINT, BR-001..005, DR-001/002, IR-001..003, SEC-001..005, CST-001..005. 32 TSKs (TSK-001..032).
- **OUT:** SRS §1.3 (detecção automática, página inteira, substituição na imagem, fundos, onomatopeias, histórico, nuvem, usuários, backend, app independente, OCR vídeo, cache de tradução).
- **Fonte da autorização:** Plano técnico colado pelo usuário (EVD-08, Inferida) + SRS Draft. **Execução não autorizada por este handoff.**

### Requisitos / AC / ADRs / Contratos
- **Requisitos:** SRS §3 (FR-001..015; NFR; BR; DR; IR; SEC; CST) — fonte canônica
- **AC:** ACCEPTANCE_CRITERIA.md (AC-01..17; método + ambiente + evidência)
- **ADRs:** **Não existem** (Fase 03 ausente). DEC-03/DEC-04 abertos → ADRs a produzir.
- **Contratos legítimos (existentes):** MV3 manifest (EVD-01); `captureVisibleTab` + `activeTab`; `chrome.storage.local`; `shared/messages.ts` (READXX).
- **Contratos a definir (Fase 03/executor):** `FreeLLMAPIClient` interface; `OcrEngine` interface; módulo M04/M05 (NFR-MAINT-001).
- **Restrições:** CST-001..005; SEC-004 (CSP localhost); BR-001 (só texto, nunca imagem).

### Roadmap / Milestones / Backlog
- **Roadmap:** ROADMAP.md (Now/Next/Later por resultado)
- **Milestones:** MILESTONES.md (MLS-01..07 com AC de gate)
- **Backlog canônico:** BACKLOG.md (32 TSKs; epics E01..E07)

### Dependências / Ordem / Prontos / Bloqueados
- **Ordem mínima (caminho crítico):** TSK-001 → 002 → 003 → (gate PoC) → 004 → 005 → 006 → 008 → 009 → 010 → 011 → 012 → 014 → 015 → 016 → 018 → 022 → 028 → 032
- **Prontos agora (DoR satisfeito, sem bloqueio):** TSK-001, TSK-002 (condicional à imagem do TSK-001), TSK-003 (condicional ao texto do TSK-002)
- **Bloqueados por PoC (TSK-001..003 + gate):** TSK-004..032 (todas as demais)
- **Bloqueados por DEC-03:** TSK-011/012/013/014/015
- **Bloqueados por DEC-04:** TSK-008
- **Bloqueados por C3 (meta CER):** TSK-015
- **Paralelo seguro (após PoC + TSK-004):** TSK-008 ∥ TSK-011 ∥ TSK-016

### Implementation Briefs / Ownership
- **Ownership:** eriks (dev único). Se usar agente de IA: coordenar contratos compartilhados (FreeLLMAPIClient, OcrEngine interface); WIP ≤ 2.
- **Briefs:** A produzir por TSK conforme necessidade (template `implementation-brief.md`). Incluir: estado confirmado, objetivo, requisito, caminhos, in/out, AC, regressões.
- **Coordenação:** Se múltiplos agentes → ordenar por TSK; arquivos/contratos não compartilhados em paralelo; revisão centralizada por eriks.

### DoR / DoD / Testes / Regressão / Evidências
- **DoR:** DEVELOPMENT_PLAN §8.2 (5 condições)
- **DoD:** DEVELOPMENT_PLAN §8.3 + SRS §5.2 (14 itens)
- **Testes:** Unitário (Vitest, a decidir), Integração (FreeLLMAPIClient + mock), E2E manual (QA01–17), Perf (OCR worker timing), Segurança (inspeção + demonstração)
- **Regressão:** AC-04 (zoom), AC-16 (cancel), TSK-028 (QA integral); manter testes de caracterização dos módulos READXX reaproveitados
- **Evidências:** Screenshots, logs sanitizados (sem chave/texto — SEC-005), transcrições de referência, relatório CER, ZIP empacotado

### Riscos / Contingências / Condições de interrupção
- **Riscos:** RISK_REGISTER.md (RSK-01..06)
- **Contingências:** RSK-01 → reduzir para horizontal only (CR); RSK-02 → proxy local (CR + avaliar CST-004); RSK-03 → mensagem de erro + multi-endpoint
- **Condições de interrupção:**
  - PoC 0.2 falha (OCR vertical inviável) → interromper E03; CR para redefinir FR-006
  - PoC 0.3 falha (FreeLLMAPI incompatível) → interromper E04; CR para alternativa de API
  - RSK-04 (Opera não suporta API) → interromper F01; avaliar Chromium ou API alternativa

### Gate A / Condições / Decisões pendentes
- **Gate A: CONDITIONAL GO** (PLANNING_REVIEW.md)
- **Condições:** C-P1 (PoC), C-P2 (DEC-03/04), C-P3 (meta CER), C-P4 (Fase 03 ou ADRs)
- **Decisões pendentes:** Aprovação formal do plano; autorização de execução; DEC-03/04; meta NFR-PERF-002

### Próximos atos autorizados / Executor apropriado
- **Nenhum ato de execução é autorizado por este handoff.**
- **Próximos passos autorizados (planejamento/documentação):**
  1. Revisar e aprovar (ou não) o plano PLN-01 → eriks
  2. Autorizar execução de PoC (TSK-001..003) → eriks (decisão separada)
  3. Produzir Fase 03 (arquitetura) ou ADRs mínimas → eriks ou `software-architecture-design`
  4. Após PoC + DEC: iniciar TSK-004..006 (E01 remainder)
- **Executor apropriado:** eriks (manual) ou agente de IA coordenado (com revisão por eriks). Este handoff **não inicia agentes automaticamente.**

### Limites
- Gate A favorável **não** concede autorização por si.
- Este handoff **não** autoriza: push, deploy, alteração de produção, criação de Issues/PRs/tags, execução de scripts arbitrários.
- Mudanças em FR/BR/NFR → CR para Fase 02. Mudanças em DEC/arquitetura → CR para Fase 03.

---

## Manifesto de fontes e versões

| Fonte | Versão / commit | Data de leitura | Limites |
| --- | --- | --- | --- |
| SRS.md | v0.1 Draft | 2026-12-28 | Não aprovada; sem baseline |
| ACCEPTANCE_CRITERIA.md | v0.1 Draft | 2026-12-28 | Nenhum AC executado |
| REQUIREMENTS_TRACEABILITY.md | v0.1 Draft | 2026-12-28 | Colunas de entrega agora preenchidas por BACKLOG |
| SOURCES_AND_DECISIONS.md | v0.1 Draft | 2026-12-28 | EVD-07 (HYP-01) não verificada |
| VALIDATION_REPORT.md | v0.1 Draft | 2026-12-28 | Gate CONDITIONAL GO (3 condições) |
| HANDOFF.md (Fase 02→03) | v0.1 | 2026-12-28 | Fase 03 não produzida |
| READXX (Erik02T/READXX) | master @ 938978e | 2026-12-28 | Leitura em raw GitHub; não executado |
| FreeLLMAPI | — | — | **Não verificado** (HYP-01); PoC 0.3 decide |
