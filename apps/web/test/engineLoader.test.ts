import type { EngineAssets } from "@li4chess/tetrarch-engine/assets";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createEngineLoader, ENGINE_RETRY_MS, ENGINE_WAIT_MS } from "../src/game/engineLoader.js";

const assets: EngineAssets = { wasm: new Uint8Array([1]), params: new Uint8Array([2]), net: new Uint8Array([3]) };
const ready = { type: "engine", version: 1, assets };
const native = (unavailable: string) => ({ type: "engine", version: 1, unavailable });
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

it("shares one download between the preload and every turn", async () => {
  const load = vi.fn(async () => assets), engine = createEngineLoader(load);
  engine.preload(); engine.preload();
  expect(await Promise.all([engine.forTurn(), engine.forTurn()])).toEqual([ready, ready]);
  expect(await engine.forTurn()).toEqual(ready);
  expect(load).toHaveBeenCalledTimes(1);
});

it("waits once for a slow download, then plays natively until it arrives", async () => {
  let finish!: (value: EngineAssets) => void;
  const load = vi.fn(() => new Promise<EngineAssets>(resolve => { finish = resolve; })), engine = createEngineLoader(load);
  engine.preload();
  await vi.advanceTimersByTimeAsync(ENGINE_WAIT_MS - 500); // The human was thinking.
  const settled = vi.fn(), first = engine.forTurn().then(settled);
  await vi.advanceTimersByTimeAsync(499); expect(settled).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1); await first;
  expect(settled).toHaveBeenCalledWith(native("engine-asset-loading"));
  // Later turns must not advance the clock at all.
  expect(await engine.forTurn()).toEqual(native("engine-asset-loading"));
  finish(assets); await vi.advanceTimersByTimeAsync(0);
  expect(await engine.forTurn()).toEqual(ready);
  expect(load).toHaveBeenCalledTimes(1);
});

it("records a failure and retries in the background after a pause", async () => {
  const load = vi.fn<() => Promise<EngineAssets>>().mockRejectedValueOnce(new Error("engine-asset-integrity")).mockResolvedValue(assets);
  const engine = createEngineLoader(load);
  expect(await engine.forTurn()).toEqual(native("engine-asset-integrity"));
  expect(await engine.forTurn()).toEqual(native("engine-asset-integrity"));
  expect(load).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(ENGINE_RETRY_MS);
  expect(await engine.forTurn()).toEqual(native("engine-asset-loading"));
  await vi.advanceTimersByTimeAsync(0);
  expect(await engine.forTurn()).toEqual(ready);
  expect(load).toHaveBeenCalledTimes(2);
});
