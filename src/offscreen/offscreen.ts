/**
 * Offscreen document — OCR executor (CMPN-04 off-page variant).
 *
 * The in-page modal cannot spawn the reusable local OCR Web Worker: the
 * content script is compiled to an IIFE, so its `new URL("./OcrWorker", ...)`
 * resolves against the host page's `document.baseURI` (cross-origin), where
 * the module worker and Tesseract WASM cannot load. This offscreen document is
 * an extension-origin page (the same build kind as the validated popup), so the
 * identical OCR pipeline loads and runs here.
 *
 * Message flow (brokering lives in the Service Worker, the only context that
 * may create the offscreen document):
 *   content  --OCR_REQUEST-->  SW  --OCR_RUN-->  offscreen (this file)
 *   offscreen --OCR_PROGRESS/OCR_RESULT-->  (broadcast; content filters by generation)
 *
 * Security: the captured image never leaves the browser (BR-001); only the
 * recognized text is returned. No API key is involved (SEC-001 preserved).
 */

import { dataUrlToBlob } from "../features/capture";
import {
  createDefaultOcrEngine,
  getOcrErrorPublicMessage,
  inferOcrOrientation,
  preprocessOcrBlob,
  type OcrEngine,
  type OcrOrientation,
} from "../features/ocr";
import type {
  OcrProgressMessage,
  OcrReadyMessage,
  OcrResultMessage,
  OcrRunMessage,
} from "../shared/messages";

let ocrEngine: OcrEngine | null = null;

/**
 * Lazy, cached engine. Creating the Tesseract worker defers loading the WASM +
 * traineddata until the first `recognize`, so the engine is created once and
 * reused across OCR runs (same behaviour as the content/popup engines).
 */
function getEngine(): OcrEngine {
  if (!ocrEngine) ocrEngine = createDefaultOcrEngine();
  return ocrEngine;
}

function isOcrRun(message: unknown): message is OcrRunMessage {
  if (!message || typeof message !== "object") return false;
  const value = message as Partial<OcrRunMessage>;
  return (
    value.type === "OCR_RUN" &&
    typeof value.dataUrl === "string" &&
    value.dataUrl.startsWith("data:image/") &&
    (value.orientation === "auto" ||
      value.orientation === "horizontal" ||
      value.orientation === "vertical") &&
    (value.preprocessMode === "none" ||
      value.preprocessMode === "contrast" ||
      value.preprocessMode === "binarize") &&
    typeof value.generation === "number"
  );
}

function post(message: OcrProgressMessage | OcrResultMessage | OcrReadyMessage): void {
  // Send to the Service Worker (broker). The SW knows which tab asked and
  // routes progress/result to that tab via chrome.tabs.sendMessage, so the
  // content script reliably receives them. Errors on this path are non-fatal.
  void chrome.runtime.sendMessage(message).catch(() => {});
}

async function runOcr(run: OcrRunMessage): Promise<void> {
  const engine = getEngine();

  try {
    const blob = dataUrlToBlob(run.dataUrl);
    const preprocessed = await preprocessOcrBlob(blob, {
      mode: run.preprocessMode,
    });

    const orientation: OcrOrientation =
      run.orientation === "auto"
        ? inferOcrOrientation(
            run.width ?? preprocessed.width,
            run.height ?? preprocessed.height
          )
        : run.orientation;

    const result = await engine.recognize(preprocessed.blob, {
      orientation,
      onProgress: ({ status, progress }) => {
        post({
          type: "OCR_PROGRESS",
          generation: run.generation,
          status,
          progress,
        });
      },
    });

    const metadata =
      `${result.language} · PSM ${result.psm} · ${preprocessed.scale}x · ${preprocessed.mode}` +
      `${preprocessed.inverted ? " · invertida" : ""} · ${result.durationMs}ms · conf ${Math.round(result.confidence)}%`;

    post({
      type: "OCR_RESULT",
      generation: run.generation,
      ok: true,
      text: result.text,
      confidence: result.confidence,
      durationMs: result.durationMs,
      metadata,
    });
  } catch (error) {
    const publicMessage = getOcrErrorPublicMessage(error);
    const code =
      error && typeof error === "object" && "code" in error
        ? String((error as { code: unknown }).code)
        : undefined;
    console.error("[MangaTranslator] offscreen OCR failed", {
      error: publicMessage,
    });
    post({
      type: "OCR_RESULT",
      generation: run.generation,
      ok: false,
      error: publicMessage,
      ...(code ? { code } : {}),
    });
  }
}

chrome.runtime.onMessage.addListener((message) => {
  if (!isOcrRun(message)) return;
  void runOcr(message);
});

// The module has finished evaluating and the OCR_RUN listener is registered.
// The Service Worker buffers the first run until this handshake arrives, so an
// OCR_RUN sent immediately after createDocument() is never lost to the module
// still loading (createDocument resolves on initial page load, not module eval).
post({ type: "OCR_READY" });

// The offscreen document is created on demand by the Service Worker and kept
// open (the engine is created lazily only on the first OCR run, so an idle
// document is cheap). On teardown — extension reload or SW restart — clean up
// the Tesseract worker best-effort.
window.addEventListener("pagehide", () => {
  void ocrEngine?.terminate().catch(() => {});
});
