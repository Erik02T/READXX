import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { normalizeSettings } from "../../src/shared/storage.ts";

describe("stored user settings", () => {
  it("keeps the page panel enabled for existing settings without the preference", () => {
    const settings = normalizeSettings({});

    assert.equal(settings.display.pagePanelEnabled, true);
  });

  it("preserves an explicitly disabled page panel", () => {
    const settings = normalizeSettings({
      display: { pagePanelEnabled: false },
    });

    assert.equal(settings.display.pagePanelEnabled, false);
  });

  it("uses the default when the page panel preference is malformed", () => {
    const settings = normalizeSettings({
      display: { pagePanelEnabled: "false" },
    });

    assert.equal(settings.display.pagePanelEnabled, true);
  });
});
