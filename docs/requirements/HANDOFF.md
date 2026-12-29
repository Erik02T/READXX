# Handoff — Requisitos → Arquitetura (Manga Translator, MVP)

| Metadado | Valor |
| --- | --- |
| Projeto / incremento | Manga Translator — MVP (reutilização READXX) |
| Destinatária | `software-architecture-design` (Fase 03). **Não inicia automaticamente.** |
| Versão / status | v0.1 — **condicionada** (gate CONDITIONAL GO) |
| Data | 2026-12-28 |
| Estado da transferência | **Condicionada** — mínimos de especificação atendidos; 3 condições não bloqueantes (C1–C3, §Abaixo) pendem antes das Fases 02–04. |

## Contrato 1.0

- **Modo:** B (Brownfield) + D (Feature).
- **Discovery de origem:** não há pacote formal da Fase 01; base = plano técnico colado pelo usuário (EVD-08) + leitura do READXX (EVD-01..06). Registrar como limite (RG03).
- **Contexto / fronteiras / in-out:** SRS §1.2/§1.3/§2. Reutilização = frontend READXX (React/TS/Vite/MV3/popup/ShadowDOM/mensagens); **fora**: backend Spring Boot, PostgreSQL, Redis, JWT/sync, flashcards, histórico de leitura.
- **Atores e permissões:** único ator (usuário/operador local). Matriz de acesso: SEC-001..005 (SRS §3.6). Chave: só contexto privilegiado lê; página injetada: negado.
- **Índice de IDs (canônicos, SRS §3):** FR-001..015; NFR-PERF-001/002, NFR-REL-001, NFR-SEC-001, NFR-COMPAT-001, NFR-MAINT-001; BR-001..005; DR-001/002; IR-001..003; SEC-001..005; CST-001..005.
- **Modelos conceituais:** máquina de estados (SRS §4.1), UC-01/US-01 (visões dos FR).
- **Contratos legítimos existentes (restrições):** MV3; CSP `connect-src` atual em `api.readxx.app` (EVD-01) → **exige ajuste para `http://localhost:3001`** (SEC-004); sem `scripting` no manifest atual (EVD-01) → ver DEC-04; MIT (EVD-06) → preservar aviso.
- **AC / métodos / ambientes:** ACCEPTANCE_CRITERIA.md; ambiente = Opera real + conjuntos de imagem + FreeLLMAPI local. Separado: **planejado** (nada executado) vs. realizado (0).
- **Riscos / hipóteses / decisões:** RSK-01..04, HYP-01, DEC-01..04 (SRS §8; SOURCES_AND_DECISIONS).
- **Pendências / contradições:** C1 (OCR vertical), C2 (contrato FreeLLMAPI + localhost/CSP), C3 (metas NFR). Sem contradição essencial (RSK/DEC-04 abertos).
- **RTM e fonte única por ID:** REQUIREMENTS_TRACEABILITY.md; IDs canônicos em SRS §3.
- **Baseline:** **inexistente** (pacote Draft; sem BL aprovada).
- **Quality Gate:** RG01–RG20, **CONDITIONAL GO**, 3 condições (VALIDATION_REPORT.md).
- **Aprovação formal:** **PENDENTE** (nada aprovado; não confundir gate técnico com aprovação).
- **Próximas ações já autorizadas:** produzir/levar o pacote de requisitos até a decisão de arquitetura — **exceto** executar PoC, implementar, ou alterar produção (não autorizado por este handoff).
- **Ações apenas propostas (decisão necessária):** executar PoC 0.1–0.3; aprovar metas NFR; escolher injeção do seletor (DEC-04); definir mecanismo OCR (DEC-03).

## Architecturally Significant Requirements (ASRs)

| ASR | Influência provável nas alternativas | Condição / limite (aprovado ou pendente) | Fonte / justificativa | Decisão necessária / risco |
| --- | --- | --- | --- | --- |
| **NFR-PERF-001** (OCR em Web Worker, sob demanda) | Escolha do mecanismo (Tesseract.js vs. PaddleOCR.js) e empacotamento do modelo | **Limite pendente** (meta a aprovar, C3) | SRS §3.2; RSK-01 | DEC-03; escolher mecanismo na F03 após PoC 0.2 |
| **NFR-PERF-002** (CER ≤ 15%) | Viabilidade de homologar OCR vertical | **Proposto, não aprovado** | Plano §9; BR-002 | Aprovar meta + conjunto de 20 imagens (F00) |
| **NFR-COMPAT-001** (só APIs MV3 suportadas pelo Opera) | Injeção do seletor (`scripting` vs. content script) | Pendente (validação F01) | EVD-01; DEC-04 | DEC-04; confirmar no Opera real |
| **NFR-MAINT-001** (OCR e tradução isolados/substituíveis) | Fronteira de módulos M04/M05 e interfaces | Diretriz qualitativa confirmada | SRS §3.2 | Definir contratos de interface na F03 |
| **NFR-SEC-001 / SEC-004** (chave só privilegiada; CSP localhost) | Onde a chamada da API ocorre (SW/página privilegiada) e a CSP | Confirmado como política | EVD-01; SRS §3.6 | Ajustar CSP + `host_permissions` (C2/DEC-04) |
| **IR-001** (contrato FreeLLMAPI) | Cliente de tradução (`FreeLLMAPIClient`) | **Hipótese não verificada** (HYP-01) | EVD-07; RSK-02 | Validar em PoC 0.3 antes de projetar o cliente |

## Documentos canônicos

| Tema / IDs | Caminho / âncora | Versão | Estado |
| --- | --- | --- | --- |
| Catálogo completo, mapa de etapas (§5), modelos, priorização | `docs/02-requirements/SRS.md#3` `#5` `#4` `#6` | v0.1 | Draft |
| Critérios de aceite + matriz QA01–17 | `docs/02-requirements/ACCEPTANCE_CRITERIA.md` | v0.1 | Draft |
| RTM bidirecional | `docs/02-requirements/REQUIREMENTS_TRACEABILITY.md` | v0.1 | Draft |
| Evidências / decisões / riscos / hipóteses | `docs/02-requirements/SOURCES_AND_DECISIONS.md` | v0.1 | Draft |
| Validação + gate RG01–20 | `docs/02-requirements/VALIDATION_REPORT.md` | v0.1 | Draft |
| Handoff | `docs/02-requirements/HANDOFF.md` | v0.1 | Draft |

> **Nota para a Fase 03:** o gate é técnico e **não autoriza** a iniciar a arquitetura por si só nem executa a PoC. Antes de comparar alternativas de OCR/compatibilidade (ASRs com limite pendente), as condições C1/C2/C3 precisam de evidência. Em caso de NO-GO futuro, conservar este contrato bloqueado e listar a resolução.
