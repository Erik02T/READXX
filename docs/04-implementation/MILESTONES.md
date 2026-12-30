# Milestones — Manga Translator MVP

| Metadado | Valor |
| --- | --- |
| Versão / status | v0.1 — Draft |
| Data | 2026-12-28 |
| Fonte canônica | BACKLOG.md (TSK), ACCEPTANCE_CRITERIA.md (AC) |

---

## MLS-01 — PoC Aprovada

- **Objetivo / resultado:** As 3 hipóteses técnicas (captura, OCR JP, FreeLLMAPI) validadas com evidência.
- **Escopo in/out:** TSK-001/002/003. Fora: qualquer implementação de produto.
- **Pré-condições:** Opera acessível; FreeLLMAPI rodando em localhost:3001 (para TSK-003).
- **Critérios de saída (gate):**
  - Imagem recortada sem deslocamento (AC-03/04).
  - Texto JP horizontal E vertical reconhecido localmente (AC-05/06; BR-002).
  - Tradução recebida via FreeLLMAPI (AC-09; HYP-01 resolvida).
- **Evidências exigidas:** Screenshots; transcrições de referência; log de requisição (sem chave).
- **Riscos:** RSK-01/02. Se PoC falhar → NO-GO para F02+; replanejar (possível redução de escopo via CR).
- **Data:** Sem data (estimativa do plano: 4–8h total; não é compromisso).
- **Estado:** Parcial — TSK-002 evidenciado (`poc/ocr/`); TSK-001 (crop real) e TSK-003 pendentes.

---

## MLS-02 — Extensão Ativa

- **Objetivo / resultado:** Extensão instalável e ativável no Opera (walking skeleton).
- **Escopo in/out:** TSK-004/005/006. Fora: seleção, OCR, tradução.
- **Pré-condições:** MLS-01 aprovada.
- **Critérios de saída:** Console limpo ao carregar (AC-01); popup abre ao clicar no ícone (AC-02).
- **Evidências:** Captura de tela + console.
- **Riscos:** RSK-04 (compatibilidade Opera). Se APIs MV3 não suportadas → contingência (Chromium ou API alternativa).
- **Data:** Sem data.
- **Estado:** **Atingido** - TSK-006 confirmada manualmente no Opera GX; AC-01/02 PASS.

---

## MLS-03 — Seleção & Captura Funcional

- **Objetivo / resultado:** Usuário seleciona região → Blob de imagem correto; cancelamento limpo.
- **Escopo in/out:** TSK-008/009/010. Fora: OCR, tradução.
- **Pré-condições:** MLS-02; DEC-04 (injeção) decidida.
- **Critérios de saída:** AC-03/04/16.
- **Evidências:** Imagem recortada confere com área visual (zoom 100/150); log de coordenadas; cancelamento → IDLE.
- **Riscos:** NFR-COMPAT-001.
- **Data:** Sem data.
- **Estado:** Planejado.

---

## MLS-04 — OCR Homologado

- **Objetivo / resultado:** OCR japonês (horizontal + vertical) no conjunto de homologação, CER dentro da meta aprovada.
- **Escopo in/out:** TSK-011/012/013/014/015. Fora: tradução.
- **Pré-condições:** MLS-03; DEC-03 (mecanismo) decidida; C3 (meta CER) aprovada; TSK-007 (conjunto de imagens).
- **Critérios de saída:** AC-05/06/07; NFR-PERF-001/002 (se meta aprovada).
- **Evidências:** Relatório CER (referência vs. reconhecimento por imagem); tempo de processamento.
- **Riscos:** RSK-01 residual (se CER acima da meta → CR para redefinir meta ou mecanismo).
- **Data:** Sem data.
- **Estado:** Planejado.

---

## MLS-05 — Tradução Funcional

- **Objetivo / resultado:** Texto (original ou editado) → PT-BR/EN via FreeLLMAPI; falhas tratadas; modelos listáveis.
- **Escopo in/out:** TSK-016/017/018/019/020/021. Fora: UI de resultados (E05).
- **Pré-condições:** MLS-01 (contrato validado); TSK-005 (CSP).
- **Critérios de saída:** AC-09/10/11/12/13/14.
- **Evidências:** Saída traduzida; mensagens de erro observáveis; lista de /models.
- **Riscos:** RSK-03 (cota).
- **Data:** Sem data.
- **Estado:** Planejado.

---

## MLS-06 — Fluxo Completo

- **Objetivo / resultado:** Seleção → OCR → edição → tradução → exibição → cópia; configs persistentes; chave protegida.
- **Escopo in/out:** TSK-022/023/024/025/026/027. Fora: QA integral (E07).
- **Pré-condições:** MLS-04 + MLS-05.
- **Critérios de saída:** AC-08/15/17 + demonstração guiada do fluxo completo.
- **Evidências:** Demonstração + screenshots.
- **Riscos:** Integração entre módulos.
- **Data:** Sem data.
- **Estado:** Planejado.

---

## MLS-07 — MVP Homologado

- **Objetivo / resultado:** Todos AC-01..17 executados; 10 ciclos; benchmark; auditoria de segurança; pacote + docs.
- **Escopo in/out:** TSK-028/029/030/031/032. DoD completo (SRS §5.2).
- **Pré-condições:** MLS-06.
- **Critérios de saída:** Todos AC + NFR-REL-001 + DoD §5.2.
- **Evidências:** Relatório QA; evidências por AC; ZIP empacotado; README de instalação.
- **Riscos:** Regressões; NFR-REL-001 (estabilidade).
- **Data:** Sem data.
- **Estado:** Planejado.

---

> **Nota:** Nenhum milestone conclui por data. Conclui por evidência (AC executados). "Planejado" ≠ "Iniciado" ≠ "Concluído".
