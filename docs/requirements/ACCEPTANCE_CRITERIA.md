# Critérios de Aceitação — Manga Translator (MVP)

| Metadado | Valor |
| --- | --- |
| Projeto / incremento | Manga Translator — MVP (reutilização de READXX) |
| Versão / status | v0.1 — Draft (não aprovada) |
| Data | 2026-12-28 |
| Fontes | SRS §3 (IDs canônicos), §5 (matriz QA01–QA17), plano técnico colado |
| Princípio | AC = condição observável + método + evidência esperada. **Nenhum AC é "executado"** até a F07/PoC. Executado? = sempre *planejado* nesta fase. |
| Distinção | AC (provam um requisito) ≠ DoD (conjunto para liberar) ≠ caso de teste (roteiro). |

## Método e ambiente por padrão

- **Ambiente alvo:** Opera real, Manifest V3, extensão carregada como não empacotada; página de mangá/imagem acessível; FreeLLMAPI acessível em `http://localhost:3001/v1` (quando aplicável, ver HYP-01).
- **Método:** Teste (comportamental), Demonstração (fluxo guiado), Inspeção (estática, p/ permissões), Análise (CER/WER).
- **Evidência esperada:** capturas de tela, logs não sensíveis (sem chave/texto, por SEC-005), transcrição de referência para OCR.

## Mapeamento QA01–QA17 (matriz de saída do plano)

| AC-ID | QA de origem | Requisito(s) | Cenário / tipo | Pré-condição | Ato / evento | Resultado observável (passa se) | Método | Evidência esperada | Executado? |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **AC-01** | QA01 | FR-001, CST-001 | Sucesso | Extensão empacotada | Instalar no Opera | Carga sem erros no console | Demonstração | Console limpo + ícone visível | **PASS (Opera GX - manual)** |
| **AC-02** | QA02 | FR-001 | Sucesso | Instalada | Clique no ícone | Interface de controle abre | Demonstração | Popup/painel visível | **PASS (Opera GX - manual)** |
| **AC-03** | QA03, F02 | FR-002/003, NFR-COMPAT-001 | Sucesso | Página com imagem | Ativar modo seleção + retângulo | Overlay ativo; coordenadas capturadas | Teste | Coordenadas logadas (sem dados sensíveis) | **PASS (Opera GX - manual)** |
| **AC-04** | QA04, F02 | FR-003/004 | Sucesso / regressão (zoom) | Região selecionada | Capturar | Recorte **sem deslocamento**, dimensões coerentes | Teste | Imagem recortada = área visual (zoom 100/150) | **PASS (Opera GX - manual)** |
| **AC-05** | QA05 | FR-005, NFR-PERF-001 | Sucesso (OCR) | Imagem com JP horizontal | Executar OCR | Texto reconhecido, CER dentro da meta proposta; popup permanece responsivo | Análise | Transcrição vs. referência + interação durante OCR | **Preliminar PASS (TSK-011/012; TSK-013 Worker confirmado; 24 fixtures: H 1.8%; formal em TSK-015 pendente de manga real)** |
| **AC-06** | QA06 | FR-006 | Sucesso (OCR vertical) | Imagem com JP vertical | Executar OCR | Texto vertical reconhecido | Análise | Transcrição vs. referência | **Preliminar PASS (Opera GX ~85–95%; 24 fixtures: V 1.6%; formal em TSK-015 pendente de manga real)** |
| **AC-07** | QA07 | FR-005 | Limite/dificuldade | Kanji + furigana | Executar OCR | Resultado normalizado e utilizável para edição; falhas retornam mensagem clara sem detalhes internos | Análise / teste unitário | Texto normalizado + taxa de reconhecimento + erro recuperável | **Implementado (TSK-014); validação formal correlacionada a TSK-015 pendente de manga real** |
| **AC-08** | QA08 | FR-007/008 | Sucesso + persistência local | Texto reconhecido | Editar texto | Alteração preservada até a tradução | Teste | Valor editado enviado à API | **PASS (Opera GX - TSK-023 validada pelo usuário)** |
| **AC-09** | QA09 | FR-009/010, IR-001 | Sucesso (tradução PT-BR) | Texto + API disponível | Traduzir PT-BR | Tradução correta e coerente | Teste | Saída traduzida | **Preliminary PASS (Opera GX - manual; usuário confirmou tradução correta após reduzir modelos ativos no FreeLLMAPI)** |
| **AC-10** | QA10 | FR-010 | Sucesso (tradução EN) | Texto + API | Traduzir inglês | Tradução correta | Teste | Saída traduzida | **Preliminary PASS (Opera GX - manual; usuário informou que as traduções PT-BR/EN estão aparentemente OK)** |
| **AC-11** | QA11 | FR-011 | Sucesso (configurável) | Outro idioma selecionado | Traduzir | Idioma configurável reflete na saída | Teste | Seleção → saída no idioma | **PASS (Opera GX - manual; TSK-019 validada pelo usuário)** |
| **AC-12** | QA12 | FR-015 | Falha externa | API indisponível | Solicitar tradução | Erro recuperável e claro (sem crash, sem vazar credencial) | Teste | Mensagem de erro observável | **PASS (Opera GX - manual; TSK-020 validada pelo usuário)** |
| **AC-13** | QA13 | FR-015, SEC-001 | Falha de entrada | Chave inválida | Solicitar tradução | Erro identificado e específico | Teste | Mensagem (não expõe a chave) | **PASS (Opera GX - manual; TSK-020 validada pelo usuário)** |
| **AC-14** | QA14 | FR-014/015 | Falha / limite | Modelos disponíveis | Descobrir modelos; selecionar modelo disponível | Lista exibida e seleção persistida | Teste | Lista disponível no popup | **PASS (Opera GX - manual)** |
| **AC-15** | QA15 | DR-001, IR-003 | Recuperação/persistência | Configs salvas | Reiniciar Opera | Configurações mantidas | Teste | Valores restaurados | **PASS (Opera GX - TSK-025 validada pelo usuário)** |
| **AC-16** | QA16 | FR-003, NFR-REL-001 | Cancelamento | Em seleção | Cancelar | Operação interrompida; estado volta a IDLE | Teste | Sem estado órfão | **PASS (Opera GX - manual)** |
| **AC-17** | QA17 | FR-013 | Sucesso | Tradução exibida | Copiar original e traduzido | Texto correto na área de transferência | Teste | Conteúdo copiado confere | **PASS (Opera GX - TSK-024 validada pelo usuário)** |

## Critérios de aceite por fase (gates operacionais, §5 da SRS)

| Fase | AC de saída exigidas | Observação |
| --- | --- | --- |
| PoC 0 | AC-03/04 (0.1), AC-05/06 (0.2), AC-09 (0.3) | Gate único antes de F00 |
| F01 | AC-01/02 | Extensão instalável e ativável |
| F02 | AC-03/04/16 | Seleção gera imagem correta |
| F03 | AC-05/06/07 | OCR no conjunto de homologação (NFR-PERF-002) |
| F04 | AC-09/10/11/12/13/14/15 | Tradução + falhas + persistência |
| F05 | AC-08/17 | Fluxo completo utilizável |
| F06 | AC-13/15 | Configs persistentes e protegidas |
| F07 | Todos AC-01..17 + NFR-REL-001 (10 ciclos) | Homologação integral |

## Cobertura de exceções

- **Entrada inválida:** AC-13 (chave), AC-07 (kanji difícil).
- **Falha externa / limitação:** AC-12/14 (API/modelo), RSK-03.
- **Cancelamento:** AC-16.
- **Recuperação / persistência:** AC-15.
- **Regressão (zoom/escala):** AC-04.
- **Segurança:** AC-13 (sem vazamento de credencial), SEC-001/005.
- **Acessibilidade:** não especificada no incremento (ausência justificada: MVP desktop, sem nível alvo definido). **Registro de lacuna, não conformidade.**

## Condição de bloco (não promover a PASS por ausência)

AC-09 passou por validação manual preliminar no Opera GX e PoC 0.3 confirmou o contrato do FreeLLMAPI. AC-11 passou por validação manual no Opera GX, incluindo confirmação do ajuste contra duplicação de kanji/furigana. AC-06 permanece preliminar até homologação com imagens reais. Esses itens não devem ser tratados como falhas da execução de AC-09.
