import { expect, it } from "vitest";
import { legalMoves } from "@li4chess/engine";
import { readReplay, type EngineBuildIdentityV1 } from "@li4chess/protocol";
import { projectClocks } from "../src/friends/clocks.js";
import { FriendHost, HOST_KEY, SaveFailure } from "../src/friends/host.js";
import { History } from "../src/friends/history.js";
import { createIdentity, prove, randomToken, verifyHost } from "../src/friends/identity.js";
import { applyStatusUpdate, decode, encode, encodeStatus, type Command, type Preset, type Status, VERSION } from "../src/friends/protocol.js";

const build: EngineBuildIdentityV1 = { format: "li4chess-engine-build-v1", sourceRevision: "1".repeat(40),
  packageVersions: { "@li4chess/engine": "0.0.0", "@li4chess/protocol": "0.0.0" }, workingTree: { status: "clean" } };
function storage() {
  const items = new Map<string, string>();
  return { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => { items.set(key, value); } };
}
const member = "sha256:" + "2".repeat(64);
async function playing(clock: Preset = "untimed") {
  const store = storage();
  const host = new FriendHost(await createIdentity(), build, store, 0);
  host.configure(clock);
  const seat = host.attach(member); host.setReady(seat, true, host.lobbyRevision);
  await host.start(0);
  return { host, store };
}
function move(host: FriendHost): Command {
  const m = legalMoves(host.history!.game)[0];
  return { id: crypto.randomUUID(), base: host.history!.records.length, action: { type: "move", from: m.from, to: m.to } };
}
it("checks host ownership before a returning seat discloses its credential", async () => {
  const host = await createIdentity(), other = await createIdentity(), nonce = randomToken();
  const signature = await prove(host, nonce);
  expect(await verifyHost(host.room, nonce, host.publicKey, signature)).toBe(true);
  expect(await verifyHost(other.room, nonce, host.publicKey, signature)).toBe(false);
  expect(await verifyHost(host.room, randomToken(), host.publicKey, signature)).toBe(false);
});
it("validates wire version, limits and guest command shapes", () => {
  expect(decode(encode({ type: "ready", revision: 3, ready: true }))).toEqual({ type: "ready", revision: 3, ready: true });
  for (const action of [{ type: "timeout" }, { type: "move", from: 0, to: 0 }, { type: "resign", actor: 0 }]) {
    expect(() => decode(JSON.stringify({ version: VERSION, message: { type: "command", value: { id: crypto.randomUUID(), base: 0, action } } }))).toThrow();
  }
  expect(() => decode(" ".repeat(60001))).toThrow();
});
function receiveUpdate(frame: string, previous?: Status): Status {
  const message = decode(frame);
  if (message.type !== "update") throw Error("Expected a room status update");
  return applyStatusUpdate(previous, message.fields);
}
it("sends one byte for liveness and starts every new link with a complete status", async () => {
  const { host } = await playing();
  const before = host.status();
  expect(encode({ type: "pulse" })).toHaveLength(1);
  expect(decode(encode({ type: "pulse" }))).toEqual({ type: "pulse" });
  expect(decode(encodeStatus(undefined, before)!)).toEqual({ type: "status", value: before });
  expect(encodeStatus(before, host.status())).toBeNull();
  expect(encodeStatus(before, host.status(), { correctClock: true })).toBeNull();
  await host.command(0, move(host));
  const after = host.status(), update = encodeStatus(before, after)!;
  expect(update).not.toContain("seats");
  expect(update).not.toContain("remaining");
  expect(receiveUpdate(update, before)).toEqual(after);
  expect(before.revision).toBe(0);
  expect(() => receiveUpdate(update)).toThrow();
  expect(decode(encodeStatus(undefined, after)!)).toEqual({ type: "status", value: after });
  for (const invalid of ["~{}", "~null", "~[]", '~{"extra":1}', '~{"revision":-1}', '~{"remaining":[1]}']) {
    expect(() => receiveUpdate(invalid, before)).toThrow();
  }
});
it("counts down from one host sample, including an off-turn disconnect, until the next correction", async () => {
  const { host } = await playing("rapid3");
  const start = host.status(), game = host.history!.game;
  await host.advance(1000);
  const tick = host.status();
  expect(encodeStatus(start, tick)).toBeNull();
  expect(projectClocks(start, game, 1000)).toEqual(tick);
  expect(start.remaining![0]).toBe(180000);
  host.detach(1);
  const detached = host.status();
  expect(receiveUpdate(encodeStatus(start, detached)!, start)).toEqual(detached);
  await host.advance(2000);
  const next = host.status(), bankFrame = encodeStatus(detached, next, { correctClock: true })!;
  expect(encodeStatus(detached, next)).toBeNull();
  expect(projectClocks(detached, game, 1000)).toEqual(next);
  expect(next.banks).toEqual([60000, 59000, 60000, 60000]);
  expect(receiveUpdate(bankFrame, detached)).toEqual(next);
  expect(() => receiveUpdate('~{"banks":[60000,59000,60000,60000]}', detached)).toThrow();
  const atZero = projectClocks(next, game, 200000);
  expect(atZero.remaining).toEqual([0, 180000, 180000, 180000]);
  expect(atZero.banks).toEqual([60000, 0, 60000, 60000]);
  expect(host.history!.game.result).toBeNull();
  host.setUnavailable(true, 2000);
  const paused = host.status();
  await host.advance(5000);
  expect(receiveUpdate(encodeStatus(next, paused)!, next)).toEqual(paused);
  expect(projectClocks(paused, game, 3000)).toBe(paused);
  expect(encodeStatus(paused, host.status())).toBeNull();
});
it("rebuilds the full replay from pushed actions and rejects a wrong hash or malformed action before installing", async () => {
  const { host } = await playing("rapid3");
  const replica = await History.create(host.history!.start, build);
  let sample = host.status();
  for (const action of [move(host), { base: 1, id: crypto.randomUUID(), action: { type: "resign" as const } }]) {
    await host.advance((action.base + 1) * 1000);
    expect(await host.command(host.history!.game.turn, action)).toBe(true);
    const current = host.status(), record = host.history!.records[action.base];
    const frame = encodeStatus(sample, current, { commit: record })!;
    const message = decode(frame);
    if (message.type !== "update" || !message.commit) throw Error("Missing committed action");
    expect(message.commit.id).toBe(action.id);
    expect(frame).not.toContain("stateHashAfter");
    expect(receiveUpdate(frame, sample)).toEqual(current);
    await expect(replica.verifyRecord({ ...message.commit, hash: replica.hash })).rejects.toThrow();
    expect(replica.records).toHaveLength(action.base);
    replica.install(await replica.verifyRecord({ ...message.commit, hash: current.hash! }));
    const raw = JSON.parse(frame.slice(1));
    for (const invalid of [{ ...raw, hash: null }, { ...raw, revision: 0 }, { ...raw, commit: { ...raw.commit, id: 1 } },
      { ...raw, commit: { ...raw.commit, request: { type: "move", actor: 9, move: { from: 50, to: 51 } } } }]) {
      expect(() => decode("~" + JSON.stringify(invalid))).toThrow();
    }
    sample = current;
  }
  expect(replica.game.result?.reason).toBe("abort");
  expect(projectClocks(sample, replica.game, 5000)).toBe(sample);
  expect(await replica.export()).toBe(await host.history!.export());
});
it("requires the current lobby settings and claims only vacant colors", async () => {
  const host = new FriendHost(await createIdentity(), build, storage(), 0);
  expect(host.canStart()).toBe(false);
  const blue = host.attach(member);
  expect(host.canStart()).toBe(false);
  const earlier = host.lobbyRevision;
  expect(host.pick(blue, 0)).toBe(blue);
  expect(host.pick(blue, 2)).toBe(2);
  host.configure("rapid10", 1, 7);
  host.setReady(2, true, earlier);
  expect(host.canStart()).toBe(false);
  host.setReady(2, true, host.lobbyRevision);
  await host.start(0);
  expect(host.history!.start.levels).toEqual([0, 7, 0, 3]);
  expect(host.timing!.remainingMs).toEqual([600000, 600000, 600000, 600000]);
});
it("records a legal action once, binds it to a seat and rejects stale or altered retries", async () => {
  const { host, store } = await playing("rapid5");
  const cmd = move(host);
  expect(await host.command(1, cmd)).toBe(false);
  await host.advance(1200);
  expect(await host.command(0, cmd)).toBe(true);
  expect(host.timing!.remainingMs[0]).toBe(303800);
  expect(await host.command(0, cmd)).toBe(true);
  expect(await host.command(0, { ...cmd, action: { type: "resign" } })).toBe(false);
  expect(await host.command(1, { ...move(host), base: 0 })).toBe(false);
  const restored = await FriendHost.restore(store.getItem(HOST_KEY)!, build, store, 200000);
  expect(restored.history!.hash).toBe(host.history!.hash);
  expect(restored.timing!.remainingMs).toEqual(host.timing!.remainingMs);
  const replica = await History.create(host.history!.start, build);
  const events = host.history!.batches[0];
  await expect(replica.verify(cmd.id, [{ ...events[0], stateHashAfter: "bad" }])).rejects.toThrow();
  replica.install(await replica.verify(cmd.id, events));
  expect((await readReplay(JSON.parse(await replica.export()))).replay.finalStateHash).toBe(host.history!.hash);
});
it("pauses an untimed game until the original seat reconnects", async () => {
  const { host } = await playing();
  host.detach(1);
  await host.advance(100000);
  expect(host.paused).toBe(true);
  expect(await host.command(0, move(host))).toBe(false);
  expect(() => host.attach("another member")).toThrow("started");
  host.attach(member);
  expect(await host.command(0, move(host))).toBe(true);
  expect(host.timing).toBeNull();
});
it("charges cumulative off-turn disconnect time, freezes host outages and records the opening abort", async () => {
  const { host, store } = await playing("rapid3");
  host.detach(1);
  for (let t = 1000; t <= 10000; t += 1000) await host.advance(t);
  host.attach(member);
  for (let t = 11000; t <= 15000; t += 1000) await host.advance(t);
  host.checkpoint();
  const restored = await FriendHost.restore(store.getItem(HOST_KEY)!, build, store, 900000);
  expect(restored.paused).toBe(true);
  await restored.advance(1000000); restored.attach(member);
  expect(restored.timing!.remainingMs[0]).toBe(165000);
  restored.detach(1);
  await restored.advance(1200000); // Unannounced host sleep.
  expect(restored.timing!.disconnectRemainingMs[1]).toBe(50000);
  for (let t = 1201000; t <= 1250000; t += 1000) await restored.advance(t);
  expect(restored.history!.records.at(-1)?.request.type).toBe("disconnectForfeit");
  expect(restored.history!.game.result?.reason).toBe("abort");
});
it("resolves a simultaneous main-clock and disconnect deadline before a late move", async () => {
  const { host } = await playing("rapid3");
  const red = move(host);
  for (let t = 1000; t <= 120000; t += 1000) await host.advance(t);
  host.detach(1);
  for (let t = 121000; t <= 180000; t += 1000) await host.advance(t);
  expect(host.history!.records[0].request).toEqual({ type: "timeout", actor: 0, clock: { remainingMs: 0 } });
  expect(await host.command(0, red)).toBe(false);
});
it("holds the previous confirmed position if saving the next move fails", async () => {
  const { host, store } = await playing(), hash = host.history!.hash;
  store.setItem = () => { throw Error("quota"); };
  await expect(host.command(0, move(host))).rejects.toBeInstanceOf(SaveFailure);
  expect(host.history!.hash).toBe(hash);
});
