import type {
  Point,
  Rect,
  SelectionCoordinates,
  ViewportMetrics,
} from "../../shared/types.ts";

export const MIN_SELECTION_SIZE = 4;

export interface WindowLike {
  innerWidth: number;
  innerHeight: number;
  devicePixelRatio?: number;
  visualViewport?: {
    width: number;
    height: number;
    offsetLeft: number;
    offsetTop: number;
    scale: number;
  } | null;
}

export interface HintPosition {
  left: number;
  top: number;
  inverseScale: number;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function roundTo(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function readViewportMetrics(win: WindowLike = window): ViewportMetrics {
  const vv = win.visualViewport;
  const width = vv && vv.width > 0 ? vv.width : win.innerWidth;
  const height = vv && vv.height > 0 ? vv.height : win.innerHeight;
  const visualScale = vv && vv.scale > 0 ? vv.scale : 1;
  const devicePixelRatio =
    win.devicePixelRatio && win.devicePixelRatio > 0 ? win.devicePixelRatio : 1;

  return {
    width: roundTo(Math.max(0, width), 2),
    height: roundTo(Math.max(0, height), 2),
    offsetLeft: roundTo(vv?.offsetLeft ?? 0, 2),
    offsetTop: roundTo(vv?.offsetTop ?? 0, 2),
    visualScale: roundTo(visualScale, 4),
    devicePixelRatio: roundTo(devicePixelRatio, 4),
  };
}

/**
 * Converts layout-viewport CSS coordinates (MouseEvent.clientX/clientY) into
 * visual-viewport CSS coordinates expected by captureVisibleTab cropping.
 */
export function toVisualViewportPoint(
  clientPoint: Point,
  metrics: ViewportMetrics
): Point {
  return {
    x: clientPoint.x - metrics.offsetLeft,
    y: clientPoint.y - metrics.offsetTop,
  };
}

export function normalizeRect(a: Point, b: Point): Rect {
  const left = Math.min(a.x, b.x);
  const top = Math.min(a.y, b.y);
  const right = Math.max(a.x, b.x);
  const bottom = Math.max(a.y, b.y);
  const x = Math.round(left);
  const y = Math.round(top);

  return {
    x,
    y,
    width: Math.max(0, Math.round(right) - x),
    height: Math.max(0, Math.round(bottom) - y),
  };
}

export function clampRectToBounds(
  rect: Rect,
  boundsWidth: number,
  boundsHeight: number
): Rect {
  const maxW = Math.max(0, boundsWidth);
  const maxH = Math.max(0, boundsHeight);
  const left = clamp(rect.x, 0, maxW);
  const top = clamp(rect.y, 0, maxH);
  const right = clamp(rect.x + rect.width, 0, maxW);
  const bottom = clamp(rect.y + rect.height, 0, maxH);
  const maxRoundedW = Math.round(maxW);
  const maxRoundedH = Math.round(maxH);
  const x = clamp(Math.round(left), 0, maxRoundedW);
  const y = clamp(Math.round(top), 0, maxRoundedH);

  return {
    x,
    y,
    width: Math.max(0, clamp(Math.round(right), x, maxRoundedW) - x),
    height: Math.max(0, clamp(Math.round(bottom), y, maxRoundedH) - y),
  };
}

/**
 * Clamps a drag in layout-viewport CSS coordinates to the visible visual
 * viewport region so the rendered overlay box always aligns with the cursor
 * and never extends outside what captureVisibleTab can capture.
 */
export function buildLayoutSelectionRect(
  startClient: Point,
  endClient: Point,
  metrics: ViewportMetrics
): Rect {
  const minX = metrics.offsetLeft;
  const minY = metrics.offsetTop;
  const maxX = metrics.offsetLeft + metrics.width;
  const maxY = metrics.offsetTop + metrics.height;

  const clampedStart: Point = {
    x: clamp(startClient.x, minX, maxX),
    y: clamp(startClient.y, minY, maxY),
  };
  const clampedEnd: Point = {
    x: clamp(endClient.x, minX, maxX),
    y: clamp(endClient.y, minY, maxY),
  };

  return normalizeRect(clampedStart, clampedEnd);
}

/**
 * Builds normalized capture coordinates relative to the visual viewport,
 * including zoom/DPR metadata for downstream cropping and AC-03 logging.
 */
export function buildSelectionCoordinates(
  startClient: Point,
  endClient: Point,
  metrics: ViewportMetrics
): SelectionCoordinates {
  const startVisual = toVisualViewportPoint(startClient, metrics);
  const endVisual = toVisualViewportPoint(endClient, metrics);
  const rect = clampRectToBounds(
    normalizeRect(startVisual, endVisual),
    metrics.width,
    metrics.height
  );

  return {
    rect,
    viewport: {
      width: metrics.width,
      height: metrics.height,
    },
    devicePixelRatio: metrics.devicePixelRatio,
    visualScale: metrics.visualScale,
  };
}

export function isValidSelectionRect(
  rect: Rect,
  minSize: number = MIN_SELECTION_SIZE
): boolean {
  return rect.width >= minSize && rect.height >= minSize;
}

export function hasViewportChangedForDrag(
  initial: ViewportMetrics,
  current: ViewportMetrics
): boolean {
  return (
    Math.abs(initial.width - current.width) > 0.5 ||
    Math.abs(initial.height - current.height) > 0.5 ||
    Math.abs(initial.offsetLeft - current.offsetLeft) > 0.5 ||
    Math.abs(initial.offsetTop - current.offsetTop) > 0.5 ||
    Math.abs(initial.visualScale - current.visualScale) > 0.01 ||
    Math.abs(initial.devicePixelRatio - current.devicePixelRatio) > 0.01
  );
}

export function computeHintPosition(metrics: ViewportMetrics): HintPosition {
  const inverseScale = metrics.visualScale > 0 ? 1 / metrics.visualScale : 1;
  const topOffset = 12 * inverseScale;
  return {
    left: roundTo(metrics.offsetLeft + metrics.width / 2, 2),
    top: roundTo(metrics.offsetTop + topOffset, 2),
    inverseScale: roundTo(inverseScale, 4),
  };
}

export function formatSelectionHint(
  rect: Rect | null,
  metrics: ViewportMetrics
): string {
  const zoomSuffix =
    Math.abs(metrics.visualScale - 1) > 0.01
      ? ` · zoom ${Math.round(metrics.visualScale * 100)}%`
      : "";

  if (!rect) {
    return `Drag to select${zoomSuffix} · Esc to cancel`;
  }

  return `${rect.width} × ${rect.height} px${zoomSuffix} · Esc to cancel`;
}
