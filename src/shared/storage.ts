import type { UserSettings } from "./types";
import { isTranslationTargetLang } from "./translationLanguages";

const DEFAULT_SETTINGS: UserSettings = {
  translation: {
    endpoint: "http://localhost:3001/v1",
    apiKey: "",
    model: "gpt-4o-mini",
    targetLang: "pt-BR"
  },
  ocrPreferVertical: true
};

export async function getSettings(): Promise<UserSettings> {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get("mangaSettings", (result) => {
      const error = chrome.runtime.lastError;
      if (error) {
        reject(new Error(`Unable to load settings: ${error.message}`));
        return;
      }
      const settings = result.mangaSettings as UserSettings | undefined;
      const merged = settings
        ? {
            ...DEFAULT_SETTINGS,
            ...settings,
            translation: {
              ...DEFAULT_SETTINGS.translation,
              ...settings.translation,
            },
          }
        : { ...DEFAULT_SETTINGS, translation: { ...DEFAULT_SETTINGS.translation } };

      merged.translation.targetLang = isTranslationTargetLang(
        merged.translation.targetLang
      )
        ? merged.translation.targetLang
        : DEFAULT_SETTINGS.translation.targetLang;

      resolve(merged);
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