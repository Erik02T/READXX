# Alternativas Arquiteturais — Manga Translator MVP

Problema / ASR: Escolher o **mecanismo de implantação** (extensão única), **mecanismo OCR** (Tesseract.js vs. PaddleOCR.js vs. wasm-web-ocr) e **método de injeção do seletor** (declarado vs. `scripting`).

Restrições eliminatórias:
- **CST-002:** Zero backend/infraestrutura adicional — soluções que exigem servidor próprio, proxy ou cloud são descartadas.
- **CST-004:** Nenhum script remoto executável; OCR deve ser local (sem upload de imagem); WASM é permitido, mas precisa ser otimizado.
- **SEC-004:** CSP deve permitir `http://localhost:3001` — manifest sem `connect-src` flexível (EVD-01) é um obstáculo a ser tratado.
- **DEC-04:** Opera **não tem** permissão `scripting` no manifest atual (EVD-01); alternativa precisa usar Shadow DOM injetado ou API alternativa.

| Alternativa | Eixo (implantação/interno/comunicação/dados) | ASRs atendidos / lacunas | Complexidade / equipe | Segurança / consistência / teste | Custo / operação | Risco / reversibilidade | Evidência | Resultado / raiz |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Manter estrutura atual** (React/TS/Vite/MV3 do READXX) | Interno | CST-001, NFR-MAINT-001 | Baixa — reaproveitamento | Consistente com READXX; CSP ajustar | Zero (já empacotado) | Baixo — apenas ajustar manifest | EVD-06 (leitura); build local ok | **Selecionada** |
| Tesseract.js (WASM) | Interno | NFR-PERF-001, FR-005/006 | Média — bundle aumenta, precisa Web Worker | Seguro (local), teste de OCR | Bundle maior; precisa otimizar modelo | Médio — revisar limites de memória Opera | Documentação oficial, testes PoC | **Discartada** (bundle pesado, viavelidade pendente PoC 0.2) |
| PaddleOCR.js (WASM) | Interno | NFR-PERF-001, FR-005/006, FR-006 (vertical) | Média/alta — modelo maior que Tesseract | Melhor vertical; teste necessário | Bundle maior; requer PoC | Alto — viabilidade desconhecida | Benchmark em andamento (usuário a definir) | **Alternativa candidata** dependendo PoC 0.2 |
| Injeção via `scripting` | Comunicação | FR-002, NFR-COMPAT-001 | Baixa — API padronizada MV3 | Necessário CSP + host_permissions | Zero | Médio — Opera pode diferir de Chromium | Documentação MV3 (Chrome) | **Discartada** (manifest sem `scripting`; DEC-04 pendente; CSP `connect-src` travado em `api.readxx.app`) |
| Content script declarado + Shadow DOM | Comunicação | FR-002/003, NFR-COMPAT-001 | Média — precisa adaptar `FloatingToolbar` | Seguro (isolado), compatible com READXX | Zero | Médio — validar no Opera real | EVD-01/05 (READXX usa isolado) | **Selecionada** (DEC-04) |
| Nenhuma (apenas popup) | Interno | — | Muito baixa | Inviável — não há seletor de região | — | Crítico — não resolve FR-002 | — | **Discartada** |

---

**Selecionada e ADR:** 
- **ADR-001** — Implantação única MV3 sem backend (justificado por CST-002, R$0).
- **ADR-003** — Injeção via content script declarado (DEC-04), evitando `scripting`.
- **ADR-004** — Fronteira privilegiada: API somente no Service Worker, CSP `connect-src http://localhost:3001`, `host_permissions` para localhost.
- **ADR-005** — `chrome.storage.local` (não IndexedDB nem sync) por DR-001 e R$0.

**Condições de revisão:**
- DEC-03 (mecanismo OCR) decidido após PoC 0.2 (TSK-002) — se falhar, ADR muda ou FR-006 passa a Should.
- Decisão sobre CSP/localhost decidida em F01 (TSK-005/006) — PoC 0.3 fornece evidência (IR-001).
- Se Opera não suportar APIs, alternativa Chromium ou browser alternativo em avaliação (RSK-04).

---

## Alternativas de tecnologia (DEC-03, DEC-04)

### DEC-03 — Mecanismo OCR

| Alternativa | Vantagens | Desvantagens | Estado | Fonte |
| --- | --- | --- | --- | --- |
| **Tesseract.js** | Comunidade ativa; suporte a JS; pequeno para textos simples | Não reconhece bem kana/kanji sem treinamento; vertical limitado | Proposto (plano §3) | PoC 0.2 (TSK-002) |
| **PaddleOCR.js** | Suporte superior a Japonês, incluindo vertical; arquitetura modular | Modelo maior; necessidade de WASM; build mais complexo | Hipótese | Benchmark PoC 0.2 |
| **OcrService.java READXX** (não reaproveitar) | Já existe | Não reconhece caracteres (EVD-03) | Discartado | EVID-03 |

### DEC-04 — Injeção do seletor

| Alternativa | Vantagens | Desvantagens | Estado | Fonte |
| --- | --- | --- | --- | --- |
| **Content script declarado** (Shadow DOM) | Já implementado no READXX; compatível com Opera; isolado | Precisa validar coordenadas com zoom | Proposto | EVD-01/05; DEC-04 aberto |
| **`scripting` + `executeScript`** | API oficial MV3; permite injetar em qualquer página | Manifest sem permissão; CSP travado; Opera pode ter comportamento diferente | Em avaliação | DEC-04 aberto |

### Conclusão das alternativas

O **mecanismo proposto** (arquitetura selecionada) assume:

1. **Estrutura:** Reaproveitar React/TS/Vite/MV3 do READXX (ADR-001).
2. **Injeção:** Content script declarado com Shadow DOM (ARC-003).
3. **OCR:** Escolha pós-PoC 0.2 entre Tesseract.js ou PaddleOCR.js (DEC-03 ainda aberto).
4. **Tradução:** FreeLLMAPI (ARC-004) — condição C2 da Fase 02/04.
5. **Persistência:** `chrome.storage.local` (ADR-005).
6. **Segurança:** Chave no SW, CSP ajustada, validação de inputs (ARC-005).

**Nenhuma alternativa é definitiva sem evidência da PoC (MLS-01).** O gate arquitetural transporta as decisões pendentes como condições, não como falhas.