import type { UserSettings } from "./types";
import { isTranslationTargetLang } from "./translationLanguages.ts";

const DEFAULT_SETTINGS: UserSettings = {
  translation: {
    endpoint: "http://127.0.0.1:31415/v1",
    apiKey: "",
    model: "gpt-4o-mini",
    targetLang: "pt-BR"
  },
  ocr: {
    orientation: "vertical",
    preprocessMode: "contrast",
  },
  display: {
    pagePanelEnabled: true,
  },
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

export function normalizeSettings(value: unknown): UserSettings {
  const stored = isRecord(value) ? value : {};
  const translation = isRecord(stored.translation) ? stored.translation : {};
  const ocr = isRecord(stored.ocr) ? stored.ocr : {};
  const display = isRecord(stored.display) ? stored.display : {};
  const legacyOrientation = stored.ocrPreferVertical === false
    ? "horizontal"
    : DEFAULT_SETTINGS.ocr.orientation;
  const stringOrDefault = (candidate: unknown, fallback: string) =>
    typeof candidate === "string" ? candidate : fallback;

  return {
    translation: {
      endpoint: stringOrDefault(
        translation.endpoint,
        DEFAULT_SETTINGS.translation.endpoint
      ),
      apiKey: stringOrDefault(translation.apiKey, DEFAULT_SETTINGS.translation.apiKey),
      model: stringOrDefault(translation.model, DEFAULT_SETTINGS.translation.model),
      targetLang:
        typeof translation.targetLang === "string" &&
        isTranslationTargetLang(translation.targetLang)
          ? translation.targetLang
          : DEFAULT_SETTINGS.translation.targetLang,
    },
    ocr: {
      orientation:
        ocr.orientation === "vertical" ||
        ocr.orientation === "horizontal" ||
        ocr.orientation === "auto"
          ? ocr.orientation
          : legacyOrientation,
      preprocessMode:
        ocr.preprocessMode === "contrast" ||
        ocr.preprocessMode === "binarize" ||
        ocr.preprocessMode === "none"
          ? ocr.preprocessMode
          : DEFAULT_SETTINGS.ocr.preprocessMode,
    },
    display: {
      pagePanelEnabled:
        typeof display.pagePanelEnabled === "boolean"
          ? display.pagePanelEnabled
          : DEFAULT_SETTINGS.display.pagePanelEnabled,
    },
  };
}

export async function getSettings(): Promise<UserSettings> {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get("mangaSettings", (result) => {
      const error = chrome.runtime.lastError;
      if (error) {
        reject(new Error(`Unable to load settings: ${error.message}`));
        return;
      }
      resolve(normalizeSettings(result.mangaSettings));
    });
  });
}

export async function saveSettings(
  settings: Partial<UserSettings>
): Promise<void> {
  const current = await getSettings();
  const updated: UserSettings = {
    ...current,
    ...settings,
    translation: {
      ...current.translation,
      ...settings.translation,
    },
    ocr: {
      ...current.ocr,
      ...settings.ocr,
    },
    display: {
      ...current.display,
      ...settings.display,
    },
  };

  return new Promise((resolve, reject) => {
    chrome.storage.local.set({ mangaSettings: updated }, () => {
      const error = chrome.runtime.lastError;
      if (error) {
        reject(new Error(`Unable to save settings: ${error.message}`));
        return;
      }
      resolve();
      });
  });
}
