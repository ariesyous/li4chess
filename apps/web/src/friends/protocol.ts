import { isSquareOnBoard, type PlayerColor } from "@li4chess/engine";
import { equalCanonical, type ActionRequest, type ReplayEventV2 } from "@li4chess/protocol";
import { readActionRequest } from "../game/actionRequest.js";

export const VERSION = "li4chess-p2p-v1";
export const MAX_COMMANDS = 2048;
export const ROOM_ID = /^li4f1-[a-f0-9]{64}$/;
export const PRESETS = {
  untimed: { label: "Untimed", initialMs: 0, incrementMs: 0 },
  rapid3: { label: "3 min + 2 sec", initialMs: 180000, incrementMs: 2000 },
  rapid5: { label: "5 min + 5 sec", initialMs: 300000, incrementMs: 5000 },
  rapid10: { label: "10 min + 5 sec", initialMs: 600000, incrementMs: 5000 },
} as const;
export type Preset = keyof typeof PRESETS;
export interface Start { seed: string; levels: number[]; clock: Preset }
export interface Seat { human: boolean; connected: boolean; ready: boolean; level: number }
export interface Status {
  seats: Seat[]; clock: Preset; lobbyRevision: number; start: Start | null;
  revision: number; hash: string | null; remaining: number[] | null; banks: number[] | null; paused: boolean;
}
const STATUS_FIELDS = ["seats", "clock", "lobbyRevision", "start", "revision", "hash", "remaining", "banks", "paused"] as const satisfies readonly (keyof Status)[];
export type Intention = { type: "move"; from: number; to: number } | { type: "resign" } | { type: "claimWin" };
export interface Command { id: string; base: number; action: Intention }
export type Message =
  | { type: "pulse" | "resync" | "away" | "replaced" }
  | { type: "hello"; nonce: string; build: string }
  | { type: "proof"; key: string; signature: string }
  | { type: "join"; token: string }
  | { type: "seat"; seat: PlayerColor }
  | { type: "pick"; seat: PlayerColor }
  | { type: "ready"; revision: number; ready: boolean }
  | { type: "status"; value: Status }
  | { type: "command"; value: Command }
  | { type: "pull"; index: number; hash: string }
  | { type: "events"; index: number; id: string; events: ReplayEventV2[] }
  | { type: "receipt"; id: string; accepted: boolean }
  | { type: "error"; reason: string };
export interface CommittedAction { id: string; request: ActionRequest }
export type ReceivedMessage = Message | { type: "update"; fields: Record<string, unknown>; commit?: CommittedAction };

const HASH = /^sha256:[a-f0-9]{64}$/;
const ID = /^[0-9a-f-]{36}$/;
export const secret = (x: unknown): x is string => typeof x === "string" && /^[a-f0-9]{64}$/.test(x);
const hash = (x: unknown): x is string => typeof x === "string" && HASH.test(x);
export const integer = (x: unknown, max: number): x is number => Number.isSafeInteger(x) && Number(x) >= 0 && Number(x) <= max;
export const preset = (x: unknown): x is Preset => typeof x === "string" && Object.hasOwn(PRESETS, x);
export function four<T>(x: unknown, check: (item: unknown) => item is T): x is T[] {
  return Array.isArray(x) && x.length === 4 && x.every(check);
}
export function object(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}
function keys(x: Record<string, unknown>, ...fields: string[]): boolean {
  return Object.keys(x).length === fields.length && fields.every(k => Object.hasOwn(x, k));
}
export function validStart(x: unknown): x is Start {
  return object(x) && keys(x, "seed", "levels", "clock") && typeof x.seed === "string" && /^[0-9a-f]{8}$/.test(x.seed)
    && preset(x.clock) && four(x.levels, (n): n is number => integer(n, 10))
    && x.levels[0] === 0 && x.levels.filter(n => n === 0).length >= 2;
}
function validSeat(x: unknown): x is Seat {
  return object(x) && keys(x, "level", "human", "connected", "ready") && integer(x.level, 10) && x.level > 0
    && typeof x.human === "boolean" && typeof x.connected === "boolean" && typeof x.ready === "boolean";
}
function validStatus(x: unknown): x is Status {
  if (!object(x) || !keys(x, ...STATUS_FIELDS)
      || !four(x.seats, validSeat) || !preset(x.clock) || !integer(x.lobbyRevision, Number.MAX_SAFE_INTEGER)
      || !integer(x.revision, MAX_COMMANDS) || typeof x.paused !== "boolean") return false;
  if (x.start === null) return x.hash === null && x.revision === 0 && x.remaining === null && x.banks === null;
  if (!validStart(x.start) || x.clock !== x.start.clock || !hash(x.hash)) return false;
  return x.clock === "untimed" ? x.remaining === null && x.banks === null :
    four(x.remaining, (n): n is number => integer(n, 86400000)) && four(x.banks, (n): n is number => integer(n, 60000));
}
export function validCommand(x: unknown): x is Command {
  if (!object(x) || !keys(x, "id", "base", "action") || typeof x.id !== "string" || !ID.test(x.id)
      || !integer(x.base, MAX_COMMANDS) || !object(x.action)) return false;
  const a = x.action;
  if (a.type === "claimWin" || a.type === "resign") return keys(a, "type");
  return a.type === "move" && keys(a, "type", "from", "to") && integer(a.from, 195) && integer(a.to, 195)
    && isSquareOnBoard(a.from) && isSquareOnBoard(a.to);
}

function validMessage(x: unknown): boolean {
  if (!object(x)) return false;
  switch (x.type) {
    case "pulse": case "resync": case "away": case "replaced": return keys(x, "type");
    case "hello": return keys(x, "type", "nonce", "build") && secret(x.nonce) && hash(x.build);
    case "proof": return keys(x, "type", "key", "signature") && typeof x.key === "string" && /^[a-f0-9]{130}$/.test(x.key)
      && typeof x.signature === "string" && /^[a-f0-9]{128}$/.test(x.signature);
    case "join": return keys(x, "type", "token") && secret(x.token);
    case "seat": case "pick": return keys(x, "type", "seat") && integer(x.seat, 3);
    case "ready": return keys(x, "type", "revision", "ready") && integer(x.revision, Number.MAX_SAFE_INTEGER) && typeof x.ready === "boolean";
    case "status": return keys(x, "type", "value") && validStatus(x.value);
    case "command": return keys(x, "type", "value") && validCommand(x.value);
    case "pull": return keys(x, "type", "index", "hash") && integer(x.index, MAX_COMMANDS) && hash(x.hash);
    case "events": return keys(x, "type", "index", "id", "events") && integer(x.index, MAX_COMMANDS)
      && typeof x.id === "string" && ID.test(x.id) && Array.isArray(x.events) && x.events.length > 0 && x.events.length <= 32;
    case "receipt": return keys(x, "type", "id", "accepted") && typeof x.id === "string" && ID.test(x.id) && typeof x.accepted === "boolean";
    case "error": return keys(x, "type", "reason") && typeof x.reason === "string" && x.reason.length <= 160;
    default: return false;
  }
}
// One complete command per pull. No unbounded state snapshots or replay-sized data-channel messages.
const MAX_FRAME = 60_000;
const PULSE = ".";
const STATUS_DELTA = "~";
function boundedFrame(value: string): string {
  if (new TextEncoder().encode(value).length > MAX_FRAME) throw Error("Room message is too large.");
  return value;
}
export function encode(message: Message): string {
  if (message.type === "pulse") return PULSE;
  return boundedFrame(JSON.stringify({ version: VERSION, message }));
}
/** Each reliable, ordered member channel starts with its own full snapshot. */
export function encodeStatus(previous: Status | undefined, current: Status,
  { commit, correctClock = false }: { commit?: CommittedAction; correctClock?: boolean } = {}): string | null {
  if (!previous) return encode({ type: "status", value: current });
  const changed = STATUS_FIELDS.filter(key => key !== "remaining" && key !== "banks" &&
    previous[key] !== current[key] && !equalCanonical(previous[key], current[key]));
  if (!changed.length && !(correctClock && current.remaining)) return null;
  const delta: Record<string, unknown> = Object.fromEntries(changed.map(key => [key, current[key]]));
  if (current.remaining) {
    delta.remaining = current.remaining;
    delta.banks = current.banks;
  }
  if (commit) delta.commit = { id: commit.id, request: commit.request };
  return boundedFrame(STATUS_DELTA + JSON.stringify(delta));
}
export function applyStatusUpdate(previous: Status | undefined, fields: Record<string, unknown>): Status {
  if (!previous) throw Error("Room update requires an initial status.");
  const next = { ...previous, ...fields };
  if (!validStatus(next) || (next.remaining !== null && (!Object.hasOwn(fields, "remaining") || !Object.hasOwn(fields, "banks")))) {
    throw Error("Invalid room status update.");
  }
  return next;
}
export function decode(raw: unknown): ReceivedMessage {
  if (raw === PULSE) return { type: "pulse" };
  if (typeof raw !== "string" || raw.length > MAX_FRAME || new TextEncoder().encode(raw).length > MAX_FRAME) throw Error("Invalid room message.");
  if (raw.startsWith(STATUS_DELTA)) {
    const delta: unknown = JSON.parse(raw.slice(STATUS_DELTA.length));
    if (!object(delta) || !Object.keys(delta).length) throw Error("Invalid room status update.");
    if (!Object.hasOwn(delta, "commit")) return { type: "update", fields: delta };
    const { commit, ...fields } = delta;
    if (!object(commit) || !keys(commit, "id", "request") || typeof commit.id !== "string" || !ID.test(commit.id)
        || !integer(fields.revision, MAX_COMMANDS) || fields.revision === 0 || !hash(fields.hash)) throw Error("Invalid room action.");
    return { type: "update", fields, commit: { id: commit.id, request: readActionRequest(commit.request) } };
  }
  const data: unknown = JSON.parse(raw);
  if (!object(data) || !keys(data, "version", "message") || data.version !== VERSION || !validMessage(data.message)) {
    throw Error("Incompatible room message. Reload the game and retry.");
  }
  return data.message as Message;
}
