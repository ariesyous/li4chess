import { chooseBoundedCpuMove, exchangeLoss, MAX_CPU_THINK_MS } from "@li4chess/bot";
import { applyMove } from "@li4chess/engine";
import { deserializeGameState, sha256 } from "@li4chess/protocol";
import { validRequest } from "./cpuContract.js";
import type { CpuResponse, CpuStarted } from "./cpuContract.js";
import { chooseHybrid, hybridCapability } from "@li4chess/tetrarch-engine/hybrid";
import type { AdvisorySearch } from "@li4chess/tetrarch-engine/hybrid";
import { HYBRID_POLICIES } from "./hybridPolicy.js";

/** Validated Worker entry boundary, also exercisable without a browser. */
export async function runCpuJob(value: unknown, started: (message: CpuStarted) => void, adviser?: AdvisorySearch): Promise<CpuResponse> {
  if (!validRequest(value)) throw new Error("Invalid CPU request");
  const request = value;
  if (await sha256(request.stateJson) !== request.stateId) throw new Error("CPU state identity mismatch");
  const state = deserializeGameState(request.stateJson);
  if (state.turn !== request.seat || !state.players[state.turn].isCPU) throw new Error("CPU seat mismatch");
  if (adviser && request.engine !== "native" && hybridCapability(state).canAdvise) {
    // Loading is covered by the host watchdog. Search-start means assets are ready,
    // or initialization failed and the native fallback is about to run.
    try { await adviser.prepare?.(); } catch { /* chooseHybrid records the failed load and selects native search. */ }
  }
  started({ type: "started", version: 1, requestId: request.requestId, gameId: request.gameId, stateId: request.stateId, seat: request.seat });
  const searchStart = performance.now();
  // Leave a small margin to publish the completed iteration before host termination.
  const timeMs = request.budget.timeMs === null ? null : Math.min(request.budget.timeMs, MAX_CPU_THINK_MS - 250);
  // Adviser and in-Worker recovery share the turn's allowance.
  const remaining = () => timeMs === null ? null : Math.max(0, timeMs - (performance.now() - searchStart));
  const native = (s: typeof state) => chooseBoundedCpuMove(s, request.difficulty, {
    ...request.budget, timeMs: remaining(),
  });
  let result: { move: ReturnType<typeof native>["move"]; diagnostics: CpuResponse["diagnostics"] };
  if (adviser && request.engine !== "native") {
    const policy = HYBRID_POLICIES[request.difficulty];
    // The adviser can consume its entire soft limit. Leave enough of the
    // existing clock to compare alternatives, including in a double attack.
    const review = request.difficulty >= 3;
    const reserve = review && timeMs ? Math.min(200, timeMs * 0.2) : 0;
    let fallback: ReturnType<typeof native> | undefined;
    const chosen = await chooseHybrid(state, adviser, s => {
      fallback = native(s); return { move: fallback.move, stats: { ...fallback.diagnostics } };
    }, { ...policy, ...(timeMs ? { timeMs: timeMs - reserve } : {}) });
    let fallbackReason = chosen.stats.fallbackReason;
    // A legal adviser move can still give away a piece. Only replace it with
    // a completed, safer native choice inside the same turn allowance.
    const loss = !chosen.stats.fallback && review && remaining() !== 0
      ? exchangeLoss(state, applyMove(state, chosen.move)) : 0;
    if (loss > 0) {
      const alternative = native(state);
      if (!alternative.diagnostics.fallback) {
        const after = applyMove(state, alternative.move);
        if (after.result ? after.result.winner === state.turn : exchangeLoss(state, after) < loss) {
          fallback = alternative;
          fallbackReason = "hanging-piece";
        }
      }
    }
    const elapsedMs = performance.now() - searchStart;
    if (fallback) {
      result = { move: fallback.move, diagnostics: { ...fallback.diagnostics, engine: "native", fallbackReason, elapsedMs } };
    } else {
      const { nodes, depth } = chosen.stats.external!;
      result = { move: chosen.move, diagnostics: { engine: "tetrarch", nodes, completedDepth: depth, elapsedMs,
        stopped: nodes >= policy.nodeBudget ? "nodes" : depth >= policy.maxDepth ? "depth" : "time", fallback: false } };
    }
  } else {
    const reply = native(state); result = { ...reply, diagnostics: { ...reply.diagnostics, engine: "native" } };
  }
  const response: CpuResponse = {
    type: "result", version: 1, requestId: request.requestId, gameId: request.gameId,
    stateId: request.stateId, seat: request.seat,
    move: { from: result.move.from, to: result.move.to, ...(result.move.promotion ? { promotion: result.move.promotion } : {}) },
    diagnostics: result.diagnostics,
  };
  return response;
}
