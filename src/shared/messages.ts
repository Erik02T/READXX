import type { Rect, UserSettings, ViewportSize } from "./types";

export type StartSelectionResponse = {
  ok: boolean;
  status: "selecting" | "already_selecting" | "busy";
};

export type CancelSelectionResponse = {
  ok: true;
  state: "IDLE";
  cancelled: boolean;
};

export type CaptureRegionResponse =
  | {
      ok: true;
      bytes: number;
      mimeType: "image/png";
      sx: number;
      sy: number;
      width: number;
      height: number;
      scaleX: number;
      scaleY: number;
      imageWidth: number;
      imageHeight: number;
    }
  | {
      ok: false;
      bytes: 0;
      error: string;
      rejected?: boolean;
    };

export type TranslationStreamEvent =
  | { type: "TRANSLATION_PONG" }
  | { type: "FURIGANA_COMPLETE"; furiganaText: string }
  | { type: "TRANSLATION_CHUNK"; text: string }
  | { type: "TRANSLATION_COMPLETE"; translatedText: string }
  | { type: "TRANSLATION_ERROR"; error: string; code: string };

export function isTranslationStreamEvent(
  value: unknown
): value is TranslationStreamEvent {
  if (!value || typeof value !== "object") return false;
  const event = value as Partial<TranslationStreamEvent>;
  if (event.type === "TRANSLATION_PONG") return true;
  if (event.type === "FURIGANA_COMPLETE") {
    return typeof event.furiganaText === "string";
  }
  if (event.type === "TRANSLATION_CHUNK") {
    return typeof event.text === "string";
  }
  if (event.type === "TRANSLATION_COMPLETE") {
    return typeof event.translatedText === "string";
  }
  return (
    event.type === "TRANSLATION_ERROR" &&
    typeof event.error === "string" &&
    typeof event.code === "string"
  );
}

export type TranslationModelsResponse =
  | { ok: true; models: string[]; selectedModel: string }
  | { ok: false; error: string; code: string };

export type SetTranslationTargetResponse =
  | { ok: true }
  | { ok: false; error: string };

/**
 * OCR over the offscreen document.
 *
 * The in-page modal cannot spawn the reusable local OCR Web Worker: the
 * content script is built as an IIFE, so its `new URL("./OcrWorker", ...)`
 * reference falls back to the host page's `document.baseURI` (cross-origin),
 * where the module worker and Tesseract WASM cannot load. An offscreen document
 * is an extension-origin page (like the validated popup), so it reuses the same
 * OCR pipeline. The Service Worker is the only context allowed to create the
 * offscreen document, so it brokers these messages:
 *   content  --OCR_REQUEST-->  SW  --OCR_RUN-->  offscreen
 *   offscreen --OCR_PROGRESS/OCR_RESULT-->  content (+ SW/popup ignore)
 */
export type OcrRequestMessage = {
  type: "OCR_REQUEST";
  /** Data URL of the captured region (local; never leaves the browser, BR-001). */
  dataUrl: string;
  width?: number;
  height?: number;
  orientation: "auto" | "horizontal" | "vertical";
  preprocessMode: "none" | "contrast" | "binarize";
  /** Staleness guard; equals the active capture id so superseded runs are ignored. */
  generation: number;
};

export type OcrRunMessage = {
  type: "OCR_RUN";
  dataUrl: string;
  width?: number;
  height?: number;
  orientation: "auto" | "horizontal" | "vertical";
  preprocessMode: "none" | "contrast" | "binarize";
  generation: number;
};

/** Offscreen document announces it is ready to receive OCR_RUN (module evaluated). */
export type OcrReadyMessage = { type: "OCR_READY" };

export type OcrProgressMessage = {
  type: "OCR_PROGRESS";
  generation: number;
  status: string;
  progress: number;
};

export type OcrResultMessage =
  | {
      type: "OCR_RESULT";
      generation: number;
      ok: true;
      text: string;
      confidence: number;
      durationMs: number;
      /** Pre-formatted public metadata line shown under the OCR result. */
      metadata: string;
    }
  | {
      type: "OCR_RESULT";
      generation: number;
      ok: false;
      error: string;
      code?: string;
    };

export type ShowResultsPayload = {
  originalText: string;
  furiganaText?: string;
  translatedText: string;
  targetLang: string;
  status: "loading" | "streaming" | "complete" | "error" | "edited";
  error?: string;
};

export type ExtMessage =
  | { type: "START_SELECTION" }
  | { type: "START_TRANSLATION"; text: string; targetLang: string }
  | { type: "TRANSLATION_RESULT_EVENT"; event: TranslationStreamEvent }
  | { type: "GET_TRANSLATION_TARGET" }
  | { type: "SET_TRANSLATION_TARGET"; targetLang: string }
  | { type: "CANCEL_SELECTION" }
  | {
      type: "CAPTURE_REGION";
      payload: {
        rect: Rect;
        viewport: ViewportSize;
        devicePixelRatio?: number;
        visualScale?: number;
      };
    }
  | { type: "CAPTURE_RESULT" }
  | { type: "TRANSLATE_TEXT"; text: string; targetLang: string }
  | { type: "SHOW_RESULTS"; payload: ShowResultsPayload }
  | { type: "UPDATE_RECOGNIZED_TEXT"; text: string }
  | { type: "LIST_TRANSLATION_MODELS" }
  | { type: "GET_CAPTURED_REGION" }
  | { type: "SET_FLOW_STATE"; record: import("./types").FlowStatusRecord }
  | { type: "SETTINGS_GET" }
  | { type: "SETTINGS_SET"; settings: Partial<UserSettings> }
  | { type: "GET_PAGE_PANEL_ENABLED" }
  | { type: "SET_PAGE_PANEL_ENABLED"; enabled: boolean }
  | { type: "PAGE_PANEL_ENABLED_CHANGED"; enabled: boolean };

export async function sendMessage<M extends ExtMessage>(
  message: M
): Promise<unknown> {
  return chrome.runtime.sendMessage(message);
}
