# ADR-005 — Uso de chrome.storage.local para persistência de configurações

| Metadado | Valor |
| --- | --- |
| Data | 2026-12-28 |
| Status | **Proposed** |
| Responsável | eriks |
| Revisão | — |
| Requisitos | DR-001, FR-014, AC-15, CST-002, NFR-MAINT-001 |

## Contexto e problema

As configurações (endpoint, chave API, modelo selecionado, idioma de destino) precisam persistir entre sessões do Opera. CST-002 impõe **R$ 0** de custo operacional. Banco de dados externo ou nuvem é descartado.

## Alternativas

1. **chrome.storage.local** (proposto)
   - Vantagens:
     - APIs oficiais do navegador.
     - Zero custo.
     - Persistência automática.
   - Desvantagens:
     - Limite decapacidade (~5-10MB, varia por navegador).
     - Só acessível via extensão (não compartilhado entre browsers).

2. **chrome.storage.sync**
   - Vantagem: sincroniza entre dispositivos.
   - Desvantagem: requer conta Google; não é zero custo total; sincronização pode falhar.
   - **Descartado** — MVP sem necessidade de sincronização.

3. **IndexedDB**
   - Vantagem: maior capacidade.
   - Desvantagem: mais complexo; requer trabalho adicional; não é sincronizado automaticamente.
   - **Descartado** — over-engineering para configurações pequenas.

4. **Arquivos locais (File System Access API)**
   - Não suportado em Opera; API experimental; requer permissão explícita do usuário.
   - **Descartado**.

## Decisão

Usar `chrome.storage.local` para persistir configurações. É a solução mais simples, compatível com Opera MV3, com custo zero, e adequada para o tamanho dos dados (endpoint, chave, modelo, idioma ≪ 5MB).

**Condições de revisão:**
- AC-15 valida que config persistida sobrevive a reinício do Opera.
- TSK-026 confirma que chave API só é lida pelo Service Worker.

## Consequências

**Benefícios:**
- Simples, testável, documentável.
- Compatível com todas as versões modernas de Chrome/Opera.

**Riscos:**
- Se o usuário limpa dados do navegador, as configurações são perdidas — é comportamento esperado e aceitável para MVP.

**Próximos passos:**
- Documentar schema `Config` (ver COMPONENTS.md § M07).
- Implementar migração futura para `chrome.storage.sync` se necessário.
