import type { Point, SelectionCoordinates, ViewportMetrics } from "../../shared/types";
import {
  MIN_SELECTION_SIZE,
  buildLayoutSelectionRect,
  buildSelectionCoordinates,
  computeHintPosition,
  formatSelectionHint,
  hasViewportChangedForDrag,
  readViewportMetrics,
} from "./geometry.ts";
import {
  type SelectionCancelReason,
  validateSelectionPayload,
} from "./stateMachine.ts";

const HOST_ID = "manga-translator-overlay-host";

export type { SelectionCancelReason };

export interface SelectionOverlayOptions {
  minSize?: number;
  onConfirm: (coords: SelectionCoordinates) => void | Promise<void>;
  onCancel?: (reason: SelectionCancelReason) => void;
}

/**
 * CMPN-02 — Rectangular region selection overlay rendered in a closed Shadow DOM.
 * Visual drawing uses layout-viewport CSS coordinates (matching `position: fixed`),
 * while emitted coordinates are converted to visual-viewport CSS pixels so browser
 * zoom and pinch-zoom align accurately with chrome.tabs.captureVisibleTab.
 */
export class SelectionOverlay {
  private readonly minSize: number;
  private readonly onConfirm: SelectionOverlayOptions["onConfirm"];
  private readonly onCancel?: SelectionOverlayOptions["onCancel"];

  private selecting = false;
  private operationId = 0;
  private startClient: Point | null = null;
  private dragMetrics: ViewportMetrics | null = null;
  private hostEl: HTMLElement | null = null;
  private rootEl: HTMLElement | null = null;
  private selectionEl: HTMLElement | null = null;
  private hintEl: HTMLElement | null = null;

  constructor(options: SelectionOverlayOptions) {
    this.minSize = options.minSize ?? MIN_SELECTION_SIZE;
    this.onConfirm = options.onConfirm;
    this.onCancel = options.onCancel;
  }

  public isSelecting(): boolean {
    return this.selecting;
  }

  public startSelection(): boolean {
    if (this.selecting) return false;
    this.selecting = true;
    this.mount();
    return true;
  }

  public cancelSelection(reason: SelectionCancelReason = "manual"): boolean {
    const orphanHost =
      this.hostEl ?? (typeof document !== "undefined" ? document.getElementById(HOST_ID) : null);
    if (!this.selecting && !orphanHost) return false;
    this.teardown();
    this.selecting = false;
    this.onCancel?.(reason);
    return true;
  }

  public destroy(): void {
    this.teardown();
    this.selecting = false;
  }

  private mount(): void {
    this.teardown();

    // Remove any orphaned host element left by an unexpected state transition.
    document.getElementById(HOST_ID)?.remove();

    const host = document.createElement("div");
    host.id = HOST_ID;
    Object.assign(host.style, {
      all: "initial",
      position: "fixed",
      inset: "0",
      zIndex: "2147483647",
      pointerEvents: "auto",
    });

    const shadow = host.attachShadow({ mode: "closed" });
    shadow.innerHTML = `
      <style>
        :host, * { box-sizing: border-box; }
        .root {
          position: fixed;
          inset: 0;
          cursor: crosshair;
          font-family: system-ui, -apple-system, sans-serif;
          user-select: none;
          -webkit-user-select: none;
          touch-action: none;
          background: rgba(0, 0, 0, 0.35);
        }
        .root.selecting {
          background: transparent;
        }
        .selection {
          position: fixed;
          border: 2px solid #00c8ff;
          outline: 1px solid rgba(255, 255, 255, 0.45);
          background: rgba(0, 200, 255, 0.12);
          box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.35);
          display: none;
          pointer-events: none;
        }
        .hint {
          position: fixed;
          top: 12px;
          left: 50%;
          transform: translateX(-50%);
          transform-origin: top center;
          padding: 6px 12px;
          background: rgba(15, 23, 42, 0.85);
          color: #f8fafc;
          font-size: 12px;
          line-height: 1.2;
          white-space: nowrap;
          border: 1px solid rgba(255, 255, 255, 0.18);
          border-radius: 6px;
          pointer-events: none;
          z-index: 1;
        }
      </style>
      <div class="root" part="root" role="region" aria-label="Region selection overlay">
        <div class="selection"></div>
        <div class="hint"></div>
      </div>
    `;

    this.rootEl = shadow.querySelector(".root");
    this.selectionEl = shadow.querySelector(".selection");
    this.hintEl = shadow.querySelector(".hint");
    this.hostEl = host;

    const metrics = readViewportMetrics();
    this.updateHint(null, metrics);

    this.rootEl?.addEventListener("mousedown", this.handleMouseDown, true);
    window.addEventListener("contextmenu", this.handleContextMenu, true);
    window.addEventListener("mousemove", this.handleMouseMove, true);
    window.addEventListener("mouseup", this.handleMouseUp, true);
    window.addEventListener("keydown", this.handleKeyDown, true);
    window.addEventListener("blur", this.handleBlur);
    window.addEventListener("pagehide", this.handlePageHide);
    window.addEventListener("resize", this.handleViewportChange);
    window.addEventListener("wheel", this.handleWheel, { capture: true, passive: false });
    window.visualViewport?.addEventListener("resize", this.handleViewportChange);
    window.visualViewport?.addEventListener("scroll", this.handleViewportChange);
    document.addEventListener("visibilitychange", this.handleVisibilityChange);

    document.documentElement.appendChild(host);
  }

  private teardown(): void {
    this.operationId += 1;
    this.rootEl?.removeEventListener("mousedown", this.handleMouseDown, true);
    window.removeEventListener("contextmenu", this.handleContextMenu, true);
    window.removeEventListener("mousemove", this.handleMouseMove, true);
    window.removeEventListener("mouseup", this.handleMouseUp, true);
    window.removeEventListener("keydown", this.handleKeyDown, true);
    window.removeEventListener("blur", this.handleBlur);
    window.removeEventListener("pagehide", this.handlePageHide);
    window.removeEventListener("resize", this.handleViewportChange);
    window.removeEventListener("wheel", this.handleWheel, true);
    window.visualViewport?.removeEventListener("resize", this.handleViewportChange);
    window.visualViewport?.removeEventListener("scroll", this.handleViewportChange);
    document.removeEventListener("visibilitychange", this.handleVisibilityChange);

    this.hostEl?.remove();
    document.getElementById(HOST_ID)?.remove();
    this.hostEl = null;
    this.rootEl = null;
    this.selectionEl = null;
    this.hintEl = null;
    this.startClient = null;
    this.dragMetrics = null;
  }

  private readonly handleMouseDown = (e: MouseEvent): void => {
    if (e.button === 2) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (e.button !== 0) return;

    e.preventDefault();
    e.stopPropagation();

    const metrics = readViewportMetrics();
    const point: Point = { x: e.clientX, y: e.clientY };

    this.startClient = point;
    this.dragMetrics = metrics;
    this.rootEl?.classList.add("selecting");

    if (this.selectionEl) {
      this.selectionEl.style.display = "block";
      this.paintSelection(point, point, metrics);
    }
  };

  private readonly handleMouseMove = (e: MouseEvent): void => {
    if (!this.startClient || !this.selectionEl) return;

    e.preventDefault();
    e.stopPropagation();

    const metrics = this.dragMetrics ?? readViewportMetrics();
    this.paintSelection(this.startClient, { x: e.clientX, y: e.clientY }, metrics);
  };

  private readonly handleMouseUp = async (e: MouseEvent): Promise<void> => {
    if (!this.startClient || e.button !== 0) return;

    e.preventDefault();
    e.stopPropagation();

    const startClient = this.startClient;
    const endClient: Point = { x: e.clientX, y: e.clientY };
    const metrics = this.dragMetrics ?? readViewportMetrics();
    const coords = buildSelectionCoordinates(startClient, endClient, metrics);

    const validation = validateSelectionPayload(coords, this.minSize);
    if (!validation.valid) {
      this.cancelSelection(validation.reason);
      return;
    }

    // Remove the overlay before capturing so it never appears in the screenshot.
    this.teardown();
    this.selecting = false;
    const confirmToken = this.operationId;
    await waitForPaint();
    // Abort confirmation if cancelled or restarted while waiting for repaint.
    if (confirmToken !== this.operationId) {
      return;
    }
    await this.onConfirm(coords);
  };

  private readonly handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
    e.stopPropagation();
    this.cancelSelection("contextmenu");
  };

  private readonly handleKeyDown = (e: KeyboardEvent): void => {
    if (e.key !== "Escape") return;
    e.preventDefault();
    e.stopPropagation();
    this.cancelSelection("escape");
  };

  private readonly handleBlur = (): void => {
    this.cancelSelection("blur");
  };

  private readonly handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.cancelSelection("visibilitychange");
    }
  };

  private readonly handlePageHide = (): void => {
    this.cancelSelection("pagehide");
  };

  private readonly handleWheel = (e: WheelEvent): void => {
    // Prevent scrolling/pinch-zoom shift while actively dragging a rectangle.
    if (!this.startClient) return;
    e.preventDefault();
    e.stopPropagation();
  };

  private readonly handleViewportChange = (): void => {
    const current = readViewportMetrics();
    if (this.dragMetrics && hasViewportChangedForDrag(this.dragMetrics, current)) {
      this.cancelSelection("viewport_change");
      return;
    }
    this.updateHint(null, current);
  };

  private paintSelection(startClient: Point, endClient: Point, metrics: ViewportMetrics): void {
    if (!this.selectionEl) return;

    const layoutRect = buildLayoutSelectionRect(startClient, endClient, metrics);
    const { rect: visualRect } = buildSelectionCoordinates(startClient, endClient, metrics);
    const borderWidth = metrics.visualScale > 1 ? Math.max(1, 2 / metrics.visualScale) : 2;

    Object.assign(this.selectionEl.style, {
      left: `${layoutRect.x}px`,
      top: `${layoutRect.y}px`,
      width: `${layoutRect.width}px`,
      height: `${layoutRect.height}px`,
      borderWidth: `${borderWidth}px`,
    });

    this.updateHint(visualRect, metrics);
  }

  private updateHint(rect: SelectionCoordinates["rect"] | null, metrics: ViewportMetrics): void {
    if (!this.hintEl) return;
    const pos = computeHintPosition(metrics);
    this.hintEl.textContent = formatSelectionHint(rect, metrics);
    Object.assign(this.hintEl.style, {
      left: `${pos.left}px`,
      top: `${pos.top}px`,
      transform: `translateX(-50%) scale(${pos.inverseScale})`,
    });
  }
}

function waitForPaint(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve());
    });
  });
}
