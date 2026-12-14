import { ALL_COLORS, PlayerColor } from "@li4chess/engine";
import { CPU_POLICIES } from "@li4chess/bot";
import type { CpuLevel } from "@li4chess/bot";
import { Piece, PLAYER_COLOR_HEX, PLAYER_COLOR_NAME } from "@li4chess/ui-kit";
import { PieceType } from "@li4chess/engine";
import { useState } from "react";
import type { CSSProperties } from "react";
import { SeatSetups } from "../game/useLocalGame.js";
import { RulesHelp } from "./RulesHelp.js";
import { Icon } from "./Icon.js";
import homeBanner from "../home-banner.webp";

export const DEFAULT_SEATS: SeatSetups = {
  [PlayerColor.Red]: { isCPU: false, difficulty: 3 }, [PlayerColor.Blue]: { isCPU: true, difficulty: 3 },
  [PlayerColor.Yellow]: { isCPU: true, difficulty: 3 }, [PlayerColor.Green]: { isCPU: true, difficulty: 3 },
};
export function SeatSetupScreen({ seats, onSeatsChange, customizeOpen, hasSavedGame, onStart, onResume, resumeBusy, resumeMessage }: {
  seats: SeatSetups; onSeatsChange: (seats: SeatSetups) => void; customizeOpen: boolean; hasSavedGame: boolean;
  onStart: (seats: SeatSetups) => void; onResume: () => void; resumeBusy: boolean; resumeMessage: string;
}) {
  const [customizing, setCustomizing] = useState(customizeOpen);
  return <main className="setup-shell">
    {/* index.html holds a static copy of the header and quick-start card for the first paint; keep them in step. */}
    <header className="setup-header">
      <img src={homeBanner} width={1734} height={907} alt="Red, blue, yellow, and green armies on a cross-shaped chessboard" />
    </header>
    <section className="quick-start-card" aria-label="Play against computers">
      <div className="quick-start-copy"><h1>Play free 4-player chess</h1>
        <p>You play Red against three level-3 computers. No account or clock needed.</p></div>
      <button className="primary-button" type="button" onClick={() => onStart(DEFAULT_SEATS)}><Icon name="play" />Play against computers</button>
      {hasSavedGame && <p className="setup-note">Starting a new game replaces the game saved in this browser.</p>}
    </section>
    {hasSavedGame && <section className="resume-card" aria-label="Local game recovery">
      <button type="button" onClick={onResume} disabled={resumeBusy}><Icon name="reset" />Resume saved game</button>
      <p>Continue where you left off on this browser.</p>
    </section>}
    {resumeMessage && <p className="notice" role="status">{resumeMessage}</p>}
    <ul className="setup-primer" aria-label="The essentials">
      <li><strong>Highest points wins.</strong> Capture pieces and checkmate opponents to score.</li>
      <li><strong>Protect your King.</strong> Checkmate eliminates your army.</li>
      <li><strong>Dead pieces stay on the board.</strong> They block squares and are worth no points.</li>
    </ul>
    <details className="customize-game" open={customizing} onToggle={event => setCustomizing(event.currentTarget.open)}>
      <summary>Customize game</summary>
      <div className="customize-game-body"><p>Play with friends on the same device, change the computer levels, or watch four computers play.</p>
    <h2>Choose your seats</h2><div className="seat-grid">{ALL_COLORS.map(color => <section key={color} className="seat-row"
      style={{ "--seat-color": PLAYER_COLOR_HEX[color] } as CSSProperties} aria-label={`${PLAYER_COLOR_NAME[color]} seat`}>
      <h2><Piece type={PieceType.Knight} color={PLAYER_COLOR_HEX[color]} />{PLAYER_COLOR_NAME[color]}</h2>
      <label><input type="checkbox" aria-label={`${PLAYER_COLOR_NAME[color]} CPU`} checked={seats[color].isCPU}
        aria-describedby={seats[color].isCPU ? undefined : `shared-seat-${color}`}
        onChange={event => onSeatsChange({ ...seats, [color]: { ...seats[color], isCPU: event.target.checked } })} />
        {seats[color].isCPU ? <span key="cpu">CPU opponent</span> :
          <span key="human">CPU off · <span id={`shared-seat-${color}`}>Share this device</span></span>}
      </label>
      {seats[color].isCPU && <label>Level<select aria-label={`${PLAYER_COLOR_NAME[color]} difficulty`} value={seats[color].difficulty}
        onChange={event => onSeatsChange({ ...seats, [color]: { ...seats[color], difficulty: Number(event.target.value) as CpuLevel } })}>
        {(Object.keys(CPU_POLICIES).map(Number) as CpuLevel[]).map(level => <option key={level} value={level}>{level} · {CPU_POLICIES[level].label}</option>)}
      </select></label>}
    </section>)}</div>
    <button className="primary-button" type="button" onClick={() => onStart(seats)}><Icon name="play" />Start game</button>
    <p className="setup-note">Levels 1–10 give the CPU more thinking time, from 50 ms to 10 seconds per turn. The CPU may move sooner. These are search budgets, not ratings. Shared-device games are anonymous and untimed.</p>
    </div></details>
    {__FRIEND_ROOMS__ && <section className="resume-card" aria-label="Friend rooms">
      <a className="friend-entry" href={import.meta.env.BASE_URL + "friends/"}>Play with friends</a>
      <p>Invite friends on other devices. Open seats play as computers.</p>
    </section>}
    <nav className="setup-learn-links" aria-label="Learn and about li4chess">
      <a href={`${import.meta.env.BASE_URL}learn/how-to-play-four-player-chess/`}>How to play</a>
      <a href={`${import.meta.env.BASE_URL}learn/four-player-chess-strategy/`}>Beginner strategy</a>
      <a href={`${import.meta.env.BASE_URL}about/`}>About</a>
    </nav>
    <section className="card"><RulesHelp /></section>
  </main>;
}
