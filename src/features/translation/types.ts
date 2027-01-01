import type { TranslationTargetLang } from "../../shared/translationLanguages.ts";

export type { TranslationTargetLang } from "../../shared/translationLanguages.ts";

export interface FreeLLMAPIConfig {
  endpoint: string;
  apiKey: string;
  model: string;
  timeoutMs?: number;
}

export type FreeLLMAPIErrorCode =
  | "invalid-config"
  | "missing-api-key"
  | "missing-model"
  | "model-not-found"
  | "network"
  | "unauthorized"
  | "rate-limited"
  | "server"
  | "invalid-response"
  | "unknown";

export class FreeLLMAPIError extends Error {
  readonly code: FreeLLMAPIErrorCode;
  readonly publicMessage: string;

  constructor(
    code: FreeLLMAPIErrorCode,
    publicMessage: string,
    cause?: unknown
  ) {
    super(
      cause instanceof Error && cause.message
        ? cause.message
        : publicMessage
    );
    this.name = "FreeLLMAPIError";
    this.code = code;
    this.publicMessage = publicMessage;
  }
}

export interface FreeLLMAPIClient {
  readonly name: "FreeLLMAPIClient";
  setConfig(config: FreeLLMAPIConfig): void;
  listModels(): Promise<string[]>;
  generateFurigana(text: string, options?: TranslationOptions): Promise<string>;
  translate(
    text: string,
    targetLang: TranslationTargetLang,
    options?: TranslationOptions
  ): Promise<string>;
  testConnection(): Promise<boolean>;
}

export interface TranslationOptions {
  onChunk?: (chunk: string) => void;
  signal?: AbortSignal;
}
