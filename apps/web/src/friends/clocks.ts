import { ALL_COLORS, type GameState } from "@li4chess/engine";
import type { Status } from "./protocol.js";

export const CLOCK_CORRECTION_MS = 15_000;

/** Project the display from the last host sample. Only the host can commit a deadline. */
export function projectClocks(sample: Status, game: GameState, elapsedMs: number): Status {
  if (!sample.remaining || !sample.banks || sample.paused || game.result) return sample;
  const elapsed = Math.max(0, Math.floor(elapsedMs));
  const remaining = [...sample.remaining], banks = [...sample.banks];
  for (const color of ALL_COLORS) {
    if (game.players[color].status !== "active") continue;
    if (color === game.turn) remaining[color] = Math.max(0, remaining[color] - elapsed);
    if (sample.seats[color].human && !sample.seats[color].connected) banks[color] = Math.max(0, banks[color] - elapsed);
  }
  return { ...sample, remaining, banks };
}
