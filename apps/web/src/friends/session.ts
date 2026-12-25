import type { DataConnection, Peer } from "peerjs";
import type { PlayerColor } from "@li4chess/engine";
import { canonicalJson, equalCanonical, sha256 } from "@li4chess/protocol";
import { trackEvent } from "../analytics.js";
import { CLOCK_CORRECTION_MS, projectClocks } from "./clocks.js";
import { scheduleComputer } from "./cpu.js";
import { createIdentity, guestToken, prove, randomToken, verifyHost } from "./identity.js";
import { History, type RecordEntry } from "./history.js";
import { preloadEngine } from "../game/engineLoader.js";
import { FriendHost, HOST_KEY, SaveFailure, SLEEP_GAP_MS, write } from "./host.js";
import { FriendIce } from "./ice.js";
import { applyStatusUpdate, decode, encode, encodeStatus, ROOM_ID, validCommand, VERSION, type Command, type Intention, type Message, type Preset, type ReceivedMessage, type Start, type Status } from "./protocol.js";

const GUEST_KEY = "li4chess.friend-guest.v1";
const TICK_MS = 1000;
const IDLE_PULSE_MS = 2000;
const WAITING_FOR_HOST = "Waiting for the host to reconnect…";
interface GuestSave { room: string; build: string; seat: PlayerColor | null; start: Start | null; records: RecordEntry[]; pending: Command | null }
interface Link {
  conn: DataConnection; stage: "hello" | "joining" | "member" | "retired"; seat: PlayerColor | null;
  nonce: string; timer: number; lastSeen: number; lastSent: number; statusAt: number; status?: Status;
  resync?: "needed" | "requested";
}
const reason = (error: unknown) => error instanceof Error ? error.message : "Room unavailable.";
export class FriendSession {
  role: "host" | "guest" | null = null;
  room: string | null = null;
  seat: PlayerColor | null = null;
  status: Status | null = null;
  notice = "";
  brokerOpen = false;
  synchronized = false;
  fault = false;
  pending: Command | null = null;
  private host: FriendHost | null = null;
  private replica: History | null = null;
  private peer?: Peer;
  private ice = new FriendIce(__FRIEND_TURN_URL__);
  private links = new Map<DataConnection, Link>();
  private guest?: Link;
  private build = "";
  private pendingSent = false;
  private pulling = false;
  private cpuHead = "";
  private cancelCpu = () => {};
  private stopped = false;
  private chain = Promise.resolve();
  private queued = 0;
  private timer = 0;
  private previousTick = performance.now();
  private brokerTimer = 0;
  private reconnectTimer = 0;
  private retries = 0;
  private tickQueued = false;
  private opening = false;
  private hydrated = false;
  private sleeping = false;
  private manualRetryOnly = false;
  private hostStore = {
    getItem: (key: string) => sessionStorage.getItem(key),
    setItem: (key: string, value: string) => {
      if (this.stopped) throw Error("Room closed.");
      sessionStorage.setItem(key, value);
    },
  };
  constructor(private changed: () => void) {}
  get history() { return this.host?.history ?? this.replica; }
  get canStart() { return this.host?.canStart() ?? false; }
  private enqueue(job: () => Promise<void> | void) {
    this.queued++;
    this.chain = this.chain.then(async () => {
      this.queued--;
      if (!this.stopped && !this.fault) await job();
    }).catch(error => {
      if (error instanceof SaveFailure) { this.fault = true; this.cancelCpu(); this.host?.setUnavailable(true, Date.now()); this.broadcast(); }
      this.notice = reason(error);
    }).finally(() => { if (!this.stopped) this.changed(); });
  }
  async initialize(invite: string | null) {
    this.build = await sha256(canonicalJson(__ENGINE_BUILD__));
    if (this.stopped) return;
    this.room = invite;
    const savedHost = sessionStorage.getItem(HOST_KEY);
    const savedGuest = sessionStorage.getItem(GUEST_KEY);
    if (savedHost && (!invite || JSON.parse(savedHost).identity.room === invite)) {
      this.host = await FriendHost.restore(savedHost, __ENGINE_BUILD__, this.hostStore, Date.now());
      this.role = "host"; this.seat = 0; this.room = this.host.identity.room;
      this.status = this.host.status();
    } else if (savedGuest) {
      const saved = JSON.parse(savedGuest) as GuestSave;
      if ((!invite || invite === saved.room) && ROOM_ID.test(saved.room)) {
        if (saved.build !== this.build) throw Error("This room was saved by a different game build.");
        if (saved.pending && !validCommand(saved.pending)) throw Error("Invalid saved move.");
        this.pending = saved.pending; this.room = saved.room; this.seat = saved.seat; this.role = "guest";
        if (saved.start) this.replica = await History.restore(saved.start, saved.records, __ENGINE_BUILD__);
      }
    }
    if (this.stopped) return;
    this.hydrated = true;
    this.timer = window.setInterval(() => this.tick(), TICK_MS);
    window.addEventListener("pagehide", this.sleep);
    window.addEventListener("offline", this.sleep);
    window.addEventListener("online", this.wake);
    window.addEventListener("pageshow", this.wake);
    document.addEventListener("freeze", this.sleep);
    document.addEventListener("resume", this.wake);
    if (this.role) await this.connect();
    this.changed();
  }
  create() {
    this.enqueue(async () => {
      if (this.role || !this.hydrated) return;
      const identity = await createIdentity();
      if (this.stopped) return;
      this.host = new FriendHost(identity, __ENGINE_BUILD__, this.hostStore, Date.now());
      this.host.save();
      this.role = "host"; this.seat = 0; this.room = identity.room;
      this.status = this.host.status();
      await this.connect();
    });
  }
  join(room: string) {
    this.enqueue(async () => {
      if (this.role || !this.hydrated || !ROOM_ID.test(room)) return;
      this.role = "guest"; this.room = room;
      guestToken(room); this.saveGuest();
      await this.connect();
    });
  }
  private saveGuest() {
    if (this.role !== "guest" || this.stopped) return;
    const value: GuestSave = { room: this.room!, build: this.build, seat: this.seat, pending: this.pending,
      start: this.replica?.start ?? null, records: this.replica?.records ?? [] };
    write(sessionStorage, GUEST_KEY, value);
  }
  private scheduleRetry() {
    if (this.stopped || this.fault || this.manualRetryOnly || this.reconnectTimer || !this.role) return;
    const delay = Math.min(1000 * 2 ** Math.min(this.retries++, 4), 15000);
    this.reconnectTimer = window.setTimeout(() => { this.reconnectTimer = 0; this.retry(); }, delay);
  }
  retry() { this.manualRetryOnly = false; this.enqueue(() => this.connect()); }
  private async connect() {
    if (this.opening || this.stopped || !this.room || !this.role) return;
    this.opening = true;
    try {
      const [{ Peer }] = await Promise.all([import("peerjs"), this.ice.refreshIfDue()]);
      if (this.stopped) return;
      if (this.peer?.disconnected && !this.peer.destroyed) { this.peer.reconnect(); return; }
      if (this.peer && !this.peer.destroyed) {
        if (this.role === "guest" && !this.guest && this.peer.open) this.dial(this.peer);
        return;
      }
      this.notice = this.history ? "Reconnecting to the room…" : "Connecting to the room service…";
      const peer = new Peer(this.role === "host" ? this.room : "li4g-" + randomToken(), { debug: 0, config: this.ice.config });
      this.peer = peer;
      const current = () => !this.stopped && this.peer === peer;
      clearTimeout(this.brokerTimer);
      this.brokerTimer = window.setTimeout(() => {
        if (current() && !peer.open && !this.links.size) {
          this.notice = "Room service unavailable. Retry the connection.";
          peer.destroy(); this.scheduleRetry(); this.changed();
        }
      }, 15000);
      peer.on("open", () => {
        if (!current()) return;
        clearTimeout(this.brokerTimer);
        this.brokerOpen = true;
        if (this.role === "guest" && !this.guest && !this.manualRetryOnly) this.dial(peer);
        else if (this.role === "host") { this.notice = ""; this.broadcast(); }
        this.changed();
      });
      peer.on("connection", conn => {
        if (!current() || this.role !== "host" || conn.metadata?.protocol !== VERSION || this.links.size >= 8) { conn.close(); return; }
        this.watch(conn, false);
      });
      peer.on("disconnected", () => {
        if (!current()) return;
        this.brokerOpen = false;
        this.updateAvailability();
        if (!this.links.size) this.notice = "Room service disconnected. Retrying…";
        this.scheduleRetry(); this.changed();
      });
      peer.on("error", err => {
        if (!current()) return;
        if (!this.links.size || !this.brokerOpen || this.role === "guest" && this.guest?.stage !== "member") {
          this.notice = err.type === "peer-unavailable" ? "Host unavailable. Check the invite or retry." : "Room service unavailable. Retry the connection.";
          if (this.role === "guest" && this.guest?.stage !== "member" && this.guest) this.drop(this.guest);
        }
        this.scheduleRetry(); this.changed();
      });
      peer.on("close", () => { if (current()) { this.brokerOpen = false; this.updateAvailability(); this.scheduleRetry(); this.changed(); } });
    } finally { this.opening = false; }
  }
  private dial(peer: Peer) {
    this.watch(peer.connect(this.room!, { reliable: true, serialization: "raw", metadata: { protocol: VERSION } }), true);
  }
  private watch(conn: DataConnection, outbound: boolean) {
    const now = performance.now();
    const link: Link = { conn, stage: "hello", seat: null, nonce: "", timer: 0, lastSeen: now, lastSent: now, statusAt: now };
    this.links.set(conn, link);
    if (outbound) this.guest = link;
    link.timer = window.setTimeout(() => {
      if (outbound) this.notice = this.ice.joinFailure;
      this.drop(link);
    }, 20000);
    conn.on("open", () => {
      if (outbound && this.links.has(conn)) {
        link.nonce = randomToken();
        this.send(link, { type: "hello", nonce: link.nonce, build: this.build });
      }
    });
    conn.on("data", data => {
      if (this.queued >= 32) { this.drop(link); return; }
      const receivedAt = performance.now();
      this.enqueue(async () => {
        if (!this.links.has(conn) || link.stage === "retired") return;
        try {
          const message = decode(data);
          link.lastSeen = receivedAt;
          if (this.host) await this.hostMessage(link, message);
          else await this.guestMessage(link, message);
        } catch (error) {
          if (error instanceof SaveFailure) throw error;
          if (outbound) {
            this.manualRetryOnly = true;
            clearTimeout(this.reconnectTimer); this.reconnectTimer = 0;
            this.notice = reason(error);
            this.drop(link);
          } else {
            this.send(link, { type: "error", reason: reason(error).slice(0, 160) });
            // Let the error frame flush before closing the channel.
            window.setTimeout(() => this.drop(link), 50);
          }
        }
      });
    });
    conn.on("close", () => this.drop(link));
    conn.on("error", () => this.drop(link));
    const rtc = conn.peerConnection;
    rtc?.addEventListener("connectionstatechange", () => {
      if (rtc.connectionState === "failed" && outbound && link.stage === "hello" && this.links.has(conn)) this.notice = this.ice.joinFailure;
      if (rtc.connectionState === "failed" || rtc.connectionState === "closed") this.drop(link);
    });
  }
  private send(link: Link, message: Message | string): boolean {
    if (!link.conn.open || !this.links.has(link.conn)) return false;
    try {
      link.conn.send(typeof message === "string" ? message : encode(message));
      link.lastSent = performance.now();
      return true;
    } catch { this.drop(link); return false; }
  }
  private drop(link: Link) {
    if (!this.links.delete(link.conn)) return;
    clearTimeout(link.timer);
    link.conn.close();
    if (this.stopped) return;
    if (this.guest === link) {
      this.guest = undefined; this.synchronized = false; this.pulling = false; this.pendingSent = false;
      if (!this.notice) this.notice = "Host disconnected. Reconnecting…";
      this.scheduleRetry();
    }
    if (this.host && link.seat !== null) this.enqueue(async () => {
      if ([...this.links.values()].some(l => l.seat === link.seat)) return;
      this.updateAvailability();
      await this.host!.advance(Date.now());
      this.host!.detach(link.seat!); this.broadcast();
    });
    this.changed();
  }
  private async hostMessage(link: Link, m: ReceivedMessage) {
    const host = this.host!;
    if (link.stage === "hello" && m.type === "hello") {
      if (m.build !== this.build) throw Error("Game versions differ. Both players should reload.");
      link.stage = "joining";
      this.send(link, { type: "proof", key: host.identity.publicKey, signature: await prove(host.identity, m.nonce) });
      return;
    }
    if (link.stage === "joining" && m.type === "join") {
      const member = await sha256(m.token);
      if (!this.links.has(link.conn)) return;
      await host.advance(Date.now());
      const seat = host.attach(member);
      link.seat = seat; link.stage = "member"; clearTimeout(link.timer);
      for (const other of this.links.values()) if (other !== link && other.seat === seat) {
        this.send(other, { type: "replaced" });
        other.seat = null; other.stage = "retired";
        window.setTimeout(() => this.drop(other), 100);
      }
      this.send(link, { type: "seat", seat });
      this.broadcast(); return;
    }
    if (link.stage !== "member" || link.seat === null) throw Error("Seat handshake required.");
    if (m.type === "pulse") return;
    if (m.type === "away") { this.drop(link); return; }
    const seat = link.seat;
    await host.advance(Date.now());
    switch (m.type) {
      case "resync": link.status = undefined; break;
      case "pick": link.seat = host.pick(seat, m.seat); this.send(link, { type: "seat", seat: link.seat }); break;
      case "ready": host.setReady(seat, m.ready, m.revision); break;
      case "command": {
        const accepted = await host.command(seat, m.value);
        // The commit acknowledges a new command. A retry of an older one gets a fresh head.
        if (!accepted) this.send(link, { type: "receipt", id: m.value.id, accepted: false });
        else if (link.status && link.status.revision > m.value.base) link.status = undefined;
        break;
      }
      case "pull": {
        const h = host.history;
        if (!h || h.hashAt(m.index) !== m.hash) throw Error("Room histories disagree. Your verified replay is available.");
        const entry = h.records[m.index];
        if (entry) this.send(link, { type: "events", id: entry.id, index: m.index, events: h.batches[m.index] });
        return;
      }
      default: throw Error("Unexpected player message.");
    }
    this.broadcast();
  }
  private async guestMessage(link: Link, m: ReceivedMessage) {
    if (m.type === "error") throw Error(m.reason);
    if (m.type === "proof" && link.stage === "hello") {
      if (!await verifyHost(this.room!, link.nonce, m.key, m.signature)) throw Error("Unable to verify this host.");
      link.stage = "joining";
      this.send(link, { type: "join", token: guestToken(this.room!) }); return;
    }
    if (m.type === "seat" && (link.stage === "joining" || link.stage === "member") && m.seat > 0) {
      this.seat = m.seat; link.stage = "member"; clearTimeout(link.timer);
      this.notice = ""; this.retries = 0; this.saveGuest(); return;
    }
    if (link.stage !== "member") throw Error("Host handshake required.");
    if (m.type === "status" && link.resync) {
      // Earlier replies on this ordered channel precede the fresh snapshot.
      // Retry any outstanding pull or command from the last verified move.
      this.pulling = false;
      this.pendingSent = false;
      link.resync = undefined;
    } else if (link.resync === "needed") {
      link.resync = "requested";
      this.send(link, { type: "resync" });
    }
    if (m.type === "pulse") return;
    if (m.type === "replaced") {
      this.manualRetryOnly = true;
      clearTimeout(this.reconnectTimer); this.reconnectTimer = 0;
      this.notice = "Your seat is open in another tab. Retry to take it back here.";
      this.drop(link); return;
    }
    if (m.type === "receipt") {
      if (!m.accepted && this.pending?.id === m.id) {
        this.pending = null; this.pendingSent = false; this.saveGuest();
        this.notice = "That action is no longer available. Check the current position.";
      }
      return;
    }
    if (m.type === "events") {
      if (!this.replica || !this.pulling || m.index !== this.replica.records.length) throw Error("Unexpected replay sequence.");
      const next = await this.replica.verify(m.id, m.events);
      if (!this.links.has(link.conn)) return;
      this.replica.install(next);
      this.pulling = false; this.syncGuest(link, true); return;
    }
    if (m.type !== "status" && m.type !== "update") throw Error("Unexpected host message.");
    if (m.type === "update" && link.resync) return;
    const status = m.type === "status" ? m.value : applyStatusUpdate(link.status, m.fields);
    if (this.replica && !equalCanonical(status.start, this.replica.start)) throw Error("Room setup changed.");
    if (status.start && !this.replica) {
      this.replica = await History.create(status.start, __ENGINE_BUILD__);
      this.saveGuest();
    }
    let appliedCommit = false;
    if (m.type === "update" && m.commit) {
      if (!link.status?.start || status.revision !== link.status.revision + 1) {
        // A missed status could also contain a seat or pause change. Recover both it and the journal.
        this.synchronized = false;
        link.resync = "requested";
        this.send(link, { type: "resync" });
        return;
      }
      if (!this.pulling && this.replica?.records.length === status.revision - 1) {
        const next = await this.replica.verifyRecord({ ...m.commit, hash: status.hash! });
        if (!this.links.has(link.conn)) return;
        this.replica.install(next);
        appliedCommit = true;
      }
    }
    link.status = status;
    link.statusAt = link.lastSeen;
    this.status = status;
    this.syncGuest(link, appliedCommit);
  }
  private syncGuest(link: Link, changedHistory = false) {
    const h = this.replica, s = link.status;
    const confirmedPending = this.pending && h?.records[this.pending.base]?.id === this.pending.id;
    if (confirmedPending) { this.pending = null; this.pendingSent = false; }
    if (confirmedPending || changedHistory) this.saveGuest();
    if (!s || link.resync) return;
    if (this.notice === WAITING_FOR_HOST) this.notice = "";
    if (h && (h.records.length > s.revision || h.records.length === s.revision && s.hash !== h.hash)) {
      throw Error("Room histories disagree. Your verified replay is available.");
    }
    this.synchronized = !h || h.records.length === s.revision;
    if (!this.synchronized && h && !this.pulling) {
      this.pulling = true;
      this.send(link, { type: "pull", index: h.records.length, hash: h.hash });
    } else if (this.synchronized && this.pending && !this.pendingSent) {
      this.pendingSent = true;
      this.send(link, { type: "command", value: this.pending });
    }
  }
  private updateAvailability() {
    const hasGuest = [...this.links.values()].some(link => link.stage === "member");
    const unavailable = this.fault || this.sleeping || !navigator.onLine || !this.brokerOpen && !hasGuest;
    if (this.host && unavailable !== this.host.unavailable) this.host.setUnavailable(unavailable, Date.now());
  }
  private broadcast(correctAfterSleep = false) {
    if (!this.host || this.stopped) return;
    this.updateAvailability();
    this.status = this.host.status();
    this.synchronized = !this.fault;
    const history = this.host.history;
    const clockRunning = this.status.remaining !== null && !this.status.paused && !history?.game.result;
    const now = performance.now();
    for (const link of this.links.values()) {
      if (link.stage !== "member") continue;
      const previous = link.status;
      const commit = previous?.start && previous.revision + 1 === this.status.revision ? history?.records[previous.revision] : undefined;
      const correctClock = clockRunning && (correctAfterSleep || now - link.statusAt >= CLOCK_CORRECTION_MS);
      const frame = encodeStatus(previous, this.status, { commit, correctClock });
      if (frame && this.send(link, frame)) {
        link.status = this.status;
        link.statusAt = now;
      }
    }
    this.scheduleCpu();
  }
  private scheduleCpu() {
    const h = this.host?.history;
    const player = h?.game.players[h.game.turn];
    if (h && !h.game.result && Object.values(h.game.players).some(p => p.isCPU)) preloadEngine();
    const needed = h && player && !h.game.result && !this.host!.paused && !this.fault &&
      (player.isCPU || player.kingStatus === "walking");
    const head = needed ? h.hash : "";
    if (head === this.cpuHead) return;
    this.cancelCpu(); this.cpuHead = head;
    if (!needed) return;
    this.cancelCpu = scheduleComputer(h, this.room!, action => this.enqueue(async () => {
      const host = this.host!;
      await host.advance(Date.now());
      if (!host.paused && host.history?.hash === head && this.cpuHead === head) await host.commit(crypto.randomUUID(), action);
      this.broadcast();
    }));
  }
  private tick() {
    if (this.tickQueued || this.fault) return;
    if (this.role && !this.sleeping && navigator.onLine) void this.ice.refreshIfDue();
    this.tickQueued = true;
    this.enqueue(async () => {
      this.tickQueued = false;
      const now = performance.now();
      if (this.host) {
        const resumed = now - this.previousTick > SLEEP_GAP_MS;
        for (const link of this.links.values()) {
          if (this.host.unavailable || resumed) link.lastSeen = now;
          else if (link.stage === "member" && now - link.lastSeen > SLEEP_GAP_MS) this.drop(link);
        }
        this.previousTick = now;
        await this.host.advance(Date.now()); this.host.checkpoint(); this.broadcast(resumed);
      } else if (this.guest?.stage === "member" && now - this.guest.lastSeen > SLEEP_GAP_MS) {
        this.synchronized = false; this.notice = WAITING_FOR_HOST;
        this.guest.resync = "needed";
        if (now - this.guest.lastSeen > SLEEP_GAP_MS * 3) this.drop(this.guest);
      } else if (!this.sleeping && this.synchronized && this.guest?.status && this.replica) {
        this.status = projectClocks(this.guest.status, this.replica.game, now - this.guest.statusAt);
      }
      for (const link of this.links.values()) {
        if (link.stage === "member" && now - link.lastSent >= IDLE_PULSE_MS) this.send(link, { type: "pulse" });
      }
    });
  }
  private sleep = () => {
    this.sleeping = true;
    if (this.guest?.stage === "member") this.send(this.guest, { type: "away" });
    this.host?.setUnavailable(true, Date.now());
    this.cancelCpu(); this.cpuHead = "";
    this.broadcast();
    this.synchronized = false;
    try { this.host?.checkpoint(); } catch { this.fault = true; }
    this.changed();
  };
  private wake = () => {
    this.sleeping = false;
    this.updateAvailability();
    if (!this.manualRetryOnly) this.retry();
    this.broadcast();
  };
  configure(clock: Preset, seat?: PlayerColor, level?: number) {
    this.enqueue(() => { this.host?.configure(clock, seat, level); this.broadcast(); });
  }
  pick(seat: PlayerColor) { if (this.guest) this.send(this.guest, { type: "pick", seat }); }
  ready(value: boolean) {
    if (this.guest && this.status) this.send(this.guest, { type: "ready", ready: value, revision: this.status.lobbyRevision });
  }
  start() {
    this.enqueue(async () => {
      if (!this.host) return;
      await this.host.start(Date.now());
      // Only the host reports, so each friend game counts once.
      trackEvent("li4chess_friend_game_started");
      this.broadcast();
    });
  }
  act(action: Intention) {
    this.enqueue(async () => {
      if (this.seat === null || !this.history || this.history.game.result || !this.synchronized || this.status?.paused || this.pending) return;
      const command = { id: crypto.randomUUID(), base: this.history.records.length, action };
      if (this.host) {
        await this.host.advance(Date.now());
        if (!await this.host.command(this.seat, command)) this.notice = "That action is no longer available.";
        this.broadcast();
      } else if (this.guest) {
        this.pending = command; this.saveGuest();
        this.pendingSent = true; this.send(this.guest, { type: "command", value: command });
      }
    });
  }
  close() {
    this.stopped = true; this.cancelCpu();
    this.ice.close();
    clearInterval(this.timer); clearTimeout(this.reconnectTimer); clearTimeout(this.brokerTimer);
    window.removeEventListener("pagehide", this.sleep); window.removeEventListener("offline", this.sleep);
    window.removeEventListener("online", this.wake); window.removeEventListener("pageshow", this.wake);
    document.removeEventListener("freeze", this.sleep); document.removeEventListener("resume", this.wake);
    for (const link of this.links.values()) this.drop(link);
    this.peer?.destroy();
  }
  leave() {
    this.close();
    if (this.role !== "guest") {
      sessionStorage.removeItem(HOST_KEY); sessionStorage.removeItem(HOST_KEY + ".clock");
    }
    if (this.role !== "host") sessionStorage.removeItem(GUEST_KEY);
    location.assign(import.meta.env.BASE_URL);
  }
}
