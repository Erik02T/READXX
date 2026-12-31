/**
 * Content script — wires runtime START_SELECTION / CANCEL_SELECTION messages
 * to SelectionOverlay (CMPN-02) guarded by SelectionStateMachine (SRS §4.1).
 * Injected as a declared content script in ISOLATED world (DEC-04 / ADR-003).
 * Logs only non-sensitive state/coordinate metadata (AC-03, AC-16, SEC-005).
 */

import {
  SelectionOverlay,
  SelectionStateMachine,
  type SelectionCancelReason,
} from "../features/selection";
import type {
  CancelSelectionResponse,
  CaptureRegionResponse,
  StartSelectionResponse,
} from "../shared/messages";
import type { FlowStatusRecord } from "../shared/types";
import {
  ResultsOverlay,
  validateResultsPayload,
} from "../features/results";

let activeCaptureId = 0;
const resultsOverlay = new ResultsOverlay();

function persistFlowState(record: FlowStatusRecord): void {
  try {
    chrome.storage?.local?.set({ lastFlowState: record })?.catch?.(() => {
      // Ignore storage errors if extension context was invalidated.
    });
  } catch {
    // Ignore synchronous storage errors if extension context was invalidated.
  }
}

function isRejectionReason(reason: SelectionCancelReason): boolean {
  return (
    reason === "empty" ||
    reason === "too_small" ||
    reason === "invalid_selection"
  );
}

const stateMachine = new SelectionStateMachine({
  onTransition: (transition) => {
    console.info("[MangaTranslator] state transition", {
      from: transition.from,
      ...(transition.through ? { through: transition.through } : {}),
      to: transition.to,
      ...(transition.reason ? { reason: transition.reason } : {}),
    });
  },
});

const overlay = new SelectionOverlay({
  onConfirm: async (coords) => {
    const transition = stateMachine.send({ type: "CONFIRM_SELECTION", coords });
    if (!transition.changed || transition.to !== "CAPTURING") {
      if (transition.reason) {
        console.info("[MangaTranslator] selection rejected", {
          reason: transition.reason,
          state: stateMachine.getState(),
        });
        persistFlowState({
          state: "IDLE",
          outcome: "rejected",
          reason: transition.reason,
          updatedAt: Date.now(),
        });
      }
      return;
    }

    const captureId = ++activeCaptureId;

    console.info("[MangaTranslator] selection confirmed", {
      rect: coords.rect,
      viewport: coords.viewport,
      devicePixelRatio: coords.devicePixelRatio,
      visualScale: coords.visualScale,
    });

    try {
      const result = (await chrome.runtime.sendMessage({
        type: "CAPTURE_REGION",
        payload: coords,
      })) as CaptureRegionResponse | undefined;

      if (captureId !== activeCaptureId) {
        console.info("[MangaTranslator] ignoring stale capture result", {
          state: stateMachine.getState(),
        });
        return;
      }

      console.info("[MangaTranslator] capture result", result);

      if (result?.ok) {
        stateMachine.send({ type: "CAPTURE_SUCCESS" });
      } else {
        const error = result?.error ?? "capture failed";
        stateMachine.send({ type: "CAPTURE_ERROR", error });
        persistFlowState({
          state: "IDLE",
          outcome: result?.rejected ? "rejected" : "error",
          reason: error,
          updatedAt: Date.now(),
        });
      }
    } catch (err) {
      if (captureId !== activeCaptureId) return;
      const error = err instanceof Error ? err.message : String(err);
      console.error("[MangaTranslator] CAPTURE_REGION failed", { error });
      stateMachine.send({ type: "CAPTURE_ERROR", error });
      persistFlowState({
        state: "IDLE",
        outcome: "error",
        reason: error,
        updatedAt: Date.now(),
      });
    }
  },
  onCancel: (reason) => {
    stateMachine.send({ type: "CANCEL", reason });
    console.info("[MangaTranslator] selection cancelled", {
      reason,
      state: stateMachine.getState(),
    });
    persistFlowState({
      state: "IDLE",
      outcome: isRejectionReason(reason) ? "rejected" : "cancelled",
      reason,
      updatedAt: Date.now(),
    });
  },
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "START_SELECTION") {
    const current = stateMachine.getState();
    if (current === "CAPTURING") {
      const response: StartSelectionResponse = { ok: false, status: "busy" };
      sendResponse(response);
      return false;
    }
    if (current === "SELECTING" || overlay.isSelecting()) {
      const response: StartSelectionResponse = {
        ok: true,
        status: "already_selecting",
      };
      sendResponse(response);
      return false;
    }

    stateMachine.send({ type: "START_SELECTION" });
    const started = overlay.startSelection();
    if (!started) {
      stateMachine.reset();
    }
    const response: StartSelectionResponse = {
      ok: true,
      status: started ? "selecting" : "already_selecting",
    };
    sendResponse(response);
    return false;
  }

  if (message?.type === "CANCEL_SELECTION") {
    const wasBusy = stateMachine.isBusy() || overlay.isSelecting();
    if (wasBusy) {
      activeCaptureId += 1;
      const cancelledByOverlay = overlay.cancelSelection("manual");
      if (!cancelledByOverlay) {
        stateMachine.send({ type: "CANCEL", reason: "manual" });
        persistFlowState({
          state: "IDLE",
          outcome: "cancelled",
          reason: "manual",
          updatedAt: Date.now(),
        });
      }
    }
    const response: CancelSelectionResponse = {
      ok: true,
      state: "IDLE",
      cancelled: wasBusy,
    };
    sendResponse(response);
    return false;
  }

  if (message?.type === "SHOW_RESULTS") {
    if (!validateResultsPayload(message.payload)) {
      sendResponse({ ok: false, error: "invalid-results-payload" });
      return false;
    }
    resultsOverlay.show(message.payload);
    sendResponse({ ok: true });
    return false;
  }

  return false;
});
