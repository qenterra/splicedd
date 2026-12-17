import assert from "node:assert/strict";
import test from "node:test";
import { downloadJobsConflict, removeHistory } from "../src/download-policy.ts";

test("removing one or all history entries leaves queued, paused and running jobs alone", () => {
  const jobs = ["queued", "downloading", "paused", "downloaded", "failed"].map((status, i) => ({ id: String(i), status }));
  assert.deepEqual(removeHistory(jobs, "3").map(x => x.id), ["0", "1", "2", "4"]);
  assert.deepEqual(removeHistory(jobs, "1").map(x => x.id), ["0", "1", "2", "3", "4"]);
  assert.deepEqual(removeHistory(jobs).map(x => x.id), ["0", "1", "2"]);
});

test("pack jobs serialize overlapping destinations while distinct samples can run together", () => {
  assert.equal(downloadJobsConflict({ key: "a" }, { key: "a", sampleId: "x" }), true);
  assert.equal(downloadJobsConflict({ key: "a", sampleId: "x" }, { key: "a", sampleId: "y" }), false);
  assert.equal(downloadJobsConflict({ key: "a", sampleId: "x" }, { key: "a", sampleId: "x" }), true);
  assert.equal(downloadJobsConflict({ key: "a" }, { key: "b" }), false);
});
