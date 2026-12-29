# ARCHITECTURE — Software Architecture Document (SAD)

| Metadado | Valor |
| --- | --- |
| Projeto / incremento | READXX_2.0 — Manga Translator MVP (extensão Opera; OCR japonês local; tradução via FreeLLMAPI) |
| Versão / status | v0.1 — **Proposed** (arquitetura não aprovada; separada de aprovação/autorização de execução) |
| Responsável / atualização | eriks / 2026-12-28 |
| Objetivo | Definir a arquitetura do incremento MVP: estrutura de módulos, fronteiras, contratos, segurança, infraestrutura e atributos — resolvida a condição **C-P4** da Fase 04 (PLN-01) sem inventar aprovação |
| Fonte canônica | Este pacote `docs/03-architecture/`; requisitos em `docs/requirements/` (v0.1 Draft, gate CONDITIONAL GO) |
| Requisitos relacionados | FR-001..015; NFR-PERF-001/002, NFR-REL-001, NFR-SEC-001, NFR-COMPAT-001, NFR-MAINT-001; BR-001..005; DR-001/002; IR-001..003; SEC-001..005; CST-001..005; AC-01..17 |
| Evidências | EVD-01..08 (leitura de `Erik02T/READXX` master @ 938978e + plano técnico EVD-08 Inferida); FreeLLMAPI = **Hipótese** (HYP-01, não verificada) |
| Pendências | DEC-03 (PoC 0.2), HYP-01/IR-001 (PoC 0.3), DEC-04 (F01), metas NFR (C3) — ver §6.4 e ARCHITECTURE_REVIEW |
| Histórico | v0.1 criação (encerra C-P4 da Fase 04); base: HANDOFF Fase 02→03 |

---

## 1. Contexto, limites e evidências

- **Problema/objetivo:** seleção de região em página de mangá → OCR japonês local → edição → tradução via FreeLLMAPI local → exibição/cópia, sem enviar imagem a terceiros, custo de infraestrutura R$ 0 (OBJ-p1..p6, RTM Fase 02).
- **Escopo IN:** FR-001..015 + reutilização do frontend READXX (React/TS/Vite/MV3/popup/Shadow DOM/mensagens).
- **Escopo OUT:** SRS §1.3 (detecção automática, página inteira, substituição na imagem, histórico, nuvem, usuários, backend próprio, OCR de vídeo, cache de tradução).
- **Modos:** B (Brownfield — base READXX lida em raw, branch master @ 938978e) + D (Feature). READXX_2.0 ainda **sem código** — o AS-IS é documentado/inspecionado somente (leitura), não executado.
- **Fato / Inferido / Hipótese:**
  - **Confirmado (EVD-01..06):** manifest MV3 (CSP `connect-src` em `api.readxx.app`, sem permissão `scripting`), React 18/TS/Vite sem dependência de OCR, OCR do backend Java não reconhece, `ApiClient.ts` força HTTPS, LICENSE MIT.
  - **Inferido (EVD-08):** escopo F01–F15, DoD, matriz QA01–17 (plano do usuário, não validado).
  - **Hipótese (EVD-07):** FreeLLMAPI OpenAI-compatible em `http://localhost:3001/v1` com `/models` (HYP-01) — **não verificada de forma independente**.
- **Alcance não inspecionado:** comportamento específico da versão do Opera instalada; contrato real do FreeLLMAPI; backend Spring Boot READXX (fora de escopo); conjuntos de imagem de homologação.

## 2. Drivers, alternativas e decisão

- **ASRs/QAS:** ver `DRIVERS.md` (ASRs transportados da Fase 02; QAS-01..06).
- **Alternativas por eixo:** ver `ALTERNATIVES.md` (implantação, mecanismo OCR, injeção, persistência, fronteira privilegiada) — incluindo "manter atual" e descartes fundamentados.
- **Arquitetura selecionada (resumo):**

  | Eixo | Escolha | ADR |
  | --- | --- | --- |
  | Implantação | Extensão Opera MV3 única; zero infraestrutura; sem backend/servidor/proxy no desenho | ADR-001 |
  | Estrutura interna | 7 módulos M01..M07 com interfaces plugáveis (`OcrEngine`, `FreeLLMAPIClient`) | ADR-002, ADR-006 |
  | Comunicação | `chrome.runtime` messaging entre content↔SW↔popup; Web Worker para OCR; `fetch` apenas no SW | ADR-004, ADR-006 |
  | Persistência | `chrome.storage.local` (config); dados de fluxo efêmeros em memória | ADR-005 |
  | Injeção | Content script **declarado** (isolado, Shadow DOM) — sem permissão `scripting`; validação em F01 | ADR-003 |
  | Fronteira privilegiada | Chave/API só no contexto privilegiado (SW); CSP `connect-src http://localhost:3001` + `host_permissions` | ADR-004 |

- **Stack/versões:** `TECHNOLOGY.md` (baseline do READXX; OCR e modelo de linguagem são dependências a instalar em F00 com versão/licença a fixar na hora).
- **ADRs:** `adr/ADR-001..006`. Aprovação formal **separada** deste documento (eriks).

## 3. Vistas e responsabilidades

Diagramas (fontes em `diagrams/`, declarados por DIA):

- **DIA-01** `diagrams/system-context.mmd` — C4 Contexto: usuário, Opera, página de mangá, FreeLLMAPI local, provedor de LLM.
- **DIA-02** `diagrams/modules.mmd` — módulos M01..M07, fronteiras (página / isolado / privilegiado) e dependências.
- **DIA-03** `diagrams/sequence.mmd` — sequência do fluxo principal (seleção → captura → OCR → edição → tradução → exibição).
- **DIA-04** `diagrams/state-machine.mmd` — máquina de estados de SRS §4.1 (fonte canônica; o diagrama é a representação gráfica).

**Transição AS-IS → TO-BE:** frontend READXX é copiado/adaptado (TSK-004); backend Java descartado (DEC-02); `ApiClient.ts` (READXX) **substituído** por `FreeLLMAPIClient` (M05); OCR Java **não reaproveitado** (EVD-03); M02..M06 novos; M01/M07 adaptação da base (manifest/CSP/storage/segurança).

Resumo dos módulos (especificação completa em `COMPONENTS.md`):

| ID | Módulo | Responsabilidade essencial | Requisitos principais |
| --- | --- | --- | --- |
| M01 | Shell & núcleo | Manifest MV3, service worker, popup React, build Vite, orquestração | FR-001, IR-002, CST-001, SEC-002 |
| M02 | Seleção de região | Overlay retangular (Shadow DOM), coordenadas com zoom, confirmar/cancelar | FR-002/003, NFR-COMPAT-001 |
| M03 | Captura & recorte | `captureVisibleTab`, recorte para Blob, validação vazia/zoom | FR-004, AC-04/16 |
| M04 | Motor OCR | `OcrEngine` plugável em Web Worker; JP horizontal/vertical; normalização | FR-005/006, NFR-PERF-001, BR-002 |
| M05 | Tradução FreeLLMAPI | `FreeLLMAPIClient` (contexto privilegiado), `/models`, prompts, falhas | FR-009/010/011/014/015, IR-001, BR-001/003/005, SEC-001/005 |
| M06 | UI de resultados | Painel flutuante: original editável, tradução, cópia, estados | FR-007/008/012/013 |
| M07 | Config & segurança | `chrome.storage.local` (config), proteção de credencial, auditoria permissões/CSP | DR-001, IR-003, SEC-001..005, NFR-SEC-001 |

## 4. Domínio, dados, contratos e apresentação

- **Regras de negócio (localização):** BR-001 → fronteira M05 (só texto sai; nunca imagem); BR-002 → gate F03/PoC (critério de homologação, não código); BR-003 → M05 (`/models`); BR-004 → TSK-004 (estratégia de repositório); BR-005 → M05 (prompt parametrizado). Invariante de domínio: estado do fluxo conforme SRS §4.1 (DIA-04) — cancelamento sempre retorna a IDLE.
- **Dados:** sem banco (CST-002). Entidades: `Config` (DR-001: endpoint, chave, modelo, idioma, preferências OCR — persistente, chave = **sensível**), `OcrResult`/`TranslationResult`/Blob de captura (DR-002: efêmeros, vida = sessão). Modelagem completa em `COMPONENTS.md §Dados`.
- **Contratos:** INT-01 `FreeLLMAPIClient`/FreeLLMAPI (**hipótese** — a validar em PoC 0.3); INT-02 mensagens runtime (base `shared/messages.ts` READXX + novos tipos de fluxo); INT-03 `OcrEngine` (interface plugável). Detalhes em `COMPONENTS.md §Interfaces`.
- **Apresentação:** popup React (M01) + overlay Shadow DOM na página (M02/M06); estado local por módulo + estado de fluxo central (máquina de estados); formulários de config (M07); **i18n da UI fora do MVP** (TD-02); **acessibilidade não especificada** no incremento (registro de lacuna justificado em AC §cobertura — não se declara conformidade).

## 5. Atributos transversais

- **Segurança/privacidade:** fronteiras página/isolado/privilegiado; chave só no SW; CSP restrita a `http://localhost:3001`; ameaças THR-01..05 → controles em `SECURITY.md`. Imagem nunca sai do navegador (BR-001, OBJ-p2) — verificado em F03 por ausência de rede no worker (check estático).
- **Infraestrutura/custos:** ambientes dev (extensão não-empacotada) e prod (empacotada), ambos locais; FreeLLMAPI = `localhost:3001` (fornecido pelo usuário). Custo R$ 0 (CST-002); limites: tamanho do bundle (WASM + modelo OCR) e cota do provedor gratuito (RSK-03). Detalhes em `INFRA_AND_OPERATIONAL.md`.
- **Desempenho:** OCR sob demanda em Web Worker (isola a UI); limites quantitativos **propostos, não aprovados** (C3) — QAS-01/02.
- **Falhas/recuperação:** tabela de falhas em `INFRA_AND_OPERATIONAL.md` (API down, chave inválida, modelo ausente, OCR sem inicializar, cancelamento mid-operação) → AC-12..14/16.
- **Observabilidade:** logs sanitizados (sem chave/texto — SEC-005), timing por etapa para NFR-PERF-001; nenhum coletor central (R$ 0).
- **Testabilidade/fitness:** interfaces `OcrEngine`/`FreeLLMAPIClient` permitem testes unitários isolados; FIT-01..03 em `ARCHITECTURE_REVIEW.md` (conformidade de contrato, isolamento de rede do worker, CER no conjunto de homologação).

## 6. Evolução, rastreabilidade e prontidão

- **Evolução:** substituição de mecanismo OCR (DEC-03) e de provider (RSK-03) é suportada pelas interfaces plugáveis; gatilhos de revisão dos ADRs em `adr/` (cada ADR §Revisão). Reversibilidade: ADR-003 (injeção) e ADR-004 (CSP) têm contingência documentada; ADR-001 (zero infra) é irreversível dentro do CST-002 (reverter exige CR).
- **Riscos/dívida:** `ARCHITECTURE_RISK_REGISTER.md` (ARK-01..05; TD-01..02).
- **Rastreabilidade:** `TRACEABILITY.md` (requisito → ASR → ADR/CMPN → contrato → AC, nos dois sentidos; preenche as colunas "a definir na Fase 03" da RTM da Fase 02).
- **Gate:** `ARCHITECTURE_REVIEW.md` (30 critérios + `readiness-input.json` + execução do script). Resultado: **CONDITIONAL GO** (ver condições lá).
- **Handoff:** `HANDOFF.md` (contrato 1.0 Fase 03 → 04; atualiza a condição **C-P4** da Fase 04 — a atualização de status em `docs/04-implementation/` é ação proposta, não executada por este pacote).
- **Autorização:** este pacote **não autoriza** PoC, implementação, push/deploy ou alteração de produção. Ações autorizadas = as de planejamento/documentação declaradas no handoff da Fase 04 (§Próximos atos autorizados, item 3).
