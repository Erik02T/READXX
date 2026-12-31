# RTM — Rastreabilidade bidirecional (Manga Translator MVP)

| Metadado | Valor |
| --- | --- |
| Projeto / incremento | Manga Translator — MVP (reutilização READXX) |
| Versão / status | v0.1 — Draft (não aprovada; sem baseline) |
| Data | 2026-12-28 |
| Fonte única de IDs | SRS §3 (catálogo canônico); AC em ACCEPTANCE_CRITERIA.md; evidência/decisão em SOURCES_AND_DECISIONS.md |
| Princípio | RTM vincula por ID, não copia texto normativo. Colunas de entrega futura (fase/módulo/ADR) ficam **a definir na Fase 03/04** — não se fabricam. |

## Mapa de origem e verificação

Relação: PRB → NED/OBJ → Requisito → (BR) → AC → Método → Localizador.

> **Observação de integridade:** este incremento não possui um pacote formal de Discovery (PRB/STK/NED/OBJ canônicos da Fase 01). Os "objetivos/necessidades" abaixo são **derivados do plano técnico colado e da reutilização de READXX** (equivalente de contexto). Registro isso como limite — não se fabrica um PRB. As colunas PRB/NED usam IDs de objetivo **propostos** (OBJ-p*) por ausência de IDs canônicos da Fase 01.

| OBJ-p (proposto) | Necessidade / problema | Requisito(s) | BR (ou N/A) | AC | Método | Localizador / estado |
| --- | --- | --- | --- | --- | --- | --- |
| OBJ-p1 — traduzir uma região de mangá sem sair da página | Ler mangá japonês no idioma de destino | FR-001..013 | BR-001, BR-005 | AC-01..17 | Teste/Demonstração/Análise | SRS §3.1 — Draft |
| OBJ-p2 — reconhecer japonês localmente, sem enviar imagem | Privacidade + custo R$0 | FR-005/006; NFR-SEC-001 | BR-001, BR-002, BR-004 | AC-05/06/07 | Análise | SRS §3.1/3.2 — Draft |
| OBJ-p3 — traduzir via FreeLLMAPI com modelos gratuitos | Custo operacional R$0 | FR-009/010/011/014/015; IR-001 | BR-003 | AC-09..14 | Teste | SRS §3.1/3.5 — Draft (HYP-01) |
| OBJ-p4 — reutilizar o frontend READXX sem backend | Evitar reconstruir; R$0 | CST-001/002/004; IR-002/003 | BR-004 | AC-01/02/15 | Demonstração | SRS §1.5/§3.7 — Confirmada |
| OBJ-p5 — extensão estável, leve e extensível | Manutenibilidade | NFR-MAINT-001, NFR-PERF-001, NFR-REL-001 | N/A | — (qualidade) | Análise (F03) | SRS §3.2 — Draft |
| OBJ-p6 — segurança de credencial (uso pessoal) | Chave não deve vazar | SEC-001/004/005; NFR-SEC-001 | BR-001 | AC-13/15 | Inspeção | SRS §3.6 — Confirmada |

## Cobertura inversa

| OBJ/NED/BR/AC | Requisitos relacionados | Relação | Cobertura / lacuna | Evidência / ação |
| --- | --- | --- | --- | --- |
| OBJ-p1 | FR-001..013 | satisfaz | Coberto | SRS §3.1 |
| OBJ-p2 | FR-005/006 | satisfaz, porém **pendente de validação** | Cobertura condicionada à PoC 0.2 (RSK-01) | BR-002, HYP/RSK |
| OBJ-p3 | FR-009/014, IR-001 | satisfaz, **hipótese não verificada** | Cobertura condicionada à PoC 0.3 (HYP-01) | IR-001, RSK-02 |
| OBJ-p4 | CST-001/002/004, IR-002/003 | satisfaz | Coberto (Confirmada via EVD-01/02/06) | EVD |
| OBJ-p5 | NFR-MAINT/PERF/REL-001 | satisfaz | Metas quantitativas **propostas**, não aprovadas | NFR §3.2 |
| OBJ-p6 | SEC-001/004/005 | satisfaz | Coberto; SEC-004 tem ação obrigatória (CSP localhost) | EVD-01 |
| BR-002 | FR-005/006 | aplica | Coberto | SRS §3.3 |
| BR-003 | FR-014 | aplica | Coberto | SRS §3.3 |
| **Coberto** | FR-011 (outros idiomas) | catálogo configurável validado no Opera GX; suporte adicional depende do modelo | TSK-019 concluída; AC-11 PASS | SRS §FR-011 |
| **LACUNA** | Acessibilidade | nenhum requisito | **Fora do incremento — ausência justificada** | AC §cov. exceções |
| **ÓRFÃO** | NENHUM objetivo sem requisito — verificado | — | Todos os OBJ-p mapeados | — |

> Achados: nenhuma contradição essencial; dois requisitos (FR-006, FR-009) são **bloqueados por condição** (PoC), não por conflito. FR-011 tem dependência externa em aberto (RSK-03).

## Dependências e entrega futura

| Requisito | Depende de | Componente / ADR | Feature / issue / task / PR | Fase / módulo | Evidência / release |
| --- | --- | --- | --- | --- | --- |
| FR-002/003 | PoC 0.1; permissão `scripting` vs. content script | a definir na Fase 03 (ASR de injeção) | a definir | F02 / M02 | a definir |
| FR-004 | `captureVisibleTab` + `activeTab` | Confirmada (READXX usa `activeTab`) | a definir | F02 / M03 | a definir |
| FR-005/006 | Escolha do mecanismo OCR (DEC-03) | **ADRID na Fase 03** (ASR NFR-PERF-001/002) | a definir | F03 / M04 | a definir |
| FR-009/014 | IR-001 (HYP-01); CSP localhost (SEC-004) | a definir na Fase 03 | a definir | F04 / M05 | a definir |
| FR-011 | RSK-03 (suporte do modelo) | Seleção configurada e validada no Opera GX | TSK-019 / AC-11 PASS | F04 / M05 | Concluído |
| NFR-COMPAT-001 | Suporte Opera a APIs MV3 | a definir (validação F01) | a definir | F01 | a definir |

> Colunas de componente/ADR/feature/issue/task/PR/release ficam **vazias por design** — são preenchidas pelas Fases 03/04, nunca fabricadas aqui.
