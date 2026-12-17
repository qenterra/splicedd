import assert from "node:assert/strict";
import test from "node:test";
import { applySampleFilters, hasSampleFilters, matchesSampleFilters } from "../src/ui/scoped-search.ts";

const sample = { tags: [{uuid: "genre"}, {uuid: "synth"}], asset_category_slug: "loop", key: "C", chord_type: "minor", bpm: 120 };
const filters = { tags: [], instruments: [], genres: [], sampleType: "any", musicKey: null, chordType: null, bpmType: "exact", bpm: undefined, sortBy: "popularity", seed: "1234567890" };

test("scoped filters apply genre, instrument, key, tempo and sound type", () => {
  const selected = {...filters, genres: ["genre"], instruments: ["synth"], sampleType: "loop", musicKey: "C", chordType: "minor", bpm: {bpm: "120"}};
  assert.equal(hasSampleFilters(filters), false);
  assert.equal(hasSampleFilters(selected), true);
  assert.equal(matchesSampleFilters(sample, selected), true);
  assert.equal(matchesSampleFilters(sample, {...selected, bpm: {bpm: "121"}}), false);
  assert.equal(matchesSampleFilters(sample, {...selected, genres: ["other"]}), false);
  assert.equal(matchesSampleFilters(sample, {...selected, bpmType: "range", bpm: {minBpm: 110, maxBpm: 130}}), true);
  const request = {variables: {}};
  applySampleFilters(request, selected);
  assert.deepEqual(request.variables.tags, ["synth", "genre"]);
  assert.equal(request.variables.bpm, "120");
  assert.equal(request.variables.asset_category_slug, "loop");
});
