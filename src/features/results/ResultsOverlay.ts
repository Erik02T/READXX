import { TRANSLATION_TARGET_LANGUAGES } from "../../shared/translationLanguages.ts";

export type ResultsStatus =
  | "loading"
  | "streaming"
  | "complete"
  | "error"
  | "edited";

export interface ResultsOcrOptions {
  orientation: "auto" | "horizontal" | "vertical";
  preprocessMode: "none" | "contrast" | "binarize";
}

export interface ResultsPayload {
  originalText: string;
  furiganaText?: string;
  translatedText: string;
  targetLang: string;
  status: ResultsStatus;
  error?: string;
}

const HOST_ID = "manga-translator-results-host";

export function clampFloatingPosition(
  left: number,
  top: number,
  panelWidth: number,
  panelHeight: number,
  viewportWidth: number,
  viewportHeight: number
): { left: number; top: number } {
  const margin = 8;
  return {
    left: Math.max(
      margin,
      Math.min(left, Math.max(margin, viewportWidth - panelWidth - margin))
    ),
    top: Math.max(
      margin,
      Math.min(top, Math.max(margin, viewportHeight - panelHeight - margin))
    ),
  };
}

export function validateResultsPayload(payload: unknown): payload is ResultsPayload {
  if (!payload || typeof payload !== "object") return false;
  const value = payload as Partial<ResultsPayload>;
  return (
    typeof value.originalText === "string" &&
  (value.furiganaText === undefined ||
    typeof value.furiganaText === "string") &&
    typeof value.translatedText === "string" &&
    typeof value.targetLang === "string" &&
    (value.status === "loading" ||
      value.status === "streaming" ||
      value.status === "complete" ||
      value.status === "error" ||
      value.status === "edited") &&
    (value.error === undefined || typeof value.error === "string")
  );
}

export class ResultsOverlay {
  private hostEl: HTMLElement | null = null;
  private toolbarHostEl: HTMLElement | null = null;
  private rootEl: HTMLElement | null = null;
  private originalEl: HTMLTextAreaElement | null = null;
  private furiganaEl: HTMLElement | null = null;
  private translatedEl: HTMLElement | null = null;
  private statusEl: HTMLElement | null = null;
  private closeEl: HTMLButtonElement | null = null;
  private headerEl: HTMLElement | null = null;
  private toolbarDragHandleEl: HTMLElement | null = null;
  private selectRegionEl: HTMLButtonElement | null = null;
  private dragTargetEl: HTMLElement | null = null;
  private draggingHandleEl: HTMLElement | null = null;
  private dragOffset: { x: number; y: number } | null = null;
  private originalCopyEl: HTMLButtonElement | null = null;
  private translatedCopyEl: HTMLButtonElement | null = null;
  private currentPayload: ResultsPayload | null = null;
  private navButtons: HTMLButtonElement[] = [];
  private settingsTargetEl: HTMLElement | null = null;
  private capturedImageEl: HTMLImageElement | null = null;
  private captureEmptyEl: HTMLElement | null = null;
  private orientationSelectEl: HTMLSelectElement | null = null;
  private preprocessSelectEl: HTMLSelectElement | null = null;
  private targetLangSelectEl: HTMLSelectElement | null = null;
  private runOcrEl: HTMLButtonElement | null = null;
  private translateEl: HTMLButtonElement | null = null;
  private ocrMetaEl: HTMLElement | null = null;
  private translationRunning = false;

  private readonly onOriginalTextEdit: ((text: string) => void) | undefined;
  private readonly onSelectRegion: (() => void) | undefined;
  private readonly onRunOcr: ((options: ResultsOcrOptions) => void) | undefined;
  private readonly onTranslate: ((text: string, targetLang: string) => void) | undefined;
  private readonly onTargetLangChange: ((targetLang: string) => void) | undefined;

  public constructor(
    onOriginalTextEdit?: (text: string) => void,
    onSelectRegion?: () => void,
    onRunOcr?: (options: ResultsOcrOptions) => void,
    onTranslate?: (text: string, targetLang: string) => void,
    onTargetLangChange?: (targetLang: string) => void
  ) {
    this.onOriginalTextEdit = onOriginalTextEdit;
    this.onSelectRegion = onSelectRegion;
    this.onRunOcr = onRunOcr;
    this.onTranslate = onTranslate;
    this.onTargetLangChange = onTargetLangChange;
  }

  public show(payload: ResultsPayload): void {
    if (!this.hostEl) this.mount();
    if (this.hostEl) this.hostEl.style.display = "";
    this.update(payload);
  }

  public hide(): void {
    if (this.hostEl) this.hostEl.style.display = "none";
  }

  public destroy(): void {
    this.closeEl?.removeEventListener("click", this.handleClose);
    this.headerEl?.removeEventListener("pointerdown", this.handleDragStart);
    this.toolbarDragHandleEl?.removeEventListener(
      "pointerdown",
      this.handleToolbarDragStart
    );
    this.selectRegionEl?.removeEventListener("click", this.handleSelectRegion);
    this.runOcrEl?.removeEventListener("click", this.handleRunOcr);
    this.translateEl?.removeEventListener("click", this.handleTranslate);
    this.originalEl?.removeEventListener("input", this.handleOriginalInput);
    this.originalCopyEl?.removeEventListener("click", this.handleOriginalCopy);
    this.translatedCopyEl?.removeEventListener("click", this.handleTranslatedCopy);
    for (const button of this.navButtons) {
      button.removeEventListener("click", this.handleNavClick);
    }
    window.removeEventListener("pointermove", this.handleDragMove, true);
    window.removeEventListener("pointerup", this.handleDragEnd, true);
    window.removeEventListener("pointercancel", this.handleDragEnd, true);
    this.hostEl?.remove();
    this.toolbarHostEl?.remove();
    document.getElementById(HOST_ID)?.remove();
    this.hostEl = null;
    this.toolbarHostEl = null;
    this.rootEl = null;
    this.originalEl = null;
    this.furiganaEl = null;
    this.translatedEl = null;
    this.statusEl = null;
    this.closeEl = null;
    this.headerEl = null;
    this.toolbarDragHandleEl = null;
    this.selectRegionEl = null;
    this.dragTargetEl = null;
    this.draggingHandleEl = null;
    this.dragOffset = null;
    this.originalCopyEl = null;
    this.translatedCopyEl = null;
    this.currentPayload = null;
    this.navButtons = [];
    this.settingsTargetEl = null;
    this.capturedImageEl = null;
    this.captureEmptyEl = null;
    this.orientationSelectEl = null;
    this.preprocessSelectEl = null;
    this.targetLangSelectEl = null;
    this.runOcrEl = null;
    this.translateEl = null;
    this.ocrMetaEl = null;
    this.translationRunning = false;
  }

  public isVisible(): boolean {
    return this.hostEl !== null && this.hostEl.style.display !== "none";
  }

  public showCapture(dataUrl: string): void {
    const targetLang = this.targetLangSelectEl?.value ?? "pt-BR";
    this.show({
      originalText: "",
      furiganaText: "",
      translatedText: "",
      targetLang,
      status: "edited",
    });
    this.attachCaptureImage(dataUrl);
    if (this.originalEl) this.originalEl.value = "";
    if (this.ocrMetaEl) this.ocrMetaEl.textContent = "";
    this.setOcrRunning(false);
    this.setTranslationRunning(false);
    this.selectSection("capture");
    if (this.statusEl) {
      this.statusEl.classList.remove("error");
      this.statusEl.textContent = "Região capturada. Execute o OCR.";
    }
  }

  public attachCaptureImage(
    dataUrl: string,
    statusMessage?: string
  ): void {
    if (!this.hostEl) this.mount();
    if (this.capturedImageEl) {
      this.capturedImageEl.src = dataUrl;
      this.capturedImageEl.hidden = false;
    }
    if (this.captureEmptyEl) this.captureEmptyEl.hidden = true;
    this.setOcrRunning(false);
    if (statusMessage !== undefined && this.statusEl) {
      this.statusEl.classList.remove("error");
      this.statusEl.textContent = statusMessage;
    }
  }

  public setTargetLanguage(targetLang: string): void {
    if (
      this.targetLangSelectEl &&
      Array.from(this.targetLangSelectEl.options).some(
        (option) => option.value === targetLang
      )
    ) {
      this.targetLangSelectEl.value = targetLang;
      if (this.settingsTargetEl) {
        this.settingsTargetEl.textContent = targetLang;
      }
    }
  }

  public setOcrProgress(message: string): void {
    if (this.statusEl) {
      this.statusEl.classList.remove("error");
      this.statusEl.textContent = message;
    }
    this.setOcrRunning(true);
  }

  public setOcrResult(text: string, metadata: string): void {
    if (this.originalEl) this.originalEl.value = text;
    if (this.ocrMetaEl) this.ocrMetaEl.textContent = metadata;
    this.setOcrRunning(false);
    this.setTranslationRunning(false);
    this.selectSection("ocr");
    if (this.statusEl) {
      this.statusEl.classList.remove("error");
      this.statusEl.textContent = "OCR concluído. Revise o texto e traduza.";
    }
  }

  public setOcrError(message: string): void {
    this.setOcrRunning(false);
    if (this.statusEl) {
      this.statusEl.classList.add("error");
      this.statusEl.textContent = message;
    }
  }

  public setActionError(message: string): void {
    if (this.statusEl) {
      this.statusEl.classList.add("error");
      this.statusEl.textContent = message;
    }
  }

  public setTranslationRunning(running: boolean): void {
    this.translationRunning = running;
    if (!this.translateEl) return;
    this.translateEl.disabled =
      running || !(this.originalEl?.value.trim() ?? "");
    this.translateEl.textContent = running ? "Traduzindo…" : "Traduzir texto";
  }

  private mount(): void {
    document.getElementById(HOST_ID)?.remove();
    document.getElementById(`${HOST_ID}-toolbar`)?.remove();

    const toolbarHost = document.createElement("div");
    toolbarHost.id = `${HOST_ID}-toolbar`;
    Object.assign(toolbarHost.style, {
      all: "initial",
      position: "fixed",
      zIndex: "2147483647",
      left: "16px",
      top: "50%",
      transform: "translateY(-50%)",
      pointerEvents: "none",
    });
    const toolbarShadow = toolbarHost.attachShadow({ mode: "closed" });
    toolbarShadow.innerHTML = `
      <style>
        :host, * { box-sizing: border-box; }
        .nav-rail {
          width: 58px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 7px;
          padding: 9px 6px;
          border: 1px solid #30313b;
          border-radius: 15px;
          background: #0d0e14;
          box-shadow: 0 16px 38px rgba(0, 0, 0, 0.48);
          color: #f7f5ff;
          font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
          pointer-events: auto;
        }
        .nav-brand {
          width: 36px;
          height: 36px;
          display: grid;
          place-items: center;
          margin-bottom: 4px;
          border: 1px solid #353841;
          border-radius: 11px;
          background: linear-gradient(145deg, #6d28d9, #312e81);
          color: #fff;
          cursor: grab;
          font-size: 12px;
          font-weight: 800;
          touch-action: none;
          user-select: none;
        }
        .nav-brand.dragging { cursor: grabbing; }
        .nav-button {
          width: 42px;
          height: 42px;
          display: grid;
          place-items: center;
          border: 0;
          border-radius: 10px;
          background: transparent;
          color: #858793;
          cursor: pointer;
          font-size: 18px;
        }
        .nav-button:hover { background: #171922; color: #d8d4e8; }
        .nav-button.active {
          background: #262139;
          color: #c7a8ff;
          box-shadow: inset 3px 0 #8b5cf6;
        }
      </style>
      <nav class="nav-rail" aria-label="Manga Translator">
        <div class="nav-brand" aria-label="Arrastar barra">M</div>
        <button class="nav-button active" type="button" data-section="home" aria-label="Início" title="Início">⌂</button>
        <button class="nav-button" type="button" data-section="capture" aria-label="Captura" title="Captura">▧</button>
        <button class="nav-button" type="button" data-section="ocr" aria-label="OCR" title="OCR">◫</button>
        <button class="nav-button" type="button" data-section="translation" aria-label="Tradução" title="Tradução">▷</button>
        <button class="nav-button" type="button" data-section="settings" aria-label="Configurações" title="Configurações">⚙</button>
      </nav>
    `;

    const host = document.createElement("div");
    host.id = HOST_ID;
    Object.assign(host.style, {
      all: "initial",
      position: "fixed",
      zIndex: "2147483646",
      inset: "auto 20px 20px auto",
      pointerEvents: "none",
    });

    const shadow = host.attachShadow({ mode: "closed" });
    shadow.innerHTML = `
      <style>
        :host, * { box-sizing: border-box; }
        .panel {
          width: min(560px, calc(100vw - 40px));
          max-height: min(620px, calc(100vh - 40px));
          overflow-y: auto;
          display: flex;
          flex-direction: column;
          gap: 10px;
          padding: 14px;
          border: 1px solid #30313b;
          border-radius: 16px;
          background:
            radial-gradient(circle at 90% 0%, rgba(124, 58, 237, 0.15), transparent 30%),
            #090a0f;
          color: #f7f5ff;
          box-shadow: 0 20px 50px rgba(0, 0, 0, 0.48);
          font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
          pointer-events: auto;
        }
        .panel::-webkit-scrollbar { width: 8px; }
        .panel::-webkit-scrollbar-thumb { background: #30323b; border-radius: 999px; }
        .modal-content { min-width: 0; display: flex; flex-direction: column; gap: 10px; }
        .header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          cursor: grab;
          user-select: none;
          -webkit-user-select: none;
          touch-action: none;
        }
        .header.dragging { cursor: grabbing; }
        .title-wrap { display: grid; gap: 3px; }
        .eyebrow {
          color: #9d75ef;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 0.12em;
          text-transform: uppercase;
        }
        .title { font-size: 16px; font-weight: 800; }
        .close {
          width: 28px;
          height: 28px;
          border: 0;
          border-radius: 999px;
          background: #20212a;
          color: #fff;
          cursor: pointer;
          font-size: 18px;
          line-height: 28px;
          padding: 0;
        }
        .select-region {
          min-height: 34px;
          padding: 0 11px;
          border: 0;
          border-radius: 8px;
          background: linear-gradient(135deg, #8b5cf6, #6841c7);
          color: #fff;
          cursor: pointer;
          font-size: 11px;
          font-weight: 800;
          white-space: nowrap;
        }
        .header-actions { display: flex; align-items: center; gap: 8px; }
        .capture-preview {
          min-height: 100px;
          max-height: 180px;
          display: grid;
          place-items: center;
          overflow: hidden;
          margin: 8px 0;
          border: 1px solid #292b35;
          border-radius: 9px;
          background: #0f1016;
        }
        .capture-preview img {
          display: block;
          max-width: 100%;
          max-height: 180px;
          object-fit: contain;
        }
        .capture-preview img[hidden], .capture-empty[hidden] { display: none; }
        .capture-empty { padding: 18px; color: #92939e; font-size: 11px; }
        .ocr-controls {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 8px;
        }
        .control-label {
          display: grid;
          gap: 5px;
          color: #a09daf;
          font-size: 9px;
          font-weight: 800;
          text-transform: uppercase;
        }
        .control-label select {
          min-width: 0;
          height: 34px;
          padding: 0 8px;
          border: 1px solid #30323d;
          border-radius: 7px;
          background: #0f1016;
          color: #f7f5ff;
          font-size: 10px;
        }
        .action-button {
          min-height: 34px;
          padding: 0 10px;
          border: 1px solid #3a3152;
          border-radius: 8px;
          background: #211a30;
          color: #d9c7ff;
          cursor: pointer;
          font-size: 11px;
          font-weight: 800;
        }
        .action-button.primary {
          width: 100%;
          margin-top: 9px;
          border: 0;
          background: linear-gradient(135deg, #8b5cf6, #6841c7);
          color: #fff;
        }
        .action-button:disabled { cursor: not-allowed; opacity: 0.45; }
        .ocr-meta { margin-top: 7px; color: #92939e; font-size: 9px; }
        .target-select {
          width: 100%;
          height: 34px;
          margin: 0 0 8px;
          padding: 0 8px;
          border: 1px solid #30323d;
          border-radius: 7px;
          background: #0f1016;
          color: #f7f5ff;
          font-size: 11px;
        }
        .section {
          min-width: 0;
          padding: 12px;
          border: 1px solid #242631;
          border-radius: 12px;
          background: #15161d;
        }
        .label {
          margin-bottom: 5px;
          color: #a09daf;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }
        .section-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }
        .settings-view { min-height: 150px; }
        .settings-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-top: 12px;
          padding: 12px;
          border: 1px solid #292b35;
          border-radius: 8px;
          background: #0f1016;
          color: #aaa9b5;
          font-size: 11px;
        }
        .settings-row strong { color: #d8c5ff; }
        .copy {
          margin-bottom: 5px;
          border: 1px solid #3a3152;
          border-radius: 8px;
          background: #211a30;
          color: #d9c7ff;
          cursor: pointer;
          font-size: 11px;
          font-weight: 800;
          line-height: 30px;
          padding: 0 10px;
        }
        .copy:disabled {
          cursor: not-allowed;
          opacity: 0.45;
        }
        .text {
          max-height: 150px;
          overflow: auto;
          margin: 0;
          padding: 10px;
          border-radius: 8px;
          border: 1px solid #292b35;
          background: #0f1016;
          white-space: pre-wrap;
          word-break: break-word;
          font-family: "Noto Sans JP", "Yu Gothic UI", "Meiryo", system-ui, sans-serif;
          font-size: 13px;
          line-height: 1.45;
        }
        .original {
          width: 100%;
          min-height: 54px;
          resize: vertical;
          color: inherit;
        }
        .original:focus {
          outline: 2px solid rgba(139, 92, 246, 0.75);
          outline-offset: 1px;
        }
        .translation {
          border-color: #3f315b;
          background: linear-gradient(145deg, #17141f, #0f1016);
        }
        .furigana { border-color: #493968; background: #15121d; }
        .status {
          min-height: 16px;
          color: #c8b4ed;
          font-size: 11px;
          padding: 0 2px;
        }
        .status.error { color: #fecaca; }
      </style>
      <section class="panel" role="dialog" aria-label="Translation results">
        <div class="modal-content">
          <div class="header">
            <div class="title-wrap">
              <div class="eyebrow">Manga Translator</div>
              <div class="title">Resultado da tradução</div>
            </div>
            <div class="header-actions">
              <button class="select-region" type="button">Selecionar região</button>
              <button class="close" type="button" aria-label="Fechar painel">×</button>
            </div>
          </div>
          <div class="section" data-view="home capture ocr">
            <div class="label">Captura da página</div>
            <div class="capture-preview">
              <img class="capture-image" alt="Região selecionada para OCR" hidden>
              <div class="capture-empty">Selecione uma região para começar.</div>
            </div>
            <div class="ocr-controls">
              <label class="control-label">Orientação
                <select class="ocr-orientation" aria-label="Orientação do OCR">
                  <option value="vertical">Vertical</option>
                  <option value="horizontal">Horizontal</option>
                  <option value="auto">Automático</option>
                </select>
              </label>
              <label class="control-label">Imagem
                <select class="ocr-preprocess" aria-label="Pré-processamento">
                  <option value="contrast">Contraste</option>
                  <option value="binarize">Binarizar</option>
                  <option value="none">Original</option>
                </select>
              </label>
            </div>
            <button class="action-button run-ocr" type="button" disabled>Executar OCR</button>
            <div class="ocr-meta"></div>
          </div>
          <div class="section" data-view="home ocr translation">
            <div class="section-header">
              <div class="label">Texto original editável</div>
              <button class="copy original-copy" type="button">Copiar original</button>
            </div>
            <textarea class="text original" aria-label="Texto original reconhecido" placeholder="O texto reconhecido aparecerá aqui. Você pode editá-lo antes de traduzir."></textarea>
          </div>
          <div class="section" data-view="home translation">
            <div class="label">Idioma de destino</div>
            <select class="target-select" aria-label="Idioma de destino"></select>
            <button class="action-button primary translate" type="button" disabled>Traduzir texto</button>
          </div>
          <div class="section" data-view="home translation">
            <div class="section-header">
              <div class="label">Furigana automático</div>
            </div>
            <pre class="text furigana"></pre>
          </div>
          <div class="section" data-view="home translation">
            <div class="section-header">
              <div class="label translated-label">Tradução</div>
              <button class="copy translated-copy" type="button">Copiar tradução</button>
            </div>
            <pre class="text translation"></pre>
          </div>
          <div class="section settings-view" data-view="settings" style="display:none">
            <div class="label">Configuração ativa</div>
            <div class="settings-row">
              <span>Idioma definido no painel</span>
              <strong class="settings-target">-</strong>
            </div>
            <p class="capture-empty">Endpoint, modelo e chave permanecem nas configurações do popup. A chave não é exposta à página.</p>
          </div>
          <div class="status" aria-live="polite"></div>
        </div>
      </section>
    `;

    this.hostEl = host;
    this.rootEl = shadow.querySelector(".panel");
    this.toolbarHostEl = toolbarHost;
    this.originalEl = shadow.querySelector<HTMLTextAreaElement>(".original");
    this.capturedImageEl = shadow.querySelector<HTMLImageElement>(".capture-image");
    this.captureEmptyEl = shadow.querySelector(".capture-empty");
    this.orientationSelectEl = shadow.querySelector(".ocr-orientation");
    this.preprocessSelectEl = shadow.querySelector(".ocr-preprocess");
    this.targetLangSelectEl = shadow.querySelector(".target-select");
    this.runOcrEl = shadow.querySelector(".run-ocr");
    this.translateEl = shadow.querySelector(".translate");
    this.ocrMetaEl = shadow.querySelector(".ocr-meta");
    this.furiganaEl = shadow.querySelector(".furigana");
    this.translatedEl = shadow.querySelector(".translation");
    this.statusEl = shadow.querySelector(".status");
    this.closeEl = shadow.querySelector(".close");
    this.headerEl = shadow.querySelector(".header");
    this.toolbarDragHandleEl = toolbarShadow.querySelector(".nav-brand");
    this.selectRegionEl = shadow.querySelector(".select-region");
    this.originalCopyEl = shadow.querySelector(".original-copy");
    this.translatedCopyEl = shadow.querySelector(".translated-copy");
    this.settingsTargetEl = shadow.querySelector(".settings-target");
    this.navButtons = Array.from(
      toolbarShadow.querySelectorAll<HTMLButtonElement>(".nav-button")
    );
    if (this.targetLangSelectEl) {
      for (const language of TRANSLATION_TARGET_LANGUAGES) {
        const option = document.createElement("option");
        option.value = language.code;
        option.textContent = language.label;
        this.targetLangSelectEl.appendChild(option);
      }
    }
    this.closeEl?.addEventListener("click", this.handleClose);
    this.headerEl?.addEventListener("pointerdown", this.handleDragStart);
    this.toolbarDragHandleEl?.addEventListener(
      "pointerdown",
      this.handleToolbarDragStart
    );
    this.selectRegionEl?.addEventListener("click", this.handleSelectRegion);
    this.runOcrEl?.addEventListener("click", this.handleRunOcr);
    this.translateEl?.addEventListener("click", this.handleTranslate);
    this.originalEl?.addEventListener("input", this.handleOriginalInput);
    this.targetLangSelectEl?.addEventListener("change", this.handleTargetLanguageChange);
    this.originalCopyEl?.addEventListener("click", this.handleOriginalCopy);
    this.translatedCopyEl?.addEventListener("click", this.handleTranslatedCopy);
    for (const button of this.navButtons) {
      button.addEventListener("click", this.handleNavClick);
    }
    document.documentElement.appendChild(toolbarHost);
    document.documentElement.appendChild(host);
  }

  private update(payload: ResultsPayload): void {
    this.currentPayload = payload;
    if (this.settingsTargetEl) {
      this.settingsTargetEl.textContent = payload.targetLang || "-";
    }
    if (this.targetLangSelectEl) {
      this.setTargetLanguage(payload.targetLang);
    }
    if (this.originalEl) this.originalEl.value = payload.originalText;
    if (this.furiganaEl) {
      this.furiganaEl.textContent =
        payload.furiganaText ||
        (payload.status === "loading" && payload.originalText
          ? "Gerando leituras dos kanji…"
          : "");
    }
    if (this.translatedEl) {
      this.translatedEl.textContent =
        payload.translatedText ||
        (payload.status === "loading" && payload.originalText
          ? "Traduzindo…"
          : "");
    }
    this.setTranslationRunning(this.translationRunning);

    const label = this.rootEl?.querySelector(".translated-label");
    if (label) label.textContent = `Tradução (${payload.targetLang || "-"})`;

    if (!this.statusEl) return;
    this.statusEl.classList.toggle("error", payload.status === "error");
    if (payload.status === "error") {
      this.statusEl.textContent = payload.error ?? "A tradução falhou.";
    } else if (payload.status === "loading") {
      this.statusEl.textContent = "Preparando tradução…";
    } else if (payload.status === "streaming") {
      this.statusEl.textContent = "Recebendo tradução…";
    } else if (payload.status === "edited") {
      this.statusEl.textContent =
        "Texto original editado. Execute uma nova tradução.";
    } else {
      this.statusEl.textContent = "Tradução concluída.";
    }
  }

  private readonly handleClose = (): void => {
    this.hide();
  };

  private readonly handleOriginalInput = (): void => {
    if (!this.originalEl) return;
    this.setTranslationRunning(this.translationRunning);
    this.onOriginalTextEdit?.(this.originalEl.value);
  };

  private readonly handleNavClick = (event: Event): void => {
    const button = event.currentTarget as HTMLButtonElement | null;
    const section = button?.dataset.section;
    if (!section || !this.rootEl) return;

    if (this.hostEl) this.hostEl.style.display = "";
    this.selectSection(section);
  };

  private selectSection(section: string): void {
    if (!this.rootEl) return;
    for (const navButton of this.navButtons) {
      navButton.classList.toggle(
        "active",
        navButton.dataset.section === section
      );
    }

    const views = this.rootEl.querySelectorAll<HTMLElement>("[data-view]");
    for (const view of views) {
      const sections = view.dataset.view?.split(/\s+/) ?? [];
      view.style.display = sections.includes(section) ? "" : "none";
    }

    const titleEl = this.rootEl.querySelector<HTMLElement>(".title");
    const titles: Record<string, string> = {
      home: "Resultado da tradução",
      capture: "Captura",
      ocr: "Texto reconhecido",
      translation: "Tradução",
      settings: "Configurações",
    };
    if (titleEl) titleEl.textContent = titles[section] ?? titles.home;
  }

  private readonly handleSelectRegion = (): void => {
    this.hide();
    this.onSelectRegion?.();
  };

  private readonly handleRunOcr = (): void => {
    const orientation = this.orientationSelectEl?.value;
    const preprocessMode = this.preprocessSelectEl?.value;
    if (
      !this.capturedImageEl?.getAttribute("src") ||
      (orientation !== "auto" &&
        orientation !== "horizontal" &&
        orientation !== "vertical") ||
      (preprocessMode !== "none" &&
        preprocessMode !== "contrast" &&
        preprocessMode !== "binarize")
    ) {
      this.setActionError("Selecione uma região antes de executar o OCR.");
      return;
    }
    this.onRunOcr?.({
      orientation,
      preprocessMode,
    });
  };

  private readonly handleTranslate = (): void => {
    const text = this.originalEl?.value ?? "";
    const targetLang = this.targetLangSelectEl?.value ?? "pt-BR";
    if (!text.trim()) {
      this.setActionError("Execute o OCR ou informe o texto para traduzir.");
      return;
    }
    this.onTranslate?.(text, targetLang);
  };

  private readonly handleTargetLanguageChange = (): void => {
    if (this.settingsTargetEl && this.targetLangSelectEl) {
      this.settingsTargetEl.textContent = this.targetLangSelectEl.value;
    }
    if (this.targetLangSelectEl) {
      this.onTargetLangChange?.(this.targetLangSelectEl.value);
    }
  };

  private setOcrRunning(running: boolean): void {
    if (!this.runOcrEl) return;
    this.runOcrEl.disabled =
      running || !this.capturedImageEl?.getAttribute("src");
    this.runOcrEl.textContent = running ? "Executando OCR…" : "Executar OCR";
    if (this.orientationSelectEl) this.orientationSelectEl.disabled = running;
    if (this.preprocessSelectEl) this.preprocessSelectEl.disabled = running;
  }

  private readonly handleOriginalCopy = (): void => {
    void this.copyText(this.originalEl?.value ?? this.currentPayload?.originalText ?? "", "original");
  };

  private readonly handleTranslatedCopy = (): void => {
    void this.copyText(this.translatedEl?.textContent ?? this.currentPayload?.translatedText ?? "", "tradução");
  };

  private async copyText(text: string, kind: "original" | "tradução"): Promise<void> {
    if (!text) {
      if (this.statusEl) this.statusEl.textContent = `Nada para copiar no texto ${kind}.`;
      return;
    }

    let copied = false;
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.documentElement.appendChild(textarea);
      textarea.select();
      try {
        copied = document.execCommand("copy");
      } finally {
        textarea.remove();
      }
    }

    if (this.statusEl) {
      this.statusEl.classList.remove("error");
      this.statusEl.textContent = copied
        ? `Texto ${kind} copiado.`
        : `Não foi possível copiar o texto ${kind}.`;
    }
  }

  private readonly handleDragStart = (event: PointerEvent): void => {
    this.startDrag(event, this.hostEl, this.headerEl);
  };

  private readonly handleToolbarDragStart = (event: PointerEvent): void => {
    this.startDrag(event, this.toolbarHostEl, this.toolbarDragHandleEl);
  };

  private startDrag(
    event: PointerEvent,
    target: HTMLElement | null,
    handle: HTMLElement | null
  ): void {
    if (event.button !== 0 || !target || !handle) return;
    if (
      event.target instanceof HTMLButtonElement ||
      event.target instanceof HTMLInputElement ||
      event.target instanceof HTMLTextAreaElement
    ) return;
    event.preventDefault();
    event.stopPropagation();

    const rect = target.getBoundingClientRect();
    this.dragTargetEl = target;
    this.draggingHandleEl = handle;
    this.dragOffset = {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
    handle.classList.add("dragging");
    target.style.right = "auto";
    target.style.bottom = "auto";
    target.style.transform = "none";
    target.style.left = `${rect.left}px`;
    target.style.top = `${rect.top}px`;

    window.addEventListener("pointermove", this.handleDragMove, true);
    window.addEventListener("pointerup", this.handleDragEnd, true);
    window.addEventListener("pointercancel", this.handleDragEnd, true);
  };

  private readonly handleDragMove = (event: PointerEvent): void => {
    if (!this.dragOffset || !this.dragTargetEl) return;
    event.preventDefault();
    event.stopPropagation();

    const panelRect = this.dragTargetEl.getBoundingClientRect();
    const visualWidth =
      window.visualViewport?.width ?? document.documentElement.clientWidth;
    const visualHeight =
      window.visualViewport?.height ?? document.documentElement.clientHeight;
    const position = clampFloatingPosition(
      event.clientX - this.dragOffset.x,
      event.clientY - this.dragOffset.y,
      panelRect.width,
      panelRect.height,
      visualWidth,
      visualHeight
    );

    this.dragTargetEl.style.left = `${position.left}px`;
    this.dragTargetEl.style.top = `${position.top}px`;
  };

  private readonly handleDragEnd = (): void => {
    this.dragOffset = null;
    this.dragTargetEl = null;
    this.draggingHandleEl?.classList.remove("dragging");
    this.draggingHandleEl = null;
    window.removeEventListener("pointermove", this.handleDragMove, true);
    window.removeEventListener("pointerup", this.handleDragEnd, true);
    window.removeEventListener("pointercancel", this.handleDragEnd, true);
  };
}
