# Security Architecture — Manga Translator MVP

---

## Mapa de riscos e controles

| ID | Ativo / fluxo | Ameaça | Controle | Evidência |
| --- | --- | --- | --- | --- |
| THR-01 | Chave API | Exposição em content script ou código-fonte | Chave lida apenas pelo Service Worker (SW); **nunca** no content script (SEC-001) | Inspeção estática + demonstração (AC-13) |
| THR-02 | Imagens capturadas | Upload de imagem a terceiros | OCR e tradução recebem **apenas texto**; imagem nunca sai do navegador (BR-001) | Código fonte (M04/M05); inspeção de rede |
| THR-03 | CSP insuficiente | Chamada bloqueada ou exceção de segurança | `connect-src` e `host_permissions` limitados a `http://127.0.0.1:31415` (SEC-004) | Manifest revisado; PoC 0.3 (AC-14) |
| THR-04 | Permissões excessivas | Superfície de ataque maior | Apenas `storage`, `activeTab` e `offscreen`; sem permissão `scripting` nem match `<all_urls>`. Content script restrito a HTTP(S); host e CSP limitados a `127.0.0.1:31415` (SEC-002/004) | Auditoria de manifest (TSK-027) |
| THR-05 | Log de credenciais | Vazamento de chave em console ou arquivo | Logs sanitizados (sem chave/URL sensível); nenhum dado traduzido gravado (SEC-005) | Código fonte (M05, M07) |

---

## Matriz de acesso (resumo)

| Recurso | Quem acessa | Como | Restrição |
| --- | --- | --- | --- |
| `chrome.storage.local` (endpoint, modelo, idioma) | Popup → SW | Mensagem `CONFIG_GET/PATCH` | Leitura pública; chave não é lida pelo popup |
| Chave API | SW apenas | `chrome.storage.local` → variável | Content script **não tem acesso**; inspeção de permissões |
| Web Worker (OCR) | Content script | Mensagem `OCR_PROCESS` | Nenhuma rede; apenas WASM local |
| Service Worker | Extensão | `chrome.runtime.onMessage` | Contexto privilegiado; CSP restrito |

---

## Análise STRIDE

| Aspecto | Ameaça | Mitigação |
| --- | --- | --- |
| **Spoofing** (Falsificação) | Chave falsificada | Chave fornecida pelo usuário; validação formato (TSK-020) |
| **Tampering** (Alteração) | Modificação do código da extensão | Extensão assinada pelo Opera; CSP restringe scripts não confiáveis |
| **Repudiation** (Desautorização) | Usuário nega ação | Nenhum registro obrigatório; ações visíveis no console |
| **Information Disclosure** (Divulgação) | Chave ou texto traduzido em log | Logs sanitizados; dados translados não são gravados |
| **Denial of Service** (Negação de serviço) | OCR consome memória | Worker isolado; timeout de carregamento |
| **Elevation of Privilege** (Elevação) | Content script acessa chave | Separar contextos; chave no SW apenas |

---

## Verificação de segurança

### Inspeção estática

- [x] `manifest.json` — permissões `storage`, `activeTab` e `offscreen`; sem permissão `scripting`; content script só em HTTP(S); host e `connect-src` limitados a `127.0.0.1:31415`
- [x] Código fonte — nenhum `console.log` com chave ou texto sensível
- [x] Mensagens — tipos padronizados em `shared/messages.ts`
- [x] Web Worker — `importScripts` limitado a WASM confiável do modelo OCR

### Demonstração (AC-13)

1. Instalar extensão.
2. Abrir popup → preencher config → salvar.
3. Abrir DevTools → `console` → tentar acessar chave via `chrome.storage.local.get()`.
   - **Resultado esperado:** chave retorna `undefined` no contexto da página.
4. Verificar que `api_request` no console não contém chave.

### Teste de injeção (AC-03)

1. Navegar para página de mangá.
2. Ativar extensão → overlay aparece no Shadow DOM.
3. Verificar que `console` do popup não mostra coordenadas sensíveis.
4. Cancelar seleção → verificar estado limpa.

---

## Condições de aceitação de segurança

| ID | AC | Verificado em |
| --- | --- | --- |
| SEC-001 | Chave acessível só no contexto privilegiado | Inspeção + demonstração |
| SEC-002 | Manifest sem permissões superfluas | Inspeção estática (TSK-027) |
| SEC-003 | Nenhum script remoto carregado | Inspeção de `importScripts` |
| SEC-004 | CSP `connect-src` permite localhost | Manifest revisado; PoC 0.3 |
| SEC-005 | Logs não registram chave nem texto traduzido | Inspeção de código fonte |

---

## Referências

- EVD-01 (manifest READXX)
- SRS §3.6 (requisitos de segurança)
- BR-001 (só texto ao FreeLLMAPI)
