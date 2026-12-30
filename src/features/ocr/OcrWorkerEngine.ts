import {
  resolveExtensionOcrAssets,
  validateOcrBlob,
} from "./config.ts";
import type {
  OcrAssetPaths,
  OcrEngine,
  OcrInitializeOptions,
  OcrProgress,
  OcrRecognizeOptions,
  OcrResult,
  OcrStats,
} from "./types.ts";
import type {
  OcrWorkerRequest,
  OcrWorkerResponse,
} from "./OcrWorker.ts";
import { OcrError } from "./types.ts";
import { createOcrError, getOcrErrorPublicMessage } from "./normalize.ts";

export interface OcrWorkerLike {
  addEventListener(
    type: "message" | "error",
    listener: (event: MessageEvent<OcrWorkerResponse> | ErrorEvent) => void
  ): void;
  postMessage(message: OcrWorkerRequest): void;
  terminate(): void;
}

interface PendingOperation {
  resolve: (value: unknown) => void;
  reject: (reason: Error) => void;
  onProgress?: (progress: OcrProgress) => void;
}

export class WebWorkerOcrEngine implements OcrEngine {
  readonly name = "tesseract.js-web-worker";

  private readonly worker: OcrWorkerLike;
  private readonly assets: OcrAssetPaths;
  private readonly pending = new Map<number, PendingOperation>();
  private nextRequestId = 1;
  private busy = false;
  private initialized = false;
  private stats: OcrStats = {
    engine: this.name,
    status: "idle",
    loadedLanguage: null,
    lastLanguage: null,
    lastDurationMs: null,
    lastConfidence: null,
    totalRuns: 0,
    lastError: null,
  };

  constructor(
    assets: OcrAssetPaths,
    workerFactory: () => OcrWorkerLike = () =>
      new Worker(new URL("./OcrWorker.ts", import.meta.url), {
        type: "module",
      }) as unknown as OcrWorkerLike
  ) {
    this.assets = assets;
    this.worker = workerFactory();
    this.worker.addEventListener("message", (event) => {
      const response = (event as MessageEvent<OcrWorkerResponse>).data;
      if (!response) return;

      if (response.type === "progress") {
        this.pending.get(response.requestId)?.onProgress?.({
          status: response.status,
          progress: response.progress,
        });
        return;
      }

      const pending = this.pending.get(response.requestId);
      if (!pending) return;

      this.pending.delete(response.requestId);
      this.busy = this.pending.size > 0;

      if (response.type === "error") {
        const code = response.code ?? "worker-failed";
        const error = new OcrError(
          code,
          response.publicMessage ??
            (response.code
              ? getOcrErrorPublicMessage(response.message)
              : response.message)
        );
        this.stats = {
          ...this.stats,
          status: "error",
          lastError: response.message,
        };
        pending.reject(error);
        return;
      }

      if (response.type === "result") {
        this.stats = response.stats;
        pending.resolve(response.result);
        return;
      }

      this.stats = response.stats;
      pending.resolve(undefined);
    });
    this.worker.addEventListener("error", (event) => {
      const message =
        (event as ErrorEvent).message || "OCR Web Worker failed";
      for (const pending of this.pending.values()) {
        pending.reject(new Error(message));
      }
      this.pending.clear();
      this.busy = false;
      this.stats = {
        ...this.stats,
        status: "error",
        lastError: message,
      };
    });
  }

  async initialize(options: OcrInitializeOptions = {}): Promise<void> {
    if (this.busy) {
      throw createOcrError("busy");
    }
    if (this.initialized) return;

    try {
      await this.send(
        {
          type: "initialize",
          requestId: this.nextRequestId++,
          assets: this.assets,
          orientation: options.orientation,
        },
        options.onProgress
      );
      this.initialized = true;
    } catch (error) {
      this.initialized = false;
      throw error;
    }
  }

  async recognize(
    imageBlob: Blob,
    options: OcrRecognizeOptions = {}
  ): Promise<OcrResult> {
    validateOcrBlob(imageBlob);
    if (!this.initialized) {
      await this.initialize({
        orientation: options.orientation,
        onProgress: options.onProgress,
      });
    }
    if (this.busy) {
      throw new Error("OCR engine is busy");
    }
    return (await this.send(
      {
        type: "recognize",
        requestId: this.nextRequestId++,
        blob: imageBlob,
        orientation: options.orientation,
      },
      options.onProgress
    )) as OcrResult;
  }

  getStats(): OcrStats {
    return { ...this.stats };
  }

  async terminate(): Promise<void> {
    try {
      await this.send({
        type: "terminate",
        requestId: this.nextRequestId++,
      });
    } finally {
      this.worker.terminate();
    }
  }

  private send(
    request: OcrWorkerRequest,
    onProgress?: (progress: OcrProgress) => void
  ): Promise<unknown> {
    return new Promise((resolve, reject) => {
      this.pending.set(request.requestId, { resolve, reject, onProgress });
      this.busy = true;
      this.worker.postMessage(request);
    });
  }
}

export function createDefaultOcrEngine(
  options: { workerFactory?: () => OcrWorkerLike } = {}
): OcrEngine {
  const assets = resolveExtensionOcrAssets((path) => chrome.runtime.getURL(path));
  return new WebWorkerOcrEngine(
    assets,
    options.workerFactory
  );
}
