import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";

import {
  SelectionStateMachine,
  classifySelectionRect,
  validateSelectionPayload,
  type SelectionCancelReason,
  type TransitionResult,
} from "../../src/features/selection/stateMachine.ts";
import { SelectionOverlay } from "../../src/features/selection/SelectionOverlay.ts";

const VALID_COORDS = {
  rect: { x: 20, y: 30, width: 120, height: 80 },
  viewport: { width: 1280, height: 720 },
  devicePixelRatio: 1,
  visualScale: 1,
};

describe("selection validation (TSK-010)", () => {
  it("accepts a valid selection payload", () => {
    const result = validateSelectionPayload(VALID_COORDS);
    assert.deepEqual(result, {
      valid: true,
      rect: { x: 20, y: 30, width: 120, height: 80 },
      viewport: { width: 1280, height: 720 },
    });
  });

  it("classifies zero-width or zero-height rectangles as empty", () => {
    assert.equal(
      classifySelectionRect({ x: 10, y: 10, width: 0, height: 0 }).valid,
      false
    );
    const emptyA = validateSelectionPayload({
      ...VALID_COORDS,
      rect: { x: 10, y: 10, width: 0, height: 50 },
    });
    assert.equal(emptyA.valid, false);
    if (!emptyA.valid) assert.equal(emptyA.reason, "empty");

    const emptyB = validateSelectionPayload({
      ...VALID_COORDS,
      rect: { x: 10, y: 10, width: 50, height: 0 },
    });
    assert.equal(emptyB.valid, false);
    if (!emptyB.valid) assert.equal(emptyB.reason, "empty");
  });

  it("classifies sub-threshold rectangles as too_small", () => {
    const tiny = validateSelectionPayload({
      ...VALID_COORDS,
      rect: { x: 10, y: 10, width: 3, height: 10 },
    });
    assert.equal(tiny.valid, false);
    if (!tiny.valid) assert.equal(tiny.reason, "too_small");
  });

  it("classifies malformed, non-finite, negative, or missing payloads as invalid_selection", () => {
    const cases: unknown[] = [
      null,
      undefined,
      "bad",
      {},
      { rect: null, viewport: { width: 100, height: 100 } },
      { rect: { x: NaN, y: 0, width: 20, height: 20 }, viewport: { width: 100, height: 100 } },
      { rect: { x: 0, y: 0, width: -10, height: 20 }, viewport: { width: 100, height: 100 } },
      { rect: { x: 0, y: 0, width: 20, height: 20 }, viewport: null },
      { rect: { x: 0, y: 0, width: 20, height: 20 }, viewport: { width: 0, height: 100 } },
      { rect: { x: 0, y: 0, width: 20, height: 20 }, viewport: { width: 100, height: Infinity } },
    ];

    for (const payload of cases) {
      const result = validateSelectionPayload(payload);
      assert.equal(result.valid, false);
      if (!result.valid) assert.equal(result.reason, "invalid_selection");
    }
  });
});

describe("SelectionStateMachine (SRS §4.1 / AC-16)", () => {
  it("completes the happy path IDLE -> SELECTING -> CAPTURING -> IDLE", () => {
    const log: TransitionResult[] = [];
    const sm = new SelectionStateMachine({ onTransition: (t) => log.push(t) });

    assert.equal(sm.getState(), "IDLE");
    assert.equal(sm.send({ type: "START_SELECTION" }).to, "SELECTING");
    assert.equal(sm.send({ type: "CONFIRM_SELECTION", coords: VALID_COORDS }).to, "CAPTURING");
    assert.equal(sm.send({ type: "CAPTURE_SUCCESS" }).to, "IDLE");
    assert.equal(sm.isBusy(), false);
    assert.equal(log.length, 3);
  });

  it("rejects duplicate START_SELECTION while SELECTING or CAPTURING", () => {
    const sm = new SelectionStateMachine();
    sm.send({ type: "START_SELECTION" });
    const dupSelecting = sm.send({ type: "START_SELECTION" });
    assert.equal(dupSelecting.changed, false);
    assert.equal(sm.getState(), "SELECTING");

    sm.send({ type: "CONFIRM_SELECTION", coords: VALID_COORDS });
    const dupCapturing = sm.send({ type: "START_SELECTION" });
    assert.equal(dupCapturing.changed, false);
    assert.equal(sm.getState(), "CAPTURING");
  });

  it("routes empty, too_small, and invalid confirmations through CANCELLED back to IDLE", () => {
    const cases: Array<{ coords: unknown; expectedReason: SelectionCancelReason }> = [
      {
        coords: { ...VALID_COORDS, rect: { x: 10, y: 10, width: 0, height: 0 } },
        expectedReason: "empty",
      },
      {
        coords: { ...VALID_COORDS, rect: { x: 10, y: 10, width: 2, height: 20 } },
        expectedReason: "too_small",
      },
      {
        coords: { ...VALID_COORDS, viewport: { width: 0, height: 0 } },
        expectedReason: "invalid_selection",
      },
    ];

    for (const c of cases) {
      const sm = new SelectionStateMachine();
      sm.send({ type: "START_SELECTION" });
      const res = sm.send({ type: "CONFIRM_SELECTION", coords: c.coords });
      assert.equal(res.changed, true);
      assert.equal(res.from, "SELECTING");
      assert.equal(res.through, "CANCELLED");
      assert.equal(res.to, "IDLE");
      assert.equal(res.reason, c.expectedReason);
      assert.equal(sm.getState(), "IDLE");
      assert.equal(sm.isBusy(), false);
    }
  });

  it("cancels cleanly from SELECTING and CAPTURING for every reason without orphan state", () => {
    const reasons: SelectionCancelReason[] = [
      "escape",
      "contextmenu",
      "blur",
      "viewport_change",
      "visibilitychange",
      "pagehide",
      "manual",
    ];

    for (const reason of reasons) {
      const sm = new SelectionStateMachine();
      sm.send({ type: "START_SELECTION" });
      const res = sm.send({ type: "CANCEL", reason });
      assert.deepEqual(res, {
        changed: true,
        from: "SELECTING",
        through: "CANCELLED",
        to: "IDLE",
        reason,
      });
      assert.equal(sm.getState(), "IDLE");
    }

    const smCap = new SelectionStateMachine();
    smCap.send({ type: "START_SELECTION" });
    smCap.send({ type: "CONFIRM_SELECTION", coords: VALID_COORDS });
    const resCap = smCap.send({ type: "CANCEL", reason: "manual" });
    assert.deepEqual(resCap, {
      changed: true,
      from: "CAPTURING",
      through: "CANCELLED",
      to: "IDLE",
      reason: "manual",
    });
    assert.equal(smCap.getState(), "IDLE");
  });

  it("treats CANCEL in IDLE as a no-op and recovers cleanly from CAPTURE_ERROR", () => {
    const sm = new SelectionStateMachine();
    const idleCancel = sm.send({ type: "CANCEL", reason: "escape" });
    assert.equal(idleCancel.changed, false);
    assert.equal(sm.getState(), "IDLE");

    sm.send({ type: "START_SELECTION" });
    sm.send({ type: "CONFIRM_SELECTION", coords: VALID_COORDS });
    const errRes = sm.send({ type: "CAPTURE_ERROR", error: "tab closed" });
    assert.deepEqual(errRes, {
      changed: true,
      from: "CAPTURING",
      through: "ERROR",
      to: "IDLE",
      error: "tab closed",
    });
    assert.equal(sm.getState(), "IDLE");

    // Next cycle starts cleanly with no orphaned state.
    assert.equal(sm.send({ type: "START_SELECTION" }).to, "SELECTING");
  });
});

type ListenerFn = (event: unknown) => void;

class StubEventTarget {
  private listeners = new Map<string, Set<ListenerFn>>();

  addEventListener(type: string, fn: ListenerFn): void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(fn);
  }

  removeEventListener(type: string, fn: ListenerFn): void {
    this.listeners.get(type)?.delete(fn);
  }

  dispatch(type: string, event: unknown = {}): void {
    for (const fn of [...(this.listeners.get(type) ?? [])]) {
      fn(event);
    }
  }

  totalListenerCount(): number {
    let total = 0;
    for (const set of this.listeners.values()) total += set.size;
    return total;
  }
}

class StubElement extends StubEventTarget {
  id = "";
  style: Record<string, string> = {};
  textContent = "";
  removed = false;
  classList = {
    add: () => {},
    remove: () => {},
  };
  shadow: {
    innerHTML: string;
    querySelector: (selector: string) => StubElement;
  };
  private children = new Map<string, StubElement>();
  private onRemove?: (el: StubElement) => void;

  constructor(onRemove?: (el: StubElement) => void) {
    super();
    this.onRemove = onRemove;
    this.shadow = {
      innerHTML: "",
      querySelector: (selector: string) => {
        let child = this.children.get(selector);
        if (!child) {
          child = new StubElement();
          this.children.set(selector, child);
        }
        return child;
      },
    };
  }

  attachShadow(): typeof this.shadow {
    return this.shadow;
  }

  remove(): void {
    this.removed = true;
    this.onRemove?.(this);
  }

  getChild(selector: string): StubElement | undefined {
    return this.children.get(selector);
  }
}

const origWindow = (globalThis as { window?: unknown }).window;
const origDocument = (globalThis as { document?: unknown }).document;
const origRAF = (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame;

afterEach(() => {
  if (origWindow === undefined) delete (globalThis as { window?: unknown }).window;
  else (globalThis as { window?: unknown }).window = origWindow;
  if (origDocument === undefined) delete (globalThis as { document?: unknown }).document;
  else (globalThis as { document?: unknown }).document = origDocument;
  if (origRAF === undefined) delete (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame;
  else (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame = origRAF;
});

function installDomStub() {
  const win = Object.assign(new StubEventTarget(), {
    innerWidth: 1280,
    innerHeight: 720,
    devicePixelRatio: 1,
    visualViewport: Object.assign(new StubEventTarget(), {
      width: 1280,
      height: 720,
      offsetLeft: 0,
      offsetTop: 0,
      scale: 1,
    }),
  });

  const nodesById = new Map<string, StubElement>();
  const doc = Object.assign(new StubEventTarget(), {
    hidden: false,
    documentElement: {
      appendChild: (el: StubElement) => {
        if (el.id) nodesById.set(el.id, el);
      },
    },
    createElement: () =>
      new StubElement((el) => {
        if (el.id) nodesById.delete(el.id);
      }),
    getElementById: (id: string) => nodesById.get(id) ?? null,
  });

  const rafQueue: Array<() => void> = [];
  const raf = (cb: () => void) => {
    rafQueue.push(cb);
    return rafQueue.length;
  };
  const flushRaf = async () => {
    while (rafQueue.length > 0) {
      const next = rafQueue.shift()!;
      next();
      await Promise.resolve();
    }
  };

  (globalThis as { window?: unknown }).window = win;
  (globalThis as { document?: unknown }).document = doc;
  (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame = raf;

  return { win, doc, nodesById, flushRaf };
}

function fakeMouseEvent(button: number, clientX: number, clientY: number) {
  return {
    button,
    clientX,
    clientY,
    preventDefault: () => {},
    stopPropagation: () => {},
  };
}

describe("SelectionOverlay cancellation & cleanup (AC-16)", () => {
  it("removes DOM host and listeners on escape, visibilitychange, and pagehide", () => {
    const { win, doc, nodesById } = installDomStub();
    const cancelled: SelectionCancelReason[] = [];
    const overlay = new SelectionOverlay({
      onConfirm: () => {},
      onCancel: (reason) => cancelled.push(reason),
    });

    // Escape
    assert.equal(overlay.startSelection(), true);
    assert.equal(nodesById.size, 1);
    win.dispatch("keydown", { key: "Escape", preventDefault: () => {}, stopPropagation: () => {} });
    assert.equal(overlay.isSelecting(), false);
    assert.equal(nodesById.size, 0);
    assert.equal(win.totalListenerCount(), 0);
    assert.equal(doc.totalListenerCount(), 0);

    // visibilitychange when hidden
    assert.equal(overlay.startSelection(), true);
    doc.hidden = true;
    doc.dispatch("visibilitychange");
    assert.equal(overlay.isSelecting(), false);
    assert.equal(nodesById.size, 0);
    assert.equal(doc.totalListenerCount(), 0);

    // pagehide
    doc.hidden = false;
    assert.equal(overlay.startSelection(), true);
    win.dispatch("pagehide");
    assert.equal(overlay.isSelecting(), false);
    assert.equal(nodesById.size, 0);
    assert.equal(win.totalListenerCount(), 0);

    assert.deepEqual(cancelled, ["escape", "visibilitychange", "pagehide"]);
  });

  it("rejects empty click (0x0) and tiny drag (<4px) without calling onConfirm", async () => {
    const { win, nodesById, flushRaf } = installDomStub();
    let confirmed = 0;
    const cancelled: SelectionCancelReason[] = [];
    const overlay = new SelectionOverlay({
      onConfirm: () => {
        confirmed += 1;
      },
      onCancel: (reason) => cancelled.push(reason),
    });

    // Empty click
    overlay.startSelection();
    const hostA = nodesById.get("manga-translator-overlay-host")!;
    hostA.getChild(".root")!.dispatch("mousedown", fakeMouseEvent(0, 100, 100));
    win.dispatch("mouseup", fakeMouseEvent(0, 100, 100));
    await flushRaf();
    assert.equal(overlay.isSelecting(), false);
    assert.equal(nodesById.size, 0);

    // Tiny drag (2x10)
    overlay.startSelection();
    const hostB = nodesById.get("manga-translator-overlay-host")!;
    hostB.getChild(".root")!.dispatch("mousedown", fakeMouseEvent(0, 100, 100));
    win.dispatch("mouseup", fakeMouseEvent(0, 102, 110));
    await flushRaf();
    assert.equal(overlay.isSelecting(), false);
    assert.equal(nodesById.size, 0);

    assert.equal(confirmed, 0);
    assert.deepEqual(cancelled, ["empty", "too_small"]);
  });

  it("aborts pending onConfirm if cancelled or restarted during waitForPaint", async () => {
    const { win, nodesById, flushRaf } = installDomStub();
    let confirmed = 0;
    const overlay = new SelectionOverlay({
      onConfirm: () => {
        confirmed += 1;
      },
    });

    overlay.startSelection();
    const host = nodesById.get("manga-translator-overlay-host")!;
    host.getChild(".root")!.dispatch("mousedown", fakeMouseEvent(0, 10, 10));
    win.dispatch("mouseup", fakeMouseEvent(0, 110, 90));

    // User immediately starts a new selection before the 2 rAF frames complete.
    overlay.startSelection();
    overlay.cancelSelection("manual");
    await flushRaf();

    assert.equal(confirmed, 0);
    assert.equal(overlay.isSelecting(), false);
    assert.equal(nodesById.size, 0);
  });
});
