# Roadmap por resultados — Manga Translator MVP

| Metadado | Valor |
| --- | --- |
| Versão / status | v0.1 — Draft |
| Data | 2026-12-28 |
| Fonte canônica | SRS §3 (IDs), BACKLOG.md (TSK), MILESTONES.md |

---

| ID / horizonte | Objetivo / resultado / sucesso verificável | Escopo (Epic/TSK) | Dependências | Prioridade / razão | Risco | Estado / evidência |
| --- | --- | --- | --- | --- | --- | --- |
| **Now** — PoC & Foundation | Hipóteses validadas (OCR JP h+v, FreeLLMAPI, captura); extensão carrega no Opera | E01: TSK-001..007 | — | Must / caminho crítico; sem PoC, nada avança | RSK-01/02 (Alto) | Planejado — sem evidência |
| **Next** — Seleção & OCR | Usuário seleciona região → OCR JP local funciona (h+v) | E02 + E03: TSK-008..015 | Now + DEC-03/04 | Must / valor central (OBJ-p1/p2) | RSK-01 (se não mitigado); RSK-04 | Planejado — bloqueado por Now + DEC-03/04 |
| **Later** — Tradução & UI | Fluxo completo: seleção → OCR → edição → tradução → exibição + cópia | E04 + E05: TSK-016..024 | Next | Must / OBJ-p1/p3 | RSK-03 (Médio) | Planejado — menos detalhado (rolling wave) |
| **Later** — Config, Segurança & QA | Configs persistentes e protegidas; homologação integral; pacote + docs | E06 + E07: TSK-025..032 | All prev. | Must / DoD do MVP | NFR-REL-001 | Planejado — refinar após Next |

---

## Perspectivas e mudanças

- **Estratégica:** MVP = uso pessoal (custo R$0, sem backend). Não há roadmap de produto multi-tenant neste incremento.
- **Técnica:** Ordem por dependência (não por camada). OCR e Tradução são independentes após PoC → paralelismo seguro.
- **Release:** Release única ao final (MLS-07). Sem feature flags no MVP (extensão local).
- **Operacional:** Instalação manual (não-empacotada → empacotada). Sem CI/CD no MVP (a considerar pós-MVP).
- **Mudanças de direção:** Nenhuma registrada (plano v0.1). Qualquer mudança em DEC-03/04 ou escopo → CR.
