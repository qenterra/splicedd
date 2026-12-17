import assert from "node:assert/strict";
import test from "node:test";
import { isPackDownloaded, legacyPackSamplePath, packFolderName, packSamplePath, processPackSamples } from "../src/pack-batch.ts";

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

test("processes samples in parallel and counts each result", async () => {
  let running = 0, peak = 0;
  const result = await processPackSamples(
    async () => page(1, 1, 5, ["a", "b", "c", "d", "e"].map(sample)),
    async item => {
      running++; peak = Math.max(peak, running);
      await new Promise(resolve => setImmediate(resolve));
      running--;
      if (item.uuid == "d") throw new Error("failed");
      return "saved";
    }, () => {}, undefined, 3
  );
  assert.equal(peak, 3);
  assert.deepEqual(result, { processed: 5, total: 5, saved: 4, skipped: 0, failed: 1 });
});

test("pack paths stay inside the chosen folder and collisions get distinct names", () => {
  const used = new Set();
  const pack = { name: "My Pack", provider: { name: "Artist/Label" } };
  const item = (name, uuid, asset_category_slug = "loop") => ({ name, uuid, asset_category_slug });
  assert.equal(packFolderName(pack), "Artist_Label - My Pack");
  assert.equal(packSamplePath(pack, item("../CON/beat.wav", "first"), used), "Artist_Label - My Pack/loops/beat.wav");
  assert.equal(packSamplePath(pack, item("../CON/beat.wav", "second"), used), "Artist_Label - My Pack/loops/beat-second.wav");
  assert.equal(packSamplePath(pack, item("../CON/beat.wav", "third", "oneshot"), used), "Artist_Label - My Pack/one-shot/beat.wav");
  assert.equal(packSamplePath({ name: "A/B" }, item("\\..\\tone", "fourth"), used), "Unknown artist - A_B/loops/tone.wav");
  assert.equal(legacyPackSamplePath("My Pack", "../CON/beat.wav", "first", new Set()), "My Pack/_/_CON/beat.wav");
  assert.equal(packSamplePath(pack, item("beat.wav", "x"), new Set(), "flac"), "Artist_Label - My Pack/loops/beat.flac");
  assert.equal(packSamplePath(pack, item("beat.wav", "x"), new Set(), "wv"), "Artist_Label - My Pack/loops/beat.wv");
});

test("pack sample paths flatten source directories while retaining collision handling", () => {
  const pack = { name: "My Pack", provider: { name: "Artist" } };
  const used = new Set();
  const sample = (name, uuid) => ({ name, uuid, asset_category_slug: "oneshot" });
  assert.equal(packSamplePath(pack, sample("My Pack/Drums/kick.wav", "one"), used), "Artist - My Pack/one-shot/kick.wav");
  assert.equal(packSamplePath(pack, sample("Other/kick.wav", "two"), used), "Artist - My Pack/one-shot/kick-two.wav");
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
  assert.equal(isPackDownloaded(pack, "all", "/samples", [job("all")], "flac"), false);
  assert.equal(isPackDownloaded(pack, "all", "/samples", [{ ...job("all"), format: "flac" }], "flac"), true);
});
