import { ALL_COLORS, createInitialState, legalMoves, localSquare, nextColor, PieceType } from "@li4chess/engine";
import { describe, expect, it } from "vitest";
import { premoveOptions } from "../src/game/useMoveInput.js";

describe.each(ALL_COLORS)("premove hints for seat %i", seat => {
  const at = (file: number, rank: number) => localSquare(seat, file, rank);
  const state = { ...createInitialState(), turn: nextColor(seat) };

  it("offers the two pushes and potential pawn captures, without touching the position", () => {
    const options = premoveOptions(state, seat);
    expect(options.get(at(3, 1))).toEqual(new Set([at(3, 2), at(3, 3), at(2, 2), at(4, 2)]));
    expect(options.has(at(0, 0))).toBe(false);
    expect([...options.keys()].every(from => state.board[from]?.owner === seat)).toBe(true);
    expect(state).toEqual({ ...createInitialState(), turn: nextColor(seat) });
  });

  it("can anticipate a recapture on a threatened friendly square", () => {
    const board = state.board.slice();
    const defender = at(3, 1), target = at(4, 2);
    board[target] = board[at(4, 1)];
    board[at(4, 1)] = null;
    expect(premoveOptions({ ...state, board }, seat).get(defender)).not.toContain(target);
    board[at(4, 4)] = { type: PieceType.Rook, owner: state.turn, hasMoved: true };
    expect(premoveOptions({ ...state, board }, seat).get(defender)).toContain(target);
    expect(legalMoves({ ...state, board }, seat).some(m => m.from === defender && m.to === target)).toBe(false);
  });

  it("uses existing castling rights and rejects an inactive seat", () => {
    const board = state.board.slice();
    board[at(5, 0)] = board[at(6, 0)] = null;
    const from = at(4, 0), to = at(6, 0);
    expect(premoveOptions({ ...state, board }, seat).get(from)).toContain(to);
    const castlingRights = { ...state.castlingRights, [seat]: { queenside: true, kingside: false } };
    expect(premoveOptions({ ...state, board, castlingRights }, seat).get(from)).not.toContain(to);
    const players = { ...state.players, [seat]: { ...state.players[seat], status: "resigned", kingStatus: "walking" } };
    expect(premoveOptions({ ...state, players }, seat).size).toBe(0);
  });
});
