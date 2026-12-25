import { ALL_COLORS, type GameState, type PlayerColor } from "@li4chess/engine";
import type { MoveMark } from "@li4chess/ui-kit";

/**
 * Where each opponent's latest move started and ended, by square. A newer move
 * takes over a shared square, so a mark never sits under someone else's piece.
 * Armies that can no longer move are left out.
 */
export function opponentMoveMarks(state: GameState, viewer: PlayerColor): ReadonlyMap<number, MoveMark> {
  const waiting = new Set(ALL_COLORS.filter(color => color !== viewer &&
    (state.players[color].status === "active" || state.players[color].kingStatus === "walking")));
  const marks = new Map<number, MoveMark>();
  const used = new Set<number>();
  for (let i = state.moveHistory.length - 1; i >= 0 && waiting.size; i--) {
    const { from, to, piece: { owner } } = state.moveHistory[i];
    if (waiting.delete(owner)) {
      if (!used.has(to)) marks.set(to, { owner, end: "to" });
      if (!used.has(from)) marks.set(from, { owner, end: "from" });
    }
    used.add(from).add(to);
  }
  return marks;
}
