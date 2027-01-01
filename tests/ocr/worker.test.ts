import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { WebWorkerOcrEngine } from "../../src/features/ocr/OcrWorkerEngine.ts";
import type {
  OcrWorkerLike,
} from "../../src/features/ocr/OcrWorkerEngine.ts";
import type {
  OcrWorkerRequest,
  OcrWorkerResponse,
} from "../../src/features/ocr/OcrWorker.ts";

class FakeOcrWorker implements OcrWorkerLike {
  readonly sent: OcrWorkerRequest[] = [];
  private listeners = new Map<
    string,
    Array<(event: MessageEvent<OcrWorkerResponse> | ErrorEvent) => void>
  >();
  terminated = false;

  addEventListener(
    type: "message" | "error",
    listener: (event: MessageEvent<OcrWorkerResponse> | ErrorEvent) => void
  ) {
    const listeners = this.listeners.get(type) ?? [];
    listeners.push(listener);
    this.listeners.set(type, listeners);
  }

  postMessage(message: OcrWorkerRequest) {
    this.sent.push(message);
  }

  terminate() {
    this.terminated = true;
  }

  emit(response: OcrWorkerResponse) {
    const event = { data: response } as MessageEvent<OcrWorkerResponse>;
    for (const listener of this.listeners.get("message") ?? []) {
      listener(event);
    }
  }

  emitError(message: string) {
    const event = { message } as ErrorEvent;
    for (const listener of this.listeners.get("error") ?? []) {
      listener(event);
    }
  }
}

const ASSETS = {
  workerPath: "chrome-extension://test/ocr/worker.min.js",
  corePath: "chrome-extension://test/ocr/tesseract-core-simd-lstm.js",
  langPath: "chrome-extension://test/ocr",
  gzip: true,
};

describe("WebWorkerOcrEngine (TSK-013)", () => {
  it("initializes lazily when the popup calls recognize directly", async () => {
    const worker = new FakeOcrWorker();
    const engine = new WebWorkerOcrEngine(ASSETS, () => worker);
    const blob = new Blob([new Uint8Array(32)], { type: "image/png" });
    const recognizePromise = engine.recognize(blob, {
      orientation: "vertical",
    });

    const initRequest = worker.sent[0];
    assert.equal(initRequest.type, "initialize");
    worker.emit({
      type: "complete",
      requestId: initRequest.requestId,
      stats: {
        engine: "tesseract.js",
        status: "ready",
        loadedLanguage: "jpn_vert",
        lastLanguage: null,
        lastDurationMs: null,
        lastConfidence: null,
        totalRuns: 0,
        lastError: null,
      },
    });

    await new Promise((resolve) => setImmediate(resolve));
    const recognizeRequest = worker.sent[1];
    assert.equal(recognizeRequest.type, "recognize");
    worker.emit({
      type: "result",
      requestId: recognizeRequest.requestId,
      result: {
        text: "漫画",
        confidence: 91,
        language: "jpn_vert",
        psm: "5",
        durationMs: 40,
      },
      stats: {
        engine: "tesseract.js",
        status: "ready",
        loadedLanguage: "jpn_vert",
        lastLanguage: "jpn_vert",
        lastDurationMs: 40,
        lastConfidence: 91,
        totalRuns: 1,
        lastError: null,
      },
    });

    assert.equal((await recognizePromise).text, "漫画");
  });

  it("runs initialization and recognition through the dedicated worker", async () => {
    const worker = new FakeOcrWorker();
    const engine = new WebWorkerOcrEngine(ASSETS, () => worker);
    const initPromise = engine.initialize({
      orientation: "vertical",
      onProgress: () => {},
    });

    assert.equal(worker.sent[0].type, "initialize");
    const initRequest = worker.sent[0];
    assert.equal(initRequest.requestId, 1);
    worker.emit({
      type: "complete",
      requestId: initRequest.requestId,
      stats: {
        engine: "tesseract.js",
        status: "ready",
        loadedLanguage: "jpn_vert",
        lastLanguage: null,
        lastDurationMs: null,
        lastConfidence: null,
        totalRuns: 0,
        lastError: null,
      },
    });
    await initPromise;

    const blob = new Blob([new Uint8Array(32)], { type: "image/png" });
    const progress: number[] = [];
    const recognizePromise = engine.recognize(blob, {
      orientation: "vertical",
      onProgress: ({ progress: value }) => progress.push(value),
    });

    const recognizeRequest = worker.sent[1];
    assert.equal(recognizeRequest.type, "recognize");
    worker.emit({
      type: "progress",
      requestId: recognizeRequest.requestId,
      status: "recognizing text",
      progress: 0.75,
    });
    worker.emit({
      type: "result",
      requestId: recognizeRequest.requestId,
      result: {
        text: "漫画",
        confidence: 91,
        language: "jpn_vert",
        psm: "5",
        durationMs: 40,
      },
      stats: {
        engine: "tesseract.js",
        status: "ready",
        loadedLanguage: "jpn_vert",
        lastLanguage: "jpn_vert",
        lastDurationMs: 40,
        lastConfidence: 91,
        totalRuns: 1,
        lastError: null,
      },
    });

    const result = await recognizePromise;
    assert.equal(result.text, "漫画");
    assert.deepEqual(progress, [0.75]);
    assert.equal(engine.getStats().totalRuns, 1);
  });

  it("rejects recognition and worker startup failures with useful errors", async () => {
    const worker = new FakeOcrWorker();
    const engine = new WebWorkerOcrEngine(ASSETS, () => worker);

    const initPromise = engine.initialize();
    const initRequest = worker.sent[0];
    worker.emit({
      type: "error",
      requestId: initRequest.requestId,
      message: "WASM load failed",
    });
    await assert.rejects(initPromise, /WASM load failed/);

    const blob = new Blob([new Uint8Array(32)], { type: "image/png" });
    const recognizePromise = engine.recognize(blob);
    const recognizeRequest = worker.sent[1];
    worker.emitError("OCR worker crashed");
    await assert.rejects(recognizePromise, /OCR worker crashed/);
  });

  it("terminates the dedicated worker", async () => {
    const worker = new FakeOcrWorker();
    const engine = new WebWorkerOcrEngine(ASSETS, () => worker);
    const terminatePromise = engine.terminate();
    const terminateRequest = worker.sent[0];
    assert.equal(terminateRequest.type, "terminate");
    worker.emit({
      type: "complete",
      requestId: terminateRequest.requestId,
      stats: {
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
    await terminatePromise;
    assert.equal(worker.terminated, true);
  });
});
