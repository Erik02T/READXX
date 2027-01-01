import {
  blobToDataUrl,
  captureRegion,
  type CapturePayload,
} from "../features/capture";
import { validateSelectionPayload } from "../features/selection/stateMachine";
import type {
  CaptureRegionResponse,
  TranslationStreamEvent,
  TranslationModelsResponse,
  SetTranslationTargetResponse,
  OcrProgressMessage,
  OcrResultMessage,
} from "../shared/messages";
import { createFreeLLMAPIClient, FreeLLMAPIError } from "../features/translation";
import { getSettings, saveSettings } from "../shared/storage";
import { isTranslationTargetLang } from "../shared/translationLanguages";

// chrome.storage.local is shared by extension pages and content scripts by
// default. Keep it available only to trusted extension contexts so page code
// cannot read the saved translation API key.
const storageAccessReady = chrome.storage.local.setAccessLevel({
  accessLevel: "TRUSTED_CONTEXTS",
});

async function getPrivilegedSettings() {
  await storageAccessReady;
  return getSettings();
}
import type {
  OcrRequestMessage,
  OcrRunMessage,
} from "../shared/messages";

chrome.runtime.onInstalled.addListener(() => {
  console.info("[MangaTranslator] service worker started");
});

// Track the tab that initiated the current OCR request to forward progress/results
let activeOcrTabId: number | null = null;

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== "translation") return;
  const isExtensionPage = port.sender?.url?.startsWith(
    chrome.runtime.getURL("")
  );
  const isExtensionContentScript =
    port.sender?.id === chrome.runtime.id &&
    Number.isInteger(port.sender.tab?.id);
  if (
    port.sender?.id !== chrome.runtime.id ||
    (!isExtensionPage && !isExtensionContentScript)
  ) {
    port.disconnect();
    return;
  }

  port.onMessage.addListener((message) => {
    if (message?.type === "TRANSLATION_PING") {
      port.postMessage({ type: "TRANSLATION_PONG" });
      return;
    }
    if (message?.type !== "TRANSLATE_TEXT") return;

    const abortController = new AbortController();
    let disconnected = false;
    const onDisconnect = () => {
      disconnected = true;
      abortController.abort();
    };
    port.onDisconnect.addListener(onDisconnect);

    const sendEvent = (event: TranslationStreamEvent) => {
      if (disconnected) return;
      try {
        port.postMessage(event);
      } catch {
        abortController.abort();
      }
    };

    const sourceText =
      typeof message.text === "string" ? message.text : "";
    const targetLang =
      typeof message.targetLang === "string" ? message.targetLang : "";

    void handleFuriganaAndTranslation(
      sourceText,
      targetLang,
      sendEvent,
      abortController.signal
    ).finally(() => port.onDisconnect.removeListener(onDisconnect));
  });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const isContentScript =
    sender.id === chrome.runtime.id && Number.isInteger(sender.tab?.id);
  const isExtensionPage =
    sender.id === chrome.runtime.id &&
    sender.url?.startsWith(chrome.runtime.getURL(""));

  if (message?.type === "GET_PAGE_PANEL_ENABLED") {
    if (!isContentScript) {
      sendResponse({ ok: false, error: "unauthorized" });
      return false;
    }
    getPrivilegedSettings()
      .then(({ display }) =>
        sendResponse({ ok: true, enabled: display.pagePanelEnabled })
      )
      .catch(() =>
        sendResponse({ ok: false, error: "Could not load page panel setting." })
      );
    return true;
  }

  if (message?.type === "SET_PAGE_PANEL_ENABLED") {
    if (!isExtensionPage || typeof message.enabled !== "boolean") {
      sendResponse({ ok: false, error: "unauthorized-or-invalid-setting" });
      return false;
    }
    getPrivilegedSettings()
      .then((current) =>
        saveSettings({
          display: {
            ...current.display,
            pagePanelEnabled: message.enabled,
          },
        })
      )
      .then(() => {
        sendResponse({ ok: true });
        void chrome.tabs
          .query({})
          .then((tabs) =>
            Promise.all(
              tabs.flatMap((tab) =>
                tab.id === undefined
                  ? []
                  : [
                      chrome.tabs
                        .sendMessage(tab.id, {
                          type: "PAGE_PANEL_ENABLED_CHANGED",
                          enabled: message.enabled,
                        })
                        .catch(() => undefined),
                    ]
              )
            )
          )
          .catch(() => {
            // The saved preference is applied when a page next loads.
          });
      })
      .catch(() =>
        sendResponse({ ok: false, error: "Could not save page panel setting." })
      );
    return true;
  }

  if (message?.type === "GET_CAPTURED_REGION") {
    if (!isContentScript) {
      sendResponse({ ok: false, error: "unauthorized" });
      return false;
    }
    storageAccessReady
      .then(() => chrome.storage.local.get("lastCapturedRegion"))
      .then((stored) => {
        sendResponse({ ok: true, region: stored.lastCapturedRegion ?? null });
      })
      .catch(() => sendResponse({ ok: false, error: "storage-unavailable" }));
    return true;
  }

  if (message?.type === "SET_FLOW_STATE") {
    if (!isContentScript) {
      sendResponse({ ok: false, error: "unauthorized" });
      return false;
    }
    const record = message.record;
    if (
      !record ||
      record.state !== "IDLE" ||
      !["cancelled", "rejected", "error"].includes(record.outcome) ||
      typeof record.updatedAt !== "number" ||
      (record.reason !== undefined && typeof record.reason !== "string")
    ) {
      sendResponse({ ok: false, error: "invalid-flow-state" });
      return false;
    }
    storageAccessReady
      .then(() => chrome.storage.local.set({ lastFlowState: record }))
      .then(() => sendResponse({ ok: true }))
      .catch(() => sendResponse({ ok: false, error: "storage-unavailable" }));
    return true;
  }

  if (message?.type === "GET_TRANSLATION_TARGET") {
    getPrivilegedSettings()
      .then(({ translation }) => {
        sendResponse({
          ok: true,
          targetLang: translation.targetLang,
        });
      })
      .catch(() => {
        sendResponse({
          ok: false,
          error: "Could not load the saved translation language.",
        });
      });
    return true;
  }

  if (message?.type === "SET_TRANSLATION_TARGET") {
    const requested = message.targetLang;
    if (!isTranslationTargetLang(requested)) {
      const response: SetTranslationTargetResponse = {
        ok: false,
        error: "Invalid translation target language.",
      };
      sendResponse(response);
      return false;
    }
    getPrivilegedSettings()
      .then((current) =>
        saveSettings({
          translation: { ...current.translation, targetLang: requested },
        })
      )
      .then(() => {
        const response: SetTranslationTargetResponse = { ok: true };
        sendResponse(response);
      })
      .catch(() => {
        const response: SetTranslationTargetResponse = {
          ok: false,
          error: "Could not save the translation target language.",
        };
        sendResponse(response);
      });
    return true;
  }

  if (message?.type === "LIST_TRANSLATION_MODELS") {
    handleModelDiscovery()
      .then((result) => sendResponse(result))
      .catch((error) => {
        const response: TranslationModelsResponse =
          error instanceof FreeLLMAPIError
            ? { ok: false, error: error.publicMessage, code: error.code }
            : { ok: false, error: "Could not discover models.", code: "unknown" };
        sendResponse(response);
      });
    return true;
  }

  if (message?.type === "OCR_REQUEST") {
    // The offscreen document (extension origin) runs the local OCR engine; the
    // SW is the only context that may create it, so it brokers the request.
    // The captured image stays local — only text comes back (BR-001 / SEC-001).
    void handleOcrRequest(message as OcrRequestMessage, sender.tab?.id);
    return false;
  }

  // Forward OCR progress and result messages from offscreen to the requesting tab
  if (message?.type === "OCR_PROGRESS") {
    if (activeOcrTabId) {
      void chrome.tabs.sendMessage(activeOcrTabId, message as OcrProgressMessage).catch(() => {
        // Tab may have been closed; ignore the error.
      });
    }
    return false;
  }

  if (message?.type === "OCR_RESULT") {
    if (activeOcrTabId) {
      void chrome.tabs.sendMessage(activeOcrTabId, message as OcrResultMessage).catch(() => {
        // Tab may have been closed; ignore the error.
      });
    }
    // Clear the active tab ID after the result is sent
    activeOcrTabId = null;
    return false;
  }

  // OCR_READY is sent by offscreen to signal it's loaded; no forwarding needed
  if (message?.type === "OCR_READY") {
    return false;
  }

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
    void storageAccessReady.then(() =>
      chrome.storage.local.set({
        lastCaptureStatus: {
          ok: false,
          error: validation.message,
          rejected: true,
          capturedAt: Date.now(),
        },
      })
    );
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

async function handleOcrRequest(request: OcrRequestMessage, tabId?: number): Promise<void> {
  if (
    !request ||
    typeof request.dataUrl !== "string" ||
    !request.dataUrl.startsWith("data:image/") ||
    typeof request.generation !== "number"
  ) {
    return;
  }

  // Store the tab ID so we can forward progress/results back to the correct tab
  activeOcrTabId = tabId ?? null;

  const run: OcrRunMessage = {
    type: "OCR_RUN",
    dataUrl: request.dataUrl,
    ...(typeof request.width === "number" ? { width: request.width } : {}),
    ...(typeof request.height === "number" ? { height: request.height } : {}),
    orientation: request.orientation,
    preprocessMode: request.preprocessMode,
    generation: request.generation,
  };

  try {
    await ensureOffscreenDocument();
  } catch (error) {
    console.error("[MangaTranslator] could not start the OCR offscreen document", error);
    return;
  }

  // Buffer OCR_RUN delivery with a short timeout so the offscreen module has
  // time to finish loading and register its onMessage listener. Without this
  // createDocument resolves on initial page load, and OCR_RUN can be silently
  // dropped if the listener hasn't been set up yet.
  setTimeout(() => {
    void chrome.runtime.sendMessage(run).catch(() => {
      // Offscreen doc may have been closed between runs; swallow the error.
    });
  }, 60);
}


/**
 * Idempotently create the OCR offscreen document if it is not already running.
 * `chrome.offscreen` is a no-op when one already exists, so we gate on
 * `hasDocument()` first and treat that as the authoritative check.
 */
async function ensureOffscreenDocument(): Promise<void> {
  const has = await chrome.offscreen.hasDocument();
  if (has) return;
  await chrome.offscreen.createDocument({
    url: "offscreen/offscreen.html",
    reasons: [chrome.offscreen.Reason.WORKERS],
    justification:
      "Run the reusable local Tesseract OCR Web Worker for captured regions",
  });
}

async function handleModelDiscovery(): Promise<TranslationModelsResponse> {
  const settings = await getPrivilegedSettings();
  const client = createFreeLLMAPIClient({
    endpoint: settings.translation.endpoint,
    apiKey: settings.translation.apiKey,
    model: settings.translation.model,
  });
  const models = await client.listModels();
  return {
    ok: true,
    models,
    selectedModel: settings.translation.model,
  };
}

async function handleFuriganaAndTranslation(
  sourceText: string,
  requestedTargetLang: string,
  sendEvent: (event: TranslationStreamEvent) => void,
  signal: AbortSignal
): Promise<void> {
  try {
    const settings = await getPrivilegedSettings();

    // Check if API key is configured before attempting to connect
    if (!settings.translation.apiKey || !settings.translation.apiKey.trim()) {
      sendEvent({
        type: "TRANSLATION_ERROR",
        error: "A chave da API FreeLLMAPI não está configurada. Abra o popup para configurar o endpoint, a chave e o modelo.",
        code: "missing-api-key",
      });
      return;
    }

    // Check if model is configured
    if (!settings.translation.model || !settings.translation.model.trim()) {
      sendEvent({
        type: "TRANSLATION_ERROR",
        error: "Nenhum modelo de tradução configurado. Abra o popup para selecionar um modelo.",
        code: "missing-model",
      });
      return;
    }

    const targetLang = isTranslationTargetLang(requestedTargetLang)
      ? requestedTargetLang
      : settings.translation.targetLang;

    // Validate that the configured model is available
    let client = createFreeLLMAPIClient({
      endpoint: settings.translation.endpoint,
      apiKey: settings.translation.apiKey,
      model: settings.translation.model,
    });

    try {
      const availableModels = await client.listModels();
      if (!availableModels.includes(settings.translation.model)) {
        sendEvent({
          type: "TRANSLATION_ERROR",
          error: `O modelo configurado "${settings.translation.model}" não está disponível. Modelos disponíveis: ${availableModels.slice(0, 5).join(", ")}${availableModels.length > 5 ? "..." : ""}. Abra o popup para selecionar outro modelo.`,
          code: "model-not-available",
        });
        return;
      }
    } catch (modelError) {
      // If we can't list models, try to proceed with the configured model anyway
      console.warn("[MangaTranslator] Could not validate model availability, proceeding anyway", modelError);
    }

    const furiganaText = await client.generateFurigana(sourceText, {
      signal,
    });
    sendEvent({
      type: "FURIGANA_COMPLETE",
      furiganaText,
    });

    const translationInput =
      `Japanese source:\n${sourceText}\n\n` +
      `Contextual readings:\n${furiganaText}`;
    const translatedText = await client.translate(
      translationInput,
      targetLang,
      {
        signal,
        onChunk: (text) =>
          sendEvent({ type: "TRANSLATION_CHUNK", text }),
      }
    );
    sendEvent({ type: "TRANSLATION_COMPLETE", translatedText });
  } catch (error) {
    let publicMessage =
      error instanceof FreeLLMAPIError
        ? error.publicMessage
        : "The translation request failed.";

    // Add helpful context for network errors
    if (error instanceof FreeLLMAPIError && error.code === "network") {
      const settings = await getPrivilegedSettings();
      publicMessage += ` Verifique se o FreeLLMAPI está rodando em ${settings.translation.endpoint}`;
    }

    // Add helpful context for model errors (likely out of tokens)
    if (error instanceof FreeLLMAPIError && error.code === "server") {
      publicMessage += " O modelo pode estar sem tokens. Tente selecionar outro modelo no popup.";
    }

    sendEvent({
      type: "TRANSLATION_ERROR",
      error: publicMessage,
      code:
        error instanceof FreeLLMAPIError ? error.code : "unknown",
    });
  }
}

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

  await storageAccessReady;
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
