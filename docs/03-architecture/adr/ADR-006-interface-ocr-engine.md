# ADR-006 — Interface plugável para OcrEngine

| Metadado | Valor |
| --- | --- |
| Data | 2026-12-28 |
| Status | **Proposed** |
| Responsável | eriks |
| Revisão | — |
| Requisitos | FR-005, FR-006, NFR-MAINT-001 |

## Contexto e problema

NFR-MAINT-001 exige que o motor OCR seja um **módulo independente/substituível**. A escolha entre Tesseract.js, PaddleOCR.js ou outro mecanismo (DEC-03) será feita após a PoC 0.2 (TSK-002). A arquitetura deve suportar esta mudança sem impactar o resto do sistema.

## Alternativas

1. **Interface `OcrEngine`** (proposto)
   - Define contrato estável: `initialize()`, `recognize(blob)`, `getStats()`
   - Implementações podem variar (Web Worker diferente, modelo diferente)
   - **Estado:** Proposto

2. **Hardcode no código** (alternativa descartada)
   - Acoplamento forte.
   - Dificulta substituição.
   - **Descartado** — viola NFR-MAINT-001.

## Decisão

Definir `OcrEngine` como interface plugável. O componente M04 (Motor OCR) dependerá dessa abstração, não de uma implementação concreta.

```typescript
interface OcrEngine {
  initialize(): Promise<void>;
  recognize(imageBlob: Blob): Promise<OcrResult>;
  getStats?(): OcrStats;
}
```

A implementação concreta (Tesseract.js ou PaddleOCR.js) será injetada via dependência ou configurável via `import()` dinâmico.

**Condições de revisão:**
- PoC 0.2 (TSK-002) valida que qualquer alternativa pode ser injetada.
- TSK-013 (Web Worker) confirma que OCR não bloqueia UI independentemente da implementação.

## Consequências

**Benefícios:**
- Satisfaz NFR-MAINT-001.
- Permite experimentação pós-PoC sem refatoração de M01-M06.
- Facilita testes com mocks.

**Riscos:**
- Pequena sobrehead para abstração (desprezível).
- Interface deve ser projetada com antecedência para não ser limitante.