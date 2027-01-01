import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";

import {
  blobToDataUrl,
  computeCropBounds,
  dataUrlToBlob,
  resolveCaptureScale,
  validateCaptureBlob,
} from "../../src/features/capture/crop.ts";
import {
  captureRegion,
  captureVisibleTabImage,
} from "../../src/features/capture/captureRegion.ts";

// 1x1 transparent PNG
const SAMPLE_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

const originalChrome = (globalThis as { chrome?: unknown }).chrome;
const originalCreateImageBitmap = (globalThis as { createImageBitmap?: unknown }).createImageBitmap;
const originalOffscreenCanvas = (globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas;

afterEach(() => {
  if (originalChrome === undefined) {
    delete (globalThis as { chrome?: unknown }).chrome;
  } else {
    (globalThis as { chrome?: unknown }).chrome = originalChrome;
  }

  if (originalCreateImageBitmap === undefined) {
    delete (globalThis as { createImageBitmap?: unknown }).createImageBitmap;
  } else {
    (globalThis as { createImageBitmap?: unknown }).createImageBitmap = originalCreateImageBitmap;
  }

  if (originalOffscreenCanvas === undefined) {
    delete (globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas;
  } else {
    (globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas = originalOffscreenCanvas;
  }
});

describe("capture scale and crop bounds", () => {
  it("computes exact 1:1 crop bounds at 100% zoom", () => {
    const bounds = computeCropBounds(
      { x: 100, y: 50, width: 320, height: 180 },
      { width: 1280, height: 720 },
      1280,
      720
    );

    assert.deepEqual(bounds, {
      sx: 100,
      sy: 50,
      sw: 320,
      sh: 180,
      scaleX: 1,
      scaleY: 1,
      imageWidth: 1280,
      imageHeight: 720,
    });
  });

  it("maps CSS coordinates accurately under 150% browser zoom", () => {
    const bounds = computeCropBounds(
      { x: 100, y: 50, width: 200, height: 150 },
      { width: 853.33, height: 480 },
      1280,
      720
    );

    assert.equal(bounds.sx, 150);
    assert.equal(bounds.sy, 75);
    assert.equal(bounds.sw, 300);
    assert.equal(bounds.sh, 225);
    assert.equal(Math.abs(bounds.scaleX - 1.5) < 0.001, true);
    assert.equal(bounds.scaleY, 1.5);
  });

  it("maps visual-viewport coordinates accurately under pinch-zoom (200%)", () => {
    const bounds = computeCropBounds(
      { x: 50, y: 40, width: 200, height: 100 },
      { width: 640, height: 360 },
      1280,
      720
    );

    assert.deepEqual(bounds, {
      sx: 100,
      sy: 80,
      sw: 400,
      sh: 200,
      scaleX: 2,
      scaleY: 2,
      imageWidth: 1280,
      imageHeight: 720,
    });
  });

  it("keeps adjacent crops aligned without 1px gap or overflow under fractional scale", () => {
    const left = computeCropBounds(
      { x: 0, y: 0, width: 101, height: 50 },
      { width: 853.33, height: 480 },
      1280,
      720
    );
    const right = computeCropBounds(
      { x: 101, y: 0, width: 752.33, height: 50 },
      { width: 853.33, height: 480 },
      1280,
      720
    );

    assert.equal(left.sx + left.sw, right.sx);
    assert.equal(right.sx + right.sw, 1280);
  });

  it("falls back cleanly when viewport dimensions are missing or zero", () => {
    assert.deepEqual(
      resolveCaptureScale({ width: 0, height: 0 }, 1280, 720, {
        devicePixelRatio: 1.5,
        visualScale: 2,
      }),
      { scaleX: 3, scaleY: 3 }
    );

    assert.deepEqual(
      resolveCaptureScale({ width: 640, height: 0 }, 1280, 720),
      { scaleX: 2, scaleY: 2 }
    );

    assert.deepEqual(
      resolveCaptureScale({ width: 0, height: 360 }, 1280, 720),
      { scaleX: 2, scaleY: 2 }
    );

    assert.deepEqual(resolveCaptureScale({ width: 0, height: 0 }, 1280, 720), {
      scaleX: 1,
      scaleY: 1,
    });
  });

  it("clamps partial overflow and rejects regions outside viewport or invalid inputs", () => {
    const clamped = computeCropBounds(
      { x: -10, y: -20, width: 60, height: 50 },
      { width: 100, height: 100 },
      100,
      100
    );
    assert.deepEqual(clamped, {
      sx: 0,
      sy: 0,
      sw: 50,
      sh: 30,
      scaleX: 1,
      scaleY: 1,
      imageWidth: 100,
      imageHeight: 100,
    });

    assert.throws(
      () =>
        computeCropBounds(
          { x: 200, y: 200, width: 50, height: 50 },
          { width: 100, height: 100 },
          100,
          100
        ),
      /outside the visible viewport/
    );

    assert.throws(
      () =>
        computeCropBounds(
          { x: 10, y: 10, width: 0, height: 20 },
          { width: 100, height: 100 },
          100,
          100
        ),
      /outside the visible viewport/
    );

    assert.throws(
      () =>
        computeCropBounds(
          { x: 10, y: 10, width: -5, height: 20 },
          { width: 100, height: 100 },
          100,
          100
        ),
      /invalid/
    );

    assert.throws(
      () =>
        computeCropBounds(
          { x: 10, y: 10, width: 20, height: 20 },
          { width: 100, height: 100 },
          0,
          100
        ),
      /invalid dimensions/
    );
  });
});

describe("capture data URL and Blob helpers", () => {
  it("round-trips a PNG data URL through Blob without data loss", async () => {
    const blob = dataUrlToBlob(SAMPLE_PNG_DATA_URL);
    assert.equal(validateCaptureBlob(blob, "image/png"), true);
    assert.equal(blob.size > 0, true);

    const encoded = await blobToDataUrl(blob);
    assert.equal(encoded, SAMPLE_PNG_DATA_URL);
  });

  it("rejects malformed, non-image, empty, or corrupted data URLs", () => {
    assert.throws(() => dataUrlToBlob("not-a-data-url"), /invalid image data URL/);
    assert.throws(
      () => dataUrlToBlob("data:text/plain;base64,aGVsbG8="),
      /invalid image data URL/
    );
    assert.throws(() => dataUrlToBlob("data:image/png;base64,"), /empty image payload/);
    assert.throws(
      () => dataUrlToBlob("data:image/png;base64,!!!invalid!!!"),
      /corrupted base64/
    );
  });

  it("validates capture Blobs strictly", () => {
    assert.equal(validateCaptureBlob(new Blob([new Uint8Array([1])], { type: "image/png" })), true);
    assert.equal(
      validateCaptureBlob(new Blob([new Uint8Array([1])], { type: "image/jpeg" }), "image/png"),
      false
    );
    assert.equal(validateCaptureBlob(new Blob([], { type: "image/png" })), false);
    assert.equal(validateCaptureBlob(new Blob(["hi"], { type: "text/plain" })), false);
    assert.equal(validateCaptureBlob(null), false);
    assert.equal(validateCaptureBlob("data:image/png;base64,AAAA"), false);
  });
});

describe("captureRegion service worker orchestration", () => {
  it("calls the matching captureVisibleTab overload for defined and undefined windowId", async () => {
    const calls: unknown[][] = [];
    (globalThis as { chrome?: unknown }).chrome = {
      tabs: {
        captureVisibleTab: async (...args: unknown[]) => {
          calls.push(args);
          return SAMPLE_PNG_DATA_URL;
        },
      },
    };

    await captureVisibleTabImage(42, "png");
    await captureVisibleTabImage(undefined, "png");

    assert.deepEqual(calls, [
      [42, { format: "png" }],
      [{ format: "png" }],
    ]);
  });

  it("crops captured bitmap, returns a PNG Blob, and always closes the bitmap", async () => {
    let closed = false;
    let drawArgs: unknown[] | null = null;
    let canvasSize: [number, number] | null = null;
    const croppedBytes = new Uint8Array([137, 80, 78, 71]);

    (globalThis as { chrome?: unknown }).chrome = {
      tabs: {
        captureVisibleTab: async () => SAMPLE_PNG_DATA_URL,
      },
    };
    (globalThis as { createImageBitmap?: unknown }).createImageBitmap = async () => ({
      width: 1280,
      height: 720,
      close: () => {
        closed = true;
      },
    });
    (globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas = class {
      constructor(width: number, height: number) {
        canvasSize = [width, height];
      }
      getContext() {
        return {
          drawImage: (...args: unknown[]) => {
            drawArgs = args;
          },
        };
      }
      async convertToBlob({ type }: { type: string }) {
        return new Blob([croppedBytes], { type });
      }
    };

    const result = await captureRegion(
      {
        rect: { x: 100, y: 50, width: 200, height: 150 },
        viewport: { width: 853.33, height: 480 },
      },
      7,
      12
    );

    assert.equal(closed, true);
    assert.deepEqual(canvasSize, [300, 225]);
    assert.equal(drawArgs?.[1], 150);
    assert.equal(drawArgs?.[2], 75);
    assert.equal(drawArgs?.[3], 300);
    assert.equal(drawArgs?.[4], 225);
    assert.equal(validateCaptureBlob(result.blob, "image/png"), true);
    assert.equal(result.bytes, croppedBytes.byteLength);
    assert.equal(result.mimeType, "image/png");
    assert.equal(result.bounds.sw, 300);
    assert.equal(result.bounds.sh, 225);
  });

  it("closes the bitmap even when 2d context is unavailable and rejects missing tabId", async () => {
    await assert.rejects(
      () =>
        captureRegion({
          rect: { x: 0, y: 0, width: 10, height: 10 },
          viewport: { width: 100, height: 100 },
        }),
      /no tab context/
    );

    let closed = false;
    (globalThis as { chrome?: unknown }).chrome = {
      tabs: {
        captureVisibleTab: async () => SAMPLE_PNG_DATA_URL,
      },
    };
    (globalThis as { createImageBitmap?: unknown }).createImageBitmap = async () => ({
      width: 100,
      height: 100,
      close: () => {
        closed = true;
      },
    });
    (globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas = class {
      getContext() {
        return null;
      }
    };

    await assert.rejects(
      () =>
        captureRegion(
          {
            rect: { x: 0, y: 0, width: 10, height: 10 },
            viewport: { width: 100, height: 100 },
          },
          7
        ),
      /2d context unavailable/
    );

    assert.equal(closed, true);
  });
});
