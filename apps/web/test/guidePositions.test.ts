import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  ALL_COLORS, PieceType, PlayerColor, VALID_SQUARES, applyMoveRequest, captureValue, claimWin, legalMoves, localSquare,
} from "@li4chess/engine";
import { CPU_POLICIES, type CpuLevel } from "@li4chess/bot";
import { difficultyName } from "../src/components/CpuDifficultySelect.js";
import {
  afterCapture, afterRecapture, armyLayout, beforeCapture, beforeTripleCheck, coordinates, openingIdeas, openingRoundOne,
  openingRoundTwo, playOpening, promotionTo, queenAndKingSquares, startingBoard, teachingPosition, tripleCheckFrom, tripleCheckTo,
} from "../src/content/guidePositions.js";
import { HYBRID_POLICIES } from "../src/game/hybridPolicy.js";

const guide = (slug: string) => readFileSync(new URL(`../learn/${slug}/index.html`, import.meta.url), "utf8");
const visibleText = (source: string) => source.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("published guide examples", () => {
  it("shows the real 160-square board and all four starting armies", () => {
    expect(VALID_SQUARES).toHaveLength(160);
    expect(startingBoard.turn).toBe(PlayerColor.Red);
    for (const owner of ALL_COLORS) {
      expect(startingBoard.board.filter(piece => piece?.owner === owner)).toHaveLength(16);
      expect(startingBoard.board[localSquare(owner, 3, 0)]?.type).toBe(PieceType.Queen);
      expect(startingBoard.board[localSquare(owner, 4, 0)]?.type).toBe(PieceType.King);
    }
  });

  it("promotes on the stated eighth rank in every orientation with a one-point Queen", () => {
    const targets = ["f8", "h9", "i7", "g6"];
    for (const owner of ALL_COLORS) {
      const from = localSquare(owner, 2, 6), to = localSquare(owner, 2, 7);
      const state = { ...teachingPosition([[from, { type: PieceType.Pawn, owner, hasMoved: true }]]), turn: owner };
      const after = applyMoveRequest(state, { from, to });
      expect(coordinates(to)).toBe(targets[owner]);
      expect(after.board[to]).toMatchObject({ type: PieceType.Queen, promotedFrom: PieceType.Pawn, owner });
      expect(captureValue(after.board[to]!)).toBe(1);
    }
    expect(coordinates(promotionTo)).toBe("f8");
  });

  it("allows both capture-trap moves and the two intervening quiet King moves", () => {
    expect(beforeCapture.turn).toBe(PlayerColor.Red);
    expect(afterCapture.players[PlayerColor.Red].score).toBe(5);
    expect(afterRecapture.moveHistory.map(move => `${coordinates(move.from)}-${coordinates(move.to)}`))
      .toEqual(["h4-j4", "a7-b7", "g14-h14", "m7-j4"]);
    expect(afterRecapture.players[PlayerColor.Red].score).toBe(5);
    expect(afterRecapture.players[PlayerColor.Green].score).toBe(9);
    expect(afterRecapture.awardLedger.map(award => [award.rule, award.recipient, award.delta]))
      .toEqual([["capture", PlayerColor.Red, 5], ["capture", PlayerColor.Green, 9]]);
  });

  it("keeps the eliminated 40-point player above the 30-v-8 Claim Win example", () => {
    const state = teachingPosition([]);
    const players = { ...state.players,
      0: { ...state.players[0], status: "checkmated" as const, score: 40 },
      1: { ...state.players[1], score: 30 }, 2: { ...state.players[2], score: 8 },
      3: { ...state.players[3], status: "checkmated" as const, score: 0 } };
    const result = claimWin({ ...state, players }, PlayerColor.Blue).result;
    expect(result?.winner).toBe(PlayerColor.Red);
    expect(result?.placements.map(({ color, score, place }) => [color, score, place]))
      .toEqual([[0, 40, 1], [1, 30, 2], [2, 28, 3], [3, 0, 4]]);
  });

  it("lists the starting squares printed in the board setup guide", () => {
    expect(ALL_COLORS.map(armyLayout)).toEqual([
      { back: ["d1 Rook", "e1 Knight", "f1 Bishop", "g1 Queen", "h1 King", "i1 Bishop", "j1 Knight", "k1 Rook"],
        pawns: ["d2", "e2", "f2", "g2", "h2", "i2", "j2", "k2"], queen: "g1", king: "h1" },
      { back: ["a11 Rook", "a10 Knight", "a9 Bishop", "a8 Queen", "a7 King", "a6 Bishop", "a5 Knight", "a4 Rook"],
        pawns: ["b11", "b10", "b9", "b8", "b7", "b6", "b5", "b4"], queen: "a8", king: "a7" },
      { back: ["k14 Rook", "j14 Knight", "i14 Bishop", "h14 Queen", "g14 King", "f14 Bishop", "e14 Knight", "d14 Rook"],
        pawns: ["k13", "j13", "i13", "h13", "g13", "f13", "e13", "d13"], queen: "h14", king: "g14" },
      { back: ["n4 Rook", "n5 Knight", "n6 Bishop", "n7 Queen", "n8 King", "n9 Bishop", "n10 Knight", "n11 Rook"],
        pawns: ["m4", "m5", "m6", "m7", "m8", "m9", "m10", "m11"], queen: "n7", king: "n8" },
    ]);
    expect(queenAndKingSquares.map(coordinates)).toEqual(["g1", "h1", "a8", "a7", "h14", "g14", "n7", "n8"]);
    // 196 squares minus four 3x3 corners; the centre block plus four arms gives the same count.
    expect(196 - 4 * 9).toBe(VALID_SQUARES.length);
    expect(8 * 8 + 4 * 3 * 8).toBe(160);
    const page = guide("four-player-chess-board-setup");
    const table = page.slice(page.indexOf("<tbody>"), page.indexOf("</tbody>"));
    const rows = [...table.matchAll(/<tr><th scope="row">([^<]+)<\/th><td>([^<]+)<\/td><td>([^<]+)<\/td><td>([^<]+)<\/td><td>([^<]+)<\/td><\/tr>/g)];
    expect(rows).toHaveLength(9);
    rows.slice(0, 8).forEach((row, index) => {
      ALL_COLORS.forEach(color => expect(row[2 + color]).toBe(armyLayout(color).back[index].split(" ")[0]));
      expect(row[1]).toBe(armyLayout(0).back[index].split(" ")[1]);
    });
    const ranges = ALL_COLORS.map(color => {
      const squares = armyLayout(color).pawns.slice().sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
      return `${squares[0]}–${squares.at(-1)}`;
    });
    // Blue and Green pawns sort numerically, Red and Yellow alphabetically: compare as sets of endpoints.
    expect(rows[8].slice(2).map(cell => cell.split("–").sort().join("–")))
      .toEqual(ranges.map(range => range.split("–").sort().join("–")));
  });

  it("plays the two-round opening example legally with no captures or checks", () => {
    const state = playOpening();
    expect(state.moveHistory.map(move => `${coordinates(move.from)}-${coordinates(move.to)}`))
      .toEqual(["g2-g4", "b8-d8", "h13-h11", "m7-k7", "j1-i3", "a5-c6", "e14-f12", "n10-l9"]);
    expect(state.moveHistory.every(move => move.isCheck.length === 0 && move.eliminates.length === 0)).toBe(true);
    expect(state.board.filter(Boolean)).toHaveLength(64);
    expect(state.turn).toBe(PlayerColor.Red);
    expect(state.awardLedger).toEqual([]);
    expect(openingRoundOne).toHaveLength(4);
    expect(openingRoundTwo).toHaveLength(4);
  });

  it("offers every first-move idea as a legal move for its own army", () => {
    for (const idea of openingIdeas) {
      const state = { ...startingBoard, turn: idea.owner };
      const legal = legalMoves(state);
      for (const move of [idea.queenPawn, idea.kingPawn, idea.queensideKnight, idea.kingsideKnight]) {
        expect(legal.some(candidate => candidate.from === move.from && candidate.to === move.to)).toBe(true);
      }
    }
    const page = visibleText(guide("four-player-chess-openings"));
    for (const { queenPawn, kingPawn, queensideKnight, kingsideKnight } of openingIdeas) {
      const text = (move: { from: number; to: number }) => `${coordinates(move.from)}–${coordinates(move.to)}`;
      for (const move of [queenPawn, kingPawn]) expect(page).toContain(text(move));
      for (const move of [queensideKnight, kingsideKnight]) expect(page).toContain(`N${text(move)}`);
    }
  });

  it("scores the capture-and-triple-check example as 5 + 20, or 5 + 5 with a Queen", () => {
    const rook = applyMoveRequest(beforeTripleCheck, { from: tripleCheckFrom, to: tripleCheckTo });
    expect(rook.awardLedger.map(award => [award.rule, award.recipient, award.delta])).toEqual([
      ["capture", PlayerColor.Red, 5], ["multi-check", PlayerColor.Red, 20]]);
    expect(rook.players[PlayerColor.Red].score).toBe(25);
    const queenBoard = beforeTripleCheck.board.slice();
    queenBoard[tripleCheckFrom] = { type: PieceType.Queen, owner: PlayerColor.Red, hasMoved: true };
    const queen = applyMoveRequest({ ...beforeTripleCheck, board: queenBoard }, { from: tripleCheckFrom, to: tripleCheckTo });
    expect(queen.awardLedger.map(award => [award.rule, award.delta])).toEqual([["capture", 5], ["multi-check", 5]]);
  });
});

describe("computer level table in the play-against-computer guide", () => {
  const page = guide("play-four-player-chess-against-computer");
  // Unlisted tiers from older games show as "Level N"; the rest are the menu, in order.
  const menu = ([1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const satisfies readonly CpuLevel[])
    .filter(level => difficultyName(level) !== `Level ${level}`);

  it("matches the difficulty menu and the browser engine limits", () => {
    const time = (ms: number | null) => ms! >= 1000 ? `${ms! / 1000} s` : `${ms} ms`;
    const rows = [...page.matchAll(/<tr><th scope="row">([^<]+)<\/th><td>([^<]+)<\/td><td>([^<]+)<\/td><td>(\d+)<\/td><\/tr>/g)];
    expect(rows.map(row => row.slice(1))).toEqual(menu.map(level => [difficultyName(level), time(CPU_POLICIES[level].timeMs),
      HYBRID_POLICIES[level].nodeBudget.toLocaleString("en-US"), String(HYBRID_POLICIES[level].maxDepth)]));
  });

  it("names the default and never refers to numbered levels", () => {
    expect(visibleText(page)).toContain(`three ${difficultyName()} computers`);
    expect(page).not.toMatch(/\blevels?[ -]\d|\b10 (computer )?levels|1 to 10|1-10|ten (difficulty )?levels/i);
  });
});
