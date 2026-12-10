import assert from "node:assert/strict";
import test from "node:test";
import { isPackDownloaded, legacyPackSamplePath, packFolderName, packSamplePath, processPackSamples } from "../src/packBatch.ts";

const sample = uuid => ({ uuid });
const page = (currentPage, totalPages, records, items) => ({
  items,
  pagination_metadata: { currentPage, totalPages },
  response_metadata: { records }
});

test("downloads every page, skips duplicate IDs, and continues after one failed sample", async () => {
  const requested = [];
  const processed = [];
  const progress = await processPackSamples(
    async n => {
      requested.push(n);
      return n == 1
        ? page(1, 2, 3, [sample("a"), sample("b")])
        : page(2, 2, 3, [sample("b"), sample("c")]);
    },
    async item => {
      processed.push(item.uuid);
      if (item.uuid == "b") throw new Error("network error");
      return item.uuid == "c" ? "skipped" : "saved";
    },
    () => {}
  );

  assert.deepEqual(requested, [1, 2]);
  assert.deepEqual(processed, ["a", "b", "c"]);
  assert.deepEqual(progress, { processed: 3, total: 3, saved: 1, skipped: 1, failed: 1 });
});

test("incomplete pagination is reported as an error", async () => {
  await assert.rejects(
    processPackSamples(async () => page(1, 1, 2, [sample("a")]), async () => "saved", () => {}),
    /only 1 of 2 samples/
  );
});

test("pausing stops the batch before another sample starts", async () => {
  const controller = new AbortController();
  const processed = [];
  await assert.rejects(processPackSamples(
    async () => page(1, 1, 2, [sample("a"), sample("b")]),
    async item => {
      processed.push(item.uuid);
      controller.abort(new Error("paused"));
      return "saved";
    },
    () => {}, controller.signal
  ), /paused/);
  assert.deepEqual(processed, ["a"]);
});

test("pack paths stay inside the chosen folder and collisions get distinct names", () => {
  const used = new Set();
  const pack = { name: "My Pack", provider: { name: "Artist/Label" } };
  const item = (name, uuid, asset_category_slug = "loop") => ({ name, uuid, asset_category_slug });
  assert.equal(packFolderName(pack), "Artist_Label - My Pack");
  assert.equal(packSamplePath(pack, item("../CON/beat.wav", "first"), used), "Artist_Label - My Pack/loops/_/_CON/beat.wav");
  assert.equal(packSamplePath(pack, item("../CON/beat.wav", "second"), used), "Artist_Label - My Pack/loops/_/_CON/beat-second.wav");
  assert.equal(packSamplePath(pack, item("../CON/beat.wav", "third", "oneshot"), used), "Artist_Label - My Pack/one-shots/_/_CON/beat.wav");
  assert.equal(packSamplePath({ name: "A/B" }, item("\\..\\tone", "fourth"), used), "Unknown artist - A_B/loops/_/tone.wav");
  assert.equal(legacyPackSamplePath("My Pack", "../CON/beat.wav", "first", new Set()), "My Pack/_/_CON/beat.wav");
});

test("downloaded state respects selection, completion and destination", () => {
  const pack = { uuid: "pack-1" };
  const job = (selection, status = "downloaded", destination = "/samples") =>
    ({ pack, selection, status, destination });

  assert.equal(isPackDownloaded(pack, "all", "/samples", [job("loop")]), false);
  assert.equal(isPackDownloaded(pack, "all", "/samples", [job("loop"), job("oneshot")]), true);
  assert.equal(isPackDownloaded(pack, "oneshot", "/samples", [job("all")]), true);
  assert.equal(isPackDownloaded(pack, "all", "/other", [job("all")]), false);
  assert.equal(isPackDownloaded(pack, "all", "/samples", [job("all", "incomplete")]), false);
});
