# Revisão do Planejamento e Gates — Manga Translator MVP (PLN-01)

| Metadado | Valor |
| --- | --- |
| Versão / status | v0.1 — Draft |
| Data / avaliador | 2026-12-28 / eriks |
| Escopo avaliado | Incremento completo "MVP Manga Translator" (TSK-001..032) |
| Método | Estático / documental (plano v0.1; sem implementação; sem CI) |
| Autorização | Plano não autoriza execução por si; Gate A avalia prontidão |

---

## Gate A — Implementation Readiness (30 critérios)

| ID / critério | Status | Blocking | Evidência | Justificativa | Pendência | Responsável | Ação / encerramento |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A01 — Contexto do projeto compreendido | **pass** | Não | SRS §2 (AS-IS/TO-BE, atores, fronteiras); EVD-01..06 Confirmadas | Contexto completo com evidência de READXX | — | — | — |
| A02 — Escopo identificado | **pass** | Não | SRS §1.2/1.3 (IN/OUT); BACKLOG.md cobre 100% dos FR | IN/OUT explícitos; exclusões do plano preservadas | — | — | — |
| A03 — Requisitos disponíveis | **pass** | Não | SRS §3 (FR-001..015, NFR, BR, DR, IR, SEC, CST); AC-01..17 | Catálogo canônico completo v0.1 Draft | Aprovação formal pendente (RG19) | eriks | Revisar e aprovar pacote (CR ou assentimento) |
| A04 — Arquitetura suficientemente definida | **passed** | Não | **Fase 03 produzida** (`docs/03-architecture/`): drivers/ASR, alternativas, componentes M01..M07, contratos, segurança, 6 ADRs. DEC-03/04 documentados como **propostos** (ADRs 002/003), decisão final após PoC | C-P4 resolvida pela produção da Fase 03; A05 permanece pendente da PoC (decisão factual ainda não tomada) | eriks | — |
| A05 — Decisões essenciais identificadas | **pending** | **Sim** | DEC-03 (aberta), DEC-04 (aberta) em SOURCES_AND_DECISIONS | Duas decisões bloqueiam TSK-008 e TSK-011 | Decisão DEC-03/04 (após PoC 0.2 e F01) | eriks | PoC 0.2 decide DEC-03; F01/TSK-006 decide DEC-04. Registrar em ADR |
| A06 — Estado atual avaliado | **pass** | Não | SRS §2.1 (AS-IS READXX com EVD); projeto READXX_2.0 sem código (só docs) | Baseline: READXX master @ 938978e lido em 2026-12-28; repositório novo vazio | — | — | — |
| A07 — Estratégia de desenvolvimento estabelecida | **pass** | Não | DEVELOPMENT_PLAN §2.2 (risk-first + vertical + iterativo + walking skeleton) | Justificada por RSK-01/02 e dependências | — | — | — |
| A08 — Escopo decomposto | **pass** | Não | BACKLOG.md: 7 Epics, 32 TSKs cobrindo 100% dos FR/NFR/SEC | WBS sem dupla contagem; Epics agregam, TSKs são folhas | — | — | — |
| A09 — Epics e Features organizadas proporcionalmente | **pass** | Não | BACKLOG.md §Epics | 7 Epics × ~4-7 TSKs; proporcionais ao escopo | — | — | — |
| A10 — Atividades delimitadas | **pass** | Não | BACKLOG.md: cada TSK tem objetivo, AC, in/out, estimativa, dependências | Tarefas vagas? TSK-007 (conjunto OCR) tem saída clara (≥20 imgs + transcrição) | — | — | — |
| A11 — Dependências identificadas | **pass** | Não | DEVELOPMENT_PLAN §4 (rede + tabela) | 17 dependências FS registradas; gates DEC-03/04 e C3 | — | — | — |
| A12 — Ausência de ciclos bloqueantes não tratados | **pass** | Não | Rede §4.1: sem ciclos (verificado visualmente; grafo DAG) | — | — | — | — |
| A13 — Prioridades estabelecidas | **pass** | Não | SRS §6 (MoSCoW Proposto); BACKLOG priorização por TSK | Herdada do SRS; Must/Should; segurança obrigatória | Aprovação das prioridades pendente | eriks | Assentimento do MoSCoW |
| A14 — Fundações técnicas identificadas | **pass** | Não | DEVELOPMENT_PLAN §2.3 (tabela de fundações) | 5 fundações com slice dependente + demonstração | — | — | — |
| A15 — Viabilidade preliminar avaliada | **pending** | **Sim** | PoC não executada (TSK-001..003). HYP-01 não validada. RSK-01/02 em aberto. | Sem evidência de que OCR vertical funciona no navegador nem de que FreeLLMAPI atende ao contrato. | Executar PoC (MLS-01) | eriks | PoC 0.1–0.3 com evidência; gate MLS-01 |
| A16 — Estimativas fundamentadas ou pendências registradas | **pass** | Não | ESTIMATION.md (faixas O–P por TSK; origem EVD-08 Inferida; sem base empírica registrada) | Limites registrados: "não é compromisso"; confiança Baixa para TSK-002/011/012 | — | — | — |
| A17 — Capacidade considerada | **pass** | Não | ESTIMATION.md §Capacidade: "desconhecida" registrado; WIP=1; rolling wave | Não se promete prazo; sem dados de velocidade | — | — | — |
| A18 — Roadmap definido | **pass** | Não | ROADMAP.md (Now/Next/Later por resultado) | Rolling wave; sem datas absolutas | — | — | — |
| A19 — Milestones verificáveis | **pass** | Não | MILESTONES.md (MLS-01..07 com AC de gate + evidências) | Cada MLS tem critério de saída observável | — | — | — |
| A20 — Critérios de aceitação disponíveis | **pass** | Não | ACCEPTANCE_CRITERIA.md (AC-01..17 com método/ambiente/evidência) | Todos referenciados no BACKLOG | — | — | — |
| A21 — Definition of Ready estabelecida | **pass** | Não | DEVELOPMENT_PLAN §8.2 (5 condições) | Proporcional; não impede spike deliberadamente incompleto | — | — | — |
| A22 — Definition of Done estabelecida | **pass** | Não | DEVELOPMENT_PLAN §8.3 + SRS §5.2 (DoD MVP) | Distingue Implemented de Validated | — | — | — |
| A23 — Estratégia de testes definida | **pass** | Não | DEVELOPMENT_PLAN §8.1 (unitário, integração, E2E, perf, segurança) | Associada a fases; ferramentas a definir em F03 | — | — | — |
| A24 — Riscos críticos avaliados | **pass** | Não | RISK_REGISTER.md (RSK-01..06; prob/impacto; tratamento) | RSK-01/02 (Alto/Alto) com mitigação via PoC + contingência | — | — | — |
| A25 — Prevenção de regressões planejada | **pass** | Não | BACKLOG TSK-010 (cancel), TSK-028 (QA integral); DEVELOPMENT_PLAN §8.1 | Testes por cenário de exceção + regressão zoom (AC-04) | — | — | — |
| A26 — Estratégia de execução estabelecida | **pass** | Não | DEVELOPMENT_PLAN §9.1 (fluxo Backlog→Done; WIP=1; revisão por task/milestone) | Fluxo simples para 1 dev; coordenar se agentes IA | — | — | — |
| A27 — Rastreabilidade preservada | **pass** | Não | BACKLOG referencia FR/AC/BR/SEC por TSK; RTM (Fase 02) preservada; IDs estáveis | Nenhum ID reciclado; colunas de entrega preenchidas por TSK | — | — | — |
| A28 — Controle de mudanças definido | **pass** | Não | DEVELOPMENT_PLAN §9.2 (CR para Fase 02/03; log; IDs sem reciclagem) | — | — | — | — |
| A29 — Mecanismo de acompanhamento estabelecido | **pass** | Não | DEVELOPMENT_PLAN §9.3 (DEV_LOG.md; métricas com denominador; revisão por milestone) | Arquivo DEV_LOG a criar na execução | — | — | — |
| A30 — Próximas atividades prontas para execução | **pending** | **Sim** | TSK-001 (PoC 0.1) é a próxima; DoR satisfeito? Objetivo/AC claro, sem dependência. Sim, **TSK-001 está Ready**. Porém TSK-004+ requerem PoC aprovada. | TSK-001/002/003 prontos para execução (spikes). O restante do plano é condicional. | — | eriks | Autorizar execução de PoC (TSK-001..003) — decisão do usuário |

---

### Resultado Gate A

**Gate A: CONDITIONAL GO**

| Condição | Critérios afetados | Responsável | Encerramento |
| --- | --- | --- | --- |
| C-P1: Executar PoC 0.1–0.3 (TSK-001..003) e aprovar | A04 (parcial), A05, A15, A30 | eriks | Evidência de MLS-01 (screenshots + transcrições + log) |
| C-P2: DEC-03 e DEC-04 decididas (ADRs) | A04, A05 | eriks | Registro de decisão (Fase 03 ou ADR ad hoc) |
| C-P3: Meta NFR-PERF-002 (CER) aprovada | A03 (parcial) | eriks | Registro do limite com fundamento |
| C-P4: Fase 03 (arquitetura) produzida **ou** dispensada com ADRs mínimas | A04 | eriks | ADRs + contratos de módulo **ou** justificativa escrita de dispensa |

> **Condições C-P1 e C-P2 são bloqueantes para F02+ (TSK-004 em diante).** C-P3 é bloqueante para TSK-015. C-P4 é bloqueante para TSK-011/016 (contratos).
> **TSK-001..003 (PoC) estão Ready agora** — o Go não depende das condições acima.
> **Autorização de execução:** Não concedida por este gate. O usuário deve autorizar explicitamente.

---

## Gate B — Validation Handoff Readiness (15 critérios)

**Gate B: não avaliado — sem implementação.**

Nenhum código, teste executado, commit, build ou artefato de candidato existe neste projeto. O repositório `READXX_2.0` contém apenas `docs/`. Gate B só é aplicável após uma implementação identificável (branch/commit/PR).

| ID / critério | Status | Justificativa |
| --- | --- | --- |
| B01–B15 | **Não avaliado** | Sem implementação real (0 TSKs executadas; 0 commits; 0 testes) |

> Preparação de QA (Fase 05) pode planejar em paralelo sem depender de Gate B.

---

## Achados e condições

| Achado | Severidade | Fonte | Impacto | Ação | Responsável |
| --- | --- | --- | --- | --- | --- |
| Fase 03 ausente | **Alto** | A04/A05 | Bloqueia F03+ sem contratos | Produzir ou dispensar (C-P4) | eriks |
| DEC-03/04 abertos | **Alto** | A05 | Bloqueia TSK-008/011 | Decidir após PoC (C-P2) | eriks |
| PoC não executada | **Alto** | A15 | Sem viabilidade confirmada | Executar TSK-001..003 (C-P1) | eriks |
| Aprovação formal de requisitos pendente | **Médio** | A03/A13 | Draft não é baseline | Revisar e aprovar pacote | eriks |
| Estimativas sem base empírica | **Baixo** | A16/A17 | Faixas amplas | Coletar dados após Now | — |

---

## Autorização (separada da prontidão)

| Decisão | Estado | Origem |
| --- | --- | — |
| Plano aprovado (assentimento) | **Pendente** | Eriks |
| Execução autorizada (PoC / TSK-001..03) | **Não autorizada** por este documento | Eriks |
| Implementação concluída | **Não se aplica** | — |
| Validação (Fase 05) | **Não iniciada** | — |
| Homologação / Produção | **Não se aplica** | — |

> Gate A favorável **não** concede autorização. A autorização de execução é decisão do usuário, separada da avaliação de prontidão.
