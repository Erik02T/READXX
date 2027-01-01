import { TesseractOcrEngine } from "./TesseractOcrEngine.ts";
import { OcrError } from "./types.ts";
import { createOcrError } from "./normalize.ts";
import type {
  OcrAssetPaths,
  OcrErrorCode,
  OcrResult,
  OcrStats,
} from "./types.ts";

export type OcrWorkerRequest =
  | {
      type: "initialize";
      requestId: number;
      assets: OcrAssetPaths;
      orientation?: "horizontal" | "vertical";
    }
  | {
      type: "recognize";
      requestId: number;
      blob: Blob;
      orientation?: "horizontal" | "vertical";
    }
  | {
      type: "terminate";
      requestId: number;
    };

export type OcrWorkerResponse =
  | {
      type: "complete";
      requestId: number;
      stats: OcrStats;
    }
  | {
      type: "result";
      requestId: number;
      result: OcrResult;
      stats: OcrStats;
    }
  | {
      type: "progress";
      requestId: number;
      status: string;
      progress: number;
    }
  | {
      type: "error";
      requestId: number;
      message: string;
      code?: OcrErrorCode;
      publicMessage?: string;
    };

interface WorkerScope {
  onmessage: ((event: MessageEvent<OcrWorkerRequest>) => void) | null;
  postMessage(message: OcrWorkerResponse): void;
  close(): void;
}

const workerScope = self as unknown as WorkerScope;
let engine: TesseractOcrEngine | null = null;

workerScope.onmessage = (event) => {
  const request = event.data;

  void (async () => {
    try {
      if (request.type === "initialize") {
        engine = new TesseractOcrEngine({ assets: request.assets });
        await engine.initialize({
          orientation: request.orientation,
          onProgress: ({ status, progress }) => {
            workerScope.postMessage({
              type: "progress",
              requestId: request.requestId,
              status,
              progress,
            });
          },
        });
        workerScope.postMessage({
          type: "complete",
          requestId: request.requestId,
          stats: engine.getStats(),
        });
        return;
      }

      if (request.type === "recognize") {
        if (!engine) {
          throw new Error("OCR worker engine is not initialized");
        }
        const result = await engine.recognize(request.blob, {
          orientation: request.orientation,
          onProgress: ({ status, progress }) => {
            workerScope.postMessage({
              type: "progress",
              requestId: request.requestId,
              status,
              progress,
            });
          },
        });
        workerScope.postMessage({
          type: "result",
          requestId: request.requestId,
          result,
          stats: engine.getStats(),
        });
        return;
      }

      if (request.type === "terminate") {
        if (engine) {
          await engine.terminate();
        }
        workerScope.postMessage({
          type: "complete",
          requestId: request.requestId,
          stats: engine?.getStats() ?? {
            engine: "tesseract.js",
            status: "terminated",
            loadedLanguage: null,
            lastLanguage: null,
            lastDurationMs: null,
            lastConfidence: null,
            totalRuns: 0,
            lastError: null,
          },
        });
      }
    } catch (err) {
      const fallbackCode = request.type === "initialize"
        ? "initialization-failed"
        : request.type === "recognize"
          ? "recognition-failed"
          : "worker-failed";
      const fallback = createOcrError(fallbackCode, err);
      workerScope.postMessage({
        type: "error",
        requestId: request.requestId,
        message: err instanceof Error ? err.message : String(err),
        code: err instanceof OcrError ? err.code : fallbackCode,
        publicMessage: err instanceof OcrError ? err.publicMessage : fallback.publicMessage,
      });
    }
  })();
};
