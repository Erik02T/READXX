# ADR-003 — Injeção do seletor via content script declarado (sem scripting permission)

| Metadado | Valor |
| --- | --- |
| Data | 2026-12-28 |
| Status | **Proposed** |
| Responsável | eriks |
| Revisão | — |
| Requisitos | FR-002, FR-003, NFR-COMPAT-001, DEC-04 |

## Contexto e problema

Para ativar o modo de seleção de região (FR-002), a extensão precisa injetar um overlay sobre a página. O manifest atual do READXX não tem permissão `scripting` (EVD-01). DEC-04 é a decisão proposta sobre como injetar o seletor.

## Alternativas

1. **Content script declarado + Shadow DOM** (proposto)
   - Vantagens:
     - Já usado no READXX (`FloatingToolbar.tsx`, `content.ts`) — reaproveitável
     - Compatível com Opera MV3 (EVD-05)
     - Isolamento garantido via Shadow DOM
   - Desvantagens:
     - Precisa validar coordenadas com zoom dinâmico (TSK-008)
     - Não é possível selecionar texto via API (requer `scripting` em alguns casos)
   - Estado: Proposto em DEC-04

2. **`scripting` permission + `chrome.scripting.executeScript`**
   - Vantagens: API oficial MV3; permite injetar em qualquer página
   - Desvantagens:
     - Manifest atual **sem** `scripting` (EVD-01) → requer alteração
     - CSP `connect-src` travado em `api.readxx.app` → pode exigir redefinição
     - Opera pode diferir de Chromium em comportamento da permissão
   - Estado: Em avaliação; PoC/F01 decide (TSK-006)

3. **Não injetar seletor (apenas popup)**
   - Inviável — não resolve FR-002/003

## Decisão

Adotar o **content script declarado** com Shadow DOM como método padrão, reaproveitando a estrutura existente do READXX. A alternativa `scripting` será avaliada na F01 (TSK-006) caso o declared falhe em algum caso de uso.

**Condições de revisão:**
- TSK-006 valida que o content script injetado funciona no Opera real com todas as páginas testadas.
- Coordenadas de seleção são corretas mesmo com zoom dinâmico (AC-04).

## Consequências

**Benefícios:**
- Zero alteração de manifest se compatível (reaproveitamento READXX).
- Fronteira clara entre página (isolado) e extensão (privilegiado).
- Menor superfície de ataque que `scripting` genérico.

**Riscos:**
- Pode haver limites de compatibilidade com páginas que bloqueiam content scripts.
- Validação no Opera real é crítica (RSK-04, NFR-COMPAT-001).