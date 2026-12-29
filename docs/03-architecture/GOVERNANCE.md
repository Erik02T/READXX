# Governança Arquitetural — Manga Translator MVP

---

## Limites e dependências

| Limite | Descrição | Impacto | Revisão |
| --- | --- | --- | --- |
| `DEP-01` | Nenhuma alteração em FR/NFR sem CR para Fase 02 | Risco de desalinhamento | Revisar RTM |
| `DEP-02` | Mudança em arquitetura/components requer ADR | Impacto em M01..M07 | Revisão de ADR |
| `DEP-03` | Extensão não pode ter backend próprio (CST-002) | Zero infraestrutura | Preservar |
| `DEP-04` | OCR e tradução plugáveis; troca requer PoC ou validação | Trocas controladas | ADR-002, ADR-006 |

---

## Revisão de ADRs

| ADR | Revisão | Frequência | Responsável | Gatilho |
| --- | --- | --- | --- | --- |
| ADR-001 | Implementação OK? | Após TSK-004 | eriks | Novo backlog |
| ADR-003 | Opera compatível? | Após TSK-006 | eriks | Extensão funcional |
| ADR-004 | CSP localhost funciona? | Após PoC 0.3 | eriks | Chamada API funciona |
| ADR-006 | Interface OCR estável? | Após TSK-011 | eriks | Web Worker OK |

---

## Compatibilidade / migração

- **Compatibilidade de versão:** extensões Opera são compatíveis com a mesma versão do navegador; migração de config é automática (`chrome.storage.local`).
- **Migração de dados:** nenhuma migração necessária (sem histórico); backup manual via exportação config.

---

## Fitness functions

| ID | Verificação | Intervalo | Proprietário |
| --- | --- | --- | --- |
| FIT-01 | `npm run dev` gera extensão carregável | A cada mudança de build | eriks |
| FIT-02 | Web Worker OCR não bloqueia UI | A cada implementação de OCR | eriks |

---

## Controle de mudanças

- **Requisitos:** se FR/BR mudar → CR para Fase 02 (SRS, RTM, AC).
- **Arquitetura:** se componente/ADRs mudar → atualizar este pacote ou ADR novo.
- **Backlog:** se TSK mudar → atualizar DESS/PLANNING_REVIEW.HANDOFF.

---

## Histórico de revisão

| Data | Revisor | Alteração |
| --- | --- | --- |
| 2026-12-28 | eriks | Criação (Fase 03) |