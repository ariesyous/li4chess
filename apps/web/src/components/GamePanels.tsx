import { ALL_COLORS, type GameState, type PlayerColor } from "@li4chess/engine";
import { PLAYER_COLOR_HEX, PLAYER_COLOR_NAME } from "@li4chess/ui-kit";
import { useMemo, type CSSProperties, type ReactNode, type Ref } from "react";
import { capturedPiecesByPlayer } from "../game/capturedPieces.js";
import { CapturedPieces } from "./CapturedPieces.js";

const directions = ["bottom", "left", "top", "right"] as const;
const points = (value: number) => Number.isInteger(value) ? String(value) : value.toFixed(2);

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
      <span className="player-kind">{player.isCPU ? `CPU L${player.cpuDifficulty ?? 3}` : color === ownSeat ? "You" : "Human"}</span>
      <strong className="player-points">{points(player.score)} <small>pts</small><CapturedPieces player={color} groups={captures[color]} /></strong>
      <span className="player-state">{status}{clocks && " · " + clocks[color]}</span>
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
