# Development Log — Manga Translator MVP (PLN-01)

> Registro de eventos reais. Não simulado. Distingue planejado, realizado e evidenciado.

| Data | Evento | Contexto | Decisão | Trabalho | Problemas / correções | Testes / evidências | Commit / PR | Marco / release | Próximo passo |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-12-28 | Criação do plano PLN-01 v0.1 | Projeto READXX_2.0; Fase 02 completa (Draft, gate CONDITIONAL GO); Fase 03 ausente; sem código | — | 7 Epics, 32 TSKs, 7 Milestones, Gate A = CONDITIONAL GO (4 condições) | Fase 03 não encontrada (A04 pending); DEC-03/04 abertos; PoC não executada | — | — | — | 1. Revisar plano. 2. Autorizar PoC (TSK-001..003). 3. Produzir ADRs/Fase 03. |
| 2026-12-29 | PoC 0.2 executada (TSK-002) | Spike OCR JP h+v local; TSK-001 sem crop no repo → fixtures sintéticas geradas | **DEC-03 preliminar:** Tesseract.js + `jpn`/`jpn_vert` (`tessdata_fast`); PaddleOCR.js contingência | `poc/ocr/` (fixtures, runner Node, UI Vite Web Worker) | Vertical com `jpn`/PSM6 falhou (CER 42.9%) — exige `jpn_vert`+PSM5 | `poc/ocr/RESULTS.md`: CER médio H=0% V=0% (4 imgs sintéticas); limiar proposto 15% | — | MLS-01 parcial (falta TSK-001 evidência real + TSK-003) | 1. TSK-001 crop real (opcional reforço). 2. TSK-003 FreeLLMAPI. 3. Formalizar DEC-03 em ADR após manga real. |
| 2026-12-29 | PoC 0.3 executada (TSK-003) | Texto japonês enviado ao FreeLLMAPI real em `127.0.0.1:31415/v1` | Contrato OpenAI-compatible confirmado para `/models` e `/chat/completions` | Runner Node + chave externa via `.env` | Sem vazamento de chave; somente texto enviado | `poc/ocr/TRANSLATION_RESULTS.md`: GET 71ms, POST 60722ms, PASS; entrada `漫画の翻訳`, saída `Tradução de mangá`, modelo `auto` | — | MLS-01 parcial (falta evidência real TSK-001) | 1. Integrar TSK-016 no Service Worker. 2. Adaptar manifest/CSP para o endpoint real. 3. Prosseguir TSK-004 gate. |
| 2026-12-30 | TSK-004 iniciada e concluída | Repositório novo já existente com frontend React/TS/Vite MV3; backend próprio não presente | Mantém MIT e separação da base READXX original | `LICENSE`, `README.md`, metadata npm e `.gitignore` atualizados; artefatos CRX/PEM removidos | Nenhum código Spring/PostgreSQL/Redis/JWT detectado no checkout | `npm run build` PASS; repositório sem diretório de backend | — | MLS-02 em preparação | Prosseguir TSK-005: validar manifest/CSP/host_permissions |
| 2026-12-30 | TSK-005 iniciada e concluída | Manifest MV3 precisa habilitar comunicação com FreeLLMAPI em `localhost:3001` | Mínimo privilégio: permitir somente o host local necessário | Manifest já configurado com `host_permissions` e CSP restrita; build gerado e manifesto de `dist/` validado | Nenhuma abertura ampla como `connect-src *`; schema remoto não pôde ser consultado durante build, sem erro de código | `npm run build` PASS; fonte e `dist/manifest.json` confirmam `http://localhost:3001/*` e `connect-src http://localhost:3001` | — | TSK-005 concluída; TSK-006 prepara validação real no Opera | Executar TSK-006: carregar extensão não empacotada no Opera e confirmar popup/console |
| 2026-12-30 | TSK-006 iniciada e concluída | Validar carregamento e ativação real no Opera GX | — | Build PASS; carga não empacotada confirmada manualmente; popup visível | Nenhum erro impeditivo confirmado pelo usuário | `poc/opera/TSK-006.md`; card e popup confirmados manualmente | — | MLS-02 alcançado | Prosseguir TSK-008 após DEC-04 |
| 2026-12-30 | TSK-007 iniciada e concluída como definição | Conjunto OCR com 24 imagens em 4 categorias e referências | BR-002 exige demonstração com imagem real; sintéticas não substituem aprovação | Gerador reprodutível, manifesto JSON, CSV e relatório de limites | Sem aquisição de manga real; licença/origem ainda pendente | `poc/ocr/HOMOLOGATION_SET.md`; 24 fixtures originais em `poc/ocr/fixtures/` | — | Suíte preparada para TSK-015 | TSK-015 exige imagens reais autorizadas antes da homologação formal |

---

## Status atual (2026-12-30)

| Dimensão | Valor |
| --- | --- |
| TSKs planejadas | 32 |
| TSKs implementadas | 0 (produto); **3 spikes/Tarefas evidenciados (TSK-002/TSK-003/TSK-007)** |
| TSKs validadas | TSK-002 (fixtures sintéticas); TSK-003 (contrato real e tradução PT-BR); TSK-006 (Opera GX); TSK-007 (conjunto sintético definido; manga real pendente) |
| AC executados | AC-05/06 preliminares em fixtures; AC-09 preliminar em texto real; AC-01/02 validados no Opera; homologação formal pendente |
| Milestones atingidos | 0 / 7 (MLS-01 parcial) |
| Riscos abertos | 6 (RSK-01 mitigado em tipografia limpa; manga real ainda aberto) |
| Gates | A: CONDITIONAL GO; B: não avaliado |
| Decisões pendentes | DEC-03 (preliminar Tesseract.js), DEC-04, meta CER formal, TSK-001/003 |
