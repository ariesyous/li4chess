import { applyMove, legalMoves, positionKey } from "@li4chess/engine";
import type { GameState, Move } from "@li4chess/engine";
import { DIFFICULTY_PRESETS } from "./difficulty.js";
import { evaluateFull, MATE_THRESHOLD } from "./evaluate.js";
import { exchangeLoss } from "./exchanges.js";
import { scoreMovesExactly } from "./search.js";

export type CpuLevel = keyof typeof DIFFICULTY_PRESETS;
export const MAX_CPU_THINK_MS = 10_000;
export interface CpuBudget { maxDepth: number; nodeBudget: number; timeMs: number | null }
export const CPU_POLICIES: Readonly<Record<CpuLevel, Readonly<CpuBudget & { label: string }>>> = {
  1: { label: "Beginner", maxDepth: 1, nodeBudget: 128, timeMs: 50 },
  2: { label: "Casual", maxDepth: 2, nodeBudget: 512, timeMs: 100 },
  3: { label: "Thoughtful", maxDepth: 3, nodeBudget: 2048, timeMs: 250 },
  4: { label: "Challenging", maxDepth: 4, nodeBudget: 8192, timeMs: 500 },
  5: { label: "Patient", maxDepth: 5, nodeBudget: 32768, timeMs: 1000 },
  6: { label: "Deep", maxDepth: 6, nodeBudget: 65536, timeMs: 2000 },
  7: { label: "Deeper", maxDepth: 7, nodeBudget: 131072, timeMs: 3500 },
  8: { label: "Intensive", maxDepth: 8, nodeBudget: 262144, timeMs: 5000 },
  9: { label: "Very intensive", maxDepth: 9, nodeBudget: 524288, timeMs: 7500 },
  10: { label: "Maximum", maxDepth: 10, nodeBudget: 1048576, timeMs: MAX_CPU_THINK_MS },
};
export interface CpuDiagnostics {
  nodes: number; completedDepth: number; elapsedMs: number;
  stopped: "depth" | "nodes" | "time"; fallback: boolean;
}

export function validateCpuBudget(value: CpuBudget): void {
  if (!value || !Number.isInteger(value.maxDepth) || value.maxDepth < 1 || value.maxDepth > CPU_POLICIES[10].maxDepth ||
      !Number.isInteger(value.nodeBudget) || value.nodeBudget < 0 || value.nodeBudget > CPU_POLICIES[10].nodeBudget ||
      (value.timeMs !== null && (!Number.isFinite(value.timeMs) || value.timeMs < 0 || value.timeMs > MAX_CPU_THINK_MS))) {
    throw new Error("Invalid CPU budget");
  }
}

/** Production evaluation, exact root scores and one budget for all search work.
 * Individual engine operations are indivisible; the host must enforce a watchdog.
 * Node-only mode is deterministic when supplied the same random function. */
export function chooseBoundedCpuMove(state: GameState, level: CpuLevel,
  limits: CpuBudget = CPU_POLICIES[level], random: () => number = Math.random,
  now: () => number = () => performance.now()): { move: Move; diagnostics: CpuDiagnostics } {
  validateCpuBudget(limits);
  if (!CPU_POLICIES[level] || state.result || state.players[state.turn].status !== "active") {
    throw new Error("CPU search requires an active turn and a valid level");
  }
  const start = now();
  const diagnostics: CpuDiagnostics = { nodes: 0, completedDepth: 0, elapsedMs: 0, stopped: "depth", fallback: true };
  const stop = Symbol("budget");
  const checkTime = () => {
    if (limits.timeMs !== null && now() - start >= limits.timeMs) { diagnostics.stopped = "time"; throw stop; }
  };
  const check = () => {
    if (diagnostics.nodes >= limits.nodeBudget) { diagnostics.stopped = "nodes"; throw stop; }
    checkTime();
  };
  const budget = { check, visit: () => { check(); diagnostics.nodes++; } };
  const moves = legalMoves(state);
  if (!moves.length) throw new Error("CPU turn has no legal moves");
  let chosen = moves[0];
  const config = DIFFICULTY_PRESETS[level];
  const publish = (move: Move, depth: number) => {
    chosen = move;
    diagnostics.completedDepth = depth;
    diagnostics.fallback = false;
  };
  // Static root evaluation shares the clock. The same Move objects are reused
  // at every depth, so a repeated candidate needs no new exchange analysis.
  const losses = new Map<Move, number>();
  const lossOf = (move: Move): number => {
    const cached = losses.get(move);
    if (cached !== undefined) return cached;
    checkTime();
    const loss = exchangeLoss(state, applyMove(state, move));
    losses.set(move, loss);
    return loss;
  };
  try {
    for (let depth = 1; depth <= limits.maxDepth; depth++) {
      check();
      const ranked = scoreMovesExactly(state, state.turn, moves, {
        maxDepth: depth, budget, evaluate: (s, c) => evaluateFull(s, c, config.evalWeights),
      });
      // If review runs out of time, keep the previous reviewed choice or,
      // on the first iteration, the best fully scored move.
      if (depth === 1) publish(ranked[0].move, depth);
      // Preserve decisive lines. Never substitute a known loss just to save material.
      const review = level >= 3 && Math.abs(ranked[0].value) < MATE_THRESHOLD;
      let best = 0;
      if (review) {
        // Search order breaks ties. When everything hangs, keep the cheapest
        // loss found so far even if the first review hits the clock.
        let least = Infinity;
        for (let i = 0; i < ranked.length && ranked[i].value > -MATE_THRESHOLD; i++) {
          const loss = lossOf(ranked[i].move);
          if (loss < least) {
            best = i;
            least = loss;
            if (depth === 1) publish(ranked[best].move, depth);
            if (least === 0) break;
          }
        }
      }
      publish(ranked[best].move, depth);
      const pool = ranked.slice(best, best + 8).filter(entry =>
        entry.value >= ranked[best].value - 0.5 &&
        (!review || (entry.value > -MATE_THRESHOLD && lossOf(entry.move) === lossOf(ranked[best].move))));
      const fresh: Move[] = [];
      for (const entry of pool) {
        check();
        const after = applyMove(state, entry.move);
        if (!(state.positionCounts[positionKey(after)] > 0)) fresh.push(entry.move);
      }
      const preferred = fresh.length ? fresh : pool.map(entry => entry.move);
      const count = Math.min(config.topK, preferred.length);
      chosen = random() < config.randomness ? preferred[Math.min(count - 1, Math.max(0, Math.floor(random() * count)))] : preferred[0];
    }
  } catch (error) { if (error !== stop) throw error; }
  diagnostics.elapsedMs = now() - start;
  return { move: chosen, diagnostics };
}
