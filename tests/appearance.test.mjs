import assert from "node:assert/strict";
import test from "node:test";
import { resolveAppearance, usesDarkAppearance } from "../src/appearance.ts";

test("appearance migrates old preferences and follows the system by default", () => {
  assert.equal(resolveAppearance(undefined, true), "dark");
  assert.equal(resolveAppearance(undefined, false), "light");
  assert.equal(resolveAppearance("system", true), "system");
  assert.equal(resolveAppearance(undefined, undefined), "system");
  assert.equal(usesDarkAppearance("system", true), true);
  assert.equal(usesDarkAppearance("system", false), false);
  assert.equal(usesDarkAppearance("dark", false), true);
  assert.equal(usesDarkAppearance("light", true), false);
});
