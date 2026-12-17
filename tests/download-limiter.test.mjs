import assert from "node:assert/strict";
import test from "node:test";
import { DownloadLimiter } from "../src/download-limiter.ts";

test("limits concurrent transfers across callers and adapts to a higher limit", async () => {
  let limit = 2, active = 0, peak = 0;
  const release = [];
  const limiter = new DownloadLimiter(() => limit);
  const task = () => limiter.run(async () => {
    active++; peak = Math.max(peak, active);
    await new Promise(resolve => release.push(resolve));
    active--;
  });
  const tasks = [task(), task(), task(), task()];
  await Promise.resolve();
  assert.equal(active, 2);
  limit = 3; limiter.refresh();
  await Promise.resolve();
  assert.equal(active, 3);
  release.shift()();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(active, 3);
  release.forEach(resolve => resolve());
  await Promise.all(tasks);
  assert.equal(peak, 3);
});

test("aborting a waiting transfer never starts it", async () => {
  const limiter = new DownloadLimiter(() => 1);
  let release;
  const first = limiter.run(() => new Promise(resolve => { release = resolve; }));
  await Promise.resolve();
  const controller = new AbortController();
  let started = false;
  const second = limiter.run(async () => { started = true; }, controller.signal);
  controller.abort(new Error("paused"));
  await assert.rejects(second, /paused/);
  release(); await first;
  assert.equal(started, false);
});
