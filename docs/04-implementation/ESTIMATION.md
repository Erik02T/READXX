# Estimativas e Capacidade — Manga Translator MVP

| Metadado | Valor |
| --- | --- |
| Versão / status | v0.1 — Draft |
| Data | 2026-12-28 |
| Fonte canônica | BACKLOG.md (TSK), EVD-08 (estimativa do plano) |

---

## Estimativas por tarefa

| EST / TSK | Método / unidade | Faixa (O–P) | Origem / premissas | Confiança / risco |
| --- | --- | --- | --- | --- |
| TSK-001 (PoC 0.1) | Intuição + EVD-08 | 1–2h | Plano técnico (Inferida); captura captureVisibleTab é API conhecida | Baixa (sem dados locais) |
| TSK-002 (PoC 0.2) | Intuição + EVD-08 | 1–3h | Tesseract.js/PaddleOCR.js; vertical é a variável de risco | **Baixa** (RSK-01) |
| TSK-003 (PoC 0.3) | Intuição + EVD-08 | 1–2h | HYP-01 não validada; se contrato diferir, +1h | **Baixa** (HYP-01) |
| TSK-004 (repo novo) | Intuição | 1h | Cópia + remoção de backend; MIT | Média |
| TSK-005 (CSP/manifest) | Intuição | 0.5–1h | Ajuste de 1–2 linhas + host_permissions | Média |
| TSK-006 (validação Opera) | Intuição | 0.5h | Carregar extensão não-empacotada | Média |
| TSK-007 (conjunto OCR) | Intuição | 2–4h | Seleção de 20+ imagens + transcrição de referência | **Baixa** (depende de material) |
| TSK-008 (overlay seleção) | Intuição | 3–5h | Shadow DOM + coordenadas com zoom; DEC-04 pendente | Baixa–Média |
| TSK-009 (captura/recorte) | Intuição | 2–3h | captureVisibleTab + canvas crop | Média |
| TSK-010 (cancel/validação) | Intuição | 1h | Máquina de estados §4.1 | Média |
| TSK-011 (integração OCR) | Intuição | 4–8h | DEC-03 pendente; Tesseract vs. Paddle diferem em esforço | **Baixa** |
| TSK-012 (OCR vertical) | Intuição | 2–4h | RSK-01; mecanismo vertical pode ser limitado | **Baixa** |
| TSK-013 (Web Worker) | Intuição | 2–3h | Isolamento + comunicação | Média |
| TSK-014 (normalização/erros) | Intuição | 1–2h | Tratamento de saída + edge cases | Média |
| TSK-015 (homologação OCR) | Intuição | 2h | Execução do conjunto + cálculo CER | Média |
| TSK-016 (FreeLLMAPIClient) | Intuição | 3–5h | Cliente HTTP + auth + contexto privilegiado | Média |
| TSK-017 (/models) | Intuição | 1–2h | GET + UI de seleção | Média |
| TSK-018 (prompts PT/EN) | Intuição | 1–2h | Template de prompt + parâmetros | Média |
| TSK-019 (idiomas config) | Intuição | 1h | Seleção livre + validação | Média |
| TSK-020 (tratar falhas) | Intuição | 2–3h | try/catch + mensagens + timeout | Média |
| TSK-021 (validar prompt) | Intuição | 0.5h | Revisão do template | Alta |
| TSK-022 (painel resultados) | Intuição | 3–4h | Shadow DOM + componentes React | Média |
| TSK-023 (edição) | Intuição | 1–2h | Input editável + estado | Média |
| TSK-024 (copiar) | Intuição | 0.5–1h | navigator.clipboard / execCommand | Alta |
| TSK-025 (persistir configs) | Intuição | 2–3h | chrome.storage.local + UI de config | Média |
| TSK-026 (proteger chave) | Intuição | 1–2h | Verificação de escopo + sanitização | Média |
| TSK-027 (auditoria permissões) | Intuição | 1h | Revisão do manifest | Alta |
| TSK-028 (QA integral) | Intuição | 3–4h | Executar roteiro QA01–17 | Média |
| TSK-029 (10 ciclos) | Intuição | 1h | 10× fluxo completo | Alta |
| TSK-030 (benchmark OCR) | Intuição | 1h | Cronômetro em Worker | Alta |
| TSK-031 (auditoria segurança) | Intuição | 1–2h | Inspeção + demonstração | Média |
| TSK-032 (empacotar + docs) | Intuição | 1–2h | ZIP + README | Alta |

---

## Agregado (faixa, não compromisso)

| Escopo | Faixa total |
| --- | --- |
| Now (TSK-001..007) | 7.5–16h |
| Next (TSK-008..015) | 18–33h |
| Later (TSK-016..032) | 25–38h |
| **MVP completo** | **~50–87h** (faixa ampla; sem base empírica local) |

> **Nota:** O plano técnico (EVD-08) estima PoC em 4–8h. Este plano estima 3–7h para TSK-001..003 (coerente). O total é **não-compromisso**: sem dados de velocidade do desenvolvedor, sem base empírica, e com DEC-03/04 em aberto.

---

## Capacidade

| Aspecto | Valor |
| --- | --- |
| Desenvolvedor | eriks (único; conhecido) |
| Disponibilidade | **Desconhecida** (janela, horas/dia, interrupções) |
| Agentes de IA em paralelo | Possível (coordenação de contratos necessária); não presumir disponibilidade |
| Manutenção / revisão | Não estimada separadamente; incluir em WIP = 1 |
| Conclusão | **A17 — Capacidade: desconhecida.** Não se promete prazo. |

---

## Sequência e previsões

- **Sem CPM calculável:** durações em faixa larga + dependências com gates de decisão (DEC-03/04) impedem cronograma de Gantt confiável.
- **Sequência mínima (caminho crítico):** TSK-001 → 002 → 003 → 004 → 005 → 006 → 008 → 009 → 010 → 011 → 012 → 014 → 015 → 016 → 018 → 022 → 028 → 032.
- **Paralelismo:** Após TSK-004: TSK-008 (E02) ∥ TSK-011 (E03) ∥ TSK-016 (E04).
- **Prazo externo:** Não identificado. Nenhum compromisso de data registrado.
