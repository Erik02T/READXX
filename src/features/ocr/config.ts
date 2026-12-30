import { validateCaptureBlob } from "../capture/crop.ts";
import type {
  OcrAssetPaths,
  OcrLanguageConfig,
  OcrOrientation,
} from "./types.ts";

/**
 * Relative asset filenames bundled into `dist/ocr/` by `vite.config.ts`.
 * Kept strictly local so OCR never contacts a CDN at runtime (BR-001 / SEC-004).
 */
export const OCR_ASSET_DIR = "ocr";

export const OCR_ASSET_FILES = {
  worker: "worker.min.js",
  coreJs: "tesseract-core-simd-lstm.js",
  coreWasm: "tesseract-core-simd-lstm.wasm",
  langHorizontal: "jpn.traineddata.gz",
  langVertical: "jpn_vert.traineddata.gz",
} as const;

export const DEFAULT_OCR_DPI = "300";

export const DEFAULT_OCR_ORIENTATION: OcrOrientation = "horizontal";

/**
 * Tesseract PSM constants stored as string literals so this module stays
 * pure TypeScript (no runtime enum) and directly runnable in `node --test`.
 */
export const TESSERACT_PSM = {
  HORIZONTAL: "6", // SINGLE_BLOCK
  VERTICAL: "5", // SINGLE_BLOCK_VERT_TEXT
} as const;

/**
 * Tesseract OEM.LSTM_ONLY numeric value (`1`).
 */
export const TESSERACT_OEM_LSTM_ONLY = 1;

/**
 * Maps text orientation to the validated DEC-03 / PoC 0.2 Japanese model and PSM.
 * Horizontal uses `jpn` + PSM 6 (TSK-011); vertical uses `jpn_vert` + PSM 5
 * (prepared for TSK-012).
 */
export function resolveOcrLanguageConfig(
  orientation: OcrOrientation = DEFAULT_OCR_ORIENTATION
): OcrLanguageConfig {
  if (orientation === "vertical") {
    return {
      language: "jpn_vert",
      psm: TESSERACT_PSM.VERTICAL,
    };
  }
  return {
    language: "jpn",
    psm: TESSERACT_PSM.HORIZONTAL,
  };
}

/**
 * Ensures OCR assets resolve strictly to local extension or relative paths and
 * never accidentally fall back to a remote HTTP(S) CDN (BR-001 / SEC-004).
 */
export function assertLocalAssetUrl(url: string, label: string): string {
  const normalized = url.trim();
  if (!normalized) {
    throw new Error(`OCR ${label} path must be a non-empty local URL`);
  }
  const isRemote =
    /^https?:\/\//i.test(normalized) || normalized.startsWith("//");
  if (isRemote) {
    throw new Error(
      `OCR ${label} must be local (remote URLs are forbidden by BR-001): ${normalized}`
    );
  }
  return normalized;
}

/**
 * Builds local extension asset URLs for Tesseract.js inside MV3 pages.
 */
export function resolveExtensionOcrAssets(
  getUrl: (path: string) => string
): OcrAssetPaths {
  const workerPath = assertLocalAssetUrl(
    getUrl(`${OCR_ASSET_DIR}/${OCR_ASSET_FILES.worker}`),
    "workerPath"
  );
  const corePath = assertLocalAssetUrl(
    getUrl(`${OCR_ASSET_DIR}/${OCR_ASSET_FILES.coreJs}`),
    "corePath"
  );
  const langPath = assertLocalAssetUrl(
    getUrl(`${OCR_ASSET_DIR}`),
    "langPath"
  );

  return {
    workerPath,
    corePath,
    langPath,
    gzip: true,
  };
}

/**
 * Validates that the OCR input is a non-empty image Blob before invoking WASM.
 */
export function validateOcrBlob(blob: unknown): asserts blob is Blob {
  if (!validateCaptureBlob(blob)) {
    throw new Error("OCR input must be a non-empty image Blob");
  }
}
