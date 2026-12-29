# Riscos Arquiteturais e Dívida Técnica — Manga Translator MVP

| Metadado | Valor |
| --- | --- |
| Projeto / incremento | READXX_2.0 — Manga Translator MVP (Fase 03) |
| Versão / status | v0.1 — Proposed |
| Responsável / atualização | eriks / 2026-12-28 |
| Fonte canônica | SRS §8; SOURCES_AND_DECISIONS.md; RISK_REGISTER.md (Fase 04) |

## Riscos arquiteturais (ARK)

> ARK = risco que afeta a arquitetura; RSK = risco de implementação (canônico em `docs/04-implementation/RISK_REGISTER.md`). O ARK referencia o RSK sem duplicar tratamento.

| ARK | Origem / evidência | Causa / cenário | Impacto / probabilidade | Severidade | Bloqueante | Tratamento / condição | Owner | Encerramento | Estado |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **ARK-01** | ASR-01; RSK-01 | Mecanismo OCR (DEC-03) não homologado; vertical JP pode não funcionar no navegador | Alto / Alto | high | **Não** (condiciona decisão, não o desenho — ADR-002 mantém fronteira plugável) | PoC 0.2 (TSK-002) + BR-002; ADR-002 permite trocar implementação | eriks | Evidência MLS-01 (CER + transcrições) | Aberto — encaminhado à PoC |
| **ARK-02** | ASR-02; RSK-01 | Meta CER ≤ 15% **proposta** (C3) sem conjunto de homologação definido | Médio / Médio | medium | Não (TSK-007 define conjunto; TSK-015 mede) | TSK-007 + aprovação da meta | eriks | Registro do limite + relatório CER (TSK-015) | Aberto |
| **ARK-03** | ASR-03; RSK-04; DEC-04 | Compatibilidade Opera com content script declarado + zoom ainda não validada | Médio / Alto | medium | Não (ADR-003 tem contingência: alternativa `scripting` avaliável em F01) | Validação F01 (TSK-006) | eriks | Extensão carrega e overlay funciona no Opera real | Aberto |
| **ARK-04** | ASR-05; RSK-02; SEC-004 | CSP `connect-src` atual (`api.readxx.app`) bloqueia chamada local; ajuste depende de PoC 0.3 | Alto / Alto | high | Não (ADR-004 define o ajuste; contingência = proxy local, exigiria CR por CST-004) | ADR-004 + PoC 0.3 (TSK-003) + TSK-005 | eriks | POST /chat/completions no SW com CSP ajustada | Aberto — encaminhado à PoC |
| **ARK-05** | ASR-06; HYP-01; RSK-02 | Contrato FreeLLMAPI é **hipótese** (EVD-07): endpoints, payload e chave não verificados independentemente | Médio / Alto | medium | Não (ADR-004/contratos mantidos como proposta; M05 implementa contra o contrato esperado) | PoC 0.3 (TSK-003) valida IR-001 | eriks | Requisições reais `/models` + `POST /chat/completions` no Opera | Aberto — encaminhado à PoC |

## Dívida técnica (TD)

| TD | Descrição | Origem | Tratamento | Estado |
| --- | --- | --- | --- | --- |
| **TD-01** | Bundle do OCR (WASM + modelo JP) pode aproximar-se do limite prático da extensão (opera em ~8–10 MB; sem limite oficial confirmado) | CST-004; DEC-03 | Medir em F03 (TSK-013); otimizar (compressão de modelo, carga sob demanda) se exceder; gatilho de CR se inviabilizar | Registrada |
| **TD-02** | i18n da UI da extensão fora do incremento (MVP PT-BR apenas); ausência justificada | AC §cobertura (lacuna) | Revisar em incremento futuro; registro, sem ação no MVP | Registrada |
| **TD-03** | Acessibilidade não especificada no incremento; ausência justificada (MVP desktop, sem nível alvo) | AC §cobertura (lacuna) | Definir nível alvo em incremento futuro | Registrada |

## Nota de integridade

- Nenhum risco crítico aberto bloqueante. RSK-01/02 (Alto) são **encaminhados** à PoC (C-P1/C-P2 da Fase 04) — o desenho arquitetural (módulos plugáveis, ADR-002/003/004) foi construído para ser robusto a qualquer resultado da PoC, preservando reversibilidade das decisões dependentes.
- Mitigações aqui descritas são **suficiência de desenho**, não afirmação de implementação ou teste executado.
- Riscos da Fase 04 (RSK-05, RSK-06) não são riscos arquiteturais; permanecem no RISK_REGISTER canônico da Fase 04.