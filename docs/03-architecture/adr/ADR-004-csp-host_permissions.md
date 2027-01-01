# ADR-004 — Ajuste de CSP e host_permissions para endpoints loopback

| Metadado | Valor |
| --- | --- |
| Data | 2026-12-28 |
| Status | **Accepted** |
| Responsável | eriks |
| Revisão | 2026-12-30 — TSK-005: manifesto fonte e `dist/manifest.json` validados |
| Requisitos | SEC-004, IR-001, NFR-COMPAT-001, DEC-04 |

## Contexto e problema

O FreeLLMAPI é o provedor local de tradução. A PoC 0.3 validou o endpoint `http://127.0.0.1:31415/v1`; permissões e CSP devem permitir essa origem e evitar abrir outros hosts ou portas.

## Alternativas

1. **Permitir somente `127.0.0.1:31415`** (decidido; endpoint validado no PoC 0.3)
   - Vantagens:
     - Aceita o endpoint local validado `http://127.0.0.1:31415/v1`.
     - Limita conexões a um único host e porta; não permite hosts remotos nem outras portas.
   - Desvantagens:
     - A porta precisa ser alterada no manifesto se o serviço local mudar de porta.

2. **Remover CSP `connect-src` (usar default do navegador)**
   - Não viável — MV3 obriga CSP explícito para extensões.

3. **Usar `webRequest` API para redirecionar**
   - Não aplicável — é para modificar requisições, não habilitar conexão.

## Decisão

Modificar o manifest para:
- `connect-src`: `http://127.0.0.1:31415`, além de `'self'`.
- `host_permissions`: `http://127.0.0.1:31415/*` (SW precisa delegação).
- O cliente também valida que o endpoint usa HTTP e um dos dois hosts loopback.

**Condições de revisão:**
- PoC 0.3 (TSK-003) valida que `POST /chat/completions` funciona do Service Worker.
- NFR-COMPAT-001 (TSK-006) confirma que o ajuste funciona no Opera real.

## Consequências

**Benefícios:**
- Extensão pode comunicar-se com FreeLLMAPI local.
- CSP permite evoluuir para outros endpoints se necessário.

**Riscos:**
- Mudanças futuras do host ou porta do serviço exigem atualizar CSP e `host_permissions`.
