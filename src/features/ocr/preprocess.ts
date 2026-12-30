import { validateCaptureBlob } from "../capture/crop.ts";

export type OcrPreprocessMode = "none" | "contrast" | "binarize";

export interface OcrPreprocessOptions {
  mode?: OcrPreprocessMode;
  /** Target minimum dimension (in pixels) used to pick upscale factor. */
  minTargetSize?: number;
  /** Maximum upscale multiplier applied before OCR. */
  maxScale?: number;
  /** Hard cap on output width/height to bound memory and WASM latency. */
  maxOutputDimension?: number;
  /** White border added around the image (Tesseract clips edge glyphs without it). */
  paddingPx?: number;
  /** Automatically invert light-text-on-dark-background crops. */
  autoInvert?: boolean;
}

export interface PixelBuffer {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

export interface PreprocessedPixelResult {
  buffer: PixelBuffer;
  inverted: boolean;
  threshold: number | null;
}

export interface PreprocessBlobResult {
  blob: Blob;
  mode: OcrPreprocessMode;
  scale: number;
  inverted: boolean;
  threshold: number | null;
  paddingPx: number;
  width: number;
  height: number;
}

export const DEFAULT_PREPROCESS_OPTIONS = {
  mode: "contrast" as OcrPreprocessMode,
  // Only upscale genuinely tiny crops (< 80px minor side). Ablation across the
  // 24 fixtures showed aggressive 1.5x-3x upscaling degraded kanji-dense CER
  // (2.4% -> 21.3%) by pushing glyphs outside Tesseract LSTM's optimal height.
  minTargetSize: 80,
  maxScale: 2,
  maxOutputDimension: 1800,
  paddingPx: 20,
  autoInvert: true,
};

/**
 * Computes an upscale factor for small manga crops while clamping large images
 * so WASM memory and recognition time stay bounded.
 */
export function computePreprocessScale(
  width: number,
  height: number,
  options?: Pick<
    OcrPreprocessOptions,
    "minTargetSize" | "maxScale" | "maxOutputDimension"
  >
): number {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return 1;
  }

  const minTarget = options?.minTargetSize ?? DEFAULT_PREPROCESS_OPTIONS.minTargetSize;
  const maxScale = options?.maxScale ?? DEFAULT_PREPROCESS_OPTIONS.maxScale;
  const maxDim =
    options?.maxOutputDimension ?? DEFAULT_PREPROCESS_OPTIONS.maxOutputDimension;

  const minSide = Math.min(width, height);
  const maxSide = Math.max(width, height);

  const desiredScale = minSide < minTarget ? minTarget / minSide : 1;
  const cappedByMaxScale = Math.min(desiredScale, maxScale);
  const cappedByMaxDim = maxDim / maxSide;
  const scale = Math.min(cappedByMaxScale, cappedByMaxDim);

  // Never downscale below 1x unless needed; round gently to 0.25 increments.
  if (scale <= 1) return 1;
  return Math.max(1, Math.floor(scale * 4) / 4);
}

/**
 * Computes the Otsu binarization threshold (0..255) from a 256-bin grayscale histogram.
 */
export function computeOtsuThreshold(histogram: Uint32Array, totalPixels: number): number {
  if (totalPixels <= 0) return 128;

  let sumAll = 0;
  for (let i = 0; i < 256; i++) {
    sumAll += i * histogram[i];
  }

  let sumBg = 0;
  let weightBg = 0;
  let maxVariance = -1;
  let threshold = 128;

  for (let t = 0; t < 256; t++) {
    weightBg += histogram[t];
    if (weightBg === 0) continue;

    const weightFg = totalPixels - weightBg;
    if (weightFg === 0) break;

    sumBg += t * histogram[t];
    const meanBg = sumBg / weightBg;
    const meanFg = (sumAll - sumBg) / weightFg;
    const diff = meanBg - meanFg;
    const variance = weightBg * weightFg * diff * diff;

    if (variance > maxVariance) {
      maxVariance = variance;
      threshold = t;
    }
  }

  return threshold;
}

/**
 * Finds grayscale intensity bounds at the given low/high percentiles
 * to stretch contrast without clipping fine kanji strokes.
 */
function findPercentileBounds(
  histogram: Uint32Array,
  totalPixels: number,
  lowRatio = 0.02,
  highRatio = 0.98
): { low: number; high: number } {
  const lowTarget = Math.floor(totalPixels * lowRatio);
  const highTarget = Math.ceil(totalPixels * highRatio);

  let cumulative = 0;
  let low = 0;
  for (let i = 0; i < 256; i++) {
    cumulative += histogram[i];
    if (cumulative >= lowTarget) {
      low = i;
      break;
    }
  }

  cumulative = 0;
  let high = 255;
  for (let i = 0; i < 256; i++) {
    cumulative += histogram[i];
    if (cumulative >= highTarget) {
      high = i;
      break;
    }
  }

  if (high <= low) {
    return { low: 0, high: 255 };
  }
  return { low, high };
}

/**
 * Pure pixel-level preprocessing pipeline (Node-testable):
 * 1. Convert RGBA to perceptual grayscale (compositing transparency over white)
 * 2. Optionally invert white-on-black bubbles (detected via border luminance)
 * 3. Apply percentile contrast stretch ("contrast") or stretch + Otsu ("binarize")
 */
export function preprocessGrayscalePixels(
  source: PixelBuffer,
  options?: Pick<OcrPreprocessOptions, "mode" | "autoInvert">
): PreprocessedPixelResult {
  const mode = options?.mode ?? DEFAULT_PREPROCESS_OPTIONS.mode;
  const autoInvert = options?.autoInvert ?? DEFAULT_PREPROCESS_OPTIONS.autoInvert;
  const { width, height } = source;
  const totalPixels = width * height;

  if (totalPixels <= 0) {
    return {
      buffer: { data: new Uint8ClampedArray(0), width, height },
      inverted: false,
      threshold: null,
    };
  }

  const gray = new Uint8Array(totalPixels);
  const histogram = new Uint32Array(256);

  let borderSum = 0;
  let borderCount = 0;

  for (let y = 0; y < height; y++) {
    const isBorderY = y === 0 || y === height - 1;
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const offset = idx * 4;
      const alpha = source.data[offset + 3] / 255;
      // Composite transparent pixels over pure white background.
      const r = source.data[offset] * alpha + 255 * (1 - alpha);
      const g = source.data[offset + 1] * alpha + 255 * (1 - alpha);
      const b = source.data[offset + 2] * alpha + 255 * (1 - alpha);
      const lum = Math.min(255, Math.max(0, Math.round(0.299 * r + 0.587 * g + 0.114 * b)));
      gray[idx] = lum;
      histogram[lum] += 1;

      if (isBorderY || x === 0 || x === width - 1) {
        borderSum += lum;
        borderCount += 1;
      }
    }
  }

  const borderMean = borderCount > 0 ? borderSum / borderCount : 255;
  const inverted = autoInvert && borderMean < 110;

  if (inverted) {
    histogram.fill(0);
    for (let i = 0; i < totalPixels; i++) {
      const inv = 255 - gray[i];
      gray[i] = inv;
      histogram[inv] += 1;
    }
  }

  const { low, high } = findPercentileBounds(histogram, totalPixels, 0.02, 0.98);
  const span = high - low;

  const stretchedHist = new Uint32Array(256);
  for (let i = 0; i < totalPixels; i++) {
    const val =
      span > 0
        ? Math.min(255, Math.max(0, Math.round(((gray[i] - low) * 255) / span)))
        : gray[i];
    gray[i] = val;
    stretchedHist[val] += 1;
  }

  let threshold: number | null = null;
  if (mode === "binarize") {
    threshold = computeOtsuThreshold(stretchedHist, totalPixels);
    for (let i = 0; i < totalPixels; i++) {
      // Standard Otsu split is <= threshold (dark foreground) vs > threshold (background).
      gray[i] = gray[i] > threshold ? 255 : 0;
    }
  }

  const out = new Uint8ClampedArray(totalPixels * 4);
  for (let i = 0; i < totalPixels; i++) {
    const v = gray[i];
    const offset = i * 4;
    out[offset] = v;
    out[offset + 1] = v;
    out[offset + 2] = v;
    out[offset + 3] = 255;
  }

  return {
    buffer: { data: out, width, height },
    inverted,
    threshold,
  };
}

/**
 * Simple orientation suggestion based on crop aspect ratio (for Auto hint).
 * Vertical Japanese speech bubbles are typically taller than wide.
 */
export function inferOcrOrientation(
  width: number,
  height: number
): "horizontal" | "vertical" {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return "horizontal";
  }
  return height > width * 1.25 ? "vertical" : "horizontal";
}

/**
 * Browser preprocessing pipeline using createImageBitmap + OffscreenCanvas.
 * Performs bicubic/high-quality upscaling, grayscale conversion, auto-invert
 * for white-on-black bubbles, contrast stretch / Otsu binarization, and white padding.
 */
export async function preprocessOcrBlob(
  sourceBlob: Blob,
  options: OcrPreprocessOptions = {}
): Promise<PreprocessBlobResult> {
  if (!validateCaptureBlob(sourceBlob)) {
    throw new Error("OCR preprocess input must be a non-empty image Blob");
  }

  const mode = options.mode ?? DEFAULT_PREPROCESS_OPTIONS.mode;
  if (mode === "none") {
    const bitmap = await createImageBitmap(sourceBlob);
    try {
      return {
        blob: sourceBlob,
        mode: "none",
        scale: 1,
        inverted: false,
        threshold: null,
        paddingPx: 0,
        width: bitmap.width,
        height: bitmap.height,
      };
    } finally {
      bitmap.close();
    }
  }

  const bitmap = await createImageBitmap(sourceBlob);
  try {
    const scale = computePreprocessScale(bitmap.width, bitmap.height, options);
    const paddingPx = Math.max(
      0,
      Math.round(options.paddingPx ?? DEFAULT_PREPROCESS_OPTIONS.paddingPx)
    );
    const scaledWidth = Math.max(1, Math.round(bitmap.width * scale));
    const scaledHeight = Math.max(1, Math.round(bitmap.height * scale));
    const outWidth = scaledWidth + paddingPx * 2;
    const outHeight = scaledHeight + paddingPx * 2;

    const canvas = new OffscreenCanvas(outWidth, outHeight);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      throw new Error("2d context unavailable for OCR preprocessing");
    }

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, outWidth, outHeight);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, paddingPx, paddingPx, scaledWidth, scaledHeight);

    // Preprocess only the inner image region so padding stays pure white and
    // doesn't skew auto-invert border statistics or percentile stretch bounds.
    const innerImage = ctx.getImageData(paddingPx, paddingPx, scaledWidth, scaledHeight);
    const processed = preprocessGrayscalePixels(
      {
        data: innerImage.data,
        width: innerImage.width,
        height: innerImage.height,
      },
      { mode, autoInvert: options.autoInvert }
    );
    innerImage.data.set(processed.buffer.data);
    ctx.putImageData(innerImage, paddingPx, paddingPx);

    const blob = await canvas.convertToBlob({ type: "image/png" });
    if (!validateCaptureBlob(blob, "image/png")) {
      throw new Error("OCR preprocessing produced an invalid PNG Blob");
    }

    return {
      blob,
      mode,
      scale,
      inverted: processed.inverted,
      threshold: processed.threshold,
      paddingPx,
      width: outWidth,
      height: outHeight,
    };
  } finally {
    bitmap.close();
  }
}
