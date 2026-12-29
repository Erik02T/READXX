# Contratos de APIs e Integrações — Manga Translator MVP

Documentação dos contratos externos e internos. O contrato canônico deste incremento.

---

## Integração IR-001 — FreeLLMAPI (OpenAI-compatible)

| Campo | Valor |
| --- | --- |
| **ID contrato** | IR-001 |
| **Tipo** | HTTP REST (OpenAI-compatible) |
| **Endpoint base** | `http://localhost:3001/v1` **(hipótese HYP-01, a validar)** |
| **Consumidor** | Extensão Manga Translator (SW) |
| **Provedor** | FreeLLMAPI local (usuário/instalação) |
| **Status** | Proposto — PoC 0.3 decide viabilidade |

### Operações disponíveis

| Operação | Método | Path | Payload mínimo | Success → | Erro → |
| --- | --- | --- | --- | --- | --- |
| Listar modelos | GET | `/models` | — | `{ data: [{ id: string }] }` | 503/Service Unavailable |
| Chat completions | POST | `/chat/completions` | `{ model, messages[], temperature? }` | `{ choices: [{ message: { content } }], usage? }` | 401/Key inválida; 429/Rate limit; 500/Server error |

### Exemplo de requisição (tradução)

```json
POST http://localhost:3001/v1/chat/completions
{
  "model": "gpt-4o-mini",  // dinâmico (FR-014)
  "messages": [
    {"role": "system", "content": "Traduza o texto a seguir do japonês para o português do Brasil. Contexto: mangá."},
    {"role": "user", "content": "テスト"}
  ],
  "temperature": 0.3
}
```

### Campos obrigatórios

| Campo | Tipo | Obrigatório? | Observação |
| --- | --- | --- | --- |
| endpoint | string | Sim | Base URL; validado no PoC 0.3 |
| apiKey | string | Sim | Chave unificada; nunca no content script |
| model | string | Sim | Identificador do modelo (dinâmico via `/models`) |

### Condições de uso

- **FR-001:** Autenticação via header `Authorization: Bearer <apiKey>`
- **FR-009:** Apenas texto (nunca imagem) — BR-001
- **FR-015:** Timeout 15s; retry máximo 2; erros exibidos como AC-13/14

---

## Mensagens runtime — chrome.runtime (IR-002)

| Campo | Valor |
| --- | --- |
| **ID** | IR-002 |
| **Tipo** | Chrome messaging (runtime) |
| **Partes** | Content Script ↔ Service Worker ↔ Popup |
| **Status** | Confirmado (base READXX) |

### Mensagens principais

| Tipo | Origem | Destino | Payload | Propósito |
| --- | --- | --- | --- | --- |
| `START_SELECTION` | Popup | Content | — | Ativa overlay |
| `CAPTURE_REGION` | Content | Content | `{x, y, w, h, scale}` | Receber coordenadas |
| `OCR_IMAGE` | Content/SW | Content/SW | `{blob}` | Processar imagem |
| `TRANSLATE_TEXT` | Content/SW | SW | `{text, lang}` | Enviar texto para API |
| `TRANSLATION_RESULT` | SW | Content | `{text, source}` | Receber tradução |
| `CONFIG_UPDATE` | Popup | SW | `Config` | Atualizar configuração |

> Os tipos são definidos em `shared/messages.ts` (READXX base). Novos tipos adicionais para OCR e fluxo completo serão herdados/extensos.

---

## Armazenamento — chrome.storage.local (IR-003)

| Campo | Valor |
| --- | --- |
| **ID** | IR-003 |
| **_tipo** | Chrome Storage API |
| **Partes** | Popup, Service Worker |
| **Status** | Confirmado (base READXX) |

### Schema do `Config`

```typescript
interface Config {
  endpoint: string;      // default: "http://localhost:3001/v1"
  apiKey: string;        // sensível, só SW acessa
  model: string;         // dinâmico, via /models
  targetLang: string;    // "pt-BR" | "en" (pode ser outro)
  ocrPreferences?: {    // opcional
    language: "jpn_horizontal" | "jpn_vertical";
  };
}
```

- **AC-15:** Config persiste após reinício do Opera.
- **AC-13:** Chave nunca visível no popup; leitura apenas SW.

---

## Consumeres dos contratos

| Contrato | Consumidor(s) | Uso |
| --- | --- | --- |
| IR-001 | M05 FreeLLMAPI Client | Traduzir texto |
| IR-002 | M01 Shell Core, M02, M03, M04, M05, M06 | Orquestração de fluxo |
| IR-003 | M01 (popup para SW), M05, M06, M07 | Configurações persistentes |

---

## Versões e evolução

- **v0.1:** Definição inicial (PROPOSTO) — baseada no handoff Fase 02→03.
- **v0.2:** **APROVADO** (quando IR-001 validado em PoC 0.3).
- **v0.0:** **DESCARTADO** (leitura apenas do READXX, não aplicável ao novo contrato).

> Mudanças em FR/BR podem requerer nova versão; mudanças em interfaces internas (IR-002) seguem CR para Fase 02. IR-001 mudança de endpoint ou modelo é comportado por FR-014.