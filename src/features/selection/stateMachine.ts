import type {
  Rect,
  SelectionCoordinates,
  ViewportSize,
} from "../../shared/types.ts";
import { MIN_SELECTION_SIZE, isValidSelectionRect } from "./geometry.ts";

/**
 * Subset of the SRS §4.1 domain state machine active in E02 (Selection & Capture).
 * Matches the string values of AppState in src/shared/types.ts.
 */
export type FlowState =
  | "IDLE"
  | "SELECTING"
  | "CAPTURING"
  | "ERROR"
  | "CANCELLED";

export type SelectionCancelReason =
  | "escape"
  | "contextmenu"
  | "blur"
  | "viewport_change"
  | "visibilitychange"
  | "pagehide"
  | "too_small"
  | "empty"
  | "invalid_selection"
  | "manual";

export type SelectionInvalidReason = "empty" | "too_small" | "invalid_selection";

export type SelectionValidationResult =
  | { valid: true; rect: Rect; viewport: ViewportSize }
  | { valid: false; reason: SelectionInvalidReason; message: string };

export type FlowEvent =
  | { type: "START_SELECTION" }
  | { type: "CONFIRM_SELECTION"; coords: unknown }
  | { type: "CANCEL"; reason: SelectionCancelReason }
  | { type: "CAPTURE_SUCCESS" }
  | { type: "CAPTURE_ERROR"; error: string }
  | { type: "RESET" };

export interface TransitionResult {
  changed: boolean;
  from: FlowState;
  /** Transient state traversed before auto-settling back to IDLE (e.g. CANCELLED or ERROR). */
  through?: FlowState;
  to: FlowState;
  reason?: SelectionCancelReason;
  error?: string;
}

export type TransitionListener = (transition: TransitionResult) => void;

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/**
 * Classifies a rectangle into valid vs. empty / too_small / invalid_selection.
 */
export function classifySelectionRect(
  rect: unknown,
  minSize: number = MIN_SELECTION_SIZE
): SelectionValidationResult & { viewport?: ViewportSize } {
  if (!rect || typeof rect !== "object") {
    return {
      valid: false,
      reason: "invalid_selection",
      message: "selection rejected: invalid selection coordinates",
    };
  }

  const candidate = rect as Partial<Rect>;
  if (
    !isFiniteNumber(candidate.x) ||
    !isFiniteNumber(candidate.y) ||
    !isFiniteNumber(candidate.width) ||
    !isFiniteNumber(candidate.height) ||
    candidate.width < 0 ||
    candidate.height < 0
  ) {
    return {
      valid: false,
      reason: "invalid_selection",
      message: "selection rejected: invalid selection coordinates",
    };
  }

  if (candidate.width === 0 || candidate.height === 0) {
    return {
      valid: false,
      reason: "empty",
      message: "selection rejected: empty selection",
    };
  }

  const normalized: Rect = {
    x: candidate.x,
    y: candidate.y,
    width: candidate.width,
    height: candidate.height,
  };

  if (!isValidSelectionRect(normalized, minSize)) {
    return {
      valid: false,
      reason: "too_small",
      message: `selection rejected: selection smaller than ${minSize}x${minSize}px`,
    };
  }

  return {
    valid: true,
    rect: normalized,
    viewport: { width: 0, height: 0 },
  };
}

/**
 * Validates a full selection / CAPTURE_REGION payload before entering CAPTURING
 * or invoking chrome.tabs.captureVisibleTab.
 */
export function validateSelectionPayload(
  payload: unknown,
  minSize: number = MIN_SELECTION_SIZE
): SelectionValidationResult {
  if (!payload || typeof payload !== "object") {
    return {
      valid: false,
      reason: "invalid_selection",
      message: "selection rejected: missing selection payload",
    };
  }

  const candidate = payload as {
    rect?: unknown;
    viewport?: unknown;
  };

  const rectCheck = classifySelectionRect(candidate.rect, minSize);
  if (!rectCheck.valid) {
    return rectCheck;
  }

  if (!candidate.viewport || typeof candidate.viewport !== "object") {
    return {
      valid: false,
      reason: "invalid_selection",
      message: "selection rejected: missing viewport dimensions",
    };
  }

  const vp = candidate.viewport as Partial<ViewportSize>;
  if (
    !isFiniteNumber(vp.width) ||
    !isFiniteNumber(vp.height) ||
    vp.width <= 0 ||
    vp.height <= 0
  ) {
    return {
      valid: false,
      reason: "invalid_selection",
      message: "selection rejected: invalid viewport dimensions",
    };
  }

  return {
    valid: true,
    rect: rectCheck.rect,
    viewport: {
      width: vp.width,
      height: vp.height,
    },
  };
}

/**
 * Guarded state machine for E02 (SRS §4.1).
 *
 * Guarantees:
 * - Only IDLE accepts START_SELECTION (prevents double overlays / overlapping captures).
 * - CONFIRM_SELECTION is guarded by payload validation; empty/invalid/tiny selections
 *   transition through CANCELLED and settle immediately in IDLE.
 * - CANCEL from SELECTING or CAPTURING transitions through CANCELLED and settles in IDLE.
 * - CAPTURE_ERROR transitions through ERROR and settles in IDLE so the UI is never stuck.
 * - CANCELLED and ERROR never persist as orphaned terminal states.
 */
export class SelectionStateMachine {
  private state: FlowState = "IDLE";
  private readonly minSize: number;
  private readonly onTransition?: TransitionListener;

  constructor(options?: { minSize?: number; onTransition?: TransitionListener }) {
    this.minSize = options?.minSize ?? MIN_SELECTION_SIZE;
    this.onTransition = options?.onTransition;
  }

  public getState(): FlowState {
    return this.state;
  }

  public isBusy(): boolean {
    return this.state !== "IDLE";
  }

  public reset(): TransitionResult {
    return this.send({ type: "RESET" });
  }

  public send(event: FlowEvent): TransitionResult {
    const from = this.state;

    switch (event.type) {
      case "START_SELECTION": {
        if (from !== "IDLE") {
          return { changed: false, from, to: from };
        }
        return this.commit({ changed: true, from, to: "SELECTING" });
      }

      case "CONFIRM_SELECTION": {
        if (from !== "SELECTING") {
          return { changed: false, from, to: from };
        }
        const validation = validateSelectionPayload(
          event.coords as SelectionCoordinates,
          this.minSize
        );
        if (!validation.valid) {
          return this.commit({
            changed: true,
            from,
            through: "CANCELLED",
            to: "IDLE",
            reason: validation.reason,
          });
        }
        return this.commit({ changed: true, from, to: "CAPTURING" });
      }

      case "CANCEL": {
        if (from === "IDLE") {
          return { changed: false, from, to: from };
        }
        return this.commit({
          changed: true,
          from,
          through: "CANCELLED",
          to: "IDLE",
          reason: event.reason,
        });
      }

      case "CAPTURE_SUCCESS": {
        if (from !== "CAPTURING") {
          return { changed: false, from, to: from };
        }
        return this.commit({ changed: true, from, to: "IDLE" });
      }

      case "CAPTURE_ERROR": {
        if (from !== "CAPTURING") {
          return { changed: false, from, to: from };
        }
        return this.commit({
          changed: true,
          from,
          through: "ERROR",
          to: "IDLE",
          error: event.error,
        });
      }

      case "RESET": {
        if (from === "IDLE") {
          return { changed: false, from, to: from };
        }
        return this.commit({ changed: true, from, to: "IDLE" });
      }
    }
  }

  private commit(result: TransitionResult): TransitionResult {
    this.state = result.to;
    this.onTransition?.(result);
    return result;
  }
}
