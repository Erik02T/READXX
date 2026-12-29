# Plano de Desenvolvimento — Manga Translator MVP

| Metadado | Valor |
| --- | --- |
| Projeto / incremento / ID | Manga Translator — MVP (reutilização READXX) / PLN-01 |
| Versão / status | v0.1 — Draft (plano; não autoriza execução por si) |
| Data / responsável | 2026-12-28 / eriks |
| Fontes canônicas | `docs/requirements/` (SRS, AC, RTM, Fontes, Validação, Handoff — todas v0.1 Draft, gate CONDITIONAL GO) |
| Modo | B (Brownfield — base READXX) + D (Feature — OCR/tradução) |
| Fase de entrada | 04 (Plano de Implementação) — prepara execução e Fase 05 (Validação) |

---

## 1. Objetivo e fronteiras

**Problema (OBJ-p1..p6):** Permitir ao usuário selecionar uma região de mangá/japonês em página web no Opera, reconhecer o texto localmente e traduzir via FreeLLMAPI, sem enviar imagem a terceiros, com custo de infraestrutura R$ 0.

**Resultado esperado:** Extensão Opera instalável (MV3) com fluxo completo: seleção → captura → OCR JP → edição → tradução → exibição cópia.

**Autorizado (IN):**
- F01–F15 do SRS §1.2 (capacidades funcionais)
- Reutilização do frontend READXX (React, TS, Vite, MV3, popup, Shadow DOM, mensagens)
- OCR local + FreeLLMAPI (localhost:3001)
- Configuração local em chrome.storage.local

**Fora do escopo (OUT) — SRS §1.3:**
- Detecção automática de balões, tradução de página inteira, substituição de texto na imagem, reconstrução de fundos, onomatopeias, histórico permanente, sincronização, sistema de usuários, backend próprio, app independente, OCR de vídeo, cache de tradução.

**Proposto, não autorizado por este plano:**
- Fase 03 (arquitetura/ADRs) — necessária para F03+ (DEC-03/04), mas não encontrada no projeto.
- Execução de PoC — planejada aqui como tarefa; não executada por este documento.

---

## 2. Baseline e estratégia

### 2.1 Manifesto de entrada

| Origem | Artefatos | Estado |
| --- | --- | --- |
| Fase 02 (Requisitos) | SRS, AC, RTM, Fontes/Decisões, Validação, Handoff | v0.1 Draft; gate RG01–20 = **CONDITIONAL GO** (3 condições C1–C3); aprovação formal **pendente** |
| Fase 01 (Discovery) | **Não encontrada** | Limite registrado (RG03); base = plano técnico colado (EVD-08, Inferida) |
| Fase 03 (Arquitetura) | **Não encontrada** | A04 pendente; DEC-03 (OCR) e DEC-04 (injeção) abertos |

### 2.2 Estratégia de desenvolvimento

| Técnica | Aplicação neste projeto | Justificativa |
| --- | --- | --- |
| **Risk-first (SPIKE/PoC)** | PoC 0.1/0.2/0.3 precedem toda implementação | RSK-01/02 (Alto/Alto) bloqueiam F02–F04; HYP-01 não validada |
| **Vertical slice** | Cada fase (F01–F07) entrega fluxo observável | Seleção→captura→OCR→tradução→exibição, incrementado |
| **Iterativo/incremental** | F01→F02→F03→F04→F05→F06→F07 | Cada fase tem gate de saída (AC) verificável |
| **Walking skeleton** | F01 (repositório + extensão carrega no Opera) | Valida fundação MV3/Opera antes de camadas superiores |

**Princípio:** Não se generaliza fundação antes de validar a hipótese (PoC). O caminho crítico passa por RSK-01 (OCR vertical) e RSK-02 (CSP localhost).

### 2.3 Fundações mínimas (antes do próximo incremento)

| Fundação | Slice que depende | Demonstração de utilidade |
| --- | --- | --- |
| Repositório novo (cópia do frontend READXX, backend removido) | Todos | `npm run dev` gera extensão carregável |
| Vite + vite-plugin-web-extension + TS + MV3 manifest | F01 | Extensão instala no Opera sem erro (AC-01/02) |
| CSP `connect-src` para `http://localhost:3001` + `host_permissions` | F04 | Chamada POST ao FreeLLMAPI passa (PoC 0.3) |
| chrome.storage.local | F06 | Configs sobrevivem a reinício (AC-15) |
| Web Worker (quando OCR for integrado) | F03 | OCR não bloqueia UI (NFR-PERF-001) |

---

## 3. WBS — Estrutura de Decomposição

Hierarquia: **Epic → Task**. Milestones são dimensão transversal (não somam esforço).

### Epic E01 — Foundation (PoC + F00 + F01)

| ID | Título | Tipo | FR/NFR | AC | Prioridade | Estimativa | Dependências |
| --- | --- | --- | --- | --- | --- | --- | --- |
| TSK-001 | PoC 0.1: Capturar região no Opera → imagem recortada correta | Spike | FR-003/004 | AC-03/04 | Must (bloqueante) | 1–2h (proposta, EVD-08) | Nenhuma |
| TSK-002 | PoC 0.2: OCR japonês (h+v) local em navegador | Spike | FR-005/006 | AC-05/06 | Must (bloqueante) | 1–3h (proposta) | TSK-001 (imagem de teste) |
| TSK-003 | PoC 0.3: Texto → FreeLLMAPI → tradução real | Spike | FR-009/IR-001 | AC-09 | Must (bloqueante) | 1–2h (proposta) | TSK-002 (texto reconhecido) |
| TSK-004 | Criar repositório novo; copiar frontend READXX; remover backend; licenças MIT | Infrastructure | CST-001/002, DEC-01/02, BR-004 | AC-01 (implícito) | Must | 1h (proposta) | TSK-001/002/003 (aprovados) |
| TSK-005 | Adaptar manifest/CSP/host_permissions para localhost:3001 | Infrastructure | SEC-004, NFR-COMPAT-001, DEC-04 | AC-01 | Must | 0.5–1h (proposta) | TSK-004 |
| TSK-006 | Validar extensão carrega e ativa no Opera real | Testing | FR-001, NFR-COMPAT-001 | AC-01/02 | Must | 0.5h (proposta) | TSK-005 |
| TSK-007 | Definir e documentar conjunto de homologação OCR (≥20 imagens, 4 categorias) | Research | NFR-PERF-002, BR-002 | AC-05/06/07 | Must | 2–4h (proposta) | TSK-002 |

### Epic E02 — Seleção & Captura (F02)

| ID | Título | Tipo | FR/NFR | AC | Prioridade | Estimativa | Dependências |
| --- | --- | --- | --- | --- | --- | --- | --- |
| TSK-008 | Overlay de seleção retangular com suporte a zoom | Feature | FR-002/003 | AC-03 | Must | 3–5h (proposta) | TSK-006, DEC-04 |
| TSK-009 | Captura via captureVisibleTab + recorte para Blob | Feature | FR-004 | AC-04 | Must | 2–3h (proposta) | TSK-008 |
| TSK-010 | Cancelamento e validação de seleção (rejeição vazia, estado IDLE) | Feature | FR-003, NFR-REL-001 | AC-16 | Must | 1h (proposta) | TSK-009 |

### Epic E03 — Motor OCR (F03)

| ID | Título | Tipo | FR/NFR | AC | Prioridade | Estimativa | Dependências |
| --- | --- | --- | --- | --- | --- | --- | --- |
| TSK-011 | Integrar mecanismo OCR escolhido (DEC-03) com modelos JP | Feature | FR-005 | AC-05/07 | Must | 4–8h (proposta) | TSK-002, TSK-004, DEC-03 |
| TSK-012 | Suporte a texto vertical japonês | Feature | FR-006 | AC-06 | Must | 2–4h (proposta) | TSK-011 |
| TSK-013 | Execução em Web Worker (não bloquear UI) | Feature | NFR-PERF-001 | AC-05 (perf) | Must | 2–3h (proposta) | TSK-011 |
| TSK-014 | Normalização de saída + tratamento de erros OCR | Feature | FR-005, NFR-REL-001 | AC-07 | Must | 1–2h (proposta) | TSK-012 |
| TSK-015 | Homologar OCR no conjunto de ≥20 imagens (CER ≤ 15% se aprovado) | Testing | NFR-PERF-002, BR-002 | AC-05/06/07 | Must | 2h (proposta) | TSK-007, TSK-014 |

### Epic E04 — Tradução via FreeLLMAPI (F04)

| ID | Título | Tipo | FR/NFR | AC | Prioridade | Estimativa | Dependências |
| --- | --- | --- | --- | --- | --- | --- | --- |
| TSK-016 | FreeLLMAPIClient (OpenAI-compatible, contexto privilegiado) | Feature | FR-009, IR-001, SEC-001/005 | AC-09 | Must | 3–5h (proposta) | TSK-003, TSK-005 |
| TSK-017 | Descoberta de modelos via /models + seleção | Feature | FR-014, BR-003 | AC-14 | Must | 1–2h (proposta) | TSK-016 |
| TSK-018 | Tradução PT-BR e EN (prompts parametrizados) | Feature | FR-010, BR-005 | AC-09/10 | Must | 1–2h (proposta) | TSK-016 |
| TSK-019 | Idiomas de destino configuráveis (Should) | Feature | FR-011 | AC-11 | Should | 1h (proposta) | TSK-018 |
| TSK-020 | Tratamento de falhas (API down, chave inválida, modelo ausente) | Feature | FR-015, SEC-001 | AC-12/13/14 | Must | 2–3h (proposta) | TSK-016 |
| TSK-021 | Prompt de tradução validado + sem interpolação insegura | Feature | BR-005 | AC-09 | Must | 0.5h (proposta) | TSK-018 |

### Epic E05 — Interface de Resultados (F05)

| ID | Título | Tipo | FR/NFR | AC | Prioridade | Estimativa | Dependências |
| --- | --- | --- | --- | --- | --- | --- | --- |
| TSK-022 | Exibir texto original e tradução em painel flutuante | Feature | FR-007/012 | AC-08/09 | Must | 3–4h (proposta) | TSK-011, TSK-016 |
| TSK-023 | Edição do texto reconhecido (preservar até tradução) | Feature | FR-008 | AC-08 | Must | 1–2h (proposta) | TSK-022 |
| TSK-024 | Copiar texto original e traduzido | Feature | FR-013 | AC-17 | Must | 0.5–1h (proposta) | TSK-022 |

### Epic E06 — Configuração & Segurança (F06)

| ID | Título | Tipo | FR/NFR/SEC | AC | Prioridade | Estimativa | Dependências |
| --- | --- | --- | --- | --- | --- | --- | --- |
| TSK-025 | Persistir configurações (endpoint, chave, modelo, idioma, preferências OCR) | Feature | DR-001, IR-003 | AC-15 | Must | 2–3h (proposta) | TSK-016 |
| TSK-026 | Restringir acesso à chave ao contexto privilegiado (SW/página) | Security | SEC-001, NFR-SEC-001 | AC-13 | Must | 1–2h (proposta) | TSK-016, TSK-025 |
| TSK-027 | Auditoria de permissões e CSP (menor privilégio) | Security | SEC-002/003/004 | AC-13 | Must | 1h (proposta) | TSK-005 |

### Epic E07 — QA & Entrega (F07)

| ID | Título | Tipo | FR/NFR | AC | Prioridade | Estimativa | Dependências |
| --- | --- | --- | --- | --- | --- | --- | --- |
| TSK-028 | Executar todos AC-01..17 com evidência no Opera | Testing | Todos FR | Todos AC | Must | 3–4h (proposta) | TSK-006,010,015,020,024,025 |
| TSK-029 | Teste de 10 ciclos consecutivos (confiabilidade) | Testing | NFR-REL-001 | — | Should | 1h (proposta) | TSK-028 |
| TSK-030 | Benchmark de desempenho OCR (NFR-PERF-001) | Testing | NFR-PERF-001 | AC-05 | Must | 1h (proposta) | TSK-013 |
| TSK-031 | Auditoria de segurança (inspeção estática + demonstração) | Security | SEC-001..005, NFR-SEC-001 | AC-13 | Must | 1–2h (proposta) | TSK-026, TSK-027 |
| TSK-032 | Empacotamento + documentação de instalação | Documentation | DoD | AC-01 | Must | 1–2h (proposta) | TSK-028 |

---

## 4. Dependências

### 4.1 Rede de dependências (predecessor → sucessor, tipo)

```
TSK-001 ──(FS)──→ TSK-002 ──(FS)──→ TSK-003 ──(FS, gate)──→ TSK-004
                                                          │
TSK-004 ──(FS)──→ TSK-005 ──(FS)──→ TSK-006
                                   │         │
TSK-006 ──(FS)──→ TSK-008 ──(FS)──→ TSK-009 ──(FS)──→ TSK-010
                                   │
DEC-03 (aberto) ──(gate)──→ TSK-011 ──(FS)──→ TSK-012 ──(FS)──→ TSK-014
                                   │                    │
TSK-011 ──(FS)──→ TSK-013        └──(FS)──→ TSK-015
                                   │
TSK-003, TSK-005 ──(FS)──→ TSK-016 ──(FS)──→ TSK-017
                                   │         │
TSK-016 ──(FS)──→ TSK-018 ──(FS)──→ TSK-019 (Should)
TSK-016 ──(FS)──→ TSK-020, TSK-021
                                   │
TSK-011, TSK-016 ──(FS)──→ TSK-022 ──(FS)──→ TSK-023, TSK-024
                                   │
TSK-016 ──(FS)──→ TSK-025 ──(FS)──→ TSK-026
TSK-005 ──(FS)──→ TSK-027
                                   │
TSK-028 ← (FS, multi) ← todos os itens Must de E02–E06
TSK-028 ──(FS)──→ TSK-029, TSK-030, TSK-031 ──(FS)──→ TSK-032
```

### 4.2 Registros de dependência críticos

| Predecessor | Sucessor | Tipo | Justificativa | Condição de liberação |
| --- | --- | --- | --- | --- |
| TSK-001/002/003 | TSK-004+ (todo o resto) | FS obrigatória | Gate PoC: sem validação das 3 hipóteses, não se inicia construção | Evidência de PoC aprovada (C1+C2) |
| DEC-03 | TSK-011 | FS obrigatória | Mecanismo OCR não definido | ADR ou registro de decisão após PoC 0.2 |
| DEC-04 | TSK-008 | FS obrigatória | Método de injeção do seletor não decidido | Validação de compatibilidade Opera em F01 |
| TSK-007 | TSK-015 | FS obrigatória | Sem conjunto de referência, não se homologa | Conjunto de ≥20 imagens documentado |
| NFR-PERF-002 meta (C3) | TSK-015 | FS obrigatória | Limite CER não aprovado | Aprovação do limite por eriks |

### 4.3 Ciclos e paralelismo

- **Nenhum ciclo detectado.**
- **Paralelo seguro após PoC:** TSK-011 (OCR) e TSK-016 (FreeLLMAPI) podem avançar em paralelo após TSK-004, pois não compartilham contrato.
- **Paralelo após TSK-008:** TSK-009 (captura) e TSK-011 (OCR) podem iniciar em paralelo.

---

## 5. Priorização e estimativas

### 5.1 Priorização (herdada do SRS §6, MoSCoW Proposto)

- **Must (caminho crítico):** FR-001..009, 010, 012..015; NFR-PERF-001/002; NFR-SEC-001; NFR-COMPAT-001; NFR-MAINT-001; TSK-001..016, 020..031, 032
- **Should:** FR-011 (TSK-019); NFR-REL-001 (TSK-029)
- **Segurança e integridade** (SEC-*, BR-001) não são descartáveis por MoSCoW — são obrigatórias independentemente da classificação.

### 5.2 Estimativas

| Método | Unidade | Premissas | Limite |
| --- | --- | --- | --- |
| Intervalo qualitativo (O–P) por tarefa, horas de desenvolvedor | h | Base: estimativa do plano técnico (EVD-08, **Inferida**) + complexidade estimada | **Não é compromisso nem predição.** Sem dados históricos no projeto. PoC do plano = 4–8h (EVD-08). Total estimado MVP ≈ **40–65h** (faixa, não compromisso). |

> **Capacidade (A17):** Não conhecida. Responsável único (eriks). Disponibilidade, manutenção e interrupções desconhecidas. **Registrar como desconhecido.** Sequência em Now/Next/Later; não prometer prazo.

### 5.3 Horizonte (rolling wave)

| Horizonte | Alcance | Detalhamento |
| --- | --- | --- |
| **Now** | PoC (TSK-001..003) + F01 (TSK-004..006) | Tarefas completas, AC claras, estimativas com faixa |
| **Next** | F02 (TSK-008..010) + F03 (TSK-011..015) | Tarefas delimitadas; dependem de DEC-03/04 |
| **Later** | F04–F07 (TSK-016..032) | Tarefas identificadas; refinar após Now/Next |

---

## 6. Roadmap

| ID / horizonte | Resultado / sucesso verificável | Escopo (Epic/TSK) | Dependências | Prioridade | Risco | Estado |
| --- | --- | --- | --- | --- | --- | --- |
| **Now** — PoC & Foundation | Hipóteses validadas; extensão carrega no Opera | E01 (TSK-001..007) | — | Must | RSK-01/02 (Alto) | Planejado |
| **Next** — Seleção & OCR | Usuário seleciona região → OCR JP funciona | E02 + E03 (TSK-008..015) | Now + DEC-03/04 | Must | RSK-01 (se não mitigado) | Planejado |
| **Later** — Tradução & UI | Fluxo completo seleciona→traduz→exibe | E04 + E05 (TSK-016..024) | Next | Must | RSK-03 (Médio) | Planejado |
| **Later** — Config & QA & Entrega | MVP homologado, empacotado, documentado | E06 + E07 (TSK-025..032) | All prev. | Must | NFR-REL-001 | Planejado |

> Sem datas absolutas (sem base de capacidade). Sequência por dependência. Prazo externo: não identificado.

---

## 7. Milestones

| ID | Nome | Entrada | Saída (observável) | AC de gate | Evidência |
| --- | --- | --- | --- | --- | --- |
| MLS-01 | PoC Aprovada | TSK-001..003 executados | 3 demonstrações: captura correta, OCR JP h+v, tradução via FreeLLMAPI | AC-03/04/05/06/09 (planejados→executados) | Screenshots + logs + transcrições |
| MLS-02 | Extensão Ativa | TSK-004..006 | Extensão instala e popup abre no Opera | AC-01/02 | Console limpo + captura tela |
| MLS-03 | Seleção & Captura Funcional | TSK-008..010 | Região selecionada → Blob correto → cancelamento limpo | AC-03/04/16 | Imagem recortada + log de coordenadas |
| MLS-04 | OCR Homologado | TSK-011..015 | OCR JP (h+v) no conjunto de ≥20 imgs, CER dentro da meta | AC-05/06/07 | Relatório CER + transcrições |
| MLS-05 | Tradução Funcional | TSK-016..021 | Texto → PT/EN via FreeLLMAPI; falhas tratadas | AC-09..14 | Saída traduzida + mensagens de erro |
| MLS-06 | Fluxo Completo | TSK-022..027 | Seleção→OCR→edição→tradução→cópia→config persistente | AC-08/15/17 | Demonstração guiada |
| MLS-07 | MVP Homologado | TSK-028..032 | Todos AC-01..17 + 10 ciclos + benchmark + auditoria | Todos AC + NFR-REL-001 | Relatório QA + evidências |

---

## 8. Qualidade, Risco e Releases

### 8.1 Estratégia de testes

| Nível | Quando | Alcance | Ferramenta (a definir em F03) |
| --- | --- | --- | --- |
| Unitário | Durante F03–F06 | Módulos isolados (OCR worker, FreeLLMAPIClient, storage) | Vitest/Jest (a decidir) |
| Integração | F04 | FreeLLMAPIClient + /models + falhas | Testes com mock + API real local |
| E2E (manual) | F07 | Fluxo completo no Opera | Roteiro QA01–QA17 (ACCEPTANCE_CRITERIA.md) |
| Desempenho | F07 | NFR-PERF-001 (OCR não bloqueia) | Cronômetro + Web Worker timing |
| Segurança | F06–F07 | SEC-001..005 | Inspeção estática + demonstração |

### 8.2 Definition of Ready (DoR — proporcional)

Uma task está Ready quando:
1. Objetivo, escopo in/out e AC são claros.
2. Dependências e pré-condições satisfeitas (ou registradas como bloqueio).
3. Requisitos/FR/BR referenciados.
4. Componentes/caminhos confirmados (ou marcados como "a confirmar na Fase 03").
5. Bloqueantes críticos ausentes.

### 8.3 Definition of Done (DoD — por task)

Uma task está Done quando:
1. Código implementado e funcional.
2. AC referenciados executados com evidência.
3. Testes pertinentes aprovados.
4. Sem regressão bloqueante em itens anteriores.
5. Documentação (quando aplicável) atualizada.
6. Pendências e limitações explícitas.

> Distinção: **"Implemented"** = código escrito. **"Validated"** = evidência de execução. Nenhuma task é Done sem validação.

### 8.4 Riscos de implementação (registro completo em RISK_REGISTER.md)

| Risco | Prob. | Impacto | Tratamento |
| --- | --- | --- | --- |
| RSK-01 (OCR vertical falha) | Alto | Alto | PoC 0.2 + BR-002; contingência: redefinir escopo para horizontal only (CR) |
| RSK-02 (CSP/localhost bloqueia) | Alto | Alto | SEC-004 + PoC 0.3; contingência: proxy local (viola CST-004? — CR necessário) |
| RSK-03 (cota FreeLLMAPI) | Médio | Médio | FR-015 trata; contingência: múltiplos provedores |
| RSK-04 (Opera MV3 compat) | Médio | Alto | Validação F01 (NFR-COMPAT-001); contingência: Chromium fallback |
| DEC-03/04 abertos | — | Médio | Spike + validação em F01 antes de F02/F03 |

### 8.5 Estratégia de release

- **Release única (MVP):** extensao empacotada para Opera (ZIP de não-empacotada → empacotada).
- **Versão:** semver local (ex.: 0.1.0-alpha, 0.1.0).
- **Critério de candidato:** MLS-07 (todos AC + NFR-REL-001).
- **Distribuição:** Opera Add-ons (se pública) ou arquivo local (uso pessoal). Decisão pendente.

---

## 9. Gerenciamento e continuidade

### 9.1 Fluxo de trabalho

```
Backlog → Ready → In Progress → In Review → In Validation → Done
                                    │
                                    └→ Blocked (condição + impedimento registrado)
```

- **WIP:** 1 (desenvolvedor único). WIP ≤ 2 se usar agente de IA em paralelo (coordenar contratos).
- **Revisão:** por task (In Review) + por milestone (gate).
- **Reabertura:** defeito em task Done abre bug (novo ID, sem reciclar).

### 9.2 Controle de mudanças

- Mudança em FR/BR/NFR → CR para Fase 02 (atualizar SRS, RTM, AC).
- Mudança em DEC-03/04 ou estrutura → CR para Fase 03 (arquitetura/ADR).
- Mudança em tarefa/bloqueio → registrar no log, preservar histórico.
- IDs nunca reciclados.

### 9.3 Acompanhamento

- **Log de desenvolvimento:** `docs/04-implementation/DEV_LOG.md` (a criar ao iniciar execução).
- **Métricas (sempre com denominador):** tarefas Done / total, AC executados / 17, lead time por task (a partir de datas reais), blocked time.
- **Revisão de plano:** a cada milestone ou CR relevante.

---

## 10. Gate A — Implementation Readiness

Avaliação em PLANNING_REVIEW.md. Resumo:

**Gate A: CONDITIONAL GO**

| Condição | Responsável | Encerramento |
| --- | --- | --- |
| C-P1: PoC 0.1–0.3 executada e aprovada (resolve RSK-01/02, HYP-01) | eriks | Evidência de PoC |
| C-P2: DEC-03 (OCR) e DEC-04 (injeção) decididas (Fase 03 ou registro) | eriks | ADR ou registro de decisão |
| C-P3: Meta NFR-PERF-002 (CER) aprovada | eriks | Registro do limite |
| C-P4: Fase 03 (arquitetura) produzida ou dispensada com justificativa | eriks | ADRs + contratos |

> **Gate B: não avaliado — sem implementação.** Nenhum código existe neste projeto.

---

## 11. Documentos do pacote Fase 04

| Arquivo | Finalidade |
| --- | --- |
| `DEVELOPMENT_PLAN.md` (este) | Índice e plano consolidado |
| `BACKLOG.md` | Backlog canônico com todas as TSK |
| `ROADMAP.md` | Roadmap por resultados (horizontes) |
| `MILESTONES.md` | Marcos verificáveis |
| `RISK_REGISTER.md` | Registro de riscos de implementação |
| `ESTIMATION.md` | Estimativas, capacidade e sequência |
| `PLANNING_REVIEW.md` | Gate A (30 critérios) + Gate B |
| `HANDOFF.md` | Handoff A → execução (Fase 05 preparatória) |
