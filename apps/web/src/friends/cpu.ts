import { CPU_POLICIES, type CpuLevel } from "@li4chess/bot";
import { claimSecuresSoleWin, legalMoves } from "@li4chess/engine";
import { serializeGameState, sha256, type ActionRequest } from "@li4chess/protocol";
import { requestHybridCpu } from "../game/cpuClient.js";
import type { History } from "./history.js";

export function scheduleComputer(history: History, room: string, play: (action: ActionRequest) => void) {
  const state = history.game, actor = state.turn;
  let cancelled = false;
  let stopWorker = () => {};
  const timer = setTimeout(async () => {
    if (state.players[actor].kingStatus === "walking") { play({ type: "randomKingMove", actor }); return; }
    if (claimSecuresSoleWin(state, actor)) { play({ type: "claimWin", actor }); return; }
    const legal = legalMoves(state, actor);
    const fallback = () => { if (!cancelled && legal.length) play({ type: "move", actor, move: { from: legal[0].from, to: legal[0].to } }); };
    try {
      const stateJson = serializeGameState(state), stateId = await sha256(stateJson);
      if (cancelled) return;
      const difficulty = (state.players[actor].cpuDifficulty ?? 3) as CpuLevel;
      stopWorker = requestHybridCpu({ type: "search", version: 1, requestId: crypto.randomUUID(), gameId: room,
        stateJson, stateId, seat: actor, difficulty, budget: CPU_POLICIES[difficulty] }, response => {
        if (cancelled) return;
        const move = response && legal.find(m => m.from === response.move.from && m.to === response.move.to && m.promotion === response.move.promotion);
        if (move) play({ type: "move", actor, move: { from: move.from, to: move.to } });
        else fallback();
      });
    } catch { fallback(); }
  }, 300);
  return () => { cancelled = true; clearTimeout(timer); stopWorker(); };
}
