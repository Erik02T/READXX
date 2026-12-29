# Manga Translator — Pacote de Requisitos (Fase 02)

Pacote de requisitos do incremento **MVP Manga Translator** (extensão Opera; OCR japonês local; tradução via FreeLLMAPI), reaproveitando o frontend do READXX. Estado global: **v0.1 Draft, sem baseline; gate = CONDITIONAL GO; aprovação formal = pendente.**

## Documentos

| Arquivo | Finalidade |
| --- | --- |
| [SRS.md](./SRS.md) | Fonte canônica de obrigações: contexto, catálogo (FR/NFR/BR/DR/IR/SEC/CST), **mapa de etapas até a conclusão (§5)**, modelos e priorização |
| [ACCEPTANCE_CRITERIA.md](./ACCEPTANCE_CRITERIA.md) | AC-01..17 mapeados a QA01–QA17, com método/ambiente/evidência e critérios de saída por fase |
| [REQUIREMENTS_TRACEABILITY.md](./REQUIREMENTS_TRACEABILITY.md) | RTM bidirecional: objetivo→requisito→BR→AC, cobertura inversa e colunas de entrega futura (Fase 03/04) |
| [SOURCES_AND_DECISIONS.md](./SOURCES_AND_DECISIONS.md) | Evidências (EVD-01..08), decisões (DEC-01..04), riscos (RSK-01..04) e hipóteses (HYP-01), com classe e limite |
| [VALIDATION_REPORT.md](./VALIDATION_REPORT.md) | Verificação da especificação + **gate RG01–RG20 (CONDITIONAL GO)** + execuções reais vs. planejadas |
| [HANDOFF.md](./HANDOFF.md) | Contrato Fase 02 → 03 (arquitetura): ASRs, fontes, condições, pendências |

## Ler primeiro

1. `SRS.md` §5 (mapa de etapas) — o artefato de "todas as etapas".
2. `VALIDATION_REPORT.md` (gate e condições C1–C3).
3. `SOURCES_AND_DECISIONS.md` (o que é Confirmado vs. Hipótese).

## Pontos que exigem decisão antes da Fase 03

- **C1** — PoC 0.2: homologar OCR japonês horizontal **e** vertical com imagens reais (RSK-01, BR-002).
- **C2** — PoC 0.3: validar contrato do FreeLLMAPI (HYP-01) e a comunicação Opera→`localhost` (inclui ajuste de CSP/`host_permissions`, DEC-04).
- **C3** — aprovar metas de qualidade NFR-PERF-001/002 (CER ≤ 15% está apenas proposto).

> Este pacote **especifica**; não executa PoC, não implementa, não altera produção. A aprovação formal dos requisitos permanece pendente de decisão do usuário.
