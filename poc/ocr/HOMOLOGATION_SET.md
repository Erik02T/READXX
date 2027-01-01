# TSK-007 - Conjunto de homologacao OCR

| Metadado | Valor |
| --- | --- |
| Data | 2026-12-30 |
| Status | **Preparado; benchmark sintético executado; homologação real pendente de TSK-015** |
| Quantidade | 24 imagens |
| Categorias | 4, com 6 imagens cada |
| Referencias | `poc/ocr/fixtures/homologation.csv` |
| Manifesto | `poc/ocr/fixtures/manifest.json` |

## Objetivo

Definir o conjunto usado por TSK-015 para medir OCR japonês horizontal e vertical.
Cada fixture possui transcricao de referencia, orientacao, leitura esperada e categoria.

## Categorias

| Categoria | Quantidade | Objetivo |
| --- | --- | --- |
| clean-horizontal | 6 | Texto horizontal limpo e legibilidade alta |
| clean-vertical | 6 | Texto vertical japonês com leitura TTB |
| kanji-dense | 6 | Texto dominante em kanji, horizontal ou vertical |
| low-quality | 6 | Cinza, ruido sintetico e contraste degradado |

## Limites conhecidos

- Os 24 arquivos desta versao sao fixtures sinteticas originais e nao demonstram BR-002 por si so.
- O benchmark sintético atual atingiu CER médio horizontal 1,8%, vertical 1,6% e geral 1,7%, mas continua não aprovado formalmente.
- Antes de homologar o mecanismo OCR para o produto, TSK-015 deve incluir pelo menos 20 imagens reais do escopo,
  com licenca ou autorizacao documentada para uso local.
- Material protegido por copyright nao deve ser incorporado sem direito de uso.
- Os resultados sinteticos podem validar o pipeline, mas nao sao evidencia suficiente de desempenho em mangas reais.

## Criterios de inclusao

1. imagem correspondente a uma pagina ou recorte utilizavel pelo produto;
2. transcricao japonesa revisada;
3. orientacao e leitura documentadas;
4. origem e autorizacao registradas;
5. identificador unico e arquivo no conjunto.

## Metricas

- CER medido por imagem e agregado por categoria;
- WER util como complementar ao CER;
- Limite aprovado: CER <= 15% proposto em C3, ainda sujeito a aprovacao formal;
- Resultado por orientacao: horizontal e vertical.

## Procedimento

```bash
cd poc/ocr
python generate_fixtures.py
node run_ocr.mjs
```
