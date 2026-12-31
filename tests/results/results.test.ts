import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  clampFloatingPosition,
  validateResultsPayload,
  type ResultsPayload,
} from "../../src/features/results/ResultsOverlay.ts";
import { copyTextToClipboard } from "../../src/shared/clipboard.ts";
import { isTranslationStreamEvent } from "../../src/shared/messages.ts";

describe("ResultsOverlay payload (TSK-022/023)", () => {
  it("accepts loading, streaming, complete, and error payloads", () => {
    const statuses: ResultsPayload["status"][] = [
      "loading",
      "streaming",
      "complete",
      "error",
      "edited",
    ];

    for (const status of statuses) {
      assert.equal(
        validateResultsPayload({
          originalText: "日本語",
          translatedText: status === "error" ? "" : "Texto",
          targetLang: "pt-BR",
          status,
          ...(status === "error" ? { error: "Falha pública" } : {}),
        }),
        true
      );
    }
  });

  it("rejects malformed and unsafe payload shapes", () => {
    const cases: unknown[] = [
      null,
      {},
      { originalText: 123, translatedText: "", targetLang: "pt-BR", status: "complete" },
      { originalText: "JP", translatedText: "", targetLang: "", status: "unknown" },
      { originalText: "JP", translatedText: "", targetLang: "pt-BR", status: "error", error: 123 },
    ];

    for (const payload of cases) {
      assert.equal(validateResultsPayload(payload), false);
    }
  });

  it("clamps the floating panel inside the visible viewport", () => {
    assert.deepEqual(clampFloatingPosition(-100, -50, 390, 300, 800, 600), {
      left: 8,
      top: 8,
    });
    assert.deepEqual(clampFloatingPosition(900, 700, 390, 300, 800, 600), {
      left: 402,
      top: 292,
    });
  });

  it("copies text through the Clipboard API", async () => {
    let copied = "";
    const result = await copyTextToClipboard("Texto original", {
      writeText: async (text) => {
        copied = text;
      },
    });

    assert.equal(result, true);
    assert.equal(copied, "Texto original");
  });

  it("uses the fallback and rejects empty text", async () => {
    let fallbackText = "";
    const result = await copyTextToClipboard("Texto traduzido", undefined, () => {
      fallbackText = "Texto traduzido";
      return true;
    });
    assert.equal(result, true);
    assert.equal(fallbackText, "Texto traduzido");
    assert.equal(await copyTextToClipboard("", undefined, () => true), false);
  });

  it("validates translation stream events relayed from the content script", () => {
    assert.equal(
      isTranslationStreamEvent({
        type: "TRANSLATION_CHUNK",
        text: "translated chunk",
      }),
      true
    );
    assert.equal(
      isTranslationStreamEvent({
        type: "TRANSLATION_ERROR",
        error: "Public error",
        code: "request-failed",
      }),
      true
    );
    assert.equal(
      isTranslationStreamEvent({
        type: "TRANSLATION_CHUNK",
        text: 42,
      }),
      false
    );
  });
});
