# Manga Translator MVP

Extensão Opera MV3 para capturar uma região de manga, reconhecer texto japonês
localmente e traduzir com o FreeLLMAPI.

O projeto reutiliza a base frontend React/TypeScript/Vite do READXX e não inclui
backend próprio, banco de dados, proxy ou sincronização em nuvem.

## Desenvolvimento

```powershell
npm install
npm run dev
npm run build
```

O build gera a extensão em `dist/`. Os artefatos gerados são ignorados pelo Git.
Em **Configurações**, a opção **Painel flutuante** controla sua exibição nas páginas
abertas e salva a preferência localmente.

## Instalar no Opera GX

1. Execute `npm install` e `npm run build`.
2. Abra `opera://extensions` no Opera GX.
3. Ative o **Modo do desenvolvedor**.
4. Selecione **Carregar descompactada** e informe a pasta `dist/`.
5. Mantenha a extensão habilitada e abra uma página HTTP(S) para iniciar a captura.

Para distribuição interna, compacte o conteúdo de `dist/` em um ZIP e use o mesmo
diretório descompactado para desenvolvimento local. Não compacte a pasta `dist/`
com ela mesma: o ZIP deve conter diretamente `manifest.json`, `popup/`,
`background/`, `src/`, `offscreen/`, `icons/` e os recursos OCR.

## Licença

Este projeto é distribuído sob a licença MIT. Consulte [LICENSE](LICENSE).
