import { ALL_COLORS, createInitialState, type GameState, type PlayerColor } from "@li4chess/engine";
import { canonicalJson, createReplay, engineState, readReplay, readReplayEvents, recordReplayAction } from "@li4chess/protocol";
import type { ActionRequest, EngineBuildIdentityV1, ReplayAction, ReplayEnvelopeV2, ReplayEventV2, RulesetStateV2 } from "@li4chess/protocol";
import { encode, MAX_COMMANDS, type Intention, type Start, validStart } from "./protocol.js";

export interface RecordEntry { id: string; request: ActionRequest; hash: string }
interface Advance { entry: RecordEntry; events: ReplayEventV2[]; state: RulesetStateV2 }
export function playerRequest(actor: PlayerColor, action: Intention): ActionRequest {
  return action.type === "move" ? { type: "move", actor, move: { from: action.from, to: action.to } } : { type: action.type, actor };
}
function intention(event: ReplayAction): ActionRequest {
  switch (event.type) {
    case "move": return playerRequest(event.actor, { type: "move", from: event.move.from, to: event.move.to });
    case "timeout": return { type: event.type, actor: event.actor, clock: event.clock };
    case "disconnectForfeit": return { type: event.type, actor: event.actor, disconnect: event.disconnect };
    default: return { type: event.type, actor: event.actor };
  }
}
export class History {
  readonly records: RecordEntry[] = [];
  readonly batches: ReplayEventV2[][] = [];
  state: RulesetStateV2;
  game: GameState;
  private constructor(readonly start: Start, readonly header: ReplayEnvelopeV2) {
    this.state = header.initialState;
    this.game = engineState(this.state);
  }
  static async create(start: Start, build: EngineBuildIdentityV1) {
    if (!validStart(start)) throw Error("Invalid room setup.");
    const levels = start.levels;
    const isCPU = { 0: !!levels[0], 1: !!levels[1], 2: !!levels[2], 3: !!levels[3] };
    const cpuDifficulty = Object.fromEntries(ALL_COLORS.filter(c => isCPU[c]).map(c => [c, levels[c]]));
    const initial = { ...createInitialState({ isCPU, cpuDifficulty }), randomSeed: start.seed };
    return new History(start, await createReplay(initial, build));
  }
  static async restore(start: Start, records: RecordEntry[], build: EngineBuildIdentityV1) {
    if (!Array.isArray(records) || records.length > MAX_COMMANDS) throw Error("Invalid saved room history.");
    const history = await History.create(start, build);
    for (const saved of records) {
      history.install(await history.verifyRecord(saved));
    }
    return history;
  }
  hashAt(index: number) {
    return index === 0 ? this.header.initialStateHash : this.records[index - 1]?.hash;
  }
  get hash() { return this.hashAt(this.records.length)!; }
  private checkId(id: string) {
    if (!/^[a-f0-9-]{36}$/.test(id) || this.records.length >= MAX_COMMANDS || this.records.some(entry => entry.id === id)) {
      throw Error("Invalid or repeated command.");
    }
  }
  async prepare(id: string, request: ActionRequest): Promise<Advance> {
    this.checkId(id);
    const { events, state } = await recordReplayAction(this.state, request);
    // Only acknowledge histories that can also be delivered to a recovering guest.
    encode({ type: "events", id, index: this.records.length, events });
    return { entry: { id, request, hash: events.at(-1)!.stateHashAfter }, events, state };
  }
  async verify(id: string, events: ReplayEventV2[]): Promise<Advance> {
    this.checkId(id);
    const actions = events.filter(e => !["scoreAward", "terminal", "abort"].includes(e.type));
    if (actions.length !== 1 || actions[0] !== events[0]) throw Error("Incomplete room command.");
    const state = await readReplayEvents(this.state, events);
    if (state.pendingEffects.length) throw Error("Incomplete score or result.");
    return { entry: { id, request: intention(events[0] as ReplayAction), hash: events.at(-1)!.stateHashAfter }, events, state };
  }
  async verifyRecord(record: RecordEntry): Promise<Advance> {
    const next = await this.prepare(record.id, record.request);
    if (next.entry.hash !== record.hash) throw Error("Room action does not match its verified position.");
    return next;
  }
  install(next: Advance) {
    this.records.push(next.entry);
    this.batches.push(next.events);
    this.state = next.state;
    this.game = engineState(next.state);
  }
  async export() {
    const result = this.game.result && { stateSchemaId: this.state.stateSchemaId, rulesetId: this.state.rulesetId, result: this.game.result };
    const replay = { ...this.header, events: this.batches.flat(), result, finalStateHash: this.hash };
    await readReplay(replay);
    return canonicalJson(replay);
  }
}
