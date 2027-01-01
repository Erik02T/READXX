export {
  assertLocalAssetUrl,
  DEFAULT_OCR_DPI,
  DEFAULT_OCR_ORIENTATION,
  OCR_ASSET_DIR,
  OCR_ASSET_FILES,
  resolveExtensionOcrAssets,
  resolveOcrLanguageConfig,
  TESSERACT_OEM_LSTM_ONLY,
  TESSERACT_PSM,
  validateOcrBlob,
} from "./config.ts";
export {
  computeOtsuThreshold,
  computePreprocessScale,
  DEFAULT_PREPROCESS_OPTIONS,
  inferOcrOrientation,
  preprocessGrayscalePixels,
  preprocessOcrBlob,
  type OcrPreprocessMode,
  type OcrPreprocessOptions,
  type PixelBuffer,
  type PreprocessBlobResult,
  type PreprocessedPixelResult,
} from "./preprocess.ts";
export {
  createTesseractOcrEngine,
  TesseractOcrEngine,
  type TesseractCreateWorkerFn,
  type TesseractCreateWorkerOptions,
  type TesseractOcrEngineOptions,
  type TesseractWorkerLike,
} from "./TesseractOcrEngine.ts";
export {
  createDefaultOcrEngine,
  WebWorkerOcrEngine,
  type OcrWorkerLike,
} from "./OcrWorkerEngine.ts";
export type {
  OcrAssetPaths,
  OcrEngine,
  OcrErrorCode,
  OcrInitializeOptions,
  OcrLanguage,
  OcrLanguageConfig,
  OcrOrientation,
  OcrProgress,
  OcrRecognizeOptions,
  OcrResult,
  OcrStats,
  OcrStatus,
} from "./types.ts";
export {
  OcrError,
} from "./types.ts";
export {
  createOcrError,
  getOcrErrorPublicMessage,
  normalizeOcrText,
} from "./normalize.ts";
