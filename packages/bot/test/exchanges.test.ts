import { describe, expect, it } from "vitest";
import { applyMoveRequest, legalMoves, PieceType, PlayerColor, squareOf } from "@li4chess/engine";
import { chooseBoundedCpuMove } from "../src/bounded.js";
import { exchangeLoss, leavesPieceHanging } from "../src/exchanges.js";
import { place, position } from "./helpers.js";

const { Red, Blue, Yellow, Green } = PlayerColor;
const { King, Queen, Rook, Bishop, Knight, Pawn } = PieceType;
const kings = [place(King, Red, 7, 0), place(King, Blue, 0, 6),
  place(King, Yellow, 6, 13), place(King, Green, 13, 7)];
const raid = { from: squareOf(5, 5), to: squareOf(5, 8) };
const target = place(Pawn, Blue, 5, 8);
const attacker = place(Rook, Green, 5, 10);
const defender = place(Rook, Red, 7, 8);

describe("root exchange safety", () => {
  it("rejects a queen for a pawn even if we can take the cheaper attacker", () => {
    const state = position([...kings, place(Queen, Red, 5, 5), target, attacker, defender], Red);
    const after = applyMoveRequest(state, raid);
    expect(leavesPieceHanging(state, after)).toBe(true);
    expect(exchangeLoss(state, after)).toBe(3); // Queen minus pawn and recaptured rook.
    const budget = { maxDepth: 1, nodeBudget: legalMoves(state).length, timeMs: null };
    const { move, diagnostics } = chooseBoundedCpuMove(state, 3, budget, () => 0);
    expect(diagnostics).toMatchObject({ completedDepth: 1, nodes: budget.nodeBudget });
    expect(move).not.toMatchObject(raid);
    expect(leavesPieceHanging(state, applyMoveRequest(state, move))).toBe(false);
  });

  it("counts a fair rook exchange only when the defender can legally recapture", () => {
    const pieces = [...kings, place(Rook, Red, 5, 5), target, attacker, defender];
    const supported = position(pieces, Red);
    expect(leavesPieceHanging(supported, applyMoveRequest(supported, raid))).toBe(false);
    const pinned = position([...pieces, place(Rook, Yellow, 7, 10)], Red);
    expect(leavesPieceHanging(pinned, applyMoveRequest(pinned, raid))).toBe(true);
    expect(exchangeLoss(pinned, applyMoveRequest(pinned, raid))).toBe(4);
  });

  it("spots a queen left behind when a knight moves, ignoring dead and pinned attackers", () => {
    const pieces = [...kings.slice(0, 3), place(King, Green, 13, 10),
      place(Queen, Red, 5, 5), place(Knight, Red, 5, 6), attacker];
    const uncover = { from: squareOf(5, 6), to: squareOf(7, 7) };
    const state = position(pieces, Red);
    expect(leavesPieceHanging(state, applyMoveRequest(state, uncover))).toBe(true);
    const dead = position(pieces, Red, [Red, Blue, Yellow]);
    expect(leavesPieceHanging(dead, applyMoveRequest(dead, uncover))).toBe(false);
    const pinned = position([...pieces, place(Rook, Yellow, 3, 10)], Red);
    expect(leavesPieceHanging(pinned, applyMoveRequest(pinned, uncover))).toBe(false);
  });

  it("credits the actual award for a queen, including pawn provenance", () => {
    const state = position([...kings, place(Queen, Red, 5, 5), place(Queen, Blue, 5, 8), attacker], Red);
    expect(leavesPieceHanging(state, applyMoveRequest(state, raid))).toBe(false);
    const board = state.board.slice();
    board[raid.to] = { ...board[raid.to]!, promotedFrom: Pawn };
    const promoted = { ...state, board };
    expect(leavesPieceHanging(promoted, applyMoveRequest(promoted, raid))).toBe(true);
  });

  it("preserves a mating attack even when Blue could still rescue Yellow", () => {
    const state = position([...kings, place(Rook, Red, 3, 8), place(Bishop, Blue, 4, 12),
      ...[5, 6, 7].map(file => place(Pawn, Yellow, file, 12))], Red);
    const to = squareOf(3, 13);
    const after = applyMoveRequest(state, { from: squareOf(3, 8), to });
    expect(after.turn).toBe(Blue);
    expect(legalMoves(after, Yellow)).toEqual([]);
    expect(legalMoves(after, Blue).some(m => m.to === to)).toBe(true);
    expect(leavesPieceHanging(state, after)).toBe(false);
  });

  it("does not sacrifice a knight for another army's pending mate", () => {
    const state = position([...kings, place(Rook, Green, 3, 13), place(Knight, Red, 4, 13),
      place(Pawn, Blue, 2, 10), ...[5, 6, 7].map(file => place(Pawn, Yellow, file, 12))], Red);
    const after = applyMoveRequest(state, { from: squareOf(4, 13), to: squareOf(3, 11) });
    expect(after.players[Yellow].noMoveCause?.actor).toBe(Red);
    expect(legalMoves(after, Yellow)).toEqual([]);
    expect(leavesPieceHanging(state, after)).toBe(true);
  });
});
