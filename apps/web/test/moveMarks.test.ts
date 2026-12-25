import { ALL_COLORS, applyMoveRequest, createInitialState, type GameState, type Move, type PlayerColor } from "@li4chess/engine";
import type { MoveMark } from "@li4chess/ui-kit";
import { describe, expect, it } from "vitest";
import { opponentMoveMarks } from "../src/game/moveMarks.js";

// One quiet knight move per army, in turn order.
const opening = [[4, 31], [56, 72], [186, 159], [69, 81]] as const;
const play = (state: GameState, moves: readonly (readonly [number, number])[]) =>
  moves.reduce((s, [from, to]) => applyMoveRequest(s, { from, to }), state);
const history = (state: GameState, moves: readonly (readonly [PlayerColor, number, number])[]) => ({ ...state,
  moveHistory: moves.map(([owner, from, to]) => ({ piece: { owner }, from, to }) as unknown as Move) });

describe("opponent move marks", () => {
  it.each(ALL_COLORS)("show both ends of every other army's move to seat %i", viewer => {
    const marks = opponentMoveMarks(play(createInitialState(), opening), viewer);
    const expected = new Map<number, MoveMark>();
    opening.forEach(([from, to], owner) => {
      if (owner !== viewer) expected.set(from, { owner, end: "from" }).set(to, { owner, end: "to" });
    });
    expect(marks).toEqual(expected);
  });

  it("replace only the army that moved again", () => {
    const state = play(createInitialState(), [...opening, [31, 4], [72, 56]]);
    const marks = opponentMoveMarks(state, 0);
    expect([...marks].filter(([, mark]) => mark.owner === 1)).toEqual([[56, { owner: 1, end: "to" }], [72, { owner: 1, end: "from" }]]);
    expect(marks.get(159)).toEqual({ owner: 2, end: "to" });
    expect(marks.get(81)).toEqual({ owner: 3, end: "to" });
  });

  it("give a shared square to the newest move, including the viewer's own capture", () => {
    const base = createInitialState();
    // Yellow captures Blue's piece where it landed; then the viewer captures Green's.
    const marks = opponentMoveMarks(history(base, [[1, 10, 100], [2, 20, 100], [3, 30, 110], [0, 40, 110]]), 0);
    expect(marks).toEqual(new Map([[10, { owner: 1, end: "from" }], [20, { owner: 2, end: "from" }],
      [100, { owner: 2, end: "to" }], [30, { owner: 3, end: "from" }]]));
  });

  it("leave out a dead army and keep a King that still walks", () => {
    const base = history(createInitialState(), [[1, 10, 11], [2, 20, 21], [3, 30, 31]]);
    const players = { ...base.players, 1: { ...base.players[1], status: "checkmated" as const },
      2: { ...base.players[2], status: "resigned" as const, kingStatus: "walking" as const } };
    expect(new Set([...opponentMoveMarks({ ...base, players }, 0).values()].map(mark => mark.owner))).toEqual(new Set([2, 3]));
    expect(opponentMoveMarks(createInitialState(), 0).size).toBe(0);
  });
});
