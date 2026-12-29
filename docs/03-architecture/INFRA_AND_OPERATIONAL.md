# Operações, Confiabilidade e Observabilidade — Manga Translator MVP

Documentação para operação em produção (extensão Opera) e monitoramento efetivo.

---

## Infraestrutura e ambientes

| Ambiente | Descrição | Deploy | Observabilidade |
| --- | --- | --- | --- |
| **dev** | Extensão não-empacotada carregada via `npm run dev` | F12 → Extensões → "Modo desenvolvedor" | Console aberto; hot-reload |
| **prod** | Extensão empacotada (ZIP) | Opera → Extensões → "Carregar extensão sem empacotar" | Console (sem hot-reload) |

**Observações:**
- Extensão é **zero-backend**: não há servidores, bancos ou CDN.
- FreeLLMAPI (endpoint local `localhost:3001/v1`) é **operador desconhecido** (usuário fornece); a extensão monitora apenas resposta/tempo.
- Nenhum log é enviado a terceiros (RST-004).

---

## Confiabilidade

### Perfil de falhas

| Falha | Origem | Mitigação | SLO (proposto) |
| --- | --- | --- | --- |
| Operação interrompida | Cancel do usuário | Máquina de estados limpa (IDLE → CANCELLED) | 100% dos cancelamentos limpos |
| OCR falha | Modelo incompatível | Fallback a estado IDLE; mensagem de erro | 95% de sucesso no conjunto de homologação (AC-05) |
| API indisponível | FreeLLMAPI offline | AC-12 (mensagem clara), retry limitado | 99% de chamadas completadas |
| Chave expirada | Usuário revoga | AC-13 (erro identificado) | 100% de erros identificados |
| Extensão desativa | Navegador reiniciado | `chrome.storage.local` persiste | 100% configs restauradas (AC-15) |

### Objetivos (SLIs/SLOs)

| Métrica | Definição | SLO | Fonte |
| --- | --- | --- | --- |
| **CER** (Taxa de Erro de OCR) | Erros/palavras no conjunto de homologação (≥20 imagens) | ≤ 15% (CER ≤ 15%, proposto C3) | AC-05/06/07 |
| **Tempo de tradução** | Wall-clock do `translate()` até resposta | < 8s (endpoint local) | NFR-PERF-001 |
| **Taxa de sucesso** | % de chamadas `/chat/completions` completadas | 99% (sem timeout) | AC-12/13 |
| **Taxa de cancelamento limpo** | % de cancelamentos que retornam a IDLE sem estado órfão | 100% | AC-16 |

> **Nota:** SLOs são **propostos**, não aprovados (C3). Validação em F07 (TSK-028).

---

## Observabilidade

### Sinais (logs)

| Sinal | Origem | Nível | Retenção |
| --- | --- | --- | --- |
| `state_change` | Máquina de estados | Info | Console; não persiste |
| `ocr_start` | M04 | Debug | Console; contém hash do Blob (sem dados) |
| `ocr_result` | M04 | Debug | Console; `length: <string>` apenas |
| `api_request` | M05 | Debug | Console; método, endpoint, `model`, **nunca apiKey** |
| `api_error` | M05 | Error | Console; status, mensagem curta |
| `config_change` | M07 | Info | Console; campo alterado (não valor) |

**Política:**
- **Nenhum log contém chave, texto traduzido ou imagem** (SEC-005).
- Logs são **apenas no console do navegador**; não são persistidos (R$ 0).
- Para diagnóstico avançado, o usuário pode abrir a extensão em modo dev e coletar logs manualmente.

### Métrica de performance

- **Web Worker timing** via `performance.now()`:
  - `ocr_duration_ms`: tempo de reconhecimento
  - `translation_duration_ms`: tempo de chamada API
  - `total_flow_ms`: seleção → exibição final

### Alertas

Nenhum sistema de alertas automático — a extensão é cliente-sem-servidor. Alertas reais são:
- Mensagens de erro ao usuário (AC-12..14)
- Estado de máquina exposto (`IDLE`, `SELECTING`, `PROCESSING`, `ERROR`)

---

## Operação e suporte

### Comandos úteis

```bash
# Ver logs no console (dev)
# Abrir Chrome DevTools: Ctrl+Shift+I → Console

# Recarregar extensão (dev)
# Opera → Extensões → "Recarregar modificada"

# Verificar configurações salvas
# Abrir popup → Config → Exportar config (para backup)
```

### Procedimentos operacionais

#### P1 — Verificar conexão com FreeLLMAPI
1. Abrir popup → Config → "Testar conexão"
2. Se falhar: verificar se `localhost:3001` está rodando, chave válida, endpoint correto.
3. Log indicado: `api_request` / `api_error` no console.

#### P2 — Diagnóstico de OCR
1. Executar TSK-015 (homologação) com conjunto de imagens.
2. Verificar transcrições de referência vs. output.
3. Calcular CER/WER (script interno ou manual).

#### P3 — Atualizar ou migrar modelo OCR
1. Parar Opera (para liberar memória do worker).
2. Substituir modelo WASM em `public/models/` (se houver).
3. Recarregar extensão.
4. Verificar novos outputs.

### Atualização

- **Sem versões automáticas** do provedor de tradução. O usuário define o modelo via config (FR-014).
- Para atualizar a extensão: exportar config → recarregar ZIP → importar config.

---

## Custos e limites

| Recurso | Limite do navegador | Impacto |
| --- | --- | --- |
| `chrome.storage.local` | ~5MB (varia por navegador) | Configs cabem com folga |
| Web Worker memória | ~4GB (limite do navegador) | Modelos OCR grandes podem exceder |
| Bundle extensão | ~8MB (limite Opera não oficial) | OCR WASM pode ser grande; otimizar |
| Timeout API | 30s (browser default) | AC-12 define retry; acionamento manual recomendado |

---

## Contingência

| Cenário | Ação | Responsável |
| --- | --- | --- |
| OCR vertical não funciona | Redefinir FR-006 como Should; entregar horizontal only | eriks (CR) |
| FreeLLMAPI não responde | Mensagem AO usuário; possibilidade de múltiplos endpoints na config | eriks |
| Modelo não disponível | AC-14 (aviso); usuário escolhe outro | eriks |
| Opera difere de Chromium | Documentar diferença; considerar Chromium como fallback | eriks |

---

## Próximas ações operacionais

1. **F01 (TSK-006):** Validar compatibilidade Opera (NFR-COMPAT-001) — gera evidência de funcionamento.
2. **F07 (TSK-028):** Coletar métricas reais (tempo, CER, taxa de erro) para validar SLOs.
3. **TSK-031:** Auditoria de segurança (inspeção + demonstração) — confirmação de SEC-001/004/005.