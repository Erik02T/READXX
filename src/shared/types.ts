export interface CaptureConfig {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TranslationConfig {
  endpoint: string;
  apiKey: string;
  model: string;
  targetLang: "pt-BR" | "en" | "es" | "fr";
}

export interface UserSettings {
  translation: TranslationConfig;
  ocrPreferVertical: boolean;
}

export enum AppState {
  IDLE = "IDLE",
  SELECTING = "SELECTING",
  CAPTURING = "CAPTURING",
  PROCESSING = "PROCESSING",
  ERROR = "ERROR"
}