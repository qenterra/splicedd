import assert from "node:assert/strict";
import test from "node:test";
import { hasSamples } from "../src/ui/pack-filter.ts";

test("preset-only packs are excluded but missing sample counts remain visible", () => {
  assert.equal(hasSamples({child_asset_counts: [{type: "sample", count: 0}, {type: "preset", count: 4}]}), false);
  assert.equal(hasSamples({child_asset_counts: [{type: "sample", count: 3}]}), true);
  assert.equal(hasSamples({child_asset_counts: []}), true);
});
