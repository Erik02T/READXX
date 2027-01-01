import { OcrError, type OcrErrorCode } from "./types.ts";

const JAPANESE_CHAR = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\u3005\u3007\uff66-\uff9f]/;
const ASCII_WORD_CHAR = /[A-Za-z0-9]/;

export function normalizeOcrText(text: string): string {
  if (typeof text !== "string") return "";

  const normalized = text
    .normalize("NFC")
    .replace(/^\uFEFF/, "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200D\uFEFF]/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n[ \t]+/g, "\n");

  const lines = normalized
    .split("\n")
    .map((line) => normalizeOcrLine(line))
    .filter((line) => line.length > 0);

  return lines
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function normalizeOcrLine(line: string): string {
  let result = line
    .replace(/[ \t]{2,}/g, " ")
    .trim();

  result = result.replace(/ ([^A-Za-z0-9]) /g, "$1 ");
  result = result.replace(/ ([A-Za-z0-9])/g, " $1");
  result = result.replace(/ ([\u3000-\u303f\uff66-\uff9f]) /g, "$1");

  return Array.from(result).reduce((output, char, index, chars) => {
    if (char !== " ") return output + char;

    const previous = chars[index - 1] ?? "";
    const next = chars[index + 1] ?? "";
    if (JAPANESE_CHAR.test(previous) && JAPANESE_CHAR.test(next)) {
      return output;
    }
    if (
      JAPANESE_CHAR.test(previous) &&
      next &&
      !ASCII_WORD_CHAR.test(next)
    ) {
      return output;
    }
    if (
      JAPANESE_CHAR.test(next) &&
      previous &&
      !ASCII_WORD_CHAR.test(previous)
    ) {
      return output;
    }
    return output + char;
  }, "").replace(/ +([、。，．！？])/g, "$1").trim();
}

export function createOcrError(
  code: OcrErrorCode,
  detail?: unknown
): OcrError {
  const publicMessages: Record<OcrErrorCode, string> = {
    "invalid-image": "The captured image is invalid or empty.",
    busy: "OCR engine is busy. Wait for it to finish.",
    terminated: "OCR was stopped before it completed.",
    "initialization-failed": "OCR could not initialize the local model.",
    "recognition-failed": "OCR recognition failed. Try again with a clearer crop.",
    "no-text": "No readable Japanese text was detected.",
    "worker-failed": "The OCR worker stopped unexpectedly.",
    unknown: "OCR failed unexpectedly.",
  };
  return new OcrError(code, publicMessages[code], detail);
}

export function getOcrErrorPublicMessage(error: unknown): string {
  if (error instanceof OcrError) return error.publicMessage;
  if (error instanceof Error && error.message) {
    const knownPatterns: Array<[RegExp, OcrErrorCode]> = [
      [/invalid|empty|blob/i, "invalid-image"],
      [/busy/i, "busy"],
      [/terminated/i, "terminated"],
      [/decode|recogniz|wasm/i, "recognition-failed"],
      [/worker|postmessage|load failed/i, "worker-failed"],
      [/initialize|traineddata|model/i, "initialization-failed"],
    ];
    const match = knownPatterns.find(([pattern]) => pattern.test(error.message));
    return match ? createOcrError(match[1], error).publicMessage : error.message;
  }
  return createOcrError("unknown").publicMessage;
}
