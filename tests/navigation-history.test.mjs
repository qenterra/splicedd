import assert from "node:assert/strict";
import test from "node:test";
import { previousPage, rememberPage } from "../src/ui/navigation-history.ts";

test("back restores the actual pack and creator sequence without a cycle", () => {
  let history = [];
  for (const page of ["packs", "pack A", "creator", "pack B", "another creator"]) history = rememberPage(history, page);
  for (const expected of ["another creator", "pack B", "creator", "pack A", "packs"]) {
    const result = previousPage(history);
    assert.equal(result.page, expected);
    history = result.history;
  }
  assert.equal(previousPage(history).page, undefined);
});
