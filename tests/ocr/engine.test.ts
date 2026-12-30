import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  assertLocalAssetUrl,
  DEFAULT_OCR_DPI,
  OCR_ASSET_DIR,
  OCR_ASSET_FILES,
  resolveExtensionOcrAssets,
  resolveOcrLanguageConfig,
  TESSERACT_OEM_LSTM_ONLY,
  TESSERACT_PSM,
  validateOcrBlob,
} from "../../src/features/ocr/config.ts";
import {
  createOcrError,
  getOcrErrorPublicMessage,
  normalizeOcrText,
  OcrError,
} from "../../src/features/ocr/index.ts";
import {
  TesseractOcrEngine,
  type TesseractCreateWorkerOptions,
  type TesseractWorkerLike,
} from "../../src/features/ocr/TesseractOcrEngine.ts";

const LOCAL_ASSETS = {
  workerPath: "chrome-extension://test-id/ocr/worker.min.js",
  corePath: "chrome-extension://test-id/ocr/tesseract-core-simd-lstm.js",
  langPath: "chrome-extension://test-id/ocr",
  gzip: true,
};

function createFakeImageBlob(size = 32, type = "image/png"): Blob {
  return new Blob([new Uint8Array(size)], { type });
}

interface MockWorkerRecord {
  lang: string;
  oem: number;
  options: TesseractCreateWorkerOptions;
  paramsHistory: Array<Record<string, string>>;
  recognizeCalls: number;
  terminateCalls: number;
}

function createMockWorkerFactory(overrides?: {
  text?: string;
  confidence?: number;
  delayMs?: number;
  failCreate?: Error;
  failRecognize?: Error;
}) {
  const created: MockWorkerRecord[] = [];
  const createWorkerFn = async (
    lang: string,
    oem: number,
    options: TesseractCreateWorkerOptions
  ): Promise<TesseractWorkerLike> => {
    if (overrides?.delayMs) {
      await new Promise((resolve) => setTimeout(resolve, overrides.delayMs));
    }
    if (overrides?.failCreate) {
      throw overrides.failCreate;
    }
    const record: MockWorkerRecord = {
      lang,
      oem,
      options,
      paramsHistory: [],
      recognizeCalls: 0,
      terminateCalls: 0,
    };
    created.push(record);
    options.logger({ status: "loading language traineddata", progress: 0.5 });

    return {
      async setParameters(params) {
        record.paramsHistory.push(params);
      },
      async recognize() {
        record.recognizeCalls += 1;
        options.logger({ status: "recognizing text", progress: 0.75 });
        if (overrides?.failRecognize) {
          throw overrides.failRecognize;
        }
        return {
          data: {
            text: overrides?.text ?? "  漫画の翻訳  \n",
            confidence: overrides?.confidence ?? 92.4,
          },
        };
      },
      async terminate() {
        record.terminateCalls += 1;
      },
    };
  };

  return { created, createWorkerFn };
}

describe("OCR config helpers (TSK-011 / DEC-03)", () => {
  it("maps horizontal orientation to jpn / PSM 6 and vertical to jpn_vert / PSM 5", () => {
    assert.deepEqual(resolveOcrLanguageConfig("horizontal"), {
      language: "jpn",
      psm: TESSERACT_PSM.HORIZONTAL,
    });
    assert.deepEqual(resolveOcrLanguageConfig("vertical"), {
      language: "jpn_vert",
      psm: TESSERACT_PSM.VERTICAL,
    });
    assert.deepEqual(resolveOcrLanguageConfig(), {
      language: "jpn",
      psm: TESSERACT_PSM.HORIZONTAL,
    });
  });

  it("resolves strictly local extension asset URLs with gzip enabled", () => {
    const assets = resolveExtensionOcrAssets(
      (path) => `chrome-extension://ext-id/${path}`
    );
    assert.deepEqual(assets, {
      workerPath: `chrome-extension://ext-id/${OCR_ASSET_DIR}/${OCR_ASSET_FILES.worker}`,
      corePath: `chrome-extension://ext-id/${OCR_ASSET_DIR}/${OCR_ASSET_FILES.coreJs}`,
      langPath: `chrome-extension://ext-id/${OCR_ASSET_DIR}`,
      gzip: true,
    });
  });

  it("rejects remote CDN or empty URLs to enforce local-only OCR (BR-001)", () => {
    assert.throws(() => assertLocalAssetUrl("", "workerPath"));
    assert.throws(() =>
      assertLocalAssetUrl("https://cdn.jsdelivr.net/npm/tesseract.js", "corePath")
    );
    assert.throws(() =>
      assertLocalAssetUrl("http://example.com/jpn.traineddata", "langPath")
    );
    assert.throws(() =>
      assertLocalAssetUrl("//cdn.example.com/worker.js", "workerPath")
    );
    assert.equal(
      assertLocalAssetUrl("chrome-extension://abc/ocr", "langPath"),
      "chrome-extension://abc/ocr"
    );
  });

  it("validates image blobs before invoking WASM", () => {
    assert.doesNotThrow(() => validateOcrBlob(createFakeImageBlob()));
    assert.throws(() => validateOcrBlob(null));
    assert.throws(() => validateOcrBlob(new Blob([], { type: "image/png" })));
    assert.throws(() =>
      validateOcrBlob(new Blob(["text"], { type: "text/plain" }))
    );
  });
});

describe("OCR output normalization and errors (TSK-014)", () => {
  it("normalizes Unicode, line breaks, control characters, and Japanese inter-word spaces", () => {
    assert.equal(
      normalizeOcrText("\uFEFF 漫 画 \r\n　テストです　\r\n\r\n"),
      "漫画\nテストです"
    );
    assert.equal(
      normalizeOcrText("これは Manga Translator です"),
      "これは Manga Translator です"
    );
  });

  it("creates stable, non-sensitive OCR errors", () => {
    const error = createOcrError("recognition-failed", new Error("internal wasm detail"));
    assert.ok(error instanceof OcrError);
    assert.equal(error.code, "recognition-failed");
    assert.equal(
      getOcrErrorPublicMessage(error),
      "OCR recognition failed. Try again with a clearer crop."
    );
  });
});

describe("TesseractOcrEngine (TSK-011 / ADR-006)", () => {
  it("rejects remote asset URLs at construction time", () => {
    assert.throws(
      () =>
        new TesseractOcrEngine({
          assets: {
            ...LOCAL_ASSETS,
            langPath: "https://cdn.jsdelivr.net/models",
          },
        })
    );
  });

  it("initializes with local MV3 options (workerBlobURL: false) and recognizes Japanese text", async () => {
    let clock = 100;
    const progressEvents: Array<{ status: string; progress: number }> = [];
    const { created, createWorkerFn } = createMockWorkerFactory({
      text: "  これはテストです \n",
      confidence: 95.5,
    });

    const engine = new TesseractOcrEngine({
      assets: LOCAL_ASSETS,
      createWorkerFn,
      now: () => {
        clock += 120;
        return clock;
      },
    });

    const result = await engine.recognize(createFakeImageBlob(), {
      onProgress: (p) => progressEvents.push(p),
    });

    assert.equal(created.length, 1);
    assert.equal(created[0].lang, "jpn");
    assert.equal(created[0].oem, TESSERACT_OEM_LSTM_ONLY);
    assert.equal(created[0].options.workerBlobURL, false);
    assert.equal(created[0].options.workerPath, LOCAL_ASSETS.workerPath);
    assert.equal(created[0].options.corePath, LOCAL_ASSETS.corePath);
    assert.equal(created[0].options.langPath, LOCAL_ASSETS.langPath);
    assert.equal(created[0].options.gzip, true);
    assert.deepEqual(created[0].paramsHistory[0], {
      tessedit_pageseg_mode: "6",
      user_defined_dpi: DEFAULT_OCR_DPI,
      preserve_interword_spaces: "0",
    });

    assert.deepEqual(result, {
      text: "これはテストです",
      confidence: 95.5,
      language: "jpn",
      psm: "6",
      durationMs: 120,
    });
    assert.equal(progressEvents.length, 2);

    const stats = engine.getStats();
    assert.equal(stats.engine, "tesseract.js");
    assert.equal(stats.status, "ready");
    assert.equal(stats.loadedLanguage, "jpn");
    assert.equal(stats.lastLanguage, "jpn");
    assert.equal(stats.lastDurationMs, 120);
    assert.equal(stats.lastConfidence, 95.5);
    assert.equal(stats.totalRuns, 1);
    assert.equal(stats.lastError, null);
  });

  it("reuses worker for same orientation and swaps worker cleanly when switching orientation", async () => {
    const { created, createWorkerFn } = createMockWorkerFactory();
    const engine = new TesseractOcrEngine({
      assets: LOCAL_ASSETS,
      createWorkerFn,
    });

    await engine.recognize(createFakeImageBlob(), { orientation: "horizontal" });
    await engine.recognize(createFakeImageBlob(), { orientation: "horizontal" });
    assert.equal(created.length, 1);
    assert.equal(created[0].recognizeCalls, 2);
    assert.equal(created[0].terminateCalls, 0);

    const vertResult = await engine.recognize(createFakeImageBlob(), {
      orientation: "vertical",
    });
    assert.equal(created.length, 2);
    assert.equal(created[0].terminateCalls, 1);
    assert.equal(created[1].lang, "jpn_vert");
    assert.equal(created[1].paramsHistory[0].tessedit_pageseg_mode, "5");
    assert.equal(vertResult.language, "jpn_vert");
    assert.equal(vertResult.psm, "5");
    assert.equal(engine.getStats().totalRuns, 3);
  });

  it("records error state without crashing on recognition failure and rejects invalid blobs", async () => {
    const { createWorkerFn } = createMockWorkerFactory({
      failRecognize: new Error("wasm decode error"),
    });
    const engine = new TesseractOcrEngine({
      assets: LOCAL_ASSETS,
      createWorkerFn,
    });

    await assert.rejects(
      () => engine.recognize(new Blob([], { type: "image/png" })),
      /non-empty image Blob/
    );

    await assert.rejects(
      () => engine.recognize(createFakeImageBlob()),
      /wasm decode error/
    );
    const stats = engine.getStats();
    assert.equal(stats.status, "error");
    assert.equal(stats.lastError, "wasm decode error");
    assert.equal(stats.totalRuns, 0);
  });

  it("rejects normalized empty recognition results as a recoverable no-text error", async () => {
    const { createWorkerFn } = createMockWorkerFactory({
      text: " \u200B \n ",
    });
    const engine = new TesseractOcrEngine({
      assets: LOCAL_ASSETS,
      createWorkerFn,
    });

    await assert.rejects(
      () => engine.recognize(createFakeImageBlob()),
      (error: unknown) =>
        error instanceof OcrError &&
        error.code === "no-text" &&
        error.publicMessage === "No readable Japanese text was detected."
    );
  });

  it("terminates cleanly even if terminate() races with worker initialization", async () => {
    const { created, createWorkerFn } = createMockWorkerFactory({ delayMs: 25 });
    const engine = new TesseractOcrEngine({
      assets: LOCAL_ASSETS,
      createWorkerFn,
    });

    const recognizePromise = engine.recognize(createFakeImageBlob());
    await engine.terminate();

    await assert.rejects(() => recognizePromise, /terminated/i);
    assert.equal(created.length, 1);
    assert.equal(created[0].terminateCalls, 1);
    assert.equal(engine.getStats().status, "terminated");
    assert.equal(engine.getStats().loadedLanguage, null);

    // terminate() is idempotent
    await engine.terminate();
    assert.equal(created[0].terminateCalls, 1);
  });

  it("guards against concurrent recognize() calls", async () => {
    const { createWorkerFn } = createMockWorkerFactory({ delayMs: 25 });
    const engine = new TesseractOcrEngine({
      assets: LOCAL_ASSETS,
      createWorkerFn,
    });

    const first = engine.recognize(createFakeImageBlob());
    await assert.rejects(
      () => engine.recognize(createFakeImageBlob()),
      /busy/i
    );
    await first;
    await engine.terminate();
  });
});
