# ADR-001 — Implantação sem backend ou infraestrutura dedicada

| Metadado | Valor |
| --- | --- |
| Data | 2026-12-28 |
| Status | **Proposed** |
| Responsável | eriks |
| Revisão | — |
| Requisitos | CST-002, NFR-MAINT-001 |

## Contexto e problema

O incremento "Manga Translator MVP" deve operar com **custo de infraestrutura R$ 0** (CST-002) e sem backend próprio, banco de dados ou servidores. A alternativa de usar o backend Spring Boot do READXX foi descartada (DEC-02). O problema é: como atender aos requisitos de tradução sem infraestrutura cara ou dependente de terceiros?

## Alternativas

1. **Manter backend Spring Boot (READXX)** — Já existe, mas:
   - Descartado por DEC-02 (CST-002: sem infraestrutura)
   - Depende de PostgreSQL/Redis (custo, operação)
   - Não é zero-R$

2. **Extensão monolítica sem backend** — A solução proposta:
   - OCR local via WebAssembly (Tesseract.js ou PaddleOCR.js)
   - Tradução via FreeLLMAPI local (`localhost:3001/v1`) — provedor do usuário
   - Chrome Extension APIs apenas (MV3)
   - R$ 0 para o desenvolvedor; R$ 0 ao usuário (se usar provedor gratuito)

3. **Extensão híbrida (cache local + API externa)** — Não aplicável:
   - FR-001/006 exigem OCR local (sem upload de imagem)
   - Tradução via API gratuita não garantia disponibilidade (RSK-03)

## Decisão

Adotar a **extensão monolítica sem backend** como arquitetura base. A tradução depende de FreeLLMAPI local (usuário fornece); OCR depende de modelo WASM a ser escolhido na PoC 0.2 (DEC-03).

**Condições de revisão:**
- PoC 0.3 valida que FreeLLMAPI responde a `POST /chat/completions` de `localhost:3001` do contexto privilegiado.
- CSP `connect-src` permite chamadas a `localhost:3001` (DEC-04, SEC-004).

## Consequências

**Benefícios:**
- Zero infraestrutura, zero custo operacional.
- Extensão compacta (~5-8MB dependendo do modelo OCR).
- Dados (imagens) permanecem locais (privacidade).

**Riscos:**
- Dependência do provedor gratuito de tradução (RSK-03) — mitigado por FR-015 (tratamento de falhas).
- Usuário precisa ter FreeLLMAPI rodando localmente (passo de instalação adicional).

**Trade-offs:**
- Simplicidade vs. controle: o usuário tem controle total sobre o provedor de tradução.
- Zero custo vs. escalabilidade: não há backend para cache ou histórico (fora do MVP).