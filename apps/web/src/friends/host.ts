import { ALL_COLORS, PlayerColor } from "@li4chess/engine";
import { account, activate, earliestDeadline, increment, initialTiming, suspend, validateTiming, type Timing } from "@li4chess/game-room/timing";
import { equalCanonical, type ActionRequest, type EngineBuildIdentityV1 } from "@li4chess/protocol";
import { History, playerRequest, type RecordEntry } from "./history.js";
import { randomToken, type HostIdentity } from "./identity.js";
import { four, integer, MAX_COMMANDS, preset, PRESETS, validStart, type Command, type Preset, type Start, type Status } from "./protocol.js";

export const HOST_KEY = "li4chess.friend-host.v1";
const TIMER_KEY = HOST_KEY + ".clock";
export const HEARTBEAT_MS = 1000;
export const SLEEP_GAP_MS = 5000;
type Store = Pick<Storage, "getItem" | "setItem">;
export class SaveFailure extends Error {}
export function write(store: Store, key: string, value: unknown) {
  try { store.setItem(key, JSON.stringify(value)); }
  catch { throw new SaveFailure("Browser storage is unavailable. Play is paused so the verified moves can be exported."); }
}
interface Journal {
  identity: HostIdentity; build: EngineBuildIdentityV1; members: (string | null)[]; ready: boolean[];
  levels: number[]; clock: Preset; lobbyRevision: number; start: Start | null; records: RecordEntry[]; timing: Timing | null;
}
export class FriendHost {
  history: History | null = null;
  timing: Timing | null = null;
  members: (string | null)[] = ["host", null, null, null];
  ready = [true, false, false, false];
  connected = [true, false, false, false];
  levels = [3, 3, 3, 3];
  clock: Preset = "untimed";
  lobbyRevision = 0;
  unavailable = false;
  waitingForReturn = false;
  private lastSample: number;
  private elapsed = 0;
  constructor(readonly identity: HostIdentity, readonly build: EngineBuildIdentityV1, private store: Store, now: number) {
    this.lastSample = now;
  }
  static async restore(text: string, build: EngineBuildIdentityV1, store: Store, now: number) {
    const saved = JSON.parse(text) as Journal;
    if (!equalCanonical(saved.build, build)) throw Error("This room belongs to another game build.");
    if (!preset(saved.clock) || !four(saved.levels, (n): n is number => integer(n, 10) && n > 0)
       || !four(saved.ready, (b): b is boolean => typeof b === "boolean")
       || !four(saved.members, (s): s is string | null => s === null || s === "host" || typeof s === "string" && /^sha256:[a-f0-9]{64}$/.test(s))
       || saved.members[0] !== "host" || !integer(saved.lobbyRevision, Number.MAX_SAFE_INTEGER)) throw Error("Invalid saved lobby.");
    const humans = saved.members.filter(member => member !== null);
    if (new Set(humans).size !== humans.length || !Array.isArray(saved.records)
      || saved.start === null && (saved.records.length !== 0 || saved.timing !== null)
      || saved.start !== null && !validStart(saved.start) || saved.clock === "untimed" && saved.timing !== null) throw Error("Inconsistent room journal.");
    const host = new FriendHost(saved.identity, build, store, now);
    host.members = saved.start ? saved.members : ["host", null, null, null];
    host.levels = saved.levels;
    host.clock = saved.clock;
    host.lobbyRevision = saved.lobbyRevision + 1;
    if (saved.start) {
      host.history = await History.restore(saved.start, saved.records, build);
      if (saved.start.clock !== saved.clock || !equalCanonical(saved.start.levels, host.seatLevels())) throw Error("Saved seats have changed.");
      host.ready = saved.ready;
      host.waitingForReturn = host.needsGuest();
      if (saved.clock !== "untimed") {
        const item = store.getItem(TIMER_KEY);
        const checkpoint = item && JSON.parse(item);
        const clock = checkpoint && checkpoint.room === saved.identity.room && checkpoint.hash === host.history.hash ? checkpoint.timing : saved.timing;
        validateTiming(clock);
        const policy = PRESETS[saved.clock];
        if (clock.command !== host.history.records.length || clock.policy.initialMs !== policy.initialMs
          || clock.policy.incrementMs !== policy.incrementMs) throw Error("Clock and saved game disagree.");
        host.elapsed = clock.accountedAt;
        host.timing = suspend(clock, host.history.state.position, host.elapsed);
        host.syncClock();
      }
    }
    return host;
  }
  private needsGuest() {
    return !!this.history && !this.history.game.result && ALL_COLORS.some(c => c !== 0 && this.members[c] && this.history!.game.players[c].status === "active");
  }
  get paused() {
    if (!this.history || this.history.game.result) return false;
    return this.unavailable || this.waitingForReturn || this.history.records.length >= MAX_COMMANDS ||
      this.clock === "untimed" && ALL_COLORS.some(c => this.members[c] && !this.connected[c] && this.history!.game.players[c].status === "active");
  }
  private seatLevels() { return this.levels.map((level, seat) => this.members[seat] ? 0 : level); }
  save(records = this.history?.records ?? [], timing = this.timing) {
    const value: Journal = { identity: this.identity, build: this.build, members: this.members, ready: this.ready,
      levels: this.levels, clock: this.clock, lobbyRevision: this.lobbyRevision,
      start: this.history?.start ?? null, records, timing };
    write(this.store, HOST_KEY, value);
  }
  checkpoint() {
    if (this.timing && this.history && !this.history.game.result) write(this.store, TIMER_KEY, {
      room: this.identity.room, hash: this.history.hash, timing: this.timing,
    });
  }
  private changedLobby() {
    this.lobbyRevision++;
    this.ready = [true, false, false, false];
    this.save();
  }
  configure(clock: Preset, seat?: PlayerColor, level?: number) {
    if (this.history) return;
    this.clock = clock;
    if (seat !== undefined && !this.members[seat] && integer(level, 10) && level > 0) this.levels[seat] = level;
    this.changedLobby();
  }
  attach(member: string): PlayerColor {
    let seat = this.members.indexOf(member);
    if (seat < 0) {
      if (this.history) throw Error("This game has started. Reopen the invite in the browser that holds your seat.");
      seat = this.members.indexOf(null);
      if (seat < 0) throw Error("All four seats are taken.");
      this.members[seat] = member;
      this.changedLobby();
    }
    this.connected[seat] = true;
    this.waitingForReturn = false;
    this.syncClock();
    return seat;
  }
  detach(seat: PlayerColor) {
    this.connected[seat] = false;
    if (!this.history) {
      this.members[seat] = null;
      this.changedLobby();
    }
    this.syncClock();
  }
  pick(from: PlayerColor, to: PlayerColor) {
    if (this.history || from === 0 || this.members[to]) return from;
    this.members[to] = this.members[from];
    this.members[from] = null;
    this.connected[to] = true;
    this.connected[from] = false;
    this.changedLobby();
    return to;
  }
  setReady(seat: PlayerColor, ready: boolean, revision: number) {
    if (this.history || revision !== this.lobbyRevision || !this.members[seat]) return;
    this.ready[seat] = ready;
    this.save();
  }
  canStart() {
    return !this.history && this.members.filter(Boolean).length >= 2 &&
      this.members.every((member, c) => !member || this.connected[c] && this.ready[c]);
  }
  async start(now: number) {
    if (!this.canStart()) throw Error("Wait for each friend to ready up.");
    this.history = await History.create({ seed: randomToken().slice(0, 8), levels: this.seatLevels(), clock: this.clock }, this.build);
    this.lastSample = now;
    if (this.clock !== "untimed") {
      const { initialMs, incrementMs } = PRESETS[this.clock];
      this.timing = initialTiming({ initialMs, incrementMs, increment: "after-move" }, this.elapsed);
    }
    this.syncClock();
    try { this.save(); }
    catch (error) { this.history = null; this.timing = null; throw error; }
  }
  private syncClock() {
    if (!this.timing || !this.history) return;
    const t = this.timing, h = this.history;
    t.connected = ALL_COLORS.map(c => !this.members[c] || this.connected[c]) as Timing["connected"];
    if (h.game.result || !this.paused && t.phase !== "running") {
      this.timing = activate(t, h.state.position, this.elapsed, h.records.length, "recovery");
    } else if (this.paused && t.phase === "running") {
      this.timing = suspend(t, h.state.position, this.elapsed);
    }
  }
  setUnavailable(value: boolean, now: number) {
    this.lastSample = now;
    this.unavailable = value;
    this.syncClock();
  }
  async advance(now: number) {
    const gap = now - this.lastSample;
    this.lastSample = now;
    if (this.paused || !this.timing || !this.history || this.history.game.result) return;
    // A suspended tab cannot adjudicate elapsed time for its peers. Resume at its last sample.
    if (gap >= 0 && gap <= SLEEP_GAP_MS) this.elapsed += gap;
    while (!this.paused && !this.history.game.result) {
      const due = earliestDeadline(this.timing, this.history.state.position);
      if (!due || due.at > this.elapsed) break;
      const actor = due.seat;
      const request: ActionRequest = due.kind === "timeout" ? { type: "timeout", actor, clock: { remainingMs: 0 } } :
        due.kind === "disconnectForfeit" ? { type: "disconnectForfeit", actor, disconnect: { bankMs: 60000, cumulativeDisconnectedMs: 60000, remainingMs: 0 } } :
          { type: "randomKingMove", actor };
      await this.commit(crypto.randomUUID(), request, due.at);
    }
    this.timing = account(this.timing, this.history.state.position, this.elapsed);
  }
  async command(seat: PlayerColor, command: Command) {
    const game = this.history;
    if (!game || !this.connected[seat] || !this.members[seat]) return false;
    const request = playerRequest(seat, command.action);
    const prior = game.records.findIndex(r => r.id === command.id);
    if (prior !== -1) return prior === command.base && equalCanonical(game.records[prior].request, request);
    if (this.paused || game.game.result || command.base !== game.records.length) return false;
    try { await this.commit(command.id, request); return true; }
    catch (error) { if (error instanceof SaveFailure) throw error; return false; }
  }
  async commit(id: string, request: ActionRequest, at = this.elapsed) {
    const game = this.history!;
    const next = await game.prepare(id, request);
    let timing = this.timing;
    if (timing) {
      timing = increment(suspend(timing, game.state.position, at), request);
      timing = activate(timing, next.state.position, at, game.records.length + 1, "commit");
    }
    this.save([...game.records, next.entry], timing);
    game.install(next);
    this.timing = timing;
    this.syncClock();
  }
  status(): Status {
    return { seats: ALL_COLORS.map(c => ({ human: !!this.members[c], connected: this.connected[c], ready: this.ready[c], level: this.levels[c] })),
      clock: this.clock, lobbyRevision: this.lobbyRevision, start: this.history?.start ?? null,
      revision: this.history?.records.length ?? 0, hash: this.history?.hash ?? null, paused: this.paused,
      remaining: this.timing?.remainingMs ?? null, banks: this.timing?.disconnectRemainingMs ?? null };
  }
}
