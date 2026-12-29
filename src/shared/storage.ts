import type { UserSettings } from "./types";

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
  return new Promise((resolve) => {
    chrome.storage.local.get("mangaSettings", (result) => {
      resolve(result.mangaSettings || DEFAULT_SETTINGS);
    });
  });
}

export async function saveSettings(settings: Partial<UserSettings>): Promise<void> {
  return new Promise((resolve) => {
    chrome.storage.local.get("mangaSettings", (result) => {
      const current = result.mangaSettings || DEFAULT_SETTINGS;
      const updated = { ...current, ...settings };
      chrome.storage.local.set({ mangaSettings: updated }, () => {
        resolve();
      });
    });
  });
}