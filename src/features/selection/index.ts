export {
  SelectionOverlay,
  type SelectionCancelReason,
  type SelectionOverlayOptions,
} from "./SelectionOverlay";

export {
  SelectionStateMachine,
  classifySelectionRect,
  validateSelectionPayload,
  type FlowEvent,
  type FlowState,
  type SelectionInvalidReason,
  type SelectionValidationResult,
  type TransitionListener,
  type TransitionResult,
} from "./stateMachine";

export {
  MIN_SELECTION_SIZE,
  buildLayoutSelectionRect,
  buildSelectionCoordinates,
  clamp,
  clampRectToBounds,
  computeHintPosition,
  formatSelectionHint,
  hasViewportChangedForDrag,
  isValidSelectionRect,
  normalizeRect,
  readViewportMetrics,
  roundTo,
  toVisualViewportPoint,
  type HintPosition,
  type WindowLike,
} from "./geometry";
