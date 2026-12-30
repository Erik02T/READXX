# ADR-002 — Motor OCR como módulo plugável

| Metadado | Valor |
| --- | --- |
| Data | 2026-12-28 |
| Status | **Proposed** (PoC 0.2: Tesseract.js preliminar) |
| Responsável | eriks |
| Revisão | 2026-12-29 — PoC 0.2 (`poc/ocr/RESULTS.md`): H/V CER 0% em fixtures sintéticas com `jpn`/`jpn_vert`; formalizar após manga real |
| Requisitos | FR-005, FR-006, NFR-PERF-001, NFR-MAINT-001, BR-002 |

## Contexto e problema

O OCR precisa reconhecer **japonês horizontal e vertical** localmente, sem enviar imagem a terceiros. O motor anterior do READXX (`OcrService.java`) não reconhece caracteres (EVD-03) e deve ser substituído. Além disso, NFR-MAINT-001 exige que OCR e tradução sejam módulos independentes/substituíveis.

## Alternativas

1. **Tesseract.js (WASM)**
   - Vantagens: comunidade ativa, pequeno bundle para textos simples
   - Desvantagens: não reconhece bem kana/kanji sem treinamento; suporte vertical limitado
   - **Estado:** Candidato, viabilidade testada em PoC 0.2 (TSK-002)

2. **PaddleOCR.js (WASM)**
   - Vantagens: suporte superior a Japonês, incluindo vertical; arquitetura modular
   - Desvantagens: modelo maior; bundle pode exceder limite Opera; build mais complexo
   - **Estado:** Candidato, viabilidade testada em PoC 0.2 (TSK-002)

3. **Usar OCR do navegador (API experimental)**
   - Não disponível; sem suporte oficial

4. **Manter `OcrService.java` (READXX)**
   - Discartado — backend fora do escopo (DEC-02); não reconhece caracteres (EVD-03)

## Decisão

Definir `OcrEngine` como interface plugável (ADR-006) com implementação escolhida **após PoC 0.2**. A decisão de implementação (Tesseract.js vs. PaddleOCR.js) será **DEC-03** (aberta), transportada de SOURCES_AND_DECISIONS.md.

**Condições de revisão:**
- PoC 0.2 (TSK-002) comprova que a alternativa escolhida reconhece JP horizontal e vertical com CER ≤ 15% (C3).
- Bundle cabe no limite Opera (< 8MB).

## Consequências

**Benefícios:**
- Arquitetura limpa com injeção de dependência.
- Facilita substituição futura (ex.: migrar para modelo mais eficiente).
- Satisfaz NFR-MAINT-001.

**Riscos:**
- PoC 0.2 pode falhar (OCR vertical não funciona) → FR-006 passa a Should ou é descartado.
- Modelo maior que o esperado pode quebrar bundle limit.