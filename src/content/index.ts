/**
 * Content script — region selection overlay (Shadow DOM).
 * Popup → START_SELECTION; this script → CAPTURE_REGION { rect, viewport }.
 * Coordinates are CSS viewport pixels; the SW derives DPR/zoom scale from the screenshot.
 */

const HOST_ID = "manga-translator-overlay-host";
const MIN_SIZE = 4;

type Point = { x: number; y: number };

let selecting = false;
let start: Point | null = null;
let hostEl: HTMLElement | null = null;
let selectionEl: HTMLElement | null = null;
let hintEl: HTMLElement | null = null;

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "START_SELECTION") return false;
  startSelection();
  sendResponse({ ok: true });
  return false;
});

function startSelection(): void {
  if (selecting) return;
  selecting = true;
  mountOverlay();
}

function mountOverlay(): void {
  teardownOverlay();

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
        font-family: system-ui, sans-serif;
        user-select: none;
        background: rgba(0, 0, 0, 0.35);
      }
      .root.selecting {
        background: transparent;
      }
      .selection {
        position: absolute;
        border: 2px solid #00c8ff;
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
        padding: 6px 12px;
        background: rgba(0, 0, 0, 0.75);
        color: #fff;
        font-size: 12px;
        border-radius: 6px;
        pointer-events: none;
        z-index: 1;
      }
    </style>
    <div class="root" part="root">
      <div class="selection"></div>
      <div class="hint">Drag to select · Esc to cancel</div>
    </div>
  `;

  const root = shadow.querySelector(".root") as HTMLElement;
  selectionEl = shadow.querySelector(".selection") as HTMLElement;
  hintEl = shadow.querySelector(".hint") as HTMLElement;

  root.addEventListener("mousedown", (e) => {
    root.classList.add("selecting");
    onMouseDown(e);
  }, true);
  root.addEventListener("mousemove", onMouseMove, true);
  root.addEventListener("mouseup", onMouseUp, true);
  window.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("blur", cancelSelection);

  document.documentElement.appendChild(host);
  hostEl = host;
}

function onMouseDown(e: MouseEvent): void {
  if (e.button !== 0) return;
  e.preventDefault();
  e.stopPropagation();
  start = viewportPoint(e);
  if (selectionEl) {
    selectionEl.style.display = "block";
    paintSelection(start, start);
  }
}

function onMouseMove(e: MouseEvent): void {
  if (!start || !selectionEl) return;
  e.preventDefault();
  e.stopPropagation();
  paintSelection(start, viewportPoint(e));
}

async function onMouseUp(e: MouseEvent): Promise<void> {
  if (!start || e.button !== 0) return;
  e.preventDefault();
  e.stopPropagation();

  const end = viewportPoint(e);
  const rect = normalizeRect(start, end);
  start = null;

  if (rect.width < MIN_SIZE || rect.height < MIN_SIZE) {
    cancelSelection();
    return;
  }

  // Remove overlay before capture so it is not in the screenshot.
  teardownOverlay();
  selecting = false;
  await waitForPaint();

  const viewport = getViewportSize();
  try {
    const result = await chrome.runtime.sendMessage({
      type: "CAPTURE_REGION",
      payload: { rect, viewport },
    });
    console.info("[MangaTranslator] capture result", result);
  } catch (err) {
    console.error("[MangaTranslator] CAPTURE_REGION failed", err);
  }
}

function onKeyDown(e: KeyboardEvent): void {
  if (e.key === "Escape") {
    e.preventDefault();
    e.stopPropagation();
    cancelSelection();
  }
}

function cancelSelection(): void {
  start = null;
  selecting = false;
  teardownOverlay();
}

function teardownOverlay(): void {
  window.removeEventListener("keydown", onKeyDown, true);
  window.removeEventListener("blur", cancelSelection);
  hostEl?.remove();
  hostEl = null;
  selectionEl = null;
  hintEl = null;
}

/** CSS pixels relative to the visible viewport (accounts for browser zoom). */
function viewportPoint(e: MouseEvent): Point {
  const vv = window.visualViewport;
  // clientX/Y are layout-viewport relative; subtract visualViewport offset for pinch-zoom.
  const offsetX = vv?.offsetLeft ?? 0;
  const offsetY = vv?.offsetTop ?? 0;
  return {
    x: e.clientX - offsetX,
    y: e.clientY - offsetY,
  };
}

function getViewportSize(): { width: number; height: number } {
  const vv = window.visualViewport;
  return {
    width: Math.round(vv?.width ?? window.innerWidth),
    height: Math.round(vv?.height ?? window.innerHeight),
  };
}

function normalizeRect(a: Point, b: Point): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  const width = Math.abs(b.x - a.x);
  const height = Math.abs(b.y - a.y);
  return {
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(width),
    height: Math.round(height),
  };
}

function paintSelection(a: Point, b: Point): void {
  if (!selectionEl) return;
  const r = normalizeRect(a, b);
  Object.assign(selectionEl.style, {
    left: `${r.x}px`,
    top: `${r.y}px`,
    width: `${r.width}px`,
    height: `${r.height}px`,
  });
  if (hintEl) {
    hintEl.textContent = `${r.width} × ${r.height} · Esc to cancel`;
  }
}

function waitForPaint(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve());
    });
  });
}
