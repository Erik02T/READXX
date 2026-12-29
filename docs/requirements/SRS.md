# SRS — Manga Translator (reutilização de READXX)

> Especificação consolidada — Fase 02 (Requisitos). Este documento é a fonte canônica de obrigações do incremento "MVP Manga Translator". Catálogos normativos, mapa de etapas, modelos e priorização. A fonte única de cada ID está aqui; os demais arquivos (AC, RTM, Fontes, Validação, Handoff) apontam para estes IDs, não copiam.

| Metadado | Valor |
| --- | --- |
| Projeto / incremento | Manga Translator — MVP (extensão Opera, OCR japonês local + tradução via FreeLLMAPI), reaproveitando frontend do READXX |
| Finalidade | Permitir selecionar uma região de página com mangá/imagem, reconhecer texto japonês localmente e traduzir o texto (não a imagem) via FreeLLMAPI, com custo de infraestrutura R$ 0 |
| Versão / status | v0.1 — **Draft** (não aprovada; sem baseline) |
| Data / responsável | 2026-12-28 / eriks (autor do pedido) |
| Fontes / referências | EVD-01..06 em SOURCES_AND_DECISIONS.md; plano técnico colado pelo usuário (fonte primária de derivação); repositório `Erik02T/READXX` (branch `master`, sha 938978e) |
| Modo | B (Brownfield — reutilização de base existente) + D (Feature — incremento OCR/tradução) |
| Limites da evidência | Código e configs do READXX verificados em leitura (raw GitHub). **FreeLLMAPI NÃO verificado independentemente** — trata-se de hipotese a validar na PoC (ver HYP-01, EVD-07). |
| Pendências | PoC não executada; OCR japonês vertical não homologado; comunicação Opera→localhost não testada; cota do provedor gratuito desconhecida |
| Histórico | v0.1 criação inicial a partir do plano técnico e da auditoria do READXX |

---

## 1. Propósito, incremento e termos

### 1.1 Objetivo de valor

Entregar uma extensão instalável no Opera que: (1) seleciona manualmente uma região retangular de uma página contendo mangá ou imagem; (2) reconhece o texto japonês **localmente** (nenhuma imagem sai do navegador); (3) traduz o **texto reconhecido** para o idioma de destino usando o FreeLLMAPI local.

### 1.2 Escopo — IN (MVP)

As capacidades F01–F15 do plano técnico (mapeadas em §3.1). A reutilização do frontend READXX (React, TS, Vite, MV3, popup, Shadow DOM, mensagens) é parte do escopo de construção.

### 1.3 Escopo — OUT (expressamente excluído do MVP)

Do plano (§2 do plano): detecção automática de balões; tradução de página inteira; substituição de texto na imagem; reconstrução de fundos; tradução de onomatopeias; histórico permanente; sincronização em nuvem; sistema de usuários; backend próprio; aplicativo independente; OCR de vídeo; tradução automática sem interação. Cache de tradução (fora do MVP, §10 do plano).

### 1.4 Termos e convenções

| Termo | Significado |
| --- | --- |
| **MVP** | Mínimo viável conforme §1.2 |
| **PoC** | Prova de conceito de 3 itens (§8) — gate antes das 8 fases |
| **Homologação OCR** | Execução do OCR em conjunto de ≥20 imagens reais com transcrição de referência |
| **FreeLLMAPI** | Roteador local (OpenAI-compatible) em `http://localhost:3001/v1` com chave unificada — **hipótese, ver EVD-07/HYP-01** |
| **Contexto privilegiado** | Service Worker / páginas da extensão (não o content script injetado na página) |
| **Confirmada / Inferida / Hipótese / Pendente / Contraditória** | Classes de evidência usadas neste pacote |

### 1.5 Restrição de reutilização (CST)

A base é o **frontend** do READXX. O backend Spring Boot (PostgreSQL, Redis, JWT, sync) **não é reaproveitado** — é descartado do escopo (DEC-02, §14 do plano). Projeto original READXX permanece intacto; o Manga Translator é um repositório novo que copia/adapta o frontend.

---

## 2. Contexto, fronteiras e atores

### 2.1 AS-IS (READXX, evidência Confirmada)

| Componente | Estado comprovado (EVD) | Uso no Manga Translator |
| --- | --- | --- |
| Manifest V3, React 18, TS, Vite, `vite-plugin-web-extension` | Implementado (EVD-01/02) | **Reaproveitar** |
| Popup, interface flutuante `FloatingToolbar.tsx` | Implementado (EVD-06) | **Adaptar** para imagens |
| Shadow DOM em `content.ts` | Implementado | **Reaproveitar** para o seletor |
| Sistema de mensagens + sanitização (`shared/messages.ts`, `security.ts`) | Implementado | **Adaptar** |
| OCR (`OcrService.java`) | Valida imagem e retorna UUID; **não reconhece** (EVD-03) | **Não reaproveitar** — desenvolver motor local |
| Tradução (`LlmClient.java` + `ApiClient.ts`) | Backend fixo, modelo `gpt-4o-mini`, URL forçada HTTPS (EVD-04) | **Substituir** por `FreeLLMAPIClient` |

> Distinção de estados: OCR/tradução no READXX são **implementados mas inadequados** ao objetivo (não reconhecem japonês localmente; dependem de backend). Não se promovem ao escopo.

### 2.2 TO-BE (Manga Translator)

Atores e fronteiras:

| Ator / sistema | Papel | Entrada / saída | Fronteira / limite | Requisito |
| --- | --- | --- | --- | --- |
| Usuário (operador do Opera) | Ator direto | Seleção de região, edição de texto, escolha de idioma | Opera local; uma pessoa | FR-001..013 |
| Site de mangá / página de imagem | Indireto (alvo) | Região capturada | Só a área visível; PDF/imagem local fora de escopo | FR-003/004 |
| Motor OCR local | Sub-sistema | Imagem recortada → texto japonês | 100% local; sem rede | FR-005/006, NFR-PERF-001 |
| FreeLLMAPI (roteador local) | Sistema externo | Texto → tradução | `localhost:3001/v1`; depende de provedores | IR-001, FR-009 |
| Provedor de LLM (gratuito) | Externo | Resposta da tradução | Cotas de uso; disponibilidade varia | RSK-03 |

### 2.3 Comunicação privilegiada (regra de fronteira)

A chamada ao FreeLLMAPI ocorre **somente** no Service Worker ou em página privilegiada da extensão, nunca no código injetado no site (FR-014/SEC-001). Isto exige `host_permissions` para `http://localhost:3001` e ajuste de CSP `connect-src` (CST-05, SEC-004).

---

## 3. Mapa canônico e catálogo de requisitos

> Um ID canônico por obrigação. Dimensões secundárias (ex.: um FR com implicações de segurança) referenciam o ID primário em vez de criar um segundo ID.

### 3.1 Requisitos funcionais (FR)

| ID | Obrigação (o sistema deverá) | Origem / classe | Atores | AC | Prioridade (Proposta) | ASR? |
| --- | --- | --- | --- | --- | --- | --- |
| **FR-001** | Ativar a extensão pelo ícone do Opera e abrir a interface de controle | F01; Confirmada (READXX popup) | Usuário | AC-01, AC-02 | Must | Não |
| **FR-002** | Ativar um modo de seleção de região sobre a página ativa | F02 | Usuário | AC-03 | Must | Sim (injeção/`scripting` vs. content script) |
| **FR-003** | Selecionar uma área retangular da página, considerando zoom/escala, e confirmar ou cancelar | F03; Confirmada (geometria a projetar) | Usuário | AC-03/04, AC-16 | Must | Sim |
| **FR-004** | Capturar a área visível e recortar a região selecionada em imagem processável (Blob) | F04; Confirmada (`captureVisibleTab` com `activeTab`) | Sistema | AC-04 | Must | Não |
| **FR-005** | Executar OCR japonês **localmente** sobre a imagem recortada, sem enviar a imagem a terceiros | F05; **Inferida** (mecanismo ainda não homologado) | Sistema | AC-05/07 | Must | **Sim** |
| **FR-006** | Reconhecer texto horizontal **e** vertical | F06; **Pendente de validação** (vertical exige PoC) | Sistema | AC-06 | Must | **Sim** |
| **FR-007** | Exibir o texto original reconhecido | F07 | Usuário | AC-08 | Must | Não |
| **FR-008** | Permitir editar o texto reconhecido; preservar alterações até a tradução | F08 | Usuário | AC-08 | Must | Não |
| **FR-009** | Traduzir o texto (editado ou original) via FreeLLMAPI, usando prompt de tradução contextual | F09; **Hipótese** (EVD-07) | Sistema | AC-09 | Must | **Sim** |
| **FR-010** | Traduzir para português (Brasil) e inglês por padrão | F10 | Usuário | AC-09/10 | Must | Não |
| **FR-011** | Permitir selecionar outros idiomas de destino configuráveis | F11; **Pendente** (suporte depende do modelo) | Usuário | AC-11 | Should | Não |
| **FR-012** | Exibir a tradução em um painel flutuante na página | F12 | Usuário | AC-09 | Must | Não |
| **FR-013** | Permitir copiar texto original e texto traduzido | F13 | Usuário | AC-17 | Must | Não |
| **FR-014** | Permitir configurar endereço, chave e modelo da API; consultar `/models` para listar disponíveis | F14; **Hipótese** (EVD-07) | Usuário | AC-14 | Must | **Sim** |
| **FR-015** | Tratar falhas/indisponibilidade da API com erros recuperáveis e mensagens claras | F15 | Sistema | AC-12/13/14 | Must | Não |

> **Nota de integridade:** FR-005/006/009/014 dependem de itens marcados Inferida/Hipótese/Pendente. Nenhuma dessas capacidades pode ser declarada pronta sem a PoC (§8) e a homologação de OCR.

### 3.2 Requisitos de qualidade (NFR)

| ID | Atributo | Cenário / resposta esperada | Limite | Método | Estado | ASR |
| --- | --- | --- | --- | --- | --- | --- |
| **NFR-PERF-001** | Eficiência (OCR) | Carregar OCR sob demanda; processar em Web Worker; não bloquear a UI | Desconhecido (meta a definir) | Benchmark em ambiente de homologação | **Proposto/pendente** | **Sim** |
| **NFR-PERF-002** | Adequação funcional (OCR) | CER ≤ 15% no conjunto de homologação (≥20 imgs, 4 categorias) | **Proposto pelo plano; não é meta aprovada** | CER/WER + transcrição de referência | Proposto | **Sim** |
| **NFR-REL-001** | Confiabilidade | Fluxo completo: ≥10 ciclos consecutivos sem falha inesperada | 10 ciclos | Teste de integração manual no Opera | Proposto | Não |
| **NFR-SEC-001** | Segurança (chave) | Chave acessível só no contexto privilegiado; nunca no content script | Qualitativo | Inspeção estática + demonstração | Confirmado como política | **Sim** |
| **NFR-COMPAT-001** | Compatibilidade | Usar somente APIs MV3 efetivamente suportadas pelo Opera | Qualitativo | Teste no Opera real | Pendente de validação | **Sim** |
| **NFR-MAINT-001** | Manutenibilidade | OCR e tradução em módulos independentes/substituíveis | Qualitativo | Análise de arquitetura (Fase 03) | Confirmado como diretriz | **Sim** |

> Limites quantitativos (NFR-PERF-001/002) permanecem **propostos** — o plano fornece números mas não há evidência de aprovação. Registrar como ASR com pendência, não como SLA.

### 3.3 Regras de negócio (BR)

| ID | Regra / política | Origem | Aplica em | Classe |
| --- | --- | --- | --- | --- |
| **BR-001** | Enviar **somente texto** OCR ao FreeLLMAPI; nunca a imagem | §11 do plano | FR-009/014, SEC | Confirmada (política do plano) |
| **BR-002** | Não aprovar um mecanismo OCR só pela documentação; exigir demonstração com imagens reais do escopo | §3 do plano | FR-005/006 | Confirmada (critério de qualidade) |
| **BR-003** | Seleção de modelo por descoberta via `/models`; não fixar modelo no código | §7 do plano | FR-014 | Inferida (supõe endpoint `/models`) |
| **BR-004** | Não modificar o repositório original READXX; criar repositório novo que reaproveita o frontend | §4 do plano | CST-001 | Confirmada |
| **BR-005** | Prompt de tradução parametrizado e validado; sem interpolação insegura de conteúdo | §7 do plano | FR-009 | Confirmada |

### 3.4 Requisitos de dados (DR)

| ID | Conceito | Ciclo de vida | Sensibilidade |
| --- | --- | --- | --- |
| **DR-001** | Configurações (endpoint, chave, modelo, idioma, preferências OCR) | Persistido em `chrome.storage.local`; sobrevivem a reinício do Opera (AC-15) | **Chave = sensível** (SEC-001) |
| **DR-002** | Imagem recortada (Blob) | Efêmera; não retida em MVP (sem histórico) | Não enviada externamente (BR-001) |

### 3.5 Requisitos de interface e integração (IR)

| ID | Integração | Participantes / finalidade | Sucesso / falha | Contrato legítimo / restrição |
| --- | --- | --- | --- | --- |
| **IR-001** | FreeLLMAPI (OpenAI-compatible) | Extensão → roteador local | Tradução retornada | **Hipótese**: base URL `http://localhost:3001/v1`, endpoints `/models` e chat-completions (EVD-07). A validar na PoC. |
| **IR-002** | Mensagens runtime entre módulos | Content ↔ Service Worker ↔ popup | Estado propagado | Confirmada (READXX `shared/messages.ts`) |
| **IR-003** | Persistência de configurações | Usuário ↔ `chrome.storage.local` | Salvo/recuperado | Confirmada (READXX usa `storage`) |

### 3.6 Requisitos de segurança (SEC)

| ID | Obrigação | Risco mitigado | Matriz de acesso (resumo) |
| --- | --- | --- | --- |
| **SEC-001** | Chave nunca em `manifest.json`, código-fonte ou arquivos versionados | Exposição de credencial | Chave: só contexto privilegiado lê; página: negado |
| **SEC-002** | Princípio do menor privilégio nas permissões | Superfície de ataque | `activeTab`, `storage`, `scripting` (se adotado); evitar `all_urls` |
| **SEC-003** | Não executar scripts externos; modelos locais | Injeção/dependência remota | Nenhum script remoto carregado em runtime |
| **SEC-004** | CSP `connect-src` ajustado para `http://localhost:3001` (hoje travado em `api.readxx.app`) | Bloqueio da chamada local | **Implicação direta do EVD-01** — ação obrigatória na Fase 01/06 |
| **SEC-005** | Logs não registram chave nem conteúdo privado | Vazamento em log | Nenhum log de credencial/texto |

### 3.7 Restrições legítimas (CST)

| ID | Restrição | Fundamento / origem | Impacto |
| --- | --- | --- | --- |
| **CST-001** | Reaproveitar frontend READXX (React/TS/Vite/MV3), projeto novo, MIT preservado | EVD-02/06, §4 do plano | Define base; MIT impõe aviso de copyright |
| **CST-002** | Sem backend próprio, sem banco, sem hospedagem; R$ 0 | §1/§12 do plano | Descarta READXX backend (DEC-02) |
| **CST-003** | Origem japonês; destino inicial PT-BR e inglês | §1 do plano | Escopo de idiomas |
| **CST-004** | OCR local; sem JS remoto executável; sem imagem para terceiros | §10/§11 do plano | Impacto em bundle/worker |
| **CST-005** | Chave só no contexto privilegiado | §7 do plano, SEC-001 | Limita onde a tradução é chamada |

---

## 4. Modelos e visões

### 4.1 Máquina de estados (fluxo principal)

Estados (do §6 do plano):

```
IDLE → SELECTING → CAPTURING → PROCESSING_IMAGE → INITIALIZING_OCR
     → RECOGNIZING → OCR_COMPLETED → TRANSLATING → TRANSLATION_COMPLETED → IDLE
     (falha em qualquer etapa → ERROR)
     (cancelamento do usuário → CANCELLED)
```

Modelos a manter: tabela de transições com gatilho, condição de guarda e estado pós. Finalidade: impedir que seleção/tradução anterior contamine nova operação (NFR-REL). IDs cobertos: FR-002..012.

> Não é UML formal; é modelo de estado de domínio. Registrar exceções: rejeição de imagem vazia, timeout da API, cancelamento mid-OCR.

### 4.2 Casos de uso / histórias

- **UC-01** Selecionar e traduzir uma região — objetivo, atores, fluxo principal e exceções (AC-03..12). Ver `ACCEPTANCE_CRITERIA.md`.
- **US-01** Como leitor de mangá, quero traduzir um balão selecionado sem sair da página, para prosseguir lendo no idioma de destino. (INVEST: I=depende do OCR; V=OBJ central; E=Pend.PoC; S=1 região; T=AC-09.)

Histórias e UCs são **visões dos IDs canônicos** de §3 — não contêm obrigações paralelas.

---

## 5. Mapa de etapas até a conclusão (roadmap operacional)

> Este é o artefato de "todas as etapas". Cada etapa tem entrada, entregas, critérios de saída (gate) e IDs de requisitos que a tornam verificável. Uma etapa só fecha quando os AC correspondentes estão executados com evidência — não quando o código foi escrito.

### Etapa 0 — PoC (gate inicial, obrigatório antes da Fase 00)

| Item | Descrição | Verifica | Saída esperada |
| --- | --- | --- | --- |
| 0.1 | Capturar região selecionada no Opera → imagem recortada correta | FR-003/004, AC-03/04 | imagem sem deslocamento |
| 0.2 | OCR japonês horizontal **e** vertical local | FR-005/006, AC-05/06 | texto reconhecido (BR-002) |
| 0.3 | Texto reconhecido → FreeLLMAPI → tradução real | FR-009, AC-09, IR-001 (EVD-07/HYP-01) | tradução recebida |

**Gate:** aprova-se a PoC apenas com os 3 itens demonstrados. Estimativa do plano: 4–8h (Proposto, não compromisso). **Consequência de não aprovar:** bloco crítico — as Fases 02–05 dependem deste resultado (RSK-01/02/03).

### Etapas (Fases) de desenvolvimento

| Fase | Entrega | IDs envolvidos | Gate de conclusão | Origem |
| --- | --- | --- | --- | --- |
| **F00** Preparação & viabilidade | Repo novo; audit de libs OCR; teste JP h/v; validação FreeLLMAPI; licenças | NFR-PERF-001/002, BR-002, RSK-01/02/03 | Tecnologias essenciais homologadas | PoC + Fase 00 |
| **F01** Estrutura da extensão | TS + Vite + MV3 + SW + popup; carga no Opera; CSP/host_permissions para localhost | CST-001, SEC-002/004, IR-002/003 | Extensão instalada e ativável (AC-01/02) | READXX adaptado |
| **F02** Seleção & captura | Overlay, retângulo, coordenadas com zoom, `captureVisibleTab`, recorte, validação | FR-002/003/004, AC-03/04/16 | Seleção gera imagem correta | Novo |
| **F03** Motor OCR | Mecanismo aprovado; modelos locais; reconhec. JP; vertical; normalização; erros | FR-005/006, NFR-PERF-001/002, BR-002 | OCR passa no conjunto de homologação (AC-05/06/07) | Novo |
| **F04** Tradução API | `FreeLLMAPIClient`; auth; `/models`; tradução; idiomas; erros/limites | FR-009/010/011/014/015, IR-001, BR-003 | Tradução funcionando com modelo gratuito (AC-09..14) | Novo |
| **F05** Interface de resultados | Original, edição, tradução, cópia, estados, mensagens | FR-007/008/012/013 | Fluxo completo utilizável (AC-08/17) | READXX + novo |
| **F06** Config & segurança | Persistir configs; validar chave/URL; restringir acesso à chave; auditoria de permissões | DR-001, SEC-001/004/005, FR-014 | Configs persistentes e protegidas (AC-15) | READXX + adaptação |
| **F07** QA & entrega | Casos reais; correções; desempenho; desconexões; pacote; docs | NFR-REL-001, AC-12/13/14 | Todos os critérios de aceite atendidos | Novo |

> F07 = homologação integral (10 ciclos consecutivos). O plano original numerava QA como "Fase 07"; aqui F07 alinha-se a essa etapa de QA/entrega. Mantém-se a correspondência com a matriz QA (§5.1).

### 5.1 Matriz de homologação (QA01–QA17) — mapeamento de saída

Mapeada detalhadamente em `ACCEPTANCE_CRITERIA.md`. Resumo do gate por área: instalação/ativação (QA01/02), seleção/captura (QA03/04), OCR (QA05/06/07), edição (QA08), tradução (QA09/10/11), falhas (QA12/13/14), persistência (QA15), cancelamento (QA16), cópia (QA17).

### 5.2 Definition of Done (MVP)

O MVP só é "concluído" quando **todos** os itens abaixo forem atendidos com evidência (lista do §15 do plano): extensão funcionando no Opera; seleção/captura corretas; OCR JP local homologado (h+v); texto editável; FreeLLMAPI conectado; PT-BR e EN funcionando; outros idiomas configuráveis; interface de resultados completa; configs persistentes; tratamento de falhas; testes unitários e de integração aprovados; testes reais no Opera aprovados; auditoria de segurança concluída; documentação de instalação entregue.

> Distinção: DoD ≠ AC. AC provam um requisito; DoD é o conjunto de AC + entregas de qualidade para liberar o produto. Nenhuma AC "executada" até F07.

---

## 6. Priorização

Horizonte: **MVP**. Distingue-se *Proposto* de *Aprovado* — neste pacote tudo é **Proposto** (sem autoridade de aprovação registrada).

| ID | Motivo / risco / urgência | MoSCoW (Proposto) | Consequência de adiar |
| --- | --- | --- | --- |
| FR-001..004, 005..009, 012..015 | Caminho crítico do valor; sem eles não há produto | Must | Sem MVP |
| FR-010 | Idiomas iniciais definidos pelo CST-003 | Must | Sem tradução de destino |
| FR-011 | Idioma adicional é extensibilidade; alternativa temporária (PT/EN) existe | Should | Mantém PT/EN |
| NFR-PERF-001/002 | ASR; bloqueia comparação de alternativas de OCR | Must (ASR) | PoC não pode escolher OCR |
| NFR-SEC-001, NFR-MAINT-001, NFR-COMPAT-001 | Segurança por design, isolabilidade, compatibilidade Opera | Must | Risco de credencial / lock-in / inexecutável |
| NFR-REL-001 | Estabilidade do fluxo | Should | Entrega instável |

> Segurança crítica (NFR-SEC-001/SEC-*) e dependência obrigatória (IR-001) não são descartáveis por pontuação baixa, ainda que "Should".

---

## 7. Mudanças e baseline

- **Estado:** nenhum requisito é Approved/Baselined. Todos Draft/Proposed. **Não há baseline aprovada.**
- Alterações futuras em qualquer ID deste pacote seguem o template `CHANGE_REQUEST` (não incluído aqui porque nada foi aprovado para versionar). IDs nunca são reciclados.

---

## 8. Riscos, hipóteses e decisões relevantes (resumo)

Registro completo em `SOURCES_AND_DECISIONS.md`.

| ID | Tipo | Descrição | Impacto / estado |
| --- | --- | --- | --- |
| **RSK-01** | Risco (Alto) | OCR japonês vertical não funcionar no navegador | Bloqueia FR-006 e PoC; mitigação: PoC Etapa 0.2 + BR-002 |
| **RSK-02** | Risco (Alto) | Comunicação Opera→`localhost` bloqueada (CSP/origin) | Bloqueia FR-009; mitigação: SEC-004 + PoC 0.3 |
| **RSK-03** | Risco (Médio) | Cota/indisponibilidade do provedor gratuito | Degrada FR-009/011; mitigação: FR-015 trata falha |
| **HYP-01** | Hipótese | FreeLLMAPI é OpenAI-compatible em `localhost:3001/v1` com `/models` | **Não verificada independentemente**; validar na PoC (IR-001) |
| **DEC-01** | Decisão (Confirmada) | Criar repositório novo reaproveitando o frontend; READXX original intacto | BR-004, CST-001 |
| **DEC-02** | Decisão (Confirmada) | Descartar backend Spring Boot do escopo | CST-002 |
| **DEC-03** | Decisão (Proposta) | OCR por Tesseract.js/PaddleOCR.js, decidido pela homologação | BR-002; aberto para Fase 03 |

---

## 9. Verificação

Detalhado em `VALIDATION_REPORT.md` (gate RG01–RG20). **Resultado declarado: CONDITIONAL GO** — mínimos atendidos para o incremento delimitado, com condições não bloqueantes (PoC/homologação de OCR e de comunicação local) pendentes. **Aprovação formal: pendente.**
