export type ResultsStatus = "loading" | "streaming" | "complete" | "error";

export interface ResultsPayload {
  originalText: string;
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
    typeof value.translatedText === "string" &&
    typeof value.targetLang === "string" &&
    (value.status === "loading" ||
      value.status === "streaming" ||
      value.status === "complete" ||
      value.status === "error") &&
    (value.error === undefined || typeof value.error === "string")
  );
}

export class ResultsOverlay {
  private hostEl: HTMLElement | null = null;
  private rootEl: HTMLElement | null = null;
  private originalEl: HTMLElement | null = null;
  private translatedEl: HTMLElement | null = null;
  private statusEl: HTMLElement | null = null;
  private closeEl: HTMLButtonElement | null = null;
  private headerEl: HTMLElement | null = null;
  private dragOffset: { x: number; y: number } | null = null;

  public show(payload: ResultsPayload): void {
    if (!this.hostEl) this.mount();
    this.update(payload);
  }

  public hide(): void {
    this.closeEl?.removeEventListener("click", this.handleClose);
    this.headerEl?.removeEventListener("pointerdown", this.handleDragStart);
    window.removeEventListener("pointermove", this.handleDragMove, true);
    window.removeEventListener("pointerup", this.handleDragEnd, true);
    window.removeEventListener("pointercancel", this.handleDragEnd, true);
    this.hostEl?.remove();
    document.getElementById(HOST_ID)?.remove();
    this.hostEl = null;
    this.rootEl = null;
    this.originalEl = null;
    this.translatedEl = null;
    this.statusEl = null;
    this.closeEl = null;
    this.headerEl = null;
    this.dragOffset = null;
  }

  public destroy(): void {
    this.hide();
  }

  public isVisible(): boolean {
    return this.hostEl !== null;
  }

  private mount(): void {
    document.getElementById(HOST_ID)?.remove();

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
          width: min(390px, calc(100vw - 40px));
          max-height: min(520px, calc(100vh - 40px));
          overflow: hidden;
          display: flex;
          flex-direction: column;
          gap: 10px;
          padding: 14px;
          border: 1px solid rgba(148, 163, 184, 0.55);
          border-radius: 12px;
          background: rgba(15, 23, 42, 0.96);
          color: #f8fafc;
          box-shadow: 0 16px 40px rgba(15, 23, 42, 0.35);
          font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
          pointer-events: auto;
        }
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
        .title { font-size: 13px; font-weight: 700; }
        .close {
          width: 28px;
          height: 28px;
          border: 0;
          border-radius: 999px;
          background: rgba(248, 250, 252, 0.12);
          color: #fff;
          cursor: pointer;
          font-size: 18px;
          line-height: 28px;
          padding: 0;
        }
        .section { min-width: 0; }
        .label {
          margin-bottom: 5px;
          color: #94a3b8;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }
        .text {
          max-height: 175px;
          overflow: auto;
          margin: 0;
          padding: 9px;
          border-radius: 8px;
          white-space: pre-wrap;
          word-break: break-word;
          font-family: "Noto Sans JP", "Yu Gothic UI", "Meiryo", system-ui, sans-serif;
          font-size: 13px;
          line-height: 1.45;
        }
        .original { background: rgba(248, 250, 252, 0.08); }
        .translation { background: rgba(14, 165, 233, 0.16); }
        .status {
          min-height: 16px;
          color: #bae6fd;
          font-size: 11px;
        }
        .status.error { color: #fecaca; }
      </style>
      <section class="panel" role="dialog" aria-label="Translation results">
        <div class="header">
          <div class="title">Resultado da tradução</div>
          <button class="close" type="button" aria-label="Fechar painel">×</button>
        </div>
        <div class="section">
          <div class="label">Original</div>
          <pre class="text original"></pre>
        </div>
        <div class="section">
          <div class="label translated-label">Tradução</div>
          <pre class="text translation"></pre>
        </div>
        <div class="status" aria-live="polite"></div>
      </section>
    `;

    this.hostEl = host;
    this.rootEl = shadow.querySelector(".panel");
    this.originalEl = shadow.querySelector(".original");
    this.translatedEl = shadow.querySelector(".translation");
    this.statusEl = shadow.querySelector(".status");
    this.closeEl = shadow.querySelector(".close");
    this.headerEl = shadow.querySelector(".header");
    this.closeEl?.addEventListener("click", this.handleClose);
    this.headerEl?.addEventListener("pointerdown", this.handleDragStart);
    document.documentElement.appendChild(host);
  }

  private update(payload: ResultsPayload): void {
    if (this.originalEl) this.originalEl.textContent = payload.originalText || "(sem texto)";
    if (this.translatedEl) {
      this.translatedEl.textContent =
        payload.translatedText || (payload.status === "loading" ? "Traduzindo…" : "");
    }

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
    } else {
      this.statusEl.textContent = "Tradução concluída.";
    }
  }

  private readonly handleClose = (): void => {
    this.hide();
  };

  private readonly handleDragStart = (event: PointerEvent): void => {
    if (event.button !== 0 || !this.hostEl || !this.rootEl) return;
    if (event.target instanceof HTMLButtonElement) return;
    event.preventDefault();
    event.stopPropagation();

    const rect = this.hostEl.getBoundingClientRect();
    this.dragOffset = {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
    this.headerEl?.classList.add("dragging");
    this.hostEl.style.right = "auto";
    this.hostEl.style.bottom = "auto";
    this.hostEl.style.left = `${rect.left}px`;
    this.hostEl.style.top = `${rect.top}px`;

    window.addEventListener("pointermove", this.handleDragMove, true);
    window.addEventListener("pointerup", this.handleDragEnd, true);
    window.addEventListener("pointercancel", this.handleDragEnd, true);
  };

  private readonly handleDragMove = (event: PointerEvent): void => {
    if (!this.dragOffset || !this.hostEl || !this.rootEl) return;
    event.preventDefault();
    event.stopPropagation();

    const panelRect = this.rootEl.getBoundingClientRect();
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

    this.hostEl.style.left = `${position.left}px`;
    this.hostEl.style.top = `${position.top}px`;
  };

  private readonly handleDragEnd = (): void => {
    this.dragOffset = null;
    this.headerEl?.classList.remove("dragging");
    window.removeEventListener("pointermove", this.handleDragMove, true);
    window.removeEventListener("pointerup", this.handleDragEnd, true);
    window.removeEventListener("pointercancel", this.handleDragEnd, true);
  };
}
