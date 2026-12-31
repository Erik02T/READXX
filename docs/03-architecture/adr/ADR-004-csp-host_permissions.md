# ADR-004 — Ajuste de CSP e host_permissions para endpoints loopback

| Metadado | Valor |
| --- | --- |
| Data | 2026-12-28 |
| Status | **Accepted** |
| Responsável | eriks |
| Revisão | 2026-12-30 — TSK-005: manifesto fonte e `dist/manifest.json` validados |
| Requisitos | SEC-004, IR-001, NFR-COMPAT-001, DEC-04 |

## Contexto e problema

O FreeLLMAPI é o provedor local de tradução. A configuração permite uma porta local customizada e há ambientes usando tanto `localhost` quanto `127.0.0.1`. Permitir somente `localhost:3001` bloqueia chamadas legítimas a outras portas loopback, mesmo com o serviço ativo.

## Alternativas

1. **Permitir somente hosts loopback em qualquer porta** (decidido)
   - Vantagens:
     - Aceita a porta configurada para o serviço local.
     - Limita conexões a `localhost` e `127.0.0.1`; não permite hosts remotos.
   - Desvantagens:
     - A CSP permite portas arbitrárias nesses dois hosts locais.

2. **Remover CSP `connect-src` (usar default do navegador)**
   - Não viável — MV3 obriga CSP explícito para extensões.

3. **Usar `webRequest` API para redirecionar**
   - Não aplicável — é para modificar requisições, não habilitar conexão.

## Decisão

Modificar o manifest para:
- `connect-src`: `http://localhost:*` e `http://127.0.0.1:*`, além de `'self'`.
- `host_permissions`: `http://localhost/*` e `http://127.0.0.1/*` (SW precisa delegação).
- O cliente também valida que o endpoint usa HTTP e um dos dois hosts loopback.

**Condições de revisão:**
- PoC 0.3 (TSK-003) valida que `POST /chat/completions` funciona do Service Worker.
- NFR-COMPAT-001 (TSK-006) confirma que o ajuste funciona no Opera real.

## Consequências

**Benefícios:**
- Extensão pode comunicar-se com FreeLLMAPI local.
- CSP permite evoluuir para outros endpoints se necessário.

**Riscos:**
- Todas as portas locais desses hosts são permitidas, mas conexões a hosts não-loopback continuam bloqueadas pelo CSP e validador do cliente.