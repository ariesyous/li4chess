import {
  ALL_COLORS, PieceType, PlayerColor, VALID_SQUARES, applyMoveRequest,
  captureValue, createInitialState, fileOf, isSquareOnBoard, localSquare, rankOf, squareOf,
} from "@li4chess/engine";
import type { GameState, Piece, Square } from "@li4chess/engine";

// Teaching checkpoints, not claims of reachability from a complete played game.
// The diagram generator and tests use these same engine-validated positions.
export function teachingPosition(pieces: readonly [Square, Piece][]): GameState {
  const initial = createInitialState();
  const board = initial.board.map(() => null) as (Piece | null)[];
  for (const color of ALL_COLORS) board[localSquare(color, 4, 0)] = { type: PieceType.King, owner: color, hasMoved: true };
  for (const [square, piece] of pieces) {
    if (!isSquareOnBoard(square) || board[square]) throw new Error("Invalid teaching placement");
    board[square] = piece;
  }
  return { ...initial, board, positionCounts: {},
    castlingRights: { 0: { kingside: false, queenside: false }, 1: { kingside: false, queenside: false },
      2: { kingside: false, queenside: false }, 3: { kingside: false, queenside: false } } };
}

export function coordinates(square: Square): string {
  return `${String.fromCharCode(97 + fileOf(square))}${rankOf(square) + 1}`;
}

const piece = (type: PieceType, owner: PlayerColor): Piece => ({ type, owner, hasMoved: true });
export const startingBoard = createInitialState();
export const promotionFrom = squareOf(5, 6); // f7, Red's seventh rank
export const promotionTo = squareOf(5, 7); // f8, Red's eighth rank
export const beforePromotion = teachingPosition([[promotionFrom, piece(PieceType.Pawn, PlayerColor.Red)]]);
export const afterPromotion = applyMoveRequest(beforePromotion, { from: promotionFrom, to: promotionTo });

export const captureFrom = squareOf(7, 3); // h4
export const captureTo = squareOf(9, 3); // j4
export const recaptureFrom = squareOf(12, 6); // m7
export const beforeCapture = teachingPosition([
  [captureFrom, piece(PieceType.Queen, PlayerColor.Red)],
  [captureTo, piece(PieceType.Rook, PlayerColor.Blue)],
  [recaptureFrom, piece(PieceType.Bishop, PlayerColor.Green)],
]);
export const afterCapture = applyMoveRequest(beforeCapture, { from: captureFrom, to: captureTo });
const blueWaits = applyMoveRequest(afterCapture, { from: localSquare(PlayerColor.Blue, 4, 0), to: squareOf(1, 6) });
const yellowWaits = applyMoveRequest(blueWaits, { from: localSquare(PlayerColor.Yellow, 4, 0), to: squareOf(7, 13) });
export const afterRecapture = applyMoveRequest(yellowWaits, { from: recaptureFrom, to: captureTo });

// Board setup: every square below comes from the engine's starting position.
const pieceNames: Record<PieceType, string> = {
  [PieceType.Pawn]: "pawn", [PieceType.Knight]: "Knight", [PieceType.Bishop]: "Bishop",
  [PieceType.Rook]: "Rook", [PieceType.Queen]: "Queen", [PieceType.King]: "King",
};
/** Back-rank squares (queenside to kingside, from the owner's seat) and the pawn line, in Red-frame coordinates. */
export function armyLayout(owner: PlayerColor) {
  const back = Array.from({ length: 8 }, (_, file) => localSquare(owner, file, 0));
  const pawns = Array.from({ length: 8 }, (_, file) => localSquare(owner, file, 1));
  const named = (square: Square) => `${coordinates(square)} ${pieceNames[startingBoard.board[square]!.type]}`;
  return { back: back.map(named), pawns: pawns.map(coordinates), queen: coordinates(back[3]), king: coordinates(back[4]) };
}
export const queenAndKingSquares = ALL_COLORS.flatMap(owner => [localSquare(owner, 3, 0), localSquare(owner, 4, 0)]);

// Openings: two quiet rounds written in each army's own frame, then shown in Red-frame coordinates.
export const openingRoundOne = ALL_COLORS.map(owner => ({ from: localSquare(owner, 3, 1), to: localSquare(owner, 3, 3) }));
export const openingRoundTwo = ALL_COLORS.map(owner => ({ from: localSquare(owner, 6, 0), to: localSquare(owner, 5, 2) }));
export const openingIdeas = ALL_COLORS.map(owner => ({
  owner,
  queenPawn: { from: localSquare(owner, 3, 1), to: localSquare(owner, 3, 3) },
  kingPawn: { from: localSquare(owner, 4, 1), to: localSquare(owner, 4, 3) },
  queensideKnight: { from: localSquare(owner, 1, 0), to: localSquare(owner, 2, 2) },
  kingsideKnight: { from: localSquare(owner, 6, 0), to: localSquare(owner, 5, 2) },
}));
export function playOpening(): GameState {
  let state = startingBoard;
  for (const move of [...openingRoundOne, ...openingRoundTwo]) state = applyMoveRequest(state, move);
  return state;
}

// Scoring: a Rook captures a Blue Bishop on g7 and, from that square, checks three Kings at once.
// The Bishop was screening the Yellow King from the file, so all three checks are new.
// The Green King sits on n7, level with Blue's King on a7.
const tripleKings = teachingPosition([[squareOf(6, 2), piece(PieceType.Rook, PlayerColor.Red)], [squareOf(6, 6), piece(PieceType.Bishop, PlayerColor.Blue)]]);
const tripleBoard = tripleKings.board.slice();
tripleBoard[localSquare(PlayerColor.Green, 4, 0)] = null;
tripleBoard[squareOf(13, 6)] = piece(PieceType.King, PlayerColor.Green);
export const beforeTripleCheck = { ...tripleKings, board: tripleBoard };
export const tripleCheckFrom = squareOf(6, 2); // g3
export const tripleCheckTo = squareOf(6, 6); // g7

// Fail generation as well as tests if an engine change invalidates a published example.
if (VALID_SQUARES.length !== 160 || startingBoard.board.filter(Boolean).length !== 64
  || afterPromotion.board[promotionTo]?.promotedFrom !== PieceType.Pawn
  || captureValue(afterPromotion.board[promotionTo]!) !== 1
  || afterCapture.players[PlayerColor.Red].score !== 5
  || afterRecapture.players[PlayerColor.Green].score !== 9) {
  throw new Error("Guide examples no longer match the rules engine; review the text and diagrams.");
}

export const guideDiagrams = [
  { name: "starting-board", title: "Four armies, one board", description: "The engine's starting position: Red at the bottom, Blue left, Yellow top and Green right. Arrows show each army's pawn direction. Turns go Red, Blue, Yellow, Green.",
    state: startingBoard, crop: [0, 13, 0, 13], highlights: [] as Square[],
    arrows: [[squareOf(7, 3), squareOf(7, 5)], [squareOf(3, 7), squareOf(5, 7)],
      [squareOf(6, 10), squareOf(6, 8)], [squareOf(10, 6), squareOf(8, 6)]], seats: true },
  { name: "red-promotion", title: "Promotion is closer than the far edge", description: "Cropped teaching position, viewed from Red. Red's pawn on f7 moves to f8 and automatically becomes a Queen. A later active capture of that Queen is worth one point.",
    state: beforePromotion, crop: [3, 8, 4, 9], highlights: [promotionTo], arrows: [[promotionFrom, promotionTo]], seats: false },
  { name: "capture-trap", title: "A five-point capture can cost nine", description: "Cropped teaching position. Red Queen h4 can capture Blue Rook j4 for five points. After quiet Blue and Yellow King moves, Green Bishop m7 can capture that Queen on j4 for nine points. Both captures are engine-validated legal moves.",
    state: beforeCapture, crop: [5, 13, 1, 9], highlights: [captureTo], arrows: [[captureFrom, captureTo], [recaptureFrom, captureTo]], seats: false },
  { name: "setup-kings-and-queens", title: "Where each King and Queen starts", description: "The starting position with the eight King and Queen squares outlined: Red Queen g1 and King h1, Blue Queen a8 and King a7, Yellow King g14 and Queen h14, Green Queen n7 and King n8. Each Queen is on its King's left as seen from that player's own seat.",
    state: startingBoard, crop: [0, 13, 0, 13], highlights: queenAndKingSquares as Square[], arrows: [] as [Square, Square][], seats: true },
  { name: "red-army", title: "Red's starting army", description: "Cropped starting position showing Red's sixteen pieces: on rank 1 from d to k are Rook, Knight, Bishop, Queen, King, Bishop, Knight and Rook, with eight pawns on rank 2. The Queen is on g1 and the King on h1.",
    state: startingBoard, crop: [3, 10, 0, 1], highlights: [] as Square[], arrows: [] as [Square, Square][], seats: false },
  { name: "opening-first-round", title: "A quiet first round", description: "The starting position with one arrow per army, numbered in turn order: Red g2 to g4, Blue b8 to d8, Yellow h13 to h11 and Green m7 to k7. Each army advances the pawn in front of its Queen two squares.",
    state: startingBoard, crop: [0, 13, 0, 13], highlights: [] as Square[], arrows: openingRoundOne.map(move => [move.from, move.to] as [Square, Square]), seats: false },
  { name: "rook-triple-check", title: "A capture that checks three Kings", description: "Cropped teaching position. The Red Rook on g3 captures a Blue Bishop on g7. From g7 it checks the Blue King on a7, the Green King on n7 and the Yellow King on g14 at once. The capture is worth 5 points and the three new checks, with no Queen involved, 20 more.",
    state: beforeTripleCheck, crop: [0, 13, 2, 13], highlights: [tripleCheckTo], arrows: [[tripleCheckFrom, tripleCheckTo]] as [Square, Square][], seats: false },
] as const;
