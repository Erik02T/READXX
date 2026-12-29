import type { UserSettings } from "./types";

export type ExtMessage =
  | { type: "START_SELECTION" }
  | {
      type: "CAPTURE_REGION";
      payload: {
        rect: { x: number; y: number; width: number; height: number };
        viewport: { width: number; height: number };
      };
    }
  | { type: "CAPTURE_RESULT" }
  | { type: "TRANSLATE_TEXT"; text: string; targetLang: string }
  | { type: "SETTINGS_GET" }
  | { type: "SETTINGS_SET"; settings: Partial<UserSettings> };

export async function sendMessage<M extends ExtMessage>(
  message: M
): Promise<unknown> {
  return chrome.runtime.sendMessage(message);
}
