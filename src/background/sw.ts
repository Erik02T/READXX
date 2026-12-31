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
} from "../shared/messages";
import { createFreeLLMAPIClient, FreeLLMAPIError } from "../features/translation";
import { getSettings } from "../shared/storage";
import { isTranslationTargetLang } from "../shared/translationLanguages";

chrome.runtime.onInstalled.addListener(() => {
  console.info("[MangaTranslator] service worker started");
});

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== "translation") return;
  if (
    port.sender?.id !== chrome.runtime.id ||
    !port.sender.url?.startsWith(chrome.runtime.getURL(""))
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

    handleTranslation(
      typeof message.text === "string" ? message.text : "",
      typeof message.targetLang === "string" ? message.targetLang : "",
      (text) => sendEvent({ type: "TRANSLATION_CHUNK", text }),
      abortController.signal
    )
      .then((translatedText) =>
        sendEvent({ type: "TRANSLATION_COMPLETE", translatedText })
      )
      .catch((error) => {
        if (disconnected) return;
        const publicMessage =
          error instanceof FreeLLMAPIError
            ? error.publicMessage
            : "The translation request failed.";
        sendEvent({
          type: "TRANSLATION_ERROR",
          error: publicMessage,
          code:
            error instanceof FreeLLMAPIError ? error.code : "unknown",
        });
      })
      .finally(() => port.onDisconnect.removeListener(onDisconnect));
  });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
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

async function handleModelDiscovery(): Promise<TranslationModelsResponse> {
  const settings = await getSettings();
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

async function handleTranslation(
  text: string,
  requestedTargetLang: string,
  onChunk: (text: string) => void,
  signal: AbortSignal
): Promise<string> {
  const settings = await getSettings();
  const targetLang = isTranslationTargetLang(requestedTargetLang)
    ? requestedTargetLang
    : settings.translation.targetLang;

  const client = createFreeLLMAPIClient({
    endpoint: settings.translation.endpoint,
    apiKey: settings.translation.apiKey,
    model: settings.translation.model,
  });

  return client.translate(text, targetLang, { onChunk, signal });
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
