# HANDOFF — Fase 03 → Fase 04 (Manga Translator MVP)

| Metadado | Valor |
| --- | --- |
| Projeto / incremento | READXX_2.0 — Manga Translator MVP |
| Versão / escopo | v0.1 — Proposed |
| Estado preparado | **Condicionado** — requisitos em Draft, PoC não executada, ADRs não aprovados, mas arquitetura documentada com alternativas |
| Manifesto de documentos Fases 01/02/03 | Fase 01: Não existe (contexto = plano técnico EVD-08, Inferida) <br> Fase 02: `docs/02-requirements/` (v0.1 Draft, gate CONDITIONAL GO) <br> **Fase 03:** este pacote `docs/03-architecture/` (v0.1 Proposed) |
| Gate transportado | Fase 02: CONDITIONAL GO (C1: OCR vertical, C2: FreeLLMAPI, C3: metas NFR) |
| Condições transportadas | **C-P1:** Executar PoC 0.1–0.3 (TSK-001..003, MLS-01) <br> **C-P2:** DEC-03 (mecanismo OCR) e DEC-04 (injeção) decididas via PoC/Validação <br> **C-P3:** Meta NFR-PERF-002 (CER ≤ 15%) aprovada <br> **C-P4:** Fase 03 produzida (este handoff) |
| Fontes / versões | SRS v0.1, AC v0.1, RTM v0.1, SOURCES v0.1, VALIDATION v0.1; READXX master @ 938978e |

---

## Contrato de arquitetura

### Objetivos / FR/NFR/BR/ASR

- **Objetivos:** OBJ-p1..p6 (SRS §1.1)
- **FR:** FR-001..015 (SRS §3.1)
- **NFR:** NFR-PERF-001/002, NFR-REL-001, NFR-SEC-001, NFR-COMPAT-001, NFR-MAINT-001
- **BR:** BR-001..005
- **ASR:** ASR-01..006 (DRIVERS.md)

### Desenho selecionado / alternativas descartadas

| Decisão | Alternativa selecionada | Alternativas descartadas | ADR |
| --- | --- | --- | --- |
| Implantação | Extensão MV3 sem backend | Spring Boot backend, proxy, cloud | ADR-001 |
| OCR | Módulo plugável (escolher pós-PoC) | Tesseract.js (candidato), PaddleOCR.js (candidato), OCR READXX (descartado) | ADR-002, ADR-006 |
| Injeção | Content script declarado + Shadow DOM | `scripting` permission (em avaliação), nenhum seletor (descartado) | ADR-003 |
| CSP | `connect-src http://localhost:3001` + `host_permissions` | Manter `api.readxx.app` (quebra FR-009), `connect-src *` (risco) | ADR-004 |
| Armazenamento | `chrome.storage.local` | `chrome.storage.sync` (custo), IndexedDB (over-engine) | ADR-005 |

### Stack

- Runtime: Opera (Chromium 129+), MV3
- Frontend: React 18, TypeScript 5+, Vite 6, vite-plugin-web-extension
- OCR: WASM (Tesseract.js ou PaddleOCR.js, via PoC)
- Tradução: FreeLLMAPI (`localhost:3001/v1`) — proveedor do usuário
- Armazenamento: chrome.storage.local

### Componentes / Módulos

| ID | Nome | Arquivo | Estado |
| --- | --- | --- | --- |
| CMPN-01 | Shell Core | `src/` (manifest, popup, content.ts) | Proposto |
| CMPN-02 | Selection Overlay | `src/features/selection/` | Proposto |
| CMPN-03 | Capture & Crop | `src/features/capture/` | Proposto |
| CMPN-04 | Motor OCR | `src/features/ocr/` | Proposto |
| CMPN-05 | FreeLLMAPI Client | `src/features/translation/` | Proposto |
| CMPN-06 | Results UI | `src/features/results/` | Proposto |
| CMPN-07 | Config & Security | `src/features/config/` | Proposto |

### Domínio / Dados

- **DR-001:** Config (endpoint, chave, modelo, idioma) → `chrome.storage.local`; chave sensível.
- **DR-002:** Blob de captura (efêmero) → não persiste.

### APIs / Integrações

- **IR-001:** FreeLLMAPI OpenAI-compatible (`localhost:3001/v1`) — **hipótese HYP-01, a validar em PoC 0.3**.
- **IR-002:** Chrome runtime messaging (Content ↔ SW ↔ Popup).
- **IR-003:** chrome.storage.local (persistência).

### Controles / Ameaças

- **THR-01:** Chave API exposta → controle: SW apenas (SEC-001).
- **THR-04:** Permissões excessivas → controle: `activeTab`, `storage`, `unlimitedStorage`, `alarms`, `sidePanel`; sem `all_urls`, sem `scripting` (SEC-002).

### Infraestrutura / Custos

- **Ambientes:** dev (não-empacotado) e prod (empacotado).
- **Custos:** R$ 0 (CST-002).
- **Limites:** Bundle < 8MB; Web Worker memória < 4GB; API timeout 30s.

### Desempenho / Confiabilidade / Observabilidade

- **NFR-PERF-001:** OCR em Web Worker (máximo 2s por imagem?).
- **NFR-PERF-002:** CER ≤ 15% (C3 proposto, não aprovado).
- **NFR-REL-001:** 10 ciclos consecutivos sem falha (MLS-07).
- **Logs:** Console apenas; sanitizados (sem chave/imagem); retenção nula.

### ADRs / Diagramas

- **ADR:** `adr/ADR-001.md`, `adr/ADR-002.md`, `adr/ADR-003.md`, `adr/ADR-004.md`, `adr/ADR-005.md`, `adr/ADR-006.md`
- **Diagramas:** `diagrams/system-context.mmd`, `diagrams/modules.mmd`, `diagrams/sequence.mmd`, `diagrams/state-machine.mmd`

### Riscos / Dívida

- **RSK-01:** OCR vertical — PoC 0.2 decide (C1).
- **RSK-02:** CSP localhost bloqueado — PoC 0.3 decide (C2).
- **RSK-03:** Cota FreeLLMAPI — AC-12 trata falha.
- **TD-01:** Bundle OCR pesado — otimizar se necessário.
- **TD-02:** i18n da UI fora do MVP — justificado (lacuna registrada).

---

## Verificação e planejamento posterior

### Matriz de rastreabilidade (RTM)

| FR | CMPN | Método | Evidência |
| --- | --- | --- | --- |
| FR-001 | CMPN-01 | AC-01/02 | Console limpo, popup visível |
| FR-003 | CMPN-02, M03 | AC-03/04 | Coordenadas logadas |
| FR-005 | CMPN-04 | AC-05 | Transcrição vs referência |
| FR-009 | CMPN-05 | AC-09 | Output traduzido |
| SEC-001 | CMPN-07 | AC-13 | Inspeção chave ausente no content script |

### Fitness functions

- **FF-01:** Extensão instala sem erros no console.
- **FF-02:** OCR não bloqueia UI (Web Worker).
- **FF-03:** CER ≤ 15% no conjunto de 20 imagens.

### Ordem técnica (por dependências)

1. **M01** (shell) — fundamentação: manifest, build
2. **M07** (config) — apoia demais
3. **M02 + M03** (seleção + captura) — TSK-008, TSK-009, TSK-010
4. **M04** (OCR) — TSK-011, TSK-012, TSK-013, TSK-014, TSK-015
5. **M05** (tradução) — TSK-016, TSK-017, TSK-018, TSK-020, TSK-021
6. **M06** (resultados) — TSK-022, TSK-023, TSK-024
7. **M07** (segurança) — TSK-025, TSK-026, TSK-027

---

## Prontidão e autorização

### Arquivos de evidência

| Localizador | Tipo | Status |
| --- | --- | --- |
| `docs/02-requirements/SRS.md` | Requisito | Draft |
| `docs/02-requirements/ACCEPTANCE_CRITERIA.md` | AC | Draft |
| `docs/03-architecture/ARCHITECTURE.md` | SAD | Proposed |
| `docs/03-architecture/DRIVERS.md` | Drivers | Proposed |
| `docs/03-architecture/COMPONENTS.md` | Componentes | Proposed |
| `docs/03-architecture/APIS.md` | Contratos | Proposed |
| `docs/03-architecture/SECURITY.md` | Segurança | Proposed |
| `docs/03-architecture/TRACEABILITY.md` | Rastreabilidade | Proposed |
| `docs/03-architecture/adr/*.md` | ADRs | Proposed |
| `docs/04-implementation/DEVELOPMENT_PLAN.md` | Plano | Draft |
| `docs/04-implementation/HANDOFF.md` | Handoff | Draft |

### Gate de prontidão (30 critérios)

Ver `ARCHITECTURE_REVIEW.md` para avaliação detalhada. **Status esperado:** CONDITIONAL GO com condições:

| Condição | Responsável | Encerramento |
| --- | --- | --- |
| C-P3: Meta CER ≤ 15% aprovada | eriks | Registro de limite |
| (C-P1 e C-P2 já existentes da Fase 02) | | |

### Próximas ações autorizadas

1. Revisar e aprovar esta arquitetura → **eriks** (autorização separada)
2. Autorizar execução de PoC 0.1–0.3 (TSK-001..003, MLS-01) → **eriks**
3. Após PoC aprovada: iniciar TSK-004..006 (E01 remainder)
4. Após TSK-006 (validação Opera): iniciar TSK-008 (DEC-04 decidido)
5. Após PoC 0.2 (DEC-03 decidido): iniciar M04 (TSK-011+)

### Aprovação

Este handoff **não autoriza** execução, build ou deploy. Ele transfere a arquitetura documentada da Fase 03 para a Fase 04.

---

**Assinatura:** eriks (2026-12-28)