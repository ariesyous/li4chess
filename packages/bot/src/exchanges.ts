import { ALL_COLORS, applyMoveToBoard, captureValue, findKingSquare, isSquareAttacked, legalCaptures } from "@li4chess/engine";
import type { GameState } from "@li4chess/engine";

// A knight for a pawn qualifies. A pawn or a one-point promoted queen alone doesn't.
const MIN_LOSS = 2;

/**
 * Largest net loss to a single opponent capture after a legal root move.
 * Threats can overlap, so don't add them or charge for the same piece twice.
 * Ignore losses below MIN_LOSS to keep ordinary pawn play in the search.
 * Any opponent may get a capture before we move again, even beyond the search.
 * Inspect the whole army, including pieces whose defender just moved away.
 * Later seats and recaptures are estimates on an otherwise unchanged board.
 */
export function exchangeLoss(before: GameState, after: GameState): number {
  if (after.result) return 0;
  const us = before.turn;
  const earned = after.players[us].score - before.players[us].score;
  // Preserve our pending mating attacks. Opening a line for a different
  // army's check alone would leave the mate points with that army.
  if (ALL_COLORS.some(color => {
    const player = after.players[color];
    if (color === us || player.status !== "active" || !player.noMoveCause) return false;
    const king = findKingSquare(after.board, color);
    return king !== null && isSquareAttacked(after.board, king, us);
  })) return 0;

  let worst = 0;
  for (const color of ALL_COLORS) {
    if (color === us || after.players[color].status !== "active") continue;
    for (const take of legalCaptures(after, color)) {
      if (take.captured?.owner !== us) continue;
      const loss = captureValue(take.captured) - earned;
      if (loss < MIN_LOSS || loss <= worst) continue;

      // Project only the exchange, without advancing the turn out of order.
      // A pinned defender or a king that would walk into check cannot recapture.
      const board = applyMoveToBoard(after.board, take);
      const canRecapture = legalCaptures({ ...after, board }, us).some(reply => reply.to === take.to);
      const net = loss - (canRecapture ? captureValue(board[take.to]!) : 0);
      if (net >= MIN_LOSS) worst = Math.max(worst, net);
    }
  }
  return worst;
}

export function leavesPieceHanging(before: GameState, after: GameState): boolean {
  return exchangeLoss(before, after) > 0;
}
