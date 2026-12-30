import {
  blobToDataUrl,
  captureRegion,
  type CapturePayload,
} from "../features/capture";
import { validateSelectionPayload } from "../features/selection/stateMachine";
import type { CaptureRegionResponse } from "../shared/messages";

chrome.runtime.onInstalled.addListener(() => {
  console.info("[MangaTranslator] service worker started");
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "CAPTURE_REGION") return false;

  const validation = validateSelectionPayload(message.payload);
  if (!validation.valid) {
    const response: CaptureRegionResponse = {
      ok: false,
      bytes: 0,
      error: validation.message,
      rejected: true,
    };
    console.info("[MangaTranslator] capture rejected", {
      reason: validation.reason,
    });
    sendResponse(response);
    chrome.storage.local.set({
      lastCaptureStatus: {
        ok: false,
        error: validation.message,
        rejected: true,
        capturedAt: Date.now(),
      },
    });
    return false;
  }

  handleCapture(
    message.payload as CapturePayload,
    sender.tab?.id,
    sender.tab?.windowId
  )
    .then((response) => {
      sendResponse(response);
      if (response.ok) {
        chrome.storage.local.set({
          lastCaptureStatus: {
            ok: true,
            bytes: response.bytes,
            width: response.width,
            height: response.height,
            scaleX: response.scaleX,
            scaleY: response.scaleY,
            capturedAt: Date.now(),
          },
        });
      } else {
        chrome.storage.local.set({
          lastCaptureStatus: {
            ok: false,
            error: response.error,
            ...(response.rejected ? { rejected: true } : {}),
            capturedAt: Date.now(),
          },
        });
      }
    })
    .catch((err) => {
      const error = err instanceof Error ? err.message : String(err);
      const response: CaptureRegionResponse = { ok: false, bytes: 0, error };
      sendResponse(response);
      chrome.storage.local.set({
        lastCaptureStatus: {
          ok: false,
          error,
          capturedAt: Date.now(),
        },
      });
    });

  return true;
});

async function handleCapture(
  payload: CapturePayload,
  tabId?: number,
  windowId?: number
): Promise<CaptureRegionResponse> {
  const { blob, bounds, bytes, mimeType } = await captureRegion(
    payload,
    tabId,
    windowId
  );

  // Store a local data URL only for popup preview serialization; downstream OCR
  // consumes the Blob directly and images never leave the browser (BR-001).
  const dataUrl = await blobToDataUrl(blob);

  await chrome.storage.local.set({
    lastCapturedRegion: {
      dataUrl,
      bytes,
      mimeType,
      rect: payload.rect,
      viewport: payload.viewport,
      width: bounds.sw,
      height: bounds.sh,
      scaleX: bounds.scaleX,
      scaleY: bounds.scaleY,
      capturedAt: Date.now(),
    },
  });

  console.info("[MangaTranslator] captured", {
    sx: bounds.sx,
    sy: bounds.sy,
    sw: bounds.sw,
    sh: bounds.sh,
    scaleX: bounds.scaleX,
    scaleY: bounds.scaleY,
    imageWidth: bounds.imageWidth,
    imageHeight: bounds.imageHeight,
    bytes,
  });

  return {
    ok: true,
    bytes,
    mimeType,
    sx: bounds.sx,
    sy: bounds.sy,
    width: bounds.sw,
    height: bounds.sh,
    scaleX: bounds.scaleX,
    scaleY: bounds.scaleY,
    imageWidth: bounds.imageWidth,
    imageHeight: bounds.imageHeight,
  };
}
