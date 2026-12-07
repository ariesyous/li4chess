import { isSquareOnBoard } from "@li4chess/engine";
import type { ActionRequest } from "@li4chess/protocol";

function fields(value: unknown, required: string[], optional: string[] = []): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid game action.");
  const object = value as Record<string, unknown>;
  if (required.some(key => !Object.hasOwn(object, key)) || Object.keys(object).some(key => !required.includes(key) && !optional.includes(key))) {
    throw new Error("Invalid game action fields.");
  }
  return object;
}
export function readActionRequest(value: unknown): ActionRequest {
  if (!value || typeof value !== "object") throw new Error("Invalid game action.");
  const type = (value as { type?: unknown }).type;
  const extra = type === "move" ? ["move"] : type === "timeout" ? ["clock"] : type === "disconnectForfeit" ? ["disconnect"] : [];
  const action = fields(value, ["type", "actor", ...extra]);
  if (!["move", "randomKingMove", "resign", "timeout", "disconnectForfeit", "claimWin"].includes(String(type)) ||
      !Number.isInteger(action.actor) || Number(action.actor) < 0 || Number(action.actor) > 3) throw new Error("Invalid game action type or seat.");
  if (type === "move") {
    const move = fields(action.move, ["from", "to"], ["promotion"]);
    if (![move.from, move.to].every(square => Number.isInteger(square) && isSquareOnBoard(Number(square))) ||
      (move.promotion !== undefined && move.promotion !== "Q")) throw new Error("Invalid move intention.");
  }
  if (type === "timeout" && fields(action.clock, ["remainingMs"]).remainingMs !== 0) throw new Error("Invalid timeout fact.");
  if (type === "disconnectForfeit") {
    const fact = fields(action.disconnect, ["bankMs", "remainingMs", "cumulativeDisconnectedMs"]);
    if (fact.bankMs !== 60000 || fact.remainingMs !== 0 || !Number.isSafeInteger(fact.cumulativeDisconnectedMs) || Number(fact.cumulativeDisconnectedMs) < 60000) {
      throw new Error("Invalid disconnect fact.");
    }
  }
  return action as unknown as ActionRequest;
}
