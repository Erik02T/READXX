import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  MIN_SELECTION_SIZE,
  buildLayoutSelectionRect,
  buildSelectionCoordinates,
  clampRectToBounds,
  computeHintPosition,
  formatSelectionHint,
  hasViewportChangedForDrag,
  isValidSelectionRect,
  normalizeRect,
  readViewportMetrics,
} from "../../src/features/selection/geometry.ts";

describe("selection geometry", () => {
  it("normalizes rectangles regardless of drag direction", () => {
    const expected = { x: 10, y: 20, width: 90, height: 60 };
    assert.deepEqual(normalizeRect({ x: 10, y: 20 }, { x: 100, y: 80 }), expected);
    assert.deepEqual(normalizeRect({ x: 100, y: 80 }, { x: 10, y: 20 }), expected);
    assert.deepEqual(normalizeRect({ x: 100, y: 20 }, { x: 10, y: 80 }), expected);
    assert.deepEqual(normalizeRect({ x: 10, y: 80 }, { x: 100, y: 20 }), expected);
  });

  it("handles zero-size clicks cleanly", () => {
    const rect = normalizeRect({ x: 50, y: 60 }, { x: 50, y: 60 });
    assert.deepEqual(rect, { x: 50, y: 60, width: 0, height: 0 });
    assert.equal(isValidSelectionRect(rect), false);
  });

  it("enforces minimum selection size threshold", () => {
    assert.equal(MIN_SELECTION_SIZE, 4);
    assert.equal(isValidSelectionRect({ x: 0, y: 0, width: 3, height: 10 }), false);
    assert.equal(isValidSelectionRect({ x: 0, y: 0, width: 10, height: 3 }), false);
    assert.equal(isValidSelectionRect({ x: 0, y: 0, width: 4, height: 4 }), true);
  });

  it("reads viewport metrics with fallback when visualViewport is unavailable", () => {
    const metrics = readViewportMetrics({
      innerWidth: 1280,
      innerHeight: 720,
      devicePixelRatio: 1,
      visualViewport: null,
    });

    assert.deepEqual(metrics, {
      width: 1280,
      height: 720,
      offsetLeft: 0,
      offsetTop: 0,
      visualScale: 1,
      devicePixelRatio: 1,
    });
  });

  it("preserves fractional CSS viewport dimensions under browser zoom (150%)", () => {
    const metrics = readViewportMetrics({
      innerWidth: 853,
      innerHeight: 480,
      devicePixelRatio: 1.5,
      visualViewport: {
        width: 853.3333,
        height: 480,
        offsetLeft: 0,
        offsetTop: 0,
        scale: 1,
      },
    });

    assert.deepEqual(metrics, {
      width: 853.33,
      height: 480,
      offsetLeft: 0,
      offsetTop: 0,
      visualScale: 1,
      devicePixelRatio: 1.5,
    });

    const coords = buildSelectionCoordinates(
      { x: 100, y: 50 },
      { x: 300, y: 200 },
      metrics
    );

    assert.deepEqual(coords, {
      rect: { x: 100, y: 50, width: 200, height: 150 },
      viewport: { width: 853.33, height: 480 },
      devicePixelRatio: 1.5,
      visualScale: 1,
    });
  });

  it("keeps layout paint coords aligned with cursor and converts capture coords under pinch-zoom", () => {
    const metrics = readViewportMetrics({
      innerWidth: 1280,
      innerHeight: 720,
      devicePixelRatio: 1,
      visualViewport: {
        width: 640,
        height: 360,
        offsetLeft: 120,
        offsetTop: 80,
        scale: 2,
      },
    });

    const startClient = { x: 170, y: 120 };
    const endClient = { x: 370, y: 220 };

    const layoutRect = buildLayoutSelectionRect(startClient, endClient, metrics);
    assert.deepEqual(layoutRect, { x: 170, y: 120, width: 200, height: 100 });

    const coords = buildSelectionCoordinates(startClient, endClient, metrics);
    assert.deepEqual(coords, {
      rect: { x: 50, y: 40, width: 200, height: 100 },
      viewport: { width: 640, height: 360 },
      devicePixelRatio: 1,
      visualScale: 2,
    });
  });

  it("clamps selections dragged outside the visual viewport edges", () => {
    const metrics = readViewportMetrics({
      innerWidth: 1280,
      innerHeight: 720,
      devicePixelRatio: 1,
      visualViewport: {
        width: 640,
        height: 360,
        offsetLeft: 120,
        offsetTop: 80,
        scale: 2,
      },
    });

    const coords = buildSelectionCoordinates(
      { x: 50, y: 20 },
      { x: 900, y: 600 },
      metrics
    );

    assert.deepEqual(coords.rect, { x: 0, y: 0, width: 640, height: 360 });
    assert.deepEqual(
      buildLayoutSelectionRect({ x: 50, y: 20 }, { x: 900, y: 600 }, metrics),
      { x: 120, y: 80, width: 640, height: 360 }
    );
  });

  it("prevents rounded rect overflow beyond fractional viewport bounds", () => {
    const clamped = clampRectToBounds({ x: 850, y: 475, width: 20, height: 20 }, 853.33, 480);
    assert.equal(clamped.x, 850);
    assert.equal(clamped.x + clamped.width <= 853, true);
    assert.equal(clamped.y + clamped.height <= 480, true);
  });

  it("detects viewport changes that invalidate an in-progress drag", () => {
    const base = readViewportMetrics({
      innerWidth: 1280,
      innerHeight: 720,
      devicePixelRatio: 1,
      visualViewport: { width: 1280, height: 720, offsetLeft: 0, offsetTop: 0, scale: 1 },
    });

    assert.equal(hasViewportChangedForDrag(base, { ...base }), false);
    assert.equal(hasViewportChangedForDrag(base, { ...base, devicePixelRatio: 1.25 }), true);
    assert.equal(hasViewportChangedForDrag(base, { ...base, visualScale: 1.5 }), true);
    assert.equal(hasViewportChangedForDrag(base, { ...base, offsetTop: 20 }), true);
    assert.equal(hasViewportChangedForDrag(base, { ...base, width: 1024 }), true);
  });

  it("computes hint position and zoom label cleanly", () => {
    const normal = readViewportMetrics({
      innerWidth: 1280,
      innerHeight: 720,
      devicePixelRatio: 1,
      visualViewport: null,
    });
    assert.deepEqual(computeHintPosition(normal), {
      left: 640,
      top: 12,
      inverseScale: 1,
    });
    assert.equal(formatSelectionHint(null, normal), "Drag to select · Esc to cancel");
    assert.equal(
      formatSelectionHint({ x: 0, y: 0, width: 120, height: 80 }, normal),
      "120 × 80 px · Esc to cancel"
    );

    const pinched = readViewportMetrics({
      innerWidth: 1280,
      innerHeight: 720,
      devicePixelRatio: 1,
      visualViewport: { width: 640, height: 360, offsetLeft: 100, offsetTop: 50, scale: 2 },
    });
    assert.deepEqual(computeHintPosition(pinched), {
      left: 420,
      top: 56,
      inverseScale: 0.5,
    });
    assert.equal(
      formatSelectionHint({ x: 10, y: 10, width: 80, height: 40 }, pinched),
      "80 × 40 px · zoom 200% · Esc to cancel"
    );
  });
});
