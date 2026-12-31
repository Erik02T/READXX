import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  clampFloatingPosition,
  validateResultsPayload,
  type ResultsPayload,
} from "../../src/features/results/ResultsOverlay.ts";

describe("ResultsOverlay payload (TSK-022)", () => {
  it("accepts loading, streaming, complete, and error payloads", () => {
    const statuses: ResultsPayload["status"][] = [
      "loading",
      "streaming",
      "complete",
      "error",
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
});
