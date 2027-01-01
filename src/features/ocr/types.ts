export type OcrOrientation = "horizontal" | "vertical";

export type OcrLanguage = "jpn" | "jpn_vert";

export type OcrStatus =
  | "idle"
  | "initializing"
  | "recognizing"
  | "ready"
  | "error"
  | "terminated";

export interface OcrProgress {
  status: string;
  progress: number;
}

export interface OcrAssetPaths {
  workerPath: string;
  corePath: string;
  langPath: string;
  gzip?: boolean;
}

export interface OcrLanguageConfig {
  language: OcrLanguage;
  psm: "5" | "6";
}

export interface OcrRecognizeOptions {
  orientation?: OcrOrientation;
  onProgress?: (progress: OcrProgress) => void;
}

export interface OcrInitializeOptions {
  orientation?: OcrOrientation;
  onProgress?: (progress: OcrProgress) => void;
}

export interface OcrResult {
  text: string;
  confidence: number;
  language: OcrLanguage;
  psm: "5" | "6";
  durationMs: number;
}

export type OcrErrorCode =
  | "invalid-image"
  | "busy"
  | "terminated"
  | "initialization-failed"
  | "recognition-failed"
  | "no-text"
  | "worker-failed"
  | "unknown";

export class OcrError extends Error {
  readonly code: OcrErrorCode;
  readonly publicMessage: string;

  constructor(code: OcrErrorCode, publicMessage: string, cause?: unknown) {
    super(
      cause instanceof Error && cause.message
        ? cause.message
        : publicMessage
    );
    this.name = "OcrError";
    this.code = code;
    this.publicMessage = publicMessage;
  }
}

export interface OcrStats {
  engine: string;
  status: OcrStatus;
  loadedLanguage: OcrLanguage | null;
  lastLanguage: OcrLanguage | null;
  lastDurationMs: number | null;
  lastConfidence: number | null;
  totalRuns: number;
  lastError: string | null;
}

/**
 * Pluggable OCR engine contract (ADR-002 / ADR-006 / NFR-MAINT-001).
 * Concrete engines (Tesseract.js today; PaddleOCR.js contingency) implement
 * this interface so M01–M06 remain decoupled from the underlying engine.
 */
export interface OcrEngine {
  readonly name: string;
  initialize(options?: OcrInitializeOptions): Promise<void>;
  recognize(imageBlob: Blob, options?: OcrRecognizeOptions): Promise<OcrResult>;
  getStats(): OcrStats;
  terminate(): Promise<void>;
}
