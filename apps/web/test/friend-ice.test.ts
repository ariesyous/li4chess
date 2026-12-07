import { afterEach, expect, it, vi } from "vitest";
import { FriendIce } from "../src/friends/ice.js";

const endpoint = "https://li4chess-test.metered.live/api/v1/turn/credentials?apiKey=fixture";
const turn = { urls: ["turn:relay.example:80?transport=udp", "turns:relay.example:443?transport=tcp"], username: "player", credential: "test" };

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

it("uses direct ICE without contacting a provider when no relay is configured", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  const ice = new FriendIce("");
  await ice.refreshIfDue();
  expect(fetch).not.toHaveBeenCalled();
  expect(ice.config.iceServers).toHaveLength(1);
  expect(ice.joinFailure).toContain("no relay configured");
});

it("keeps the same config through a provider outage, retry and credential rotation", async () => {
  vi.useFakeTimers();
  const fetch = vi.fn()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json([turn, { urls: ["https://invalid.example", "turn:relay.example:99999"] }]))
    .mockResolvedValueOnce(Response.json([{ ...turn, credential: "rotated" }]));
  vi.stubGlobal("fetch", fetch);
  const ice = new FriendIce(endpoint);
  const config = ice.config;
  const first = ice.refreshIfDue();
  expect(ice.refreshIfDue()).toBe(first);
  await first;
  expect(ice.joinFailure).toContain("unavailable");
  await ice.refreshIfDue();
  expect(fetch).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(30_000);
  await ice.refreshIfDue();
  expect(ice.config).toBe(config);
  expect(config.iceServers).toHaveLength(2);
  expect(config.iceServers).toContainEqual(turn);
  expect(fetch).toHaveBeenCalledWith(endpoint, expect.objectContaining({ credentials: "omit", referrerPolicy: "no-referrer", redirect: "error" }));
  vi.advanceTimersByTime(30 * 60_000);
  await ice.refreshIfDue();
  expect(config.iceServers?.[1].credential).toBe("rotated");
});

it("bounds a stalled lookup and cancels pending work when the player leaves", async () => {
  vi.useFakeTimers();
  const fetch = vi.fn((_url: string, { signal }: RequestInit) => new Promise<Response>((_, reject) => {
    signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
  }));
  vi.stubGlobal("fetch", fetch);
  const ice = new FriendIce(endpoint);
  const first = ice.refreshIfDue();
  await vi.advanceTimersByTimeAsync(3500);
  await first;
  expect(ice.config.iceServers).toHaveLength(1);
  vi.advanceTimersByTime(30_000);
  const second = ice.refreshIfDue();
  ice.close();
  await second;
  vi.advanceTimersByTime(60_000);
  await ice.refreshIfDue();
  expect(fetch).toHaveBeenCalledTimes(2);
});
