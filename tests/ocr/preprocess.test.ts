import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  computeOtsuThreshold,
  computePreprocessScale,
  inferOcrOrientation,
  preprocessGrayscalePixels,
} from "../../src/features/ocr/preprocess.ts";

function makeSolidRgba(
  width: number,
  height: number,
  rgba: [number, number, number, number]
): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = rgba[0];
    data[i * 4 + 1] = rgba[1];
    data[i * 4 + 2] = rgba[2];
    data[i * 4 + 3] = rgba[3];
  }
  return data;
}

function setPixel(
  data: Uint8ClampedArray,
  width: number,
  x: number,
  y: number,
  rgba: [number, number, number, number]
): void {
  const offset = (y * width + x) * 4;
  data[offset] = rgba[0];
  data[offset + 1] = rgba[1];
  data[offset + 2] = rgba[2];
  data[offset + 3] = rgba[3];
}

describe("OCR preprocessing helpers (TSK-011 / TSK-012)", () => {
  it("upscales only tiny manga crops and keeps readable crops at 1x", () => {
    assert.equal(computePreprocessScale(120, 30), 2); // 30 < 80 wants 2.67x, capped at 2x
    assert.equal(computePreprocessScale(160, 50), 1.5); // 50 -> 80 is 1.6x, floored to 1.5x
    assert.equal(computePreprocessScale(400, 140), 1); // avoids hurting kanji-dense CER
    assert.equal(computePreprocessScale(1200, 800), 1);
    assert.equal(computePreprocessScale(1000, 50), 1.5); // capped by maxOutputDimension 1800
    assert.equal(computePreprocessScale(0, 100), 1);
  });

  it("computes an Otsu threshold separating dark text and light background", () => {
    const hist = new Uint32Array(256);
    hist[40] = 300;
    hist[210] = 700;
    const t = computeOtsuThreshold(hist, 1000);
    assert.ok(t >= 40 && t < 210, `expected threshold between 40 and 210, got ${t}`);
  });

  it("stretches low-contrast grayscale images without binarizing in contrast mode", () => {
    const width = 10;
    const height = 10;
    const data = makeSolidRgba(width, height, [180, 180, 180, 255]);
    // Paint a dark gray stroke in the middle.
    for (let x = 2; x <= 7; x++) {
      setPixel(data, width, x, 5, [100, 100, 100, 255]);
    }
    const result = preprocessGrayscalePixels(
      { data, width, height },
      { mode: "contrast", autoInvert: true }
    );
    assert.equal(result.inverted, false);
    assert.equal(result.threshold, null);
    // Background stretched up to pure white, stroke stretched down to pure black.
    assert.equal(result.buffer.data[0], 255);
    assert.equal(result.buffer.data[(5 * width + 4) * 4], 0);
  });

  it("binarizes with Otsu threshold and outputs pure 0/255 pixels", () => {
    const width = 10;
    const height = 10;
    const data = makeSolidRgba(width, height, [220, 220, 220, 255]);
    for (let y = 3; y <= 6; y++) {
      for (let x = 3; x <= 6; x++) {
        setPixel(data, width, x, y, [50, 50, 50, 255]);
      }
    }
    const result = preprocessGrayscalePixels(
      { data, width, height },
      { mode: "binarize", autoInvert: true }
    );
    assert.equal(result.inverted, false);
    assert.notEqual(result.threshold, null);
    for (let i = 0; i < width * height; i++) {
      const v = result.buffer.data[i * 4];
      assert.ok(v === 0 || v === 255, `expected binary pixel, got ${v}`);
    }
    assert.equal(result.buffer.data[0], 255);
    assert.equal(result.buffer.data[(4 * width + 4) * 4], 0);
  });

  it("auto-inverts white-text-on-black-bubble crops", () => {
    const width = 10;
    const height = 10;
    const data = makeSolidRgba(width, height, [20, 20, 20, 255]);
    for (let x = 3; x <= 6; x++) {
      setPixel(data, width, x, 5, [240, 240, 240, 255]);
    }
    const result = preprocessGrayscalePixels(
      { data, width, height },
      { mode: "contrast", autoInvert: true }
    );
    assert.equal(result.inverted, true);
    // Border background inverted to white; inner white text inverted to black.
    assert.equal(result.buffer.data[0], 255);
    assert.equal(result.buffer.data[(5 * width + 4) * 4], 0);
  });

  it("infers orientation from crop aspect ratio", () => {
    assert.equal(inferOcrOrientation(120, 400), "vertical");
    assert.equal(inferOcrOrientation(400, 120), "horizontal");
    assert.equal(inferOcrOrientation(200, 200), "horizontal");
    assert.equal(inferOcrOrientation(0, 0), "horizontal");
  });
});
