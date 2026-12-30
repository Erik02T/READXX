import type { Rect, ViewportSize } from "../../shared/types.ts";

export interface CapturePayload {
  rect: Rect;
  viewport: ViewportSize;
  devicePixelRatio?: number;
  visualScale?: number;
}

export interface CropBounds {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  scaleX: number;
  scaleY: number;
  imageWidth: number;
  imageHeight: number;
}

export interface ScaleFallbackOptions {
  devicePixelRatio?: number;
  visualScale?: number;
}

export function isPositiveFinite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Derives empirical image-pixel-per-CSS-pixel scale from the captured bitmap
 * and reported visual viewport. Falls back to DPR * visualScale (or 1) when
 * viewport dimensions are missing or non-positive.
 */
export function resolveCaptureScale(
  viewport: ViewportSize,
  imageWidth: number,
  imageHeight: number,
  fallback?: ScaleFallbackOptions
): { scaleX: number; scaleY: number } {
  const hasWidth = isPositiveFinite(viewport.width);
  const hasHeight = isPositiveFinite(viewport.height);

  if (hasWidth && hasHeight) {
    return {
      scaleX: imageWidth / viewport.width,
      scaleY: imageHeight / viewport.height,
    };
  }

  if (hasWidth) {
    const scale = imageWidth / viewport.width;
    return { scaleX: scale, scaleY: scale };
  }

  if (hasHeight) {
    const scale = imageHeight / viewport.height;
    return { scaleX: scale, scaleY: scale };
  }

  const dpr = isPositiveFinite(fallback?.devicePixelRatio)
    ? fallback.devicePixelRatio
    : 1;
  const visualScale = isPositiveFinite(fallback?.visualScale)
    ? fallback.visualScale
    : 1;
  const combined = dpr * visualScale;

  return { scaleX: combined, scaleY: combined };
}

/**
 * Computes clamped integer pixel crop coordinates inside the captured bitmap.
 * Rounding the right/bottom edges avoids 1px rounding drift between adjacent
 * selections and guarantees `sx + sw <= imageWidth` and `sy + sh <= imageHeight`.
 */
export function computeCropBounds(
  rect: Rect,
  viewport: ViewportSize,
  imageWidth: number,
  imageHeight: number,
  fallback?: ScaleFallbackOptions
): CropBounds {
  if (!isPositiveFinite(imageWidth) || !isPositiveFinite(imageHeight)) {
    throw new Error("captured image has invalid dimensions");
  }

  if (
    !Number.isFinite(rect.x) ||
    !Number.isFinite(rect.y) ||
    !Number.isFinite(rect.width) ||
    !Number.isFinite(rect.height) ||
    rect.width < 0 ||
    rect.height < 0
  ) {
    throw new Error("selected region coordinates are invalid");
  }

  const maxW = Math.floor(imageWidth);
  const maxH = Math.floor(imageHeight);
  const { scaleX, scaleY } = resolveCaptureScale(
    viewport,
    imageWidth,
    imageHeight,
    fallback
  );

  const sx = clamp(Math.round(rect.x * scaleX), 0, maxW);
  const sy = clamp(Math.round(rect.y * scaleY), 0, maxH);
  const ex = clamp(Math.round((rect.x + rect.width) * scaleX), sx, maxW);
  const ey = clamp(Math.round((rect.y + rect.height) * scaleY), sy, maxH);
  const sw = ex - sx;
  const sh = ey - sy;

  if (sw < 1 || sh < 1) {
    throw new Error("selected region is outside the visible viewport");
  }

  return {
    sx,
    sy,
    sw,
    sh,
    scaleX,
    scaleY,
    imageWidth: maxW,
    imageHeight: maxH,
  };
}

/**
 * Decodes a base64 image data URL returned by chrome.tabs.captureVisibleTab
 * into a Blob without issuing a fetch() call.
 */
export function dataUrlToBlob(dataUrl: string): Blob {
  const separator = dataUrl.indexOf(",");
  if (separator < 0) {
    throw new Error("captureVisibleTab returned an invalid image data URL");
  }

  const header = dataUrl.slice(0, separator);
  const mimeType = /^data:(image\/[a-zA-Z0-9.+-]+);base64$/.exec(header)?.[1];
  if (!mimeType) {
    throw new Error("captureVisibleTab returned an invalid image data URL");
  }

  const payload = dataUrl.slice(separator + 1);
  if (!payload) {
    throw new Error("captureVisibleTab returned an empty image payload");
  }

  let binary: string;
  try {
    binary = atob(payload);
  } catch {
    throw new Error("captureVisibleTab returned corrupted base64 image data");
  }

  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) {
    bytes[index] = binary.charCodeAt(index);
  }

  return new Blob([bytes], { type: mimeType });
}

/**
 * Encodes a Blob into a base64 data URL (used only for local chrome.storage
 * preview serialization; downstream OCR consumes the Blob directly).
 */
export async function blobToDataUrl(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }
  return `data:${blob.type || "image/png"};base64,${btoa(binary)}`;
}

/**
 * Validates that a capture output is a non-empty image Blob (CMPN-03 contract).
 */
export function validateCaptureBlob(
  blob: unknown,
  expectedMimeType?: string
): blob is Blob {
  if (!(blob instanceof Blob) || blob.size <= 0) {
    return false;
  }
  if (!blob.type.startsWith("image/")) {
    return false;
  }
  if (expectedMimeType !== undefined && blob.type !== expectedMimeType) {
    return false;
  }
  return true;
}
