export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ViewportSize {
  width: number;
  height: number;
}

export interface ViewportMetrics extends ViewportSize {
  offsetLeft: number;
  offsetTop: number;
  visualScale: number;
  devicePixelRatio: number;
}

export interface SelectionCoordinates {
  rect: Rect;
  viewport: ViewportSize;
  devicePixelRatio: number;
  visualScale: number;
}

export interface CaptureConfig {
  x: number;
  y: number;
  width: number;
  height: number;
}

import type { TranslationTargetLang } from "./translationLanguages";

export type { TranslationTargetLang } from "./translationLanguages";

export interface TranslationConfig {
  endpoint: string;
  apiKey: string;
  model: string;
  targetLang: TranslationTargetLang;
}

export interface UserSettings {
  translation: TranslationConfig;
  ocr: {
    orientation: "vertical" | "horizontal" | "auto";
    preprocessMode: "contrast" | "binarize" | "none";
  };
  display: {
    pagePanelEnabled: boolean;
  };
}

export enum AppState {
  IDLE = "IDLE",
  SELECTING = "SELECTING",
  CAPTURING = "CAPTURING",
  PROCESSING = "PROCESSING",
  ERROR = "ERROR",
  CANCELLED = "CANCELLED"
}

export interface FlowStatusRecord {
  state: "IDLE";
  outcome: "cancelled" | "rejected" | "error";
  reason?: string;
  updatedAt: number;
}
