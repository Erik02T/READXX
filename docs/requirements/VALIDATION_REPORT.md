# Relatório de Verificação e Validação — Manga Translator (MVP)

| Metadado | Valor |
| --- | --- |
| Projeto / incremento | Manga Translator — MVP (reutilização READXX) |
| Versão / status | v0.1 — Draft |
| Data / responsável | 2026-12-28 / eriks |
| Fontes | SRS, ACCEPTANCE_CRITERIA, RTM, SOURCES_AND_DECISIONS (todas v0.1 Draft) |
| Limites | Revisão estática da especificação + verificação documental do READXX. **Nenhum teste de software foi executado.** Validação com stakeholders indisponível nesta rodada. |

## Escopo e método

Revisão documental (clareza, atomicidade, consistência, completude, verificabilidade, rastreabilidade) dos 5 documentos do pacote, mais verificação em leitura do repositório `Erik02T/READXX` (raw: manifest.json, package.json, OcrService.java, ApiClient.ts, LICENSE, árvore). Distingui-se: **qualidade da especificação** (este relatório) de **adequação à necessidade** (pendente de validação com o usuário na revisão do gate).

| Achado / IDs | Critério | Evidência | Severidade / impacto | Ação / responsável | Estado |
| --- | --- | --- | --- | --- | --- |
| FR-005/006 dependem de mecanismo não homologado | Necessidade/verificabilidade | EVD-03 + RSK-01; AC-05/06 bloqueados por PoC | Alto — bloqueia F03 e PoC 0.2 | Executar PoC 0.2 (F00); responsável: eriks | Aberto (condição) |
| IR-001 / FR-009/014 com contrato não verificado (HYP-01) | Viabilidade externa | EVD-07 (plano, não validado) | Alto — bloqueia PoC 0.3 e F04 | Validar contrato FreeLLMAPI em PoC; RSK-02 (CSP EVD-01) | Aberto (condição) |
| NFR-PERF-001/002 sem limite aprovado | Completude (qualidade) | SRS §3.2 — metas "propostas" | Médio — ASR com pendência | Definir CER/perf meta com fundamento em F00 | Aberto (condição) |
| DEC-04 (injeção do seletor) aberta | Consistência (EVD-01 pede `scripting`; READXX usa content script) | EVD-01 | Médio — ASR de compatibilidade Opera | Decidir na Fase 03 (NFR-COMPAT-001) | Aberto (condição) |
| Objeto sem requisitos | Completude (inversa) | RTM §cobertura — todos OBJ-p mapeados | Baixo | Nenhuma (verificado) | Resolvido |

## Gate de 20 critérios (RG01–RG20)

| ID / critério | Estado | Evidência / justificativa | Mínimo atendido? | Condição / responsável / prazo / verificação |
| --- | --- | --- | --- | --- |
| RG01 — Contexto e limites | PASS | SRS §2 (AS-IS/TO-BE, atores, fronteiras) com EVD-01..06 | Sim | — |
| RG02 — Objetivos e necessidades | CONDITION | OBJ-p1..p6 derivados do plano (equivalente de contexto, não Discovery formal); origem por requisito registrada | Sim | OBJ-p são **propostos** — validar com usuário na revisão; eriks; na próxima revisão do pacote; walkthrough |
| RG03 — Escopo / Discovery | CONDITION | In/out completos (SRS §1.2/1.3) mas sem Discovery formal (Fase 01); base = plano colado (EVD-08) | Sim | Executar/completar Fase 01 para escopo definitivo; responsável pendente; prazo desconhecido; gate de Discovery |
| RG04 — Requisitos funcionais | PASS | FR-001..015 atômicos, com gatilho/estado/AC (SRS §3.1, §4.1) | Sim | — |
| RG05 — Atributos de qualidade | PASS | Eficiência, adequação funcional, confiabilidade, segurança, compatibilidade, manutenibilidade examinadas; exclusão de acessibilidade justificada (SRS §3.2; AC §cobertura) | Sim | — |
| RG06 — Metas e pendências | CONDITION | NFR-PERF-001/002 com limite **proposto, não aprovado** (ASR com pendência); pendências delimitadas com ação | Sim | Aprovar meta CER/perf em F00; eriks; F00; análise no benchmark |
| RG07 — Regras de negócio | PASS | BR-001..005 documentadas com condição/origem/FR (SRS §3.3) | Sim | — |
| RG08 — Atores e permissões | PASS | Ator único (usuário) + matriz de acesso de SEC (SRS §2.2, §3.6) | Sim | — |
| RG09 — Dados e integrações | PASS | DR-001/002 (sensibilidade da chave, ciclo de vida) e IR-001/002/003 (IR-001 marcado HYP-01) | Sim | IR-001 depende de PoC 0.3 (registrado como condição, não lacuna de especificação) |
| RG10 — Fluxos e exceções | PASS | Máquina de estados SRS §4.1; exceções em AC-12..16 (cancelamento, falha externa, entrada inválida, persistência) | Sim | — |
| RG11 — Critérios de aceitação | PASS | AC-01..17 observáveis com cenário/pré-condição/resultado (ACCEPTANCE_CRITERIA.md) | Sim | — |
| RG12 — Métodos de verificação | PASS | Teste/Demonstração/Inspeção/Análise definidos com ambiente (Opera real, conjuntos de imagem) e evidência esperada | Sim | Execução efetiva só em PoC/F07 (registrado como "planejado") |
| RG13 — Prioridades | PASS | MoSCoW por horizonte MVP, Proposta (não Aprovada); consequências de adiar registradas (SRS §6) | Sim | Aprovação das prioridades pendente (RG19) |
| RG14 — Dependências | PASS | Dependências internas (PoC→F03/F04) e externas (FreeLLMAPI, provedor) identificadas com RSK (RTM §dependências) | Sim | RSK-03 (cota) sem autoridade de decisão conhecida — registrado |
| RG15 — Restrições | PASS | CST-001..005 com fonte e impacto; sem escolha de stack além das já justificadas no plano (CST-004 local/sem script remoto) | Sim | — |
| RG16 — Riscos críticos | CONDITION | RSK-01/02 classificados Alto/Alto com mitigação via PoC (SRS §8); **bloqueantes para as fases dependentes, não para a especificação** | Sim | Executar PoC (4–8h proposta) para resolver RSK-01/02; eriks; antes de F02-F04; evidência de PoC |
| RG17 — Contradições | PASS | Revisão bilateral da RTM: sem conflito essencial; divergência DEC-04 registrada como decisão aberta, não contradição | Sim | DEC-04 a fechar em Fase 03 |
| RG18 — RTM | PASS | Relações nos dois sentidos, IDs estáveis (FR/NFR/BR/DR/IR/SEC/CST/AC/EVD/DEC/RSK/HYP), localizadores para SRS §3 | Sim | — |
| RG19 — Aprovação registrada | **PENDENTE (registrada, não decidida)** | Nenhum requisito/baseline aprovado; estados Draft/Proposed uniformes; ausência de evidência de aprovação **não se converte em FAIL** (registro do estado é o mínimo) | Sim | Aprovação formal do pacote + metas NFR por eriks; prazo pendente; via revisão |
| RG20 — Transferência preparada | PASS | HANDOFF.md independente com ASRs, fontes, gate, ações autorizadas/propostas separadas | Sim | — |

## Resultado

- **Gate: CONDITIONAL GO** para o incremento "MVP Manga Translator".
- Condições (não bloqueantes para a especificação, **bloqueantes para as fases dependentes**):
  1. **C1** — PoC 0.2: homologar OCR japonês (horizontal + vertical) com imagens reais (RSK-01, BR-002). Responsável: eriks. Verificação: evidência da PoC (CER + transcrições).
  2. **C2** — PoC 0.3: validar contrato FreeLLMAPI (HYP-01) e comunicação Opera→`localhost`, incluindo ajuste de CSP/`host_permissions` (SEC-004, RSK-02, DEC-04). Responsável: eriks. Verificação: requisição real `POST /chat/completions` + `GET /models` no Opera.
  3. **C3** — Aprovar metas de qualidade NFR-PERF-001/002 (CER ≤ 15% está **proposto**, não aprovado) em F00. Responsável: eriks. Verificação: registro da meta com fundamento.
- **Aprovação formal: PENDENTE** — pacote v0.1 em Draft; sem baseline.
- Limites: sem Discovery formal (RG03), validação com stakeholder pendente, nada executado (teste/inspeção de software = planejado).

## Execução real

| Verificação | Tipo | Estado | Resultado / limite |
| --- | --- | --- | --- |
| Verificação em leitura do READXX (manifest, package.json, OcrService, ApiClient, LICENSE, árvore) | Estática / documental | **Executada** (2026-12-28, branch master @ 938978e) | EVD-01..06 Confirmadas; EVD-07/08 não verificadas independentemente |
| Revisão da RTM nos dois sentidos | Estática | **Executada** | RTM §achados: sem órfãos; 2 bloqueios por condição; 1 lacuna justificada |
| Testes de software (AC-01..17) | Comportamental | **Planejada** (PoC + F07) | Não executados nesta fase |
| Validação com stakeholders | Stakeholder | **Indisponível** | Registrar pendência (RG02/RG19) |
