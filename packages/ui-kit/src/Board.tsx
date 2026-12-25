import { BOARD_SIZE, Piece, PieceType, PlayerColor, isOnBoard, squareOf, localToBoard, boardToLocal, localSquare } from "@li4chess/engine";
import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { Piece as PieceImage } from "./Piece.js";
import { PLAYER_COLOR_HEX, PLAYER_COLOR_NAME } from "./theme.js";
import { usePieceDrag } from "./usePieceDrag.js";

/** One end of a player's latest move, drawn in that player's color. */
export interface MoveMark { readonly owner: PlayerColor; readonly end: "from" | "to" }

export interface BoardProps {
  /** Optional visual owner initials; accessible square names always retain ownership. */
  readonly showOwnerLetters?: boolean;
  readonly board: readonly (Piece | null)[];
  readonly onSquareClick?: (square: number) => void;
  readonly onClearSelection?: () => void;
  readonly selectedSquare?: number | null;
  /** Only sources available to the local player may start a drag. */
  readonly movableSquares?: ReadonlySet<number>;
  readonly legalTargets?: ReadonlySet<number>;
  /** Off-turn targets are conditional, unlike legal destinations on turn. */
  readonly premoving?: boolean;
  readonly premove?: { readonly from: number; readonly to: number } | null;
  readonly checkedColors?: ReadonlySet<PlayerColor>;
  /** Passive army owners supplied by the application; the board does not decide game status. */
  readonly deadColors?: ReadonlySet<PlayerColor>;
  /** Per-square passive appearance, including dead armies with a live King. */
  readonly deadSquares?: ReadonlySet<number>;
  readonly lastMove?: { readonly from: number; readonly to: number } | null;
  /** Latest moves to keep in view after other players have moved, chosen by the application. */
  readonly moveMarks?: ReadonlyMap<number, MoveMark>;
  /** Which color's side renders at the bottom of the screen. Defaults to Red (the board's "natural" orientation). */
  readonly bottomColor?: PlayerColor;
}

/** Absolute (file, rank) for a given on-screen position, given which color's zone renders at the bottom. */
function displayToAbsolute(displayFile: number, displayRank: number, bottomColor: PlayerColor): [number, number] {
  return localToBoard(bottomColor, displayFile - 3, displayRank);
}
const PIECE_NAMES = { P: "Pawn", N: "Knight", B: "Bishop", R: "Rook", Q: "Queen", K: "King" };

export function Board(props: BoardProps) {
  const {
    showOwnerLetters = true, board, onSquareClick, onClearSelection, selectedSquare = null,
    movableSquares, legalTargets, premoving, premove, checkedColors, deadColors, deadSquares, lastMove, moveMarks,
    bottomColor = PlayerColor.Red,
  } = props;
  const drag = usePieceDrag(props);
  const [focused, setFocused] = useState(() => localSquare(bottomColor, 3, 1));
  const boardRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!premove) return;
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented && !document.querySelector("dialog[open]")) onClearSelection?.();
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [premove, onClearSelection]);
  const navigate = (event: KeyboardEvent<HTMLButtonElement>, square: number) => {
    if (event.key === "Escape") { event.preventDefault(); onClearSelection?.(); return; }
    const directions: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    if (!directions[event.key] && event.key !== "Home" && event.key !== "End") return;
    event.preventDefault();
    const [localFile, rank] = boardToLocal(bottomColor, square % 14, Math.floor(square / 14));
    let file = localFile + 3, nextRank = rank;
    const [df, dr] = directions[event.key] ?? [event.key === "Home" ? 1 : -1, 0];
    if (event.key === "Home") file = -1;
    if (event.key === "End") file = 14;
    for (let i = 0; i < 14; i++) {
      file += df; nextRank += dr;
      if (file < 0 || file > 13 || nextRank < 0 || nextRank > 13) break;
      const [f, r] = displayToAbsolute(file, nextRank, bottomColor);
      if (!isOnBoard(f, r)) continue;
      const next = squareOf(f, r);
      setFocused(next); boardRef.current?.querySelector<HTMLButtonElement>(`[data-square="${next}"]`)?.focus(); break;
    }
  };
  const cells: JSX.Element[] = [];

  // Render rank 13 (top of screen) down to rank 0 (bottom), so the bottom color's back rank sits at the bottom.
  for (let displayRank = BOARD_SIZE - 1; displayRank >= 0; displayRank--) {
    for (let displayFile = 0; displayFile < BOARD_SIZE; displayFile++) {
      const [file, rank] = displayToAbsolute(displayFile, displayRank, bottomColor);
      if (!isOnBoard(file, rank)) {
        cells.push(<div key={`${displayFile},${displayRank}`} style={{ visibility: "hidden" }} />);
        continue;
      }

      const square = squareOf(file, rank);
      const piece = board[square];
      const isDead = piece !== null && (deadSquares?.has(square) ?? (deadColors?.has(piece.owner) === true));
      const isSelected = selectedSquare === square;
      const isTarget = legalTargets?.has(square) ?? false;
      const targetLabel = premoving ? ", premove destination" : ", legal destination";
      const queued = premove?.from === square ? "from" : premove?.to === square ? "to" : undefined;
      const preview = premove?.to === square && !piece ? board[premove.from] : null;
      const isLastMove = lastMove?.from === square || lastMove?.to === square;
      // Tint the original square so the checkerboard stays visible; emphasize the destination.
      const mark = moveMarks?.get(square);
      // Flat tints only, a little stronger where the piece landed. The newest move keeps its own color.
      const moveTint = isLastMove ? lastMove?.to === square ? "rgba(155, 199, 0, 0.5)" : "rgba(155, 199, 0, 0.3)"
        : mark && PLAYER_COLOR_HEX[mark.owner] + (mark.end === "to" ? "99" : "66");
      const isDark = (file + rank) % 2 === 0;
      const isCheckedKingSquare =
        !isDead && piece?.type === PieceType.King && checkedColors?.has(piece.owner) === true;

      cells.push(
        <button
          key={square}
          type="button"
          data-square={square}
          data-premove={queued}
          data-premove-target={premoving && isTarget ? "" : undefined}
          data-move-mark={mark?.end}
          data-movable={onSquareClick && movableSquares?.has(square) ? "" : undefined}
          className="board-square"
          tabIndex={focused === square ? 0 : -1}
          aria-pressed={isSelected}
          aria-label={`${String.fromCharCode(97 + file)}${rank + 1}${piece ? ` ${isDead ? "dead " : ""}${PlayerColor[piece.owner]} ${PIECE_NAMES[piece.type]}` : " empty"}${isTarget ? targetLabel : ""}${queued === "from" ? ", premove start" : queued === "to" ? ", queued premove destination" : ""}${isCheckedKingSquare ? ", in check" : ""}${isLastMove ? ", last move" : mark ? `, ${PLAYER_COLOR_NAME[mark.owner]}'s latest move` : ""}`}
          onFocus={() => setFocused(square)}
          onKeyDown={event => navigate(event, square)}
          onClick={() => onSquareClick?.(square)}
          style={{
            width: "100%",
            height: "100%",
            minWidth: 0,
            aspectRatio: "1",
            border: "none",
            padding: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "clamp(20px, 4.6vw, 36px)",
            cursor: onSquareClick ? undefined : "default",
            backgroundColor: isSelected
              ? premoving ? "#c3a8e8" : "#b7c66c"
              : isDark
                ? "#b58863"
                : "#f0d9b5",
            backgroundImage: moveTint && !isSelected ? `linear-gradient(${moveTint}, ${moveTint})` : undefined,
            boxShadow: isCheckedKingSquare ? "inset 0 0 0 3px #b82020, inset 0 0 18px 5px #e54040" : undefined,
            outline: "none",
            outlineOffset: "-3px",
            position: "relative",
          }}
        >
          {isTarget && (
            <span
              style={{
                position: "absolute",
                width: piece ? "90%" : "30%",
                height: piece ? "90%" : "30%",
                borderRadius: "50%",
                background: piece ? "transparent" : premoving ? "#55248db3" : "rgba(0,0,0,0.25)",
                border: piece ? premoving ? "3px dashed #55248d" : "3px solid rgba(0,0,0,0.35)" : "none",
              }}
            />
          )}
          {piece && (
            <PieceImage type={piece.type} color={PLAYER_COLOR_HEX[piece.owner]} dead={isDead} />
          )}
          {preview && <span className="premove-preview" aria-hidden="true">
            <PieceImage type={preview.type} color={PLAYER_COLOR_HEX[preview.owner]} />
          </span>}
          {!piece && mark && showOwnerLetters && <small aria-hidden="true" className="piece-owner">{PlayerColor[mark.owner][0]}</small>}
          {piece && (showOwnerLetters || isDead) && <small aria-hidden="true" className="piece-owner">{showOwnerLetters ? PlayerColor[piece.owner][0] : ""}{isDead ? "×" : ""}</small>}
        </button>
      );
    }
  }

  return (
    <div
      ref={boardRef}
      {...drag}
      onContextMenu={event => {
        if (premove || (premoving && selectedSquare !== null)) {
          event.preventDefault();
          onClearSelection?.();
        }
      }}
      role="group"
      aria-label="Four-player chess board. Arrow keys navigate, Enter or Space selects, Escape clears."
      className="chess-board"
      data-bottom-color={bottomColor}
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(${BOARD_SIZE}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${BOARD_SIZE}, minmax(0, 1fr))`,
        width: "100%",
        aspectRatio: "1",
        gap: 0,
        background: "transparent",
      }}
    >
      {cells}
    </div>
  );
}
