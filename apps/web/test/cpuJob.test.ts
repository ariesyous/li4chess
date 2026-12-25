import { expect, it, vi } from "vitest";
import { applyMoveRequest, createInitialState, legalMoves } from "@li4chess/engine";
import { serializeGameState, sha256 } from "@li4chess/protocol";
import { runCpuJob } from "../src/game/cpuJob.js";
import type { CpuRequest } from "../src/game/cpuContract.js";
import { toMailbox } from "@li4chess/tetrarch-engine";
import { CPU_POLICIES, exchangeLoss } from "@li4chess/bot";
import { HYBRID_POLICIES } from "../src/game/hybridPolicy.js";

async function request(state = createInitialState({ isCPU: { 0: true, 1: false, 2: false, 3: false } })): Promise<CpuRequest> {
  const stateJson = serializeGameState(state);
  return { type: "search", version: 1, requestId: "r", gameId: "g", stateId: await sha256(stateJson), stateJson, seat: state.turn,
    difficulty: 1, budget: { maxDepth: 1, nodeBudget: 0, timeMs: null } };
}
it("validates state-v2 and returns an identified legal intention with diagnostics", async () => {
  const input = await request(), started = vi.fn();
  const result = await runCpuJob(input, started);
  expect(started).toHaveBeenCalledTimes(1);
  expect(result).toMatchObject({ requestId: "r", gameId: "g", stateId: input.stateId, seat: 0, diagnostics: { nodes: 0, fallback: true } });
  expect(legalMoves(createInitialState()).some(m => m.from === result.move.from && m.to === result.move.to)).toBe(true);
});
it("uses the adviser by default, rejects its illegal move, and honors native recovery requests", async () => {
  const input = await request(), move = legalMoves(createInitialState())[0];
  const search = vi.fn(async () => ({ best: toMailbox(move.from) | (toMailbox(move.to)<<8),
    nodes: 1000, depth: 2, elapsedMs: 5, nnueLoaded: true, score: 0, pv: [] }));
  expect((await runCpuJob(input,()=>{}, {search})).diagnostics).toMatchObject({engine:"tetrarch",nodes:1000,completedDepth:2});
  search.mockResolvedValueOnce({best:0,nodes:1000,depth:2,elapsedMs:5,nnueLoaded:true,score:0,pv:[]});
  expect((await runCpuJob(input,()=>{}, {search})).diagnostics).toMatchObject({engine:"native",fallbackReason:"illegal-external-move"});
  await runCpuJob({...input,engine:"native"},()=>{}, {search});
  expect(search).toHaveBeenCalledTimes(2);
});
it("rejects malformed requests, budget, hash, state, and unauthorized seat before searching", async () => {
  const input = await request(), started = vi.fn();
  const invalidState = "{}";
  for (const value of [null, {}, { ...input, difficulty: 11 }, { ...input, difficulty: 1.5 }, { ...input, budget: { ...input.budget, nodeBudget: Infinity } },
    { ...input, stateId: `sha256:${"0".repeat(64)}` }, { ...input, seat: 1 },
    { ...input, stateJson: invalidState, stateId: await sha256(invalidState) }]) {
    await expect(runCpuJob(value, started)).rejects.toThrow();
  }
  const human = serializeGameState(createInitialState());
  await expect(runCpuJob({ ...input, stateJson: human, stateId: await sha256(human) }, started)).rejects.toThrow("seat");
  expect(started).not.toHaveBeenCalled();
});
it("routes level 10 with its larger adviser budget", async () => {
  const input = { ...await request(), difficulty: 10 as const, budget: CPU_POLICIES[10] };
  const move = legalMoves(createInitialState())[0];
  const search = vi.fn(async (..._args: unknown[]) => ({ best: toMailbox(move.from) | (toMailbox(move.to) << 8),
    nodes: 100000, depth: 14, elapsedMs: 5, nnueLoaded: true, score: 0, pv: [] }));
  expect((await runCpuJob(input, () => {}, { search })).diagnostics).toMatchObject({ engine: "tetrarch", nodes: 100000, completedDepth: 14 });
  expect(search).toHaveBeenCalledWith(expect.objectContaining({ budget: { ...HYBRID_POLICIES[10], timeMs: 9550 } }), undefined);
});
it("does not grant a fresh native allowance after the adviser exhausts the search time", async () => {
  const input = { ...await request(), difficulty: 10 as const, budget: CPU_POLICIES[10] };
  let clock = 0;
  const now = vi.spyOn(performance, "now").mockImplementation(() => clock);
  try {
    const search = vi.fn(async () => {
      clock = 10000;
      return { best: 0, nodes: 100, depth: 1, elapsedMs: 10000, nnueLoaded: true, score: 0, pv: [] };
    });
    const result = await runCpuJob(input, () => {}, { search });
    expect(result.diagnostics).toMatchObject({ engine: "native", nodes: 0, completedDepth: 0, stopped: "time", fallbackReason: "illegal-external-move" });
    expect(legalMoves(createInitialState()).some(move => move.from === result.move.from && move.to === result.move.to)).toBe(true);
  } finally { now.mockRestore(); }
});

// From a replay-verified level-6 opening. After k2-k4 Green alone can take
// en passant, so both Blue and Yellow go through the native fallback.
const opening = [[19, 33], [113, 114], [191, 162], [82, 81], [23, 37],
  [57, 58], [172, 158], [54, 53], [24, 52]];

async function fromOpening(moves: number[][], difficulty: 3 | 6) {
  let state = createInitialState({ isCPU: { 0: true, 1: true, 2: true, 3: true } });
  for (const [from, to] of moves) state = applyMoveRequest(state, { from, to });
  const input: CpuRequest = { ...await request(state), difficulty, budget: { maxDepth: 2, nodeBudget: 2048, timeMs: null } };
  return { state, input };
}

it.each([3, 6] as const)("L%i avoids giving a bishop or queen for a pawn beyond the fallback horizon", async difficulty => {
  const search = vi.fn();
  for (const moves of [opening, [...opening, [70, 18]]]) {
    const { state, input } = await fromOpening(moves, difficulty);
    const result = await runCpuJob(input, () => {}, { search });
    expect(result.diagnostics).toMatchObject({ engine: "native", fallbackReason: "unsupported-state", completedDepth: 2 });
    const after = applyMoveRequest(state, result.move);
    const attacker = state.turn === 1 ? 0 : 1;
    expect(legalMoves(after, attacker).filter(m => m.captured?.owner === state.turn && m.captured.type !== "P")).toEqual([]);
  }
  expect(search).not.toHaveBeenCalled();
});

// Substitute a single push so the adviser can search the same bishop raid.
const singlePush = [...opening.slice(0, -1), [24, 38]];
const raid = { from: 70, to: 18 };
const adviseRaid = async () => ({ best: toMailbox(raid.from) | (toMailbox(raid.to) << 8),
  nodes: 1000, depth: 3, elapsedMs: 5, nnueLoaded: true, score: 0, pv: [] });

// Mixed-level arena game b4-r3, Green to play at ply 60. The queen on g3
// and rook on l11 are both attacked. All 53 moves expose material.
const doubleAttack = [
  [24,38],[141,142],[175,147],[82,81],[23,37],[126,114],[191,162],[54,53],[9,36],[56,72],
  [178,164],[110,109],[38,52],[57,58],[186,159],[97,136],[19,33],[99,101],[190,85],[136,94],
  [6,19],[114,85],[147,133],[94,19],[4,31],[112,99],[172,158],[19,49],[20,34],[99,129],
  [174,160],[49,75],[5,125],[98,100],[187,161],[139,123],[125,65],[85,73],[177,163],[138,137],
  [31,47],[113,115],[192,190],[152,150],[47,59],[70,18],[164,151],[75,62],[59,32],[18,3],
  [133,119],[153,151],[32,3],[100,22],[119,105],[62,34],[7,22],[73,85],[105,91],
];

it("saves the queen when every move loses material, even after the adviser uses its allowance", async () => {
  const { state, input } = await fromOpening(doubleAttack, 6);
  const queenRaid = { from: 34, to: 160 }, saveQueen = { from: 34, to: 33 };
  const moves = legalMoves(state);
  const loss = (m: typeof queenRaid) => exchangeLoss(state, applyMoveRequest(state, m));
  expect(loss(queenRaid)).toBe(8);
  expect(loss(saveQueen)).toBe(4);
  expect(Math.min(...moves.map(loss))).toBe(4);
  const budget = { ...CPU_POLICIES[6], maxDepth: 1, nodeBudget: moves.length };
  let clock = 0;
  const now = vi.spyOn(performance, "now").mockImplementation(() => clock);
  try {
    const result = await runCpuJob({ ...input, budget }, () => {}, { async search({ budget: limit }) {
      clock += limit.timeMs!;
      return { ...await adviseRaid(), best: toMailbox(queenRaid.from) | (toMailbox(queenRaid.to) << 8) };
    } });
    expect(result).toMatchObject({ move: saveQueen, diagnostics: {
      engine: "native", fallbackReason: "hanging-piece", completedDepth: 1, nodes: moves.length,
    } });
    const alreadyBest = await runCpuJob({ ...input, budget }, () => {}, { async search() {
      return { ...await adviseRaid(), best: toMailbox(saveQueen.from) | (toMailbox(saveQueen.to) << 8) };
    } });
    expect(alreadyBest).toMatchObject({ move: saveQueen, diagnostics: { engine: "tetrarch" } });
  } finally { now.mockRestore(); }
});

it("reviews a legal adviser capture that drops the bishop to the last opponent", async () => {
  const { state, input } = await fromOpening(singlePush, 3);
  const exposed = applyMoveRequest(state, raid);
  expect(legalMoves(exposed, 0)).toContainEqual(expect.objectContaining({ from: 5, to: 18 }));
  const search = vi.fn(adviseRaid);
  const result = await runCpuJob(input, () => {}, { search });
  expect(search).toHaveBeenCalledOnce();
  expect(result.move).not.toEqual(raid);
  expect(result.diagnostics).toMatchObject({ engine: "native", fallbackReason: "hanging-piece" });
  const after = applyMoveRequest(state, result.move);
  expect(legalMoves(after, 0).filter(m => m.captured?.owner === state.turn && m.captured.type !== "P")).toEqual([]);
});

it("keeps the legal adviser move when a safer alternative cannot be verified", async () => {
  const { input } = await fromOpening(singlePush, 3);
  const result = await runCpuJob({ ...input, budget: { ...input.budget, nodeBudget: 1 } }, () => {}, { search: adviseRaid });
  expect(result).toMatchObject({ move: raid, diagnostics: { engine: "tetrarch" } });
  let clock = 0;
  const now = vi.spyOn(performance, "now").mockImplementation(() => clock);
  try {
    const search = async () => { clock = 250; return adviseRaid(); };
    const expired = await runCpuJob({ ...input, budget: CPU_POLICIES[3] }, () => {}, { search });
    expect(expired).toMatchObject({ move: raid, diagnostics: { engine: "tetrarch", elapsedMs: 250 } });
  } finally { now.mockRestore(); }
});
