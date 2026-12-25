import {
  isAttackedByLiveOpponent, pawnAttackSquares, pieceAttacksSquare, PieceType, pseudoLegalMoves,
  type GameState, type Move, type PlayerColor,
} from "@li4chess/engine";
import { useCallback, useLayoutEffect, useMemo, useState } from "react";

interface Selection {
  seat: PlayerColor;
  from: number;
  to?: number;
}

// Opponents can move out of the way or onto a pawn diagonal. The engine
// supplies geometry and special rights. These hints never authorize a move.
export function premoveOptions(state: GameState, seat: PlayerColor) {
  const options = new Map<number, Set<number>>();
  if (state.result || state.players[seat].status !== "active") return options;
  const board = state.board.map(piece => piece?.owner === seat ? piece : null);
  const add = (from: number, to: number) => {
    if (!options.has(from)) options.set(from, new Set());
    options.get(from)!.add(to);
  };
  for (const { from, to } of pseudoLegalMoves({ ...state, board, enPassantRights: [] }, seat)) add(from, to);
  board.forEach((piece, square) => {
    if (!piece) return;
    if (piece.type === PieceType.Pawn) {
      for (const to of pawnAttackSquares(square, seat)) if (!board[to]) add(square, to);
    }
    // A threatened piece can be replaced by the attacker. Offer the
    // recapture without making every friendly square a click target.
    if (piece.type === PieceType.King || !isAttackedByLiveOpponent(state, square, seat)) return;
    const afterCapture = board.slice();
    afterCapture[square] = null;
    afterCapture.forEach((defender, from) => {
      if (defender && pieceAttacksSquare(afterCapture, from, square)) add(from, square);
    });
  });
  return options;
}

/** One local intention, kept separate from the game, CPU jobs and room commands. */
export function useMoveInput(state: GameState, seat: PlayerColor | undefined, legal: readonly Move[], play: (move: Move) => void) {
  const [selection, setSelection] = useState<Selection | null>(null);
  const [premoveInvalid, setPremoveInvalid] = useState(false);
  const clearSelection = useCallback(() => {
    setSelection(null);
    setPremoveInvalid(false);
  }, []);
  const enabled = seat !== undefined && !state.result && !state.players[seat].isCPU && state.players[seat].status === "active";
  const waiting = enabled && seat !== state.turn;
  const options = useMemo(() => waiting ? premoveOptions(state, seat) : null, [state, seat, waiting]);
  const movableSquares = useMemo(() => enabled ? new Set(options ? options.keys() : legal.map(m => m.from)) : undefined,
    [enabled, options, legal]);
  const selectedSquare = selection && selection.to === undefined ? selection.from : null;
  const premove = selection?.to !== undefined ? { from: selection.from, to: selection.to } : null;
  const targets = useMemo(() => {
    if (selectedSquare === null) return new Set<number>();
    if (options) return options.get(selectedSquare) ?? new Set<number>();
    return new Set(legal.filter(m => m.from === selectedSquare).map(m => m.to));
  }, [options, legal, selectedSquare]);

  useLayoutEffect(() => {
    if (!enabled || (selection && selection.seat !== seat)) {
      if (selection || premoveInvalid) clearSelection();
      return;
    }
    if (!selection) return;
    const { from, to } = selection;
    if (to !== undefined && !waiting) {
      // Consume once at the first turn, including when a check, capture or
      // blocker invalidates it. Use the fresh move (including promotion).
      const move = legal.find(m => m.from === from && m.to === to);
      setSelection(null);
      if (move) play(move);
      else setPremoveInvalid(true);
    } else if (!movableSquares?.has(from)) {
      setSelection(null);
      setPremoveInvalid(to !== undefined);
    }
  }, [selection, seat, enabled, waiting, movableSquares, legal, play, clearSelection, premoveInvalid]);

  function selectSquare(square: number) {
    if (!enabled) return;
    setPremoveInvalid(false);
    if (selectedSquare !== null && targets.has(square)) {
      if (waiting) setSelection({ seat, from: selectedSquare, to: square });
      else {
        setSelection(null);
        const move = legal.find(m => m.from === selectedSquare && m.to === square);
        if (move) play(move);
      }
    } else {
      setSelection(square !== selectedSquare && movableSquares?.has(square) ? { seat, from: square } : null);
    }
  }

  return {
    board: { selectedSquare, movableSquares, legalTargets: targets, premoving: waiting, premove,
      onSquareClick: selectSquare, onClearSelection: clearSelection },
    premoveInvalid,
  };
}
