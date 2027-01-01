/**
 * Content script — wires runtime START_SELECTION / CANCEL_SELECTION messages
 * to SelectionOverlay (CMPN-02) guarded by SelectionStateMachine (SRS §4.1).
 * Injected as a declared content script in ISOLATED world (DEC-04 / ADR-003).
 * Logs only non-sensitive state/coordinate metadata (AC-03, AC-16, SEC-005).
 */

import {
  SelectionOverlay,
  SelectionStateMachine,
  type SelectionCancelReason,
} from "../features/selection";
import { normalizeOcrText } from "../features/ocr";
import type {
  CancelSelectionResponse,
  CaptureRegionResponse,
  OcrProgressMessage,
  OcrResultMessage,
  StartSelectionResponse,
  TranslationStreamEvent,
} from "../shared/messages";
import { isTranslationStreamEvent } from "../shared/messages";
import type { FlowStatusRecord } from "../shared/types";
import {
  ResultsOverlay,
  type ResultsOcrOptions,
  validateResultsPayload,
} from "../features/results";
import { isTranslationTargetLang } from "../shared/translationLanguages";

let activeCaptureId = 0;
let activeOcrGeneration = 0;
let activeTranslationPort: chrome.runtime.Port | null = null;
let activeTranslationFinished = false;
let activeTranslationOriginal = "";
let activeTranslationTargetLang = "";
let activeTranslatedText = "";
let activeFuriganaText = "";
let activeCapturedImage: string | null = null;
let activeCaptureDimensions: { width: number; height: number } | null = null;
let pagePanelEnabled = true;
let pagePanelPreferenceUpdated = false;
const resultsOverlay = new ResultsOverlay((text) => {
  activeTranslationOriginal = text;
  activeTranslatedText = "";
  activeFuriganaText = "";
  void chrome.runtime.sendMessage({
    type: "UPDATE_RECOGNIZED_TEXT",
    text,
  });
}, () => {
  startPageSelection();
}, (options) => {
  void runPageOcr(options);
}, (text, targetLang) => {
  if (!startTranslation(text, targetLang)) {
    resultsOverlay.setActionError(
      "A translation is already running. Wait for it to finish first."
    );
  }
}, (targetLang) => {
  if (!isTranslationTargetLang(targetLang)) return;
  activeTranslationTargetLang = targetLang;
  // Persist via the Service Worker so the API key never reaches the page
  // (SEC-001 / TSK-026). The content script only carries the language code.
  void chrome.runtime
    .sendMessage({ type: "SET_TRANSLATION_TARGET", targetLang })
    .catch(() => {
      // Persistence is best-effort; the in-page select still drives translation.
    });
});

function showTranslationState(
  status: "loading" | "streaming" | "complete" | "error",
  error?: string
): void {
  if (!pagePanelEnabled) return;
  resultsOverlay.show({
    originalText: activeTranslationOriginal,
    furiganaText: activeFuriganaText,
    translatedText: activeTranslatedText,
    targetLang: activeTranslationTargetLang,
    status,
    ...(error ? { error } : {}),
  });
}

function setPagePanelEnabled(enabled: boolean): void {
  pagePanelEnabled = enabled;
  if (!enabled) {
    resultsOverlay.destroy();
    return;
  }
  if (activeCapturedImage) {
    resultsOverlay.attachCaptureImage(activeCapturedImage);
    resultsOverlay.hide();
  }
}

function forwardTranslationEvent(event: TranslationStreamEvent): void {
  void chrome.runtime
    .sendMessage({ type: "TRANSLATION_RESULT_EVENT", event })
    .catch(() => {
      // The popup is optional and may have closed while translation continues.
    });
}

async function runPageOcr(options: ResultsOcrOptions): Promise<void> {
    if (!activeCapturedImage) {
      resultsOverlay.setOcrError("Selecione uma região antes de executar o OCR.");
      return;
    }

    const generation = ++activeOcrGeneration;
    resultsOverlay.setOcrProgress("Preparando OCR…");
    try {
      await chrome.runtime.sendMessage({
        type: "OCR_REQUEST",
        dataUrl: activeCapturedImage,
        width: activeCaptureDimensions?.width,
        height: activeCaptureDimensions?.height,
        orientation: options.orientation,
        preprocessMode: options.preprocessMode,
        generation,
      });
      // Progress and the result return via OCR_PROGRESS / OCR_RESULT, handled in
      // the onMessage listener below.
    } catch (error) {
      if (generation !== activeOcrGeneration) return;
      const message = error instanceof Error ? error.message : String(error);
      console.error("[MangaTranslator] OCR request failed", { message });
      resultsOverlay.setOcrError(
        "Não foi possível iniciar o OCR local. Tente novamente."
      );
      return;
    }
  }

function handleOcrProgress(event: OcrProgressMessage): void {
  if (event.generation !== activeOcrGeneration) return;
  resultsOverlay.setOcrProgress(
    `${event.status} (${Math.round(event.progress * 100)}%)`
  );
}

function handleOcrResult(event: OcrResultMessage): void {
  if (event.generation !== activeOcrGeneration) return;
  if (event.ok) {
    const text = normalizeOcrText(event.text);
    activeTranslationOriginal = text;
    activeTranslatedText = "";
    activeFuriganaText = "";
    resultsOverlay.setOcrResult(text, event.metadata);
    void chrome.runtime
      .sendMessage({ type: "UPDATE_RECOGNIZED_TEXT", text })
      .catch(() => {
        // The popup is optional while the page modal owns the OCR flow.
      });
    return;
  }
  resultsOverlay.setOcrError(event.error);
}

function startTranslation(text: string, targetLang: string): boolean {
  if (activeTranslationPort) {
    // Disconnect any stale port before starting a new translation
    try {
      activeTranslationPort.disconnect();
    } catch {
      // Ignore disconnect errors
    }
    activeTranslationPort = null;
  }

  activeTranslationOriginal = text;
    activeTranslationTargetLang = isTranslationTargetLang(targetLang)
      ? targetLang
      : activeTranslationTargetLang || "pt-BR";
  activeTranslatedText = "";
  activeFuriganaText = "";
  activeTranslationFinished = false;
  showTranslationState("loading");
    resultsOverlay.setTranslationRunning(true);

  let port: chrome.runtime.Port;
  try {
    port = chrome.runtime.connect({ name: "translation" });
  } catch {
    showTranslationState("error", "The translation connection could not be started.");
    return false;
  }

  activeTranslationPort = port;
  port.onMessage.addListener((message: unknown) => {
    if (!isTranslationStreamEvent(message)) return;

    switch (message.type) {
      case "TRANSLATION_PONG":
        return;
      case "FURIGANA_COMPLETE":
        activeFuriganaText = message.furiganaText;
        showTranslationState("loading");
        break;
      case "TRANSLATION_CHUNK":
        activeTranslatedText += message.text;
        showTranslationState("streaming");
        break;
      case "TRANSLATION_COMPLETE":
        activeTranslationFinished = true;
        activeTranslatedText = message.translatedText;
        showTranslationState("complete");
        resultsOverlay.setTranslationRunning(false);
        break;
      case "TRANSLATION_ERROR":
        activeTranslationFinished = true;
        showTranslationState("error", message.error);
        resultsOverlay.setTranslationRunning(false);
        break;
    }

    forwardTranslationEvent(message);
    if (
      message.type === "TRANSLATION_COMPLETE" ||
      message.type === "TRANSLATION_ERROR"
    ) {
      port.disconnect();
    }
  });

  port.onDisconnect.addListener(() => {
    activeTranslationPort = null;
    if (!activeTranslationFinished) {
      activeTranslationFinished = true;
      const event: TranslationStreamEvent = {
        type: "TRANSLATION_ERROR",
        error: "The translation connection was interrupted.",
        code: "connection-interrupted",
      };
      showTranslationState("error", event.error);
      resultsOverlay.setTranslationRunning(false);
      forwardTranslationEvent(event);
    }
  });

  try {
    port.postMessage({
      type: "TRANSLATE_TEXT",
      text,
      targetLang,
    });
  } catch {
    activeTranslationPort = null;
    showTranslationState("error", "The translation request could not be sent.");
    resultsOverlay.setTranslationRunning(false);
    port.disconnect();
    return false;
  }

  return true;
}

function persistFlowState(record: FlowStatusRecord): void {
  void chrome.runtime.sendMessage({ type: "SET_FLOW_STATE", record }).catch(() => {
    // The service worker owns extension storage; ignore context shutdown.
  });
}

async function getCapturedRegion(): Promise<unknown> {
  const response = await chrome.runtime.sendMessage({ type: "GET_CAPTURED_REGION" });
  if (!response || typeof response !== "object" || (response as { ok?: unknown }).ok !== true) {
    throw new Error("Captured region unavailable");
  }
  return (response as { region?: unknown }).region;
}

function isRejectionReason(reason: SelectionCancelReason): boolean {
  return (
    reason === "empty" ||
    reason === "too_small" ||
    reason === "invalid_selection"
  );
}

const stateMachine = new SelectionStateMachine({
  onTransition: (transition) => {
    console.info("[MangaTranslator] state transition", {
      from: transition.from,
      ...(transition.through ? { through: transition.through } : {}),
      to: transition.to,
      ...(transition.reason ? { reason: transition.reason } : {}),
    });
  },
});

const overlay = new SelectionOverlay({
  onConfirm: async (coords) => {
    const transition = stateMachine.send({ type: "CONFIRM_SELECTION", coords });
    if (!transition.changed || transition.to !== "CAPTURING") {
      if (transition.reason) {
        console.info("[MangaTranslator] selection rejected", {
          reason: transition.reason,
          state: stateMachine.getState(),
        });
        persistFlowState({
          state: "IDLE",
          outcome: "rejected",
          reason: transition.reason,
          updatedAt: Date.now(),
        });
      }
      return;
    }

    const captureId = ++activeCaptureId;

    console.info("[MangaTranslator] selection confirmed", {
      rect: coords.rect,
      viewport: coords.viewport,
      devicePixelRatio: coords.devicePixelRatio,
      visualScale: coords.visualScale,
    });

    try {
      const result = (await chrome.runtime.sendMessage({
        type: "CAPTURE_REGION",
        payload: coords,
      })) as CaptureRegionResponse | undefined;

      if (captureId !== activeCaptureId) {
        console.info("[MangaTranslator] ignoring stale capture result", {
          state: stateMachine.getState(),
        });
        return;
      }

      console.info("[MangaTranslator] capture result", result);

      if (result?.ok) {
        stateMachine.send({ type: "CAPTURE_SUCCESS" });
        try {
          const storedRegion = await getCapturedRegion();
          const region = storedRegion as
            | {
                dataUrl?: unknown;
                width?: unknown;
                height?: unknown;
              }
            | undefined;
          if (typeof region?.dataUrl !== "string") {
            resultsOverlay.setActionError("Captured image data is unavailable.");
            return;
          }
          activeCapturedImage = region.dataUrl;
          activeCaptureDimensions =
            typeof region.width === "number" &&
            Number.isFinite(region.width) &&
            typeof region.height === "number" &&
            Number.isFinite(region.height)
              ? { width: region.width, height: region.height }
              : null;
          activeTranslationOriginal = "";
          activeTranslatedText = "";
          activeFuriganaText = "";
          if (pagePanelEnabled) resultsOverlay.showCapture(activeCapturedImage);
        } catch {
          resultsOverlay.setActionError("Could not load the captured image.");
        }
      } else {
        const error = result?.error ?? "capture failed";
        stateMachine.send({ type: "CAPTURE_ERROR", error });
        persistFlowState({
          state: "IDLE",
          outcome: result?.rejected ? "rejected" : "error",
          reason: error,
          updatedAt: Date.now(),
        });
      }
    } catch (err) {
      if (captureId !== activeCaptureId) return;
      const error = err instanceof Error ? err.message : String(err);
      console.error("[MangaTranslator] CAPTURE_REGION failed", { error });
      stateMachine.send({ type: "CAPTURE_ERROR", error });
      persistFlowState({
        state: "IDLE",
        outcome: "error",
        reason: error,
        updatedAt: Date.now(),
      });
    }
  },
  onCancel: (reason) => {
    stateMachine.send({ type: "CANCEL", reason });
    console.info("[MangaTranslator] selection cancelled", {
      reason,
      state: stateMachine.getState(),
    });
    persistFlowState({
      state: "IDLE",
      outcome: isRejectionReason(reason) ? "rejected" : "cancelled",
      reason,
      updatedAt: Date.now(),
    });
  },
});

function startPageSelection(): StartSelectionResponse {
  const current = stateMachine.getState();
  if (current === "CAPTURING") {
    return { ok: false, status: "busy" };
  }
  if (current === "SELECTING" || overlay.isSelecting()) {
    return { ok: true, status: "already_selecting" };
  }

  stateMachine.send({ type: "START_SELECTION" });
  const started = overlay.startSelection();
  if (!started) {
    stateMachine.reset();
  }
  return {
    ok: true,
    status: started ? "selecting" : "already_selecting",
  };
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "START_TRANSLATION") {
    if (
      typeof message.text !== "string" ||
      !message.text.trim() ||
      typeof message.targetLang !== "string"
    ) {
      sendResponse({ ok: false, error: "invalid-translation-request" });
      return false;
    }
    const started = startTranslation(message.text, message.targetLang);
    sendResponse(
      started
        ? { ok: true }
        : { ok: false, error: "translation-already-running" }
    );
    return false;
  }

  if (message?.type === "PAGE_PANEL_ENABLED_CHANGED") {
    if (typeof message.enabled === "boolean") {
      pagePanelPreferenceUpdated = true;
      setPagePanelEnabled(message.enabled);
      sendResponse({ ok: true });
    } else {
      sendResponse({ ok: false, error: "invalid-setting" });
    }
    return false;
  }

  if (message?.type === "START_SELECTION") {
    sendResponse(startPageSelection());
    return false;
  }

  if (message?.type === "CANCEL_SELECTION") {
    const wasBusy = stateMachine.isBusy() || overlay.isSelecting();
    if (wasBusy) {
      activeCaptureId += 1;
      const cancelledByOverlay = overlay.cancelSelection("manual");
      if (!cancelledByOverlay) {
        stateMachine.send({ type: "CANCEL", reason: "manual" });
        persistFlowState({
          state: "IDLE",
          outcome: "cancelled",
          reason: "manual",
          updatedAt: Date.now(),
        });
      }
    }
    const response: CancelSelectionResponse = {
      ok: true,
      state: "IDLE",
      cancelled: wasBusy,
    };
    sendResponse(response);
    return false;
  }

  if (message?.type === "SHOW_RESULTS") {
    if (!validateResultsPayload(message.payload)) {
      sendResponse({ ok: false, error: "invalid-results-payload" });
      return false;
    }
    if (!pagePanelEnabled) {
      sendResponse({ ok: true, hidden: true });
      return false;
    }
    resultsOverlay.show(message.payload);
    sendResponse({ ok: true });
    return false;
  }

  if (message?.type === "OCR_PROGRESS") {
    if (
      typeof message.generation === "number" &&
      typeof message.status === "string" &&
      typeof message.progress === "number"
    ) {
      handleOcrProgress(message as OcrProgressMessage);
    }
    return false;
  }

  if (message?.type === "OCR_RESULT") {
    if (typeof message.generation === "number" && typeof message.ok === "boolean") {
      handleOcrResult(message as OcrResultMessage);
    }
    return false;
  }

  return false;
});

const pagePanelSettingReady = chrome.runtime
  .sendMessage({ type: "GET_PAGE_PANEL_ENABLED" })
  .then((response: unknown) => {
    if (
      response &&
      typeof response === "object" &&
      (response as { ok?: unknown }).ok === true &&
      typeof (response as { enabled?: unknown }).enabled === "boolean" &&
      !pagePanelPreferenceUpdated
    ) {
      setPagePanelEnabled((response as { enabled: boolean }).enabled);
    }
  })
  .catch((error: unknown) => {
    console.error("[MangaTranslator] could not load page panel setting", {
      error: error instanceof Error ? error.message : "unknown",
    });
  });

void chrome.runtime
  .sendMessage({ type: "GET_TRANSLATION_TARGET" })
  .then((response: unknown) => {
    if (
      !response ||
      typeof response !== "object" ||
      (response as { ok?: unknown }).ok !== true ||
      typeof (response as { targetLang?: unknown }).targetLang !== "string"
    ) {
      return;
    }
    const targetLang = (response as { targetLang: string }).targetLang;
    if (!isTranslationTargetLang(targetLang)) return;
    activeTranslationTargetLang = targetLang;
    resultsOverlay.setTargetLanguage(targetLang);
  })
  .catch((error: unknown) => {
    console.error("[MangaTranslator] could not load target language", {
      error: error instanceof Error ? error.message : "unknown",
    });
  });

// Restore the last captured region so OCR and translation stay available in
// the in-page modal without reopening the popup. The panel stays hidden; the
// nav rail exposes it on demand.
void (async () => {
  try {
    await pagePanelSettingReady;
    const storedRegion = await getCapturedRegion();
    const region = storedRegion as
      | { dataUrl?: unknown; width?: unknown; height?: unknown }
      | undefined;
    if (
      typeof region?.dataUrl !== "string" ||
      !region.dataUrl.startsWith("data:image/")
    ) {
      return;
    }
    activeCapturedImage = region.dataUrl;
    activeCaptureDimensions =
      typeof region.width === "number" &&
      Number.isFinite(region.width) &&
      region.width > 0 &&
      typeof region.height === "number" &&
      Number.isFinite(region.height) &&
      region.height > 0
        ? { width: region.width, height: region.height }
        : null;
    if (pagePanelEnabled) {
      resultsOverlay.attachCaptureImage(
        activeCapturedImage,
        "Última região restaurada. Execute o OCR ou selecione uma nova."
      );
      resultsOverlay.hide();
    }
  } catch {
    // Best-effort restore; storage read can fail when the extension context
    // is invalidated (extension reloaded).
  }
})();
