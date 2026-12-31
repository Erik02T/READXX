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
  | { type: "TRANSLATION_CHUNK"; text: string }
  | { type: "TRANSLATION_COMPLETE"; translatedText: string }
  | { type: "TRANSLATION_ERROR"; error: string; code: string };

export type TranslationModelsResponse =
  | { ok: true; models: string[]; selectedModel: string }
  | { ok: false; error: string; code: string };

export type ShowResultsPayload = {
  originalText: string;
  translatedText: string;
  targetLang: string;
  status: "loading" | "streaming" | "complete" | "error";
  error?: string;
};

export type ExtMessage =
  | { type: "START_SELECTION" }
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
  | { type: "LIST_TRANSLATION_MODELS" }
  | { type: "SETTINGS_GET" }
  | { type: "SETTINGS_SET"; settings: Partial<UserSettings> };

export async function sendMessage<M extends ExtMessage>(
  message: M
): Promise<unknown> {
  return chrome.runtime.sendMessage(message);
}
