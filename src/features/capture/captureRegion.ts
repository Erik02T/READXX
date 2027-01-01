import {
  type CapturePayload,
  type CropBounds,
  computeCropBounds,
  dataUrlToBlob,
  validateCaptureBlob,
} from "./crop.ts";

export interface CaptureRegionOutput {
  blob: Blob;
  bytes: number;
  mimeType: "image/png";
  bounds: CropBounds;
}

/**
 * Captures the visible viewport of the active tab.
 * Chooses the matching @types/chrome overload so `windowId: number | undefined`
 * is strictly typed without unsafe casts.
 */
export async function captureVisibleTabImage(
  windowId?: number,
  format: "png" | "jpeg" = "png"
): Promise<string> {
  if (windowId !== undefined) {
    return chrome.tabs.captureVisibleTab(windowId, { format });
  }
  return chrome.tabs.captureVisibleTab({ format });
}

/**
 * Crops a captured full-viewport Blob to the selected region using
 * createImageBitmap + OffscreenCanvas and returns a validated PNG Blob.
 */
export async function cropImageBlob(
  sourceBlob: Blob,
  payload: CapturePayload
): Promise<{ blob: Blob; bounds: CropBounds }> {
  if (!validateCaptureBlob(sourceBlob)) {
    throw new Error("captured viewport image is invalid or empty");
  }

  const bitmap = await createImageBitmap(sourceBlob);
  try {
    const bounds = computeCropBounds(
      payload.rect,
      payload.viewport,
      bitmap.width,
      bitmap.height,
      {
        devicePixelRatio: payload.devicePixelRatio,
        visualScale: payload.visualScale,
      }
    );

    const canvas = new OffscreenCanvas(bounds.sw, bounds.sh);
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("2d context unavailable in service worker");
    }

    ctx.drawImage(
      bitmap,
      bounds.sx,
      bounds.sy,
      bounds.sw,
      bounds.sh,
      0,
      0,
      bounds.sw,
      bounds.sh
    );

    const blob = await canvas.convertToBlob({ type: "image/png" });
    if (!validateCaptureBlob(blob, "image/png")) {
      throw new Error("cropped region produced an invalid PNG Blob");
    }

    return { blob, bounds };
  } finally {
    bitmap.close();
  }
}

/**
 * CMPN-03 — Captures the visible tab and crops the selected region to a Blob.
 */
export async function captureRegion(
  payload: CapturePayload,
  tabId?: number,
  windowId?: number
): Promise<CaptureRegionOutput> {
  if (tabId === undefined) {
    throw new Error("no tab context");
  }

  const dataUrl = await captureVisibleTabImage(windowId, "png");
  const fullViewportBlob = dataUrlToBlob(dataUrl);
  const { blob, bounds } = await cropImageBlob(fullViewportBlob, payload);

  return {
    blob,
    bytes: blob.size,
    mimeType: "image/png",
    bounds,
  };
}
