# Architecture Drivers — Manga Translator MVP

| Metadado | Valor |
| --- | --- |
| Projeto / incremento | READXX_2.0 — Manga Translator MVP |
| Versão / status | v0.1 — Proposed |
| Responsável / atualização | eriks / 2026-12-28 |
| Fonte canônica | `docs/requirements/SRS.md` §3 (catálogo), §3.2 (NFR), §8 (riscos/decisões); `HANDOFF.md` Fase 02→03 (ASRs) |
| Requisitos relacionados | ASR: NFR-PERF-001/002, NFR-COMPAT-001, NFR-MAINT-001, NFR-SEC-001, SEC-004, IR-001 |
| Evidências | EVD-01..08; HYP-01 (hipótese) |
| Pendências | DEC-03, DEC-04, metas NFR-PERF (C3), IR-001 (PoC 0.3) — ver ARCHITECTURE_REVIEW |

| ASR | Requisito / origem | Razão e impacto | Prioridade / atributo | Restrições | QAS / medida | Avaliação | ARK |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **ASR-01** | NFR-PERF-001 (SRS §3.2); FR-005 | OCR carregado sob demanda e executado em Web Worker para não bloquear a UI; decisão do mecanismo (DEC-03) depende disso | Must — Eficiência | Browser (Opera, MV3); modelo JP deve ser empacotado localmente (CST-004) | QAS-01 — OCR sob demanda não bloqueia a UI; resposta < 2s (proposta, C3) | Benchmark (F07) + PoC 0.2 (viabilidade) | ARK-01 |
| **ASR-02** | NFR-PERF-002 (SRS §3.2); FR-006; BR-002 | Adequação funcional do OCR (CER ≤ 15% **proposto**) sobre conjunto de ≥20 imagens, 4 categorias, incluindo texto vertical | Must — Adequação funcional | Conjunto de homologação definido em F00 (TSK-007); BR-002 exige demonstração, não documentação | QAS-02 — CER ≤ 15% no conjunto; vertical reconhecido | Análise CER/WER (F03/TSK-015) | ARK-02 |
| **ASR-03** | NFR-COMPAT-001 (SRS §3.2); FR-002/003; DEC-04 | Método de injeção do seletor precisa ser suportado pelo Opera; manifest atual **sem** permissão `scripting` (EVD-01) | Must — Compatibilidade | MV3; somente APIs confirmadas no Opera (RSK-04) | QAS-03 — content script declarado injeta overlay sem erro; seleção funciona | Validação F01 (TSK-006) | ARK-03 |
| **ASR-04** | NFR-MAINT-001 (SRS §3.2); FR-005/009 | OCR e tradução em módulos independentes/substituíveis; contratos de interface estáveis | Must — Manutenibilidade | Sem backend; TS + Vite; módulos M04/M05 isolados | QAS-04 — substituir `OcrEngine`/`FreeLLMAPIClient` sem tocar na UI | Análise de arquitetura (Fase 03) + teste unitário | — |
| **ASR-05** | NFR-SEC-001, SEC-001/004 (SRS §3.6); FR-009/014 | Chave acessível **somente** no contexto privilegiado; CSP `connect-src` ajustado para `http://localhost:3001` (hoje em `api.readxx.app`) | Must — Segurança | CST-005 (chave só privilegiada); sem `all_urls` (SEC-002); logs sem credencial (SEC-005) | QAS-05 — chave ausente do content script; chamada a `localhost` permitida | Inspeção estática + demonstração (AC-13) | ARK-04 |
| **ASR-06** | IR-001 (SRS §3.5); FR-009/014; BR-003; HYP-01 | Contrato do FreeLLMAPI (OpenAI-compatible, `localhost:3001/v1`, `/models`, chat-completions) é **hipótese não verificada** e define o desenho do `FreeLLMAPIClient` | Must — Integração | Endpoint local; chave unificada; sem backend intermediário no desenho (CST-002) | QAS-06 — `POST /chat/completions` + `GET /models` funcionam no Opera | PoC 0.3 (validação do contrato) | ARK-05 |

> **Nota de integridade:** nenhuma QAS acima está aprovada. QAS-01/02 têm limite **proposto** (C3); QAS-06 depende de HYP-01 validada (C2). Estes itens condicionam decisões dependentes (DEC-03, DEC-04, escolha de mecanismo OCR) — sem PoC aprovada, **nenhuma** dessas escolhas é finalizada por este pacote.
