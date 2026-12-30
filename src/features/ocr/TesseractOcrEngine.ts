import {
  assertLocalAssetUrl,
  DEFAULT_OCR_DPI,
  DEFAULT_OCR_ORIENTATION,
  resolveExtensionOcrAssets,
  resolveOcrLanguageConfig,
  TESSERACT_OEM_LSTM_ONLY,
  validateOcrBlob,
} from "./config.ts";
import type {
  OcrAssetPaths,
  OcrEngine,
  OcrInitializeOptions,
  OcrLanguage,
  OcrProgress,
  OcrRecognizeOptions,
  OcrResult,
  OcrStats,
  OcrStatus,
} from "./types.ts";
import { createOcrError, normalizeOcrText } from "./normalize.ts";

export interface TesseractWorkerLike {
  setParameters(params: Record<string, string>): Promise<unknown>;
  recognize(image: Blob): Promise<{
    data: {
      text: string;
      confidence: number;
    };
  }>;
  terminate(): Promise<unknown>;
}

export interface TesseractCreateWorkerOptions {
  workerPath: string;
  corePath: string;
  langPath: string;
  workerBlobURL: boolean;
  gzip: boolean;
  cacheMethod: "write" | "refresh" | "readOnly" | "none";
  logger: (message: { status?: string; progress?: number }) => void;
}

export type TesseractCreateWorkerFn = (
  lang: OcrLanguage,
  oem: number,
  options: TesseractCreateWorkerOptions
) => Promise<TesseractWorkerLike>;

export interface TesseractOcrEngineOptions {
  assets: OcrAssetPaths;
  defaultOrientation?: OcrRecognizeOptions["orientation"];
  dpi?: string;
  cacheMethod?: TesseractCreateWorkerOptions["cacheMethod"];
  createWorkerFn?: TesseractCreateWorkerFn;
  now?: () => number;
}

async function defaultCreateWorker(
  lang: OcrLanguage,
  oem: number,
  options: TesseractCreateWorkerOptions
): Promise<TesseractWorkerLike> {
  const { createWorker } = await import("tesseract.js");
  // Cast only the boundary between our minimal local interface and tesseract.js types.
  const worker = await createWorker(lang, oem, {
    workerPath: options.workerPath,
    corePath: options.corePath,
    langPath: options.langPath,
    workerBlobURL: options.workerBlobURL,
    gzip: options.gzip,
    cacheMethod: options.cacheMethod,
    logger: (message) => options.logger(message),
  });
  return worker as unknown as TesseractWorkerLike;
}

/**
 * Tesseract.js (WASM) implementation of OcrEngine (DEC-03 / ADR-002 / ADR-006).
 *
 * Uses strictly local extension assets, `workerBlobURL: false` for MV3 CSP
 * compatibility, and caches the active worker per Japanese model (`jpn` /
 * `jpn_vert`) so repeated captures avoid reloading WASM and traineddata.
 */
export class TesseractOcrEngine implements OcrEngine {
  readonly name = "tesseract.js";

  private readonly assets: {
    workerPath: string;
    corePath: string;
    langPath: string;
    gzip: boolean;
  };
  private readonly defaultOrientation: "horizontal" | "vertical";
  private readonly dpi: string;
  private readonly cacheMethod: TesseractCreateWorkerOptions["cacheMethod"];
  private readonly createWorkerFn: TesseractCreateWorkerFn;
  private readonly now: () => number;

  private worker: TesseractWorkerLike | null = null;
  private loadedLanguage: OcrLanguage | null = null;
  private loadedPsm: "5" | "6" | null = null;
  private status: OcrStatus = "idle";
  private lastLanguage: OcrLanguage | null = null;
  private lastDurationMs: number | null = null;
  private lastConfidence: number | null = null;
  private totalRuns = 0;
  private lastError: string | null = null;
  private activeProgressCallback: ((progress: OcrProgress) => void) | null = null;
  private busy = false;
  private generation = 0;

  constructor(options: TesseractOcrEngineOptions) {
    this.assets = {
      workerPath: assertLocalAssetUrl(options.assets.workerPath, "workerPath"),
      corePath: assertLocalAssetUrl(options.assets.corePath, "corePath"),
      langPath: assertLocalAssetUrl(options.assets.langPath, "langPath"),
      gzip: options.assets.gzip ?? true,
    };
    this.defaultOrientation =
      options.defaultOrientation ?? DEFAULT_OCR_ORIENTATION;
    this.dpi = options.dpi ?? DEFAULT_OCR_DPI;
    this.cacheMethod = options.cacheMethod ?? "write";
    this.createWorkerFn = options.createWorkerFn ?? defaultCreateWorker;
    this.now = options.now ?? (() => performance.now());
  }

  async initialize(options: OcrInitializeOptions = {}): Promise<void> {
    if (this.busy) {
      throw createOcrError("busy");
    }
    const runGeneration = this.generation;
    this.busy = true;
    this.activeProgressCallback = options.onProgress ?? null;
    try {
      await this.ensureWorker(
        options.orientation ?? this.defaultOrientation,
        runGeneration
      );
    } finally {
      if (runGeneration === this.generation) {
        this.activeProgressCallback = null;
        this.busy = false;
      }
    }
  }

  async recognize(
    imageBlob: Blob,
    options: OcrRecognizeOptions = {}
  ): Promise<OcrResult> {
    try {
      validateOcrBlob(imageBlob);
    } catch (error) {
      throw createOcrError("invalid-image", error);
    }

    if (this.busy) throw createOcrError("busy");

    const orientation = options.orientation ?? this.defaultOrientation;
    const { language, psm } = resolveOcrLanguageConfig(orientation);
    const startedAt = this.now();
    const runGeneration = this.generation;

    this.busy = true;
    this.activeProgressCallback = options.onProgress ?? null;

    try {
      const worker = await this.ensureWorker(orientation, runGeneration);
      if (runGeneration !== this.generation) {
        throw new Error("OCR engine was terminated");
      }
      if (this.loadedPsm !== psm) {
        await worker.setParameters({
          tessedit_pageseg_mode: psm,
          user_defined_dpi: this.dpi,
          preserve_interword_spaces: "0",
        });
        if (runGeneration !== this.generation) {
          throw new Error("OCR engine was terminated");
        }
        this.loadedPsm = psm;
      }

      this.status = "recognizing";
      const {
        data: { text, confidence },
      } = await worker.recognize(imageBlob);

      if (runGeneration !== this.generation) {
        throw new Error("OCR engine was terminated");
      }

      const durationMs = Math.max(0, Math.round(this.now() - startedAt));
      const normalizedText = normalizeOcrText(text);
      const safeConfidence = Number.isFinite(confidence) ? confidence : 0;

      if (!normalizedText) {
        throw createOcrError("no-text");
      }

      this.status = "ready";
      this.lastLanguage = language;
      this.lastDurationMs = durationMs;
      this.lastConfidence = safeConfidence;
      this.totalRuns += 1;
      this.lastError = null;

      return {
        text: normalizedText,
        confidence: safeConfidence,
        language,
        psm,
        durationMs,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (runGeneration === this.generation) {
        this.status = "error";
        this.lastError =
          err instanceof Error && "publicMessage" in err
            ? String((err as { publicMessage: unknown }).publicMessage)
            : message;
      }
      if (
        err instanceof Error &&
        "code" in err &&
        "publicMessage" in err
      ) {
        throw err;
      }
      if (/terminated/i.test(message)) {
        throw createOcrError("terminated", err);
      }
      throw createOcrError("recognition-failed", err);
    } finally {
      if (runGeneration === this.generation) {
        this.activeProgressCallback = null;
        this.busy = false;
      }
    }
  }

  getStats(): OcrStats {
    return {
      engine: this.name,
      status: this.status,
      loadedLanguage: this.loadedLanguage,
      lastLanguage: this.lastLanguage,
      lastDurationMs: this.lastDurationMs,
      lastConfidence: this.lastConfidence,
      totalRuns: this.totalRuns,
      lastError: this.lastError,
    };
  }

  async terminate(): Promise<void> {
    this.generation += 1;
    this.activeProgressCallback = null;
    const worker = this.worker;
    this.worker = null;
    this.loadedLanguage = null;
    this.loadedPsm = null;
    this.busy = false;
    if (worker) {
      await worker.terminate();
    }
    this.status = "terminated";
  }

  private async ensureWorker(
    orientation: "horizontal" | "vertical",
    runGeneration: number
  ): Promise<TesseractWorkerLike> {
    const { language, psm } = resolveOcrLanguageConfig(orientation);

    if (this.worker && this.loadedLanguage === language) {
      return this.worker;
    }

    if (this.worker) {
      const previous = this.worker;
      this.worker = null;
      this.loadedLanguage = null;
      this.loadedPsm = null;
      await previous.terminate();
      if (runGeneration !== this.generation) {
        throw new Error("OCR engine was terminated");
      }
    }

    this.status = "initializing";
    this.lastError = null;

    try {
      const worker = await this.createWorkerFn(
        language,
        TESSERACT_OEM_LSTM_ONLY,
        {
          workerPath: this.assets.workerPath,
          corePath: this.assets.corePath,
          langPath: this.assets.langPath,
          workerBlobURL: false,
          gzip: this.assets.gzip,
          cacheMethod: this.cacheMethod,
          logger: (message) => {
            if (runGeneration !== this.generation) return;
            if (!this.activeProgressCallback) return;
            const status =
              typeof message.status === "string" ? message.status : "processing";
            const progress =
              typeof message.progress === "number" &&
              Number.isFinite(message.progress)
                ? Math.min(1, Math.max(0, message.progress))
                : 0;
            this.activeProgressCallback({ status, progress });
          },
        }
      );

      if (runGeneration !== this.generation) {
        await worker.terminate();
        throw new Error("OCR engine was terminated");
      }

      await worker.setParameters({
        tessedit_pageseg_mode: psm,
        user_defined_dpi: this.dpi,
        preserve_interword_spaces: "0",
      });

      if (runGeneration !== this.generation) {
        await worker.terminate();
        throw new Error("OCR engine was terminated");
      }

      this.worker = worker;
      this.loadedLanguage = language;
      this.loadedPsm = psm;
      this.status = "ready";
      return worker;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (runGeneration === this.generation) {
        this.status = "error";
        this.lastError = message;
      }
      throw err instanceof Error ? err : new Error(message);
    }
  }
}

export function createTesseractOcrEngine(
  options: TesseractOcrEngineOptions
): OcrEngine {
  return new TesseractOcrEngine(options);
}

/**
 * Creates the default extension OCR engine configured with packaged MV3 assets
 * resolved through `chrome.runtime.getURL`.
 */
export function createDefaultOcrEngine(
  options: Omit<TesseractOcrEngineOptions, "assets"> = {}
): OcrEngine {
  return new TesseractOcrEngine({
    ...options,
    assets: resolveExtensionOcrAssets((path) => chrome.runtime.getURL(path)),
  });
}
