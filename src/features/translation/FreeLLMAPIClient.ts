import {
  FreeLLMAPIError,
  type FreeLLMAPIClient,
  type FreeLLMAPIConfig,
  type TranslationOptions,
  type TranslationTargetLang,
} from "./types.ts";
import {
  buildFuriganaSystemPrompt,
  buildTranslationSystemPrompt,
} from "./prompts.ts";

const DEFAULT_TIMEOUT_MS = 120_000;

function normalizeEndpoint(endpoint: string): string {
  const trimmed = endpoint.trim().replace(/\/+$/, "");
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new FreeLLMAPIError(
      "invalid-config",
      "The FreeLLMAPI endpoint is invalid."
    );
  }

  if (
    url.protocol !== "http:" ||
    (url.hostname !== "localhost" && url.hostname !== "127.0.0.1")
  ) {
    throw new FreeLLMAPIError(
      "invalid-config",
      "Only local FreeLLMAPI HTTP endpoints are allowed."
    );
  }

  return url.toString().replace(/\/+$/, "");
}

export class HttpFreeLLMAPIClient implements FreeLLMAPIClient {
  readonly name = "FreeLLMAPIClient" as const;
  private config: FreeLLMAPIConfig;

  constructor(config: FreeLLMAPIConfig) {
    this.config = { ...config };
  }

  setConfig(config: FreeLLMAPIConfig): void {
    this.config = { ...config };
  }

  async listModels(): Promise<string[]> {
    const config = this.validateConfig();
    const body = await this.requestJson(
      `${config.endpoint}/models`,
      {
        method: "GET",
        headers: this.buildHeaders(config),
      },
      config.timeoutMs
    );

    if (!body || !Array.isArray(body.data)) {
      throw new FreeLLMAPIError(
        "invalid-response",
        "The models response was invalid."
      );
    }

    return [...new Set(body.data
      .map((item: { id?: unknown }) =>
        typeof item?.id === "string" ? item.id : ""
      )
      .map((id: string) => id.trim())
      .filter(Boolean))]
      .sort((a, b) => a.localeCompare(b));
  }

  async translate(
    text: string,
    targetLang: TranslationTargetLang,
    options: TranslationOptions = {}
  ): Promise<string> {
    const normalizedText = text.trim();
    if (!normalizedText) {
      throw new FreeLLMAPIError(
        "invalid-config",
        "The text to translate is empty."
      );
    }

    const config = this.validateConfig();
    if (!config.model) {
      throw new FreeLLMAPIError(
        "missing-model",
        "No translation model is configured."
      );
    }

    return this.requestTranslation(
      `${config.endpoint}/chat/completions`,
      {
        method: "POST",
        headers: {
          ...this.buildHeaders(config),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: config.model,
          messages: [
            {
              role: "system",
              content: buildTranslationSystemPrompt(targetLang),
            },
            { role: "user", content: normalizedText },
          ],
          temperature: 0.3,
          stream: true,
        }),
      },
      config.timeoutMs,
      options
    );
  }

  async generateFurigana(
    text: string,
    options: TranslationOptions = {}
  ): Promise<string> {
    const normalizedText = text.trim();
    if (!normalizedText) {
      throw new FreeLLMAPIError(
        "invalid-config",
        "The text to annotate is empty."
      );
    }

    const config = this.validateConfig();
    if (!config.model) {
      throw new FreeLLMAPIError(
        "missing-model",
        "No translation model is configured."
      );
    }

    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      config.timeoutMs
    );
    const abortFromCaller = () => controller.abort();
    if (options.signal?.aborted) {
      controller.abort();
    } else {
      options.signal?.addEventListener("abort", abortFromCaller, {
        once: true,
      });
    }

    try {
      const body = await this.requestJson(
        `${config.endpoint}/chat/completions`,
        {
          method: "POST",
          headers: {
            ...this.buildHeaders(config),
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: config.model,
            messages: [
              {
                role: "system",
                content: buildFuriganaSystemPrompt(),
              },
              { role: "user", content: normalizedText },
            ],
            temperature: 0.2,
            stream: false,
          }),
        },
        config.timeoutMs
      );
      const furiganaText =
        body.choices?.[0]?.message?.content;
      if (typeof furiganaText !== "string" || !furiganaText.trim()) {
        throw new FreeLLMAPIError(
          "invalid-response",
          "The furigana response was empty."
        );
      }
      return furiganaText.trim();
    } catch (error) {
      if (options.signal?.aborted || controller.signal.aborted) {
        throw new FreeLLMAPIError(
          "network",
          "The furigana request was cancelled."
        );
      }
      throw error;
    } finally {
      clearTimeout(timeout);
      options.signal?.removeEventListener("abort", abortFromCaller);
    }
  }

  async testConnection(): Promise<boolean> {
    try {
      await this.listModels();
      return true;
    } catch (error) {
      if (
        error instanceof FreeLLMAPIError &&
        (error.code === "unauthorized" ||
          error.code === "network" ||
          error.code === "server" ||
          error.code === "rate-limited")
      ) {
        return false;
      }
      throw error;
    }
  }

  private validateConfig(): Required<
    Pick<FreeLLMAPIConfig, "endpoint" | "apiKey" | "model" | "timeoutMs">
  > {
    const endpoint = normalizeEndpoint(this.config.endpoint);
    if (!this.config.apiKey.trim()) {
      throw new FreeLLMAPIError(
        "missing-api-key",
        "The FreeLLMAPI key is not configured."
      );
    }
    return {
      endpoint,
      apiKey: this.config.apiKey,
      model: this.config.model.trim(),
      timeoutMs: this.config.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    };
  }

  private buildHeaders(
    config: Required<
      Pick<FreeLLMAPIConfig, "endpoint" | "apiKey" | "model" | "timeoutMs">
    >
  ): Record<string, string> {
    return {
      Accept: "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    };
  }

  private async requestJson(
    url: string,
    init: RequestInit,
    timeoutMs: number
  ): Promise<Record<string, any>> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    let response: Response;
    try {
      response = await fetch(url, { ...init, signal: controller.signal });
    } catch (error) {
      if (controller.signal.aborted) {
        throw new FreeLLMAPIError(
          "network",
          "The FreeLLMAPI request timed out."
        );
      }
      throw new FreeLLMAPIError(
        "network",
        "Could not reach FreeLLMAPI. Check the local endpoint, CORS, and extension network permissions.",
        error
      );
    } finally {
      clearTimeout(timeout);
    }

    const raw = await response.text();
    let body: unknown = null;
    try {
      body = raw ? JSON.parse(raw) : null;
    } catch {
      body = null;
    }

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new FreeLLMAPIError(
          "unauthorized",
          "The FreeLLMAPI key was rejected."
        );
      }
      if (response.status === 429) {
        throw new FreeLLMAPIError(
          "rate-limited",
          "The FreeLLMAPI rate limit was reached."
        );
      }
      if (response.status === 400) {
        throw new FreeLLMAPIError(
          "invalid-config",
          "The FreeLLMAPI request was rejected. Check the endpoint and selected model."
        );
      }
      if (response.status === 404) {
        throw new FreeLLMAPIError(
          "model-not-found",
          "The FreeLLMAPI models or translation endpoint was not found."
        );
      }
      if (response.status >= 500) {
        throw new FreeLLMAPIError(
          "server",
          "The FreeLLMAPI service returned a server error."
        );
      }
      throw new FreeLLMAPIError(
        "unknown",
        "The FreeLLMAPI request failed."
      );
    }

    if (!body || typeof body !== "object") {
      throw new FreeLLMAPIError(
        "invalid-response",
        "The FreeLLMAPI response was invalid."
      );
    }
    return body as Record<string, any>;
  }

  private async requestTranslation(
    url: string,
    init: RequestInit,
    timeoutMs: number,
    options: TranslationOptions
  ): Promise<string> {
    const controller = new AbortController();
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const resetTimeout = () => {
      if (timeout) clearTimeout(timeout);
      timeout = setTimeout(() => controller.abort(), timeoutMs);
    };
    const abortFromCaller = () => controller.abort();
    if (options.signal?.aborted) {
      controller.abort();
    } else {
      options.signal?.addEventListener("abort", abortFromCaller, {
        once: true,
      });
    }
    resetTimeout();

    try {
      const response = await fetch(url, {
        ...init,
        signal: controller.signal,
      });
      if (!response.ok) {
        await this.throwForResponse(response);
      }

      const contentType = response.headers.get("content-type") ?? "";
      if (!contentType.includes("text/event-stream")) {
        const body = await response.json() as {
          choices?: Array<{ message?: { content?: unknown } }>;
        };
        const content = body.choices?.[0]?.message?.content;
        if (typeof content !== "string" || !content.trim()) {
          throw new FreeLLMAPIError(
            "invalid-response",
            "The translation response was empty."
          );
        }
        options.onChunk?.(content);
        return content.trim();
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new FreeLLMAPIError(
          "invalid-response",
          "The translation stream was unavailable."
        );
      }

      const decoder = new TextDecoder();
      let buffer = "";
      let translatedText = "";
      let streamFinished = false;
      let streamCompleted = false;

      while (!streamFinished) {
        const { value, done } = await reader.read();
        resetTimeout();
        if (done) {
          buffer += decoder.decode();
          break;
        }

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const data = line.slice(5).trim();
          if (!data) continue;
          if (data === "[DONE]") {
            streamFinished = true;
            streamCompleted = true;
            break;
          }

          let event: {
            choices?: Array<{
              delta?: { content?: unknown };
              finish_reason?: unknown;
            }>;
          };
          try {
            event = JSON.parse(data);
          } catch {
            throw new FreeLLMAPIError(
              "invalid-response",
              "The translation stream contained invalid data."
            );
          }
          const chunk = event.choices?.[0]?.delta?.content;
          if (typeof chunk === "string" && chunk) {
            translatedText += chunk;
            options.onChunk?.(chunk);
          }
          if (event.choices?.[0]?.finish_reason != null) {
            streamCompleted = true;
          }
        }
      }

      if (buffer.startsWith("data:")) {
        const data = buffer.slice(5).trim();
        if (data === "[DONE]") {
          streamCompleted = true;
        } else if (data) {
          let event: {
            choices?: Array<{
              delta?: { content?: unknown };
              finish_reason?: unknown;
            }>;
          };
          try {
            event = JSON.parse(data);
          } catch {
            throw new FreeLLMAPIError(
              "invalid-response",
              "The translation stream contained invalid data."
            );
          }
          const chunk = event.choices?.[0]?.delta?.content;
          if (typeof chunk === "string" && chunk) {
            translatedText += chunk;
            options.onChunk?.(chunk);
          }
          if (event.choices?.[0]?.finish_reason != null) {
            streamCompleted = true;
          }
        }
      }

      await reader.cancel();
      if (!streamCompleted) {
        throw new FreeLLMAPIError(
          "invalid-response",
          "The translation stream ended before completion."
        );
      }
      if (!translatedText.trim()) {
        throw new FreeLLMAPIError(
          "invalid-response",
          "The translation stream returned no text."
        );
      }
      return translatedText.trim();
    } catch (error) {
      if (options.signal?.aborted) {
        throw new FreeLLMAPIError(
          "network",
          "The translation was cancelled."
        );
      }
      if (controller.signal.aborted) {
        throw new FreeLLMAPIError(
          "network",
          "The FreeLLMAPI request timed out."
        );
      }
      if (error instanceof FreeLLMAPIError) throw error;
      throw new FreeLLMAPIError(
        "network",
        "Could not reach FreeLLMAPI. Check the local endpoint, CORS, and extension network permissions.",
        error
      );
    } finally {
      if (timeout) clearTimeout(timeout);
      options.signal?.removeEventListener("abort", abortFromCaller);
    }
  }

  private async throwForResponse(response: Response): Promise<never> {
    await response.body?.cancel();
    if (response.status === 401 || response.status === 403) {
      throw new FreeLLMAPIError(
        "unauthorized",
        "The FreeLLMAPI key was rejected."
      );
    }
    if (response.status === 429) {
      throw new FreeLLMAPIError(
        "rate-limited",
        "The FreeLLMAPI rate limit was reached."
      );
    }
    if (response.status === 400) {
      throw new FreeLLMAPIError(
        "invalid-config",
        "The FreeLLMAPI request was rejected. Check the endpoint and selected model."
      );
    }
    if (response.status === 404) {
      throw new FreeLLMAPIError(
        "model-not-found",
        "The selected model or translation endpoint was not found."
      );
    }
    if (response.status >= 500) {
      throw new FreeLLMAPIError(
        "server",
        "The FreeLLMAPI service returned a server error."
      );
    }
    throw new FreeLLMAPIError(
      "unknown",
      "The FreeLLMAPI request failed."
    );
  }
}

export function createFreeLLMAPIClient(
  config: FreeLLMAPIConfig
): FreeLLMAPIClient {
  return new HttpFreeLLMAPIClient(config);
}
