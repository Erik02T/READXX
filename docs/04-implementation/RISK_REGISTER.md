# Registro de Riscos — Manga Translator MVP

| Metadado | Valor |
| --- | --- |
| Versão / status | v0.1 — Draft |
| Data | 2026-12-28 |
| Fonte canônica | SRS §8; SOURCES_AND_DECISIONS.md; DEVELOPMENT_PLAN.md |

---

| IRK | Origem / categoria / descrição | Prob. / Impacto / Base | Tarefas afetadas | Tratamento | Contingência / gatilho | Responsável / autoridade | Estado / evidência |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **RSK-01** | Técnico — OCR japonês vertical não funciona no navegador | Alto / Alto (plano + BR-002 exige demonstração) | TSK-002, TSK-012, TSK-015 | **Mitigar:** PoC 0.2 valida antes de investimento; BR-002 (não aprovar por documentação) | **Gatilho:** PoC 0.2 falha → CR para reduzir escopo (horizontal only) ou mudar mecanismo; **Contingência:** redefinir FR-006 como Should | eriks / autoridade de escopo | **Mitigado (sintético):** PoC 0.2 CER V=0% com `jpn_vert`+PSM5; residual em manga real até TSK-015 |
| **RSK-02** | Técnico/Integração — Bloqueio Opera→localhost (CSP/origin/SEC-004) | Alto / Alto (EVD-01 confirma CSP atual em api.readxx.app) | TSK-003, TSK-005, TSK-016 | **Mitigar:** PoC 0.3 valida; TSK-005 ajusta manifest + host_permissions | **Gatilho:** PoC 0.3 falha mesmo com ajuste → investigar proxy local (viola CST-004? CR necessário) ou outro mecanismo; **Contingência:** rodar FreeLLMAPI com CORS permissivo (risco de segurança) | eriks / autoridade de infra | Aberto — pendente PoC |
| **RSK-03** | Externo — Cota/indisponibilidade do provedor gratuito de LLM | Médio / Médio (natureza do provedor gratuito) | TSK-019, TSK-020 | **Mitigar:** FR-015 trata falha; múltiplos endpoints configuráveis | **Gatilho:** API indisponível em uso regular → mensagem clara + possibilidade de configurar outro endpoint | eriks / sem controle | Aberto — aceito (não crítico; degradado, não bloqueante) |
| **RSK-04** | Compatibilidade — Opera não suporta APIs MV3 usadas | Médio / Alto (NFR-COMPAT-001; EVD-01 confirma OPERA pode diferir) | TSK-006, TSK-008, TSK-005 | **Mitigar:** Validação em F01 (TSK-006); usar somente APIs confirmadas no Opera | **Gatilho:** API ausente → alternativa ou Chromium; **Contingência:** feature detect | eriks / authority técnica | Aberto — pendente F01 |
| **RSK-05** (novo) | Decisão — DEC-03 (mecanismo OCR) e DEC-04 (injeção) abertas | Médio / Médio (bloqueia TSK-008 e TSK-011) | TSK-008, TSK-011 | **Mitigar:** PoC 0.2 decide DEC-03; F01 decide DEC-04 | **Gatilho:** Decisão não tomada antes do início da TSK dependente → task fica Blocked | eriks / authority técnica | Aberto — pendente PoC/F01 |
| **RSK-06** (novo) | Capacidade — Desenvolvedor único; sem base de estimativa | Médio / Médio (sem predição de prazo) | Todas | **Mitigar:** Estimativas em faixa, não compromisso; rolling wave (Now detalhado, Later amplo) | **Gatilho:** Atraso em Now → replanear Next/Later | eriks | Registrado — não mitigável neste escopo |

---

## Riscos de segurança (sub-referência de SEC)

| Risco | Mitigação | Evidência de verificação |
| --- | --- | --- |
| Chave exposta em content script (SEC-001) | TSK-026 restringe ao SW/página | Inspeção estática + demonstração (AC-13) |
| Log contém credencial/texto (SEC-005) | TSK-020/026: sanitização de logs | Auditoria TSK-031 |
| CSP não ajustado → chamada bloqueada (SEC-004) | TSK-005 | TSK-006 (extensão carrega) |
| Permissão `all_urls` (SEC-002) | TSK-027: auditoria de permissões | Inspeção do manifest |
