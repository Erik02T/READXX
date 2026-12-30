# ADR-004 — Ajuste de CSP e host_permissions para localhost:3001

| Metadado | Valor |
| --- | --- |
| Data | 2026-12-28 |
| Status | **Proposed** |
| Responsável | eriks |
| Revisão | 2026-12-30 — TSK-005: manifesto fonte e `dist/manifest.json` validados |
| Requisitos | SEC-004, IR-001, NFR-COMPAT-001, DEC-04 |

## Contexto e problema

O FreeLLMAPI (endpoint local `http://localhost:3001/v1`) é o provedor de tradução. O manifest atual do READXX tem `connect-src` fixado em `api.readxx.app` (EVD-01), o que **bloqueia** chamadas a `localhost:3001`. IR-001 precisa ser implementado.

## Alternativas

1. **Adicionar `http://localhost:3001` ao CSP `connect-src`** (proposto)
   - Vantagens:
     - Mínima mudança de manifest.
     - Mantém `api.readxx.app` como fallback (não usado, mas não quebra).
   - Desvantagens:
     - Exposição de rede mínima apenas a localhost.
     - Precisa sincronizar com `host_permissions` se usar fetch em SW.

2. **Remover CSP `connect-src` (usar default do navegador)**
   - Não viável — MV3 obriga CSP explícito para extensões.

3. **Usar `webRequest` API para redirecionar**
   - Não aplicável — é para modificar requisições, não habilitar conexão.

## Decisão

Modificar o manifest para:
- `connect-src: http://localhost:3001 api.readxx.app` (ou usar wildcard `connect-src *`)
- `host_permissions: ["http://localhost:3001/*"]` (SW precisa delegação)
- Manter `api.readxx.app` como fallback (não usado atualmente)

**Condições de revisão:**
- PoC 0.3 (TSK-003) valida que `POST /chat/completions` funciona do Service Worker.
- NFR-COMPAT-001 (TSK-006) confirma que o ajuste funciona no Opera real.

## Consequências

**Benefícios:**
- Extensão pode comunicar-se com FreeLLMAPI local.
- CSP permite evoluuir para outros endpoints se necessário.

**Riscos:**
- CSP muito aberta (`connect-src *`) aumenta superfície de ataque.
- `localhost` pode não ser confiável em algumas configurações de rede (VPNs corporativos, etc.).