import { ALL_COLORS, type GameState, type PlayerColor } from "@li4chess/engine";
import { PLAYER_COLOR_HEX, PLAYER_COLOR_NAME } from "@li4chess/ui-kit";
import { useLayoutEffect, useMemo, useRef, type ComponentProps, type CSSProperties, type ReactNode, type Ref } from "react";
import { capturedPiecesByPlayer } from "../game/capturedPieces.js";
import { CapturedPieces } from "./CapturedPieces.js";
import { CpuPlayerLabel } from "./CpuDifficultySelect.js";

export const squareLabel = (square: number) => `${String.fromCharCode(97 + square % 14)}${Math.floor(square / 14) + 1}`;
const directions = ["bottom", "left", "top", "right"] as const;
const points = (value: number) => Number.isInteger(value) ? String(value) : value.toFixed(2);

export function TurnStatus({ turnNumber, status, check }: { turnNumber: number; status: string; check: boolean }) {
  // Translators can replace individual text nodes. Swap the whole label when
  // its contents change, keeping the surrounding live region mounted.
  return <span key={`${turnNumber}:${status}:${check}`} data-testid="turn-status">
    Turn {turnNumber} — <strong>{status}</strong>{check && " · Check"}
  </span>;
}

export function PlayerPanels({ state, bottomColor, checkedColors, ownSeat, clocks }: {
  state: GameState; bottomColor: PlayerColor; checkedColors: ReadonlySet<PlayerColor>; ownSeat?: PlayerColor; clocks?: string[];
}) {
  const captures = useMemo(() => capturedPiecesByPlayer(state.moveHistory), [state.moveHistory]);
  return <>{ALL_COLORS.map(color => {
    const player = state.players[color], direction = directions[(color - bottomColor + 4) % 4];
    const current = !state.result && color === state.turn;
    const status = state.result ? "Finished" : player.kingStatus === "walking" ? "Walking King" : player.status !== "active" ? "Dead army" : checkedColors.has(color) ? "Check" : current ? "To move" : "Ready";
    return <section key={color} className={`player-panel player-${direction}${current ? " current-player" : ""}`}
      style={{ "--seat-color": PLAYER_COLOR_HEX[color] } as CSSProperties}
      data-testid={`player-${color}`} data-direction={direction} aria-label={`${PLAYER_COLOR_NAME[color]}, ${direction} player`}>
      <strong className="player-name">{PLAYER_COLOR_NAME[color]} <span aria-hidden="true">{current ? "◆" : "◇"}</span></strong>
      <span className="player-kind">{player.isCPU ? <CpuPlayerLabel level={player.cpuDifficulty} /> : color === ownSeat ? "You" : "Human"}</span>
      <strong className="player-points"><span>{points(player.score)}</span> <small>pts</small><CapturedPieces player={color} groups={captures[color]} /></strong>
      <span className="player-state"><span>{status}</span>{clocks && <span>{` · ${clocks[color]}`}</span>}</span>
    </section>;
  })}</>;
}

export function GameResultPanel({ state, headingRef, children }: { state: GameState; headingRef?: Ref<HTMLHeadingElement>; children: ReactNode }) {
  if (!state.result) return null;
  return <section className="result-card" data-testid="game-result" aria-labelledby="result-heading">
    <p className="eyebrow">Final result</p>
    <h2 id="result-heading" ref={headingRef} tabIndex={-1}>{state.result.reason === "abort" ? "Game aborted" : "Game over"}
      {state.result.reason === "repetition" ? " — draw by threefold repetition" : state.result.reason === "insufficient-material" ? " — draw by insufficient material" : state.result.reason === "fifty-move" ? " — draw by 50-move rule" : ""}</h2>
    {state.result.abort && <p>{PLAYER_COLOR_NAME[state.result.abort.actor]} {state.result.abort.classification === "early-resign" ? "resigned" : "timed out"} before every seat completed three moves. No placements are awarded.</p>}
    {state.result.claim && <p>{PLAYER_COLOR_NAME[state.result.claim.actor]} claimed the win. {PLAYER_COLOR_NAME[state.result.claim.trailer]} received 20 points; play ends immediately.</p>}
    <ol className="placements">{state.result.placements.map(p => <li key={p.color} style={{ "--seat-color": PLAYER_COLOR_HEX[p.color] } as CSSProperties} data-testid={p.place === 1 && state.result!.winner !== null ? "winner-name" : undefined}>
      <strong>{PLAYER_COLOR_NAME[p.color]} — {points(p.score)} pts · place {p.place}{p.meanRank !== p.place ? " (shared)" : ""}</strong>
    </li>)}</ol>
    {state.result.reason !== "abort" && <p>Final points determine every placement, including eliminated players.</p>}
    {children}
  </section>;
}

/** Follows the newest entry until the player scrolls back to read earlier ones. */
function LatestList({ entries, ...props }: ComponentProps<"ol"> & { entries: number }) {
  const list = useRef<HTMLOListElement>(null);
  const following = useRef(true);
  const shown = useRef(entries);
  useLayoutEffect(() => {
    if (entries < shown.current) following.current = true; // A different game: follow it from the start.
    shown.current = entries;
    if (list.current && following.current) list.current.scrollTop = list.current.scrollHeight;
  }, [entries]);
  return <ol {...props} ref={list} tabIndex={0} onScroll={({ currentTarget: { scrollHeight, scrollTop, clientHeight } }) => {
    following.current = scrollHeight - scrollTop - clientHeight < 8;
  }} />;
}

export function GameHistoryPanel({ state, moveListId = "move-history" }: { state: GameState; moveListId?: string }) {
  const events = [
    ...ALL_COLORS.flatMap(color => state.players[color].forfeit ? [{
      sequence: state.players[color].forfeit!.sequence,
      text: `${PLAYER_COLOR_NAME[color]} ${state.players[color].forfeit!.reason === "resign" ? "resigned" : "timed out"}; its King walks automatically while live.`,
    }] : []),
    ...state.randomActions.map(action => ({ sequence: action.sequence, text: `${PLAYER_COLOR_NAME[action.actor]} walking King: ${squareLabel(action.move.from)}–${squareLabel(action.move.to)}` })),
  ].sort((a, b) => a.sequence - b.sequence);
  return <section className="card history-card"><h2>Move history</h2>
    <LatestList entries={state.moveHistory.length} data-testid={moveListId} className="move-list" aria-label="Move history, scroll to inspect earlier moves">{state.moveHistory.map((move, index) => <li key={index}>
      <span className="history-owner" style={{ "--seat-color": PLAYER_COLOR_HEX[move.piece.owner] } as CSSProperties}>{PLAYER_COLOR_NAME[move.piece.owner]}</span> {move.piece.type}{squareLabel(move.from)}{move.captured ? "x" : "-"}{squareLabel(move.to)}{move.promotion ? `=${move.promotion}` : ""}{move.castle ? ` (${move.castle} castle)` : ""}{move.isCheck.length ? "+" : ""}{move.eliminates.length ? " · elimination" : ""}
    </li>)}</LatestList>
    {!state.moveHistory.length && <p className="subtle">The first move starts the story.</p>}
    <h3>Points</h3><LatestList entries={state.awardLedger.length} data-testid="award-ledger" className="event-list" aria-label="Points history">{state.awardLedger.map(award => <li key={award.sequence}>
      {PLAYER_COLOR_NAME[award.recipient]} +{points(award.delta)} {award.rule === "multi-check" ? "multiple kings checked" : award.rule} — {points(award.total)} pts
    </li>)}</LatestList>
    {!state.awardLedger.length && <p className="subtle">Captures, checks and results earn points.</p>}
    {!!events.length && <><h3>Game events</h3><LatestList entries={events.length} className="event-list" aria-label="Game events">{events.map(event => <li key={event.sequence}>{event.text}</li>)}</LatestList></>}
  </section>;
}
