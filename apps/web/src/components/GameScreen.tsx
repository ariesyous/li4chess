import { ALL_COLORS, PlayerColor, isPlayerInCheck, isLivePiece, hasLiveKing, canClaimWin } from "@li4chess/engine";
import { CPU_POLICIES } from "@li4chess/bot";
import type { CpuLevel } from "@li4chess/bot";
import { Board, PLAYER_COLOR_HEX, PLAYER_COLOR_NAME } from "@li4chess/ui-kit";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { SeatSetups, useLocalGame } from "../game/useLocalGame.js";
import type { ResumedGame } from "../game/localSave.js";
import { BOARD_SIZE_STEP, readZenMode, writeZenMode } from "../game/displayPrefs.js";
import { useBoardSize } from "../game/useBoardSize.js";
import { BoardResizer } from "./BoardResizer.js";
import { CapturedPieces } from "./CapturedPieces.js";
import { capturedPiecesByPlayer } from "../game/capturedPieces.js";
import { RulesHelp } from "./RulesHelp.js";
import { Credits } from "./Credits.js";
import { Icon } from "./Icon.js";

const squareLabel = (square: number) => `${String.fromCharCode(97 + square % 14)}${Math.floor(square / 14) + 1}`;
const directions = ["bottom", "left", "top", "right"] as const;
const points = (value: number) => Number.isInteger(value) ? String(value) : value.toFixed(2);
const OWNER_LETTERS_KEY = "li4chess.show-owner-letters";

export function GameScreen({ seats, onRestart, resumed }: { seats: SeatSetups; onRestart: (next?: SeatSetups) => void; resumed?: ResumedGame }) {
  const game = useLocalGame(seats, resumed);
  const { state, selectedSquare, legalTargets, selectSquare, clearSelection, reset, resign, timeout, claim,
    exportReplay, importReplay, replayBusy, replayMessage, cpuStatus, cpuNotice, save, saveMessage } = game;
  const [rotateToMover, setRotateToMover] = useState(false);
  const [watchingFinish, setWatchingFinish] = useState(false);
  const [showOwnerLetters, setShowOwnerLetters] = useState(() => {
    try { return localStorage.getItem(OWNER_LETTERS_KEY) === "true"; }
    catch { return false; }
  });
  const changeOwnerLetters = (show: boolean) => {
    setShowOwnerLetters(show);
    try { localStorage.setItem(OWNER_LETTERS_KEY, String(show)); }
    catch { /* The display choice still works for this game without browser storage. */ }
  };
  const [zen, setZen] = useState(readZenMode);
  const [zenStatus, setZenStatus] = useState("");
  const sizing = useBoardSize(zen);
  const sizeSliderId = useId();
  const toggleZen = () => {
    const next = !zen;
    setZen(next); writeZenMode(next);
    setZenStatus(next ? "Zen mode on. Controls and history are hidden." : "Zen mode off. Controls and history are shown.");
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  };
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const turnBanner = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.result) resultHeading.current?.focus();
    else turnBanner.current?.focus();
  }, [state.result]);
  const bottomColor = rotateToMover ? state.turn : PlayerColor.Red;
  const lastMove = state.moveHistory.at(-1) ?? null;
  const captures = useMemo(() => capturedPiecesByPlayer(state.moveHistory), [state.moveHistory]);
  const deadSquares = new Set(state.board.flatMap((piece, square) => piece && !isLivePiece(state, piece) ? [square] : []));
  const checkedColors = new Set(ALL_COLORS.filter(color => hasLiveKing(state, color) && isPlayerInCheck(state, color)));
  const previous = useRef({ state, checkedColors });
  const [actionAnnouncement, setActionAnnouncement] = useState("");
  useEffect(() => {
    const before = previous.current;
    previous.current = { state, checkedColors };
    if (before.state === state) return;
    const parts: string[] = [];
    const move = state.moveHistory.at(-1);
    if (move && state.moveHistory.length > before.state.moveHistory.length) {
      parts.push(`${PLAYER_COLOR_NAME[move.piece.owner]} moved ${squareLabel(move.from)} to ${squareLabel(move.to)}${move.captured ? ", capture" : ""}${move.promotion ? ", promoted to Queen" : ""}.`);
    }
    for (const color of ALL_COLORS) {
      const player = state.players[color], old = before.state.players[color];
      const delta = player.score - old.score;
      if (delta > 0) parts.push(`${PLAYER_COLOR_NAME[color]} gained ${points(delta)} points; total ${points(player.score)}.`);
      if (player.status !== old.status && player.status !== "active") parts.push(`${PLAYER_COLOR_NAME[color]} ${player.status}; dead army${player.kingStatus === "walking" ? ", King walks automatically" : ""}.`);
      if (old.kingStatus === "walking" && player.kingStatus && ["checkmated", "stalemated", "surrendered"].includes(player.kingStatus)) parts.push(`${PLAYER_COLOR_NAME[color]} King ${player.kingStatus}; dead army.`);
      if (checkedColors.has(color) && !before.checkedColors.has(color)) parts.push(`${PLAYER_COLOR_NAME[color]} is in check.`);
    }
    setActionAnnouncement(parts.join(" "));
  }, [state]);
  const justAffected = ALL_COLORS.filter(color => state.players[color].eliminatedOnTurn === state.turnNumber && ["checkmated", "stalemated"].includes(state.players[color].status));
  const humanSeats = ALL_COLORS.filter(color => !state.players[color].isCPU);
  const humanCount = humanSeats.length;
  const soloHuman = humanCount === 1 ? humanSeats[0] : undefined;
  const humanEliminated = soloHuman !== undefined && state.players[soloHuman].status !== "active";
  useEffect(() => { setWatchingFinish(false); }, [soloHuman, humanEliminated]);
  const mode = humanCount === 4 ? "Hotseat" : humanCount === 0 ? "Four CPUs" : "Human + CPU";
  const opening = ALL_COLORS.some(color => state.completedMoves[color] < 3);
  const confirmAction = (message: string, action: () => void) => { if (window.confirm(message)) action(); };
  const changeSettings = () => onRestart(Object.fromEntries(ALL_COLORS.map(color => [color, {
    isCPU: state.players[color].isCPU, difficulty: state.players[color].cpuDifficulty ?? 3,
  }])) as SeatSetups);
  const playAgain = () => { reset(); window.scrollTo({ top: 0, left: 0, behavior: "auto" }); };
  const activeTurn = !state.result && state.players[state.turn].status === "active";
  const resignButton = <button type="button" disabled={replayBusy} onClick={() => confirmAction(opening ? `Resign ${PLAYER_COLOR_NAME[state.turn]}? This aborts the game because not everyone has completed three moves.` : `Resign ${PLAYER_COLOR_NAME[state.turn]}? Your army becomes dead and your King walks automatically.`, resign)}>Resign {PLAYER_COLOR_NAME[state.turn]}</button>;
  const events = [
    ...ALL_COLORS.flatMap(color => state.players[color].forfeit ? [{
      sequence: state.players[color].forfeit!.sequence,
      text: `${PLAYER_COLOR_NAME[color]} ${state.players[color].forfeit!.reason === "resign" ? "resigned" : "timed out"}; its King walks automatically while live.`,
    }] : []),
    ...state.randomActions.map(action => ({ sequence: action.sequence, text: `${PLAYER_COLOR_NAME[action.actor]} walking King: ${squareLabel(action.move.from)}–${squareLabel(action.move.to)}` })),
  ].sort((a, b) => a.sequence - b.sequence);

  return <main className={`game-shell local-game${zen ? " zen" : ""}`} ref={sizing.shellRef} style={sizing.style}>
    <div className="board-viewport" aria-hidden="true" ref={sizing.viewportRef} />
    <header className="app-header">
      {!zen && <a className="brand" href="#" onClick={event => { event.preventDefault(); changeSettings(); }}>li4chess<span>Four players. One board.</span></a>}
      {!zen && <div className="context"><strong>Standard FFA</strong><span>{mode} · Local · No clock</span></div>}
      <div className="header-actions">
        <button type="button" className="zen-toggle" onClick={toggleZen}
          title={zen ? "Show the header, side panels and controls again" : "Hide the header and side panels to focus on the board"}>
          <Icon name="zen" />{zen ? "Exit zen mode" : <>Zen<span className="zen-toggle-more"> mode</span></>}</button>
        {!zen && <button type="button" onClick={changeSettings}>New game</button>}
        <span className="sr-only" role="status" data-testid="zen-status">{zenStatus}</span>
      </div>
    </header>
    <div className="game-layout" ref={sizing.layoutRef}>
      <section className="play-area" ref={sizing.boardAreaRef} aria-label="Game board and players">
        <div className="board-frame" ref={sizing.frameRef}>
        <div className="turn-banner" data-testid="turn-banner" ref={turnBanner} tabIndex={-1} aria-live="polite" aria-atomic="true">
          {state.result ? <span>{state.result.reason === "abort" ? "Game aborted" : "Game finished"} · Results below</span> :
            <span data-testid="turn-status">Turn {state.turnNumber} — <strong>{soloHuman === state.turn && !humanEliminated ? "Your turn · " : ""}{PLAYER_COLOR_NAME[state.turn]} to move</strong>{checkedColors.has(state.turn) ? " · Check" : ""}</span>}
          <span data-testid="cpu-status">{cpuStatus}</span>
          <span className="sr-only" data-testid="action-announcement">{actionAnnouncement}</span>
        </div>
        <p className={zen ? "sr-only" : "board-help"} role="status">{selectedSquare === null
          ? "Select a piece, then a marked square. Keyboard: arrows, Enter / Space; Escape clears."
          : `${squareLabel(selectedSquare)} selected · ${legalTargets.size} legal destinations. Choose a marked square; Escape clears.`}</p>
        <div className="arena">
          <div className="board-slot" ref={sizing.boardRef}><Board board={state.board} onSquareClick={selectSquare} onClearSelection={clearSelection}
            showOwnerLetters={showOwnerLetters}
            selectedSquare={selectedSquare} legalTargets={legalTargets} checkedColors={checkedColors} deadSquares={deadSquares}
            lastMove={lastMove ? { from: lastMove.from, to: lastMove.to } : null} bottomColor={bottomColor} /></div>
          {ALL_COLORS.map(color => {
            const player = state.players[color], direction = directions[(color - bottomColor + 4) % 4];
            const current = !state.result && color === state.turn;
            const status = state.result ? "Finished" : player.kingStatus === "walking" ? "Walking King" : player.status !== "active" ? "Dead army" : checkedColors.has(color) ? "Check" : current ? "To move" : "Ready";
            return <section key={color} className={`player-panel player-${direction}${current ? " current-player" : ""}`}
              style={{ "--seat-color": PLAYER_COLOR_HEX[color] } as CSSProperties}
              data-testid={`player-${color}`} data-direction={direction} aria-label={`${PLAYER_COLOR_NAME[color]}, ${direction} player`}>
              <strong className="player-name">{PLAYER_COLOR_NAME[color]} <span aria-hidden="true">{current ? "◆" : "◇"}</span></strong>
              <span className="player-kind">{player.isCPU ? `CPU L${player.cpuDifficulty ?? 3}` : color === soloHuman ? "You" : "Human"}</span>
              <strong className="player-points">{points(player.score)} <small>pts</small><CapturedPieces player={color} groups={captures[color]} /></strong>
              <span className="player-state">{status}</span>
            </section>;
          })}
        </div>
        {!zen && <div className="board-tools">
          <label><input type="checkbox" checked={rotateToMover} onChange={event => setRotateToMover(event.target.checked)} /> Rotate board to current player</label>
          <span>Bottom: {PLAYER_COLOR_NAME[bottomColor]}</span>
          {sizing.canResize && <BoardResizer getWidth={sizing.currentWidth} onResize={sizing.setSize} onReset={sizing.reset}
            min={sizing.min} max={sizing.max} value={sizing.value} />}
        </div>}
        </div>
        {cpuNotice && <p className="notice" role="status">{cpuNotice}</p>}
        {zen && game.saveFailed && <section className="notice" data-testid="zen-save-warning" role="status" aria-label="Autosave problem">
          <p>Could not save on this browser. Your latest moves may not survive a refresh. Leave zen mode to export a replay to keep them.</p>
          <div className="button-row"><button type="button" onClick={save}><Icon name="save" />Retry save</button></div>
        </section>}
        {justAffected.map(color => <p key={color} className="notice">{PLAYER_COLOR_NAME[color]} is {state.players[color].status} — their dead pieces block squares, cannot move or attack, and can be captured for zero points.</p>)}
        {soloHuman !== undefined && humanEliminated && !state.result && <section className="notice" data-testid="solo-eliminated" aria-label="Your army is out">
          <p><strong>{watchingFinish ? "Watching the finish" : "Your army is out"}</strong> · You were {PLAYER_COLOR_NAME[soloHuman]}.</p>
          <p>The computers are still playing. Your points still count; your final place is decided when the game ends.</p>
          <div className="button-row">
            {!watchingFinish && <button type="button" onClick={() => { setWatchingFinish(true); turnBanner.current?.focus(); }}>Watch the finish</button>}
            <button type="button" onClick={changeSettings}>Start another game</button>
          </div>
        </section>}
        {state.result && <section className="result-card" data-testid="game-result" aria-labelledby="result-heading">
          <p className="eyebrow">Final result</p>
          <h2 id="result-heading" ref={resultHeading} tabIndex={-1}>{state.result.reason === "abort" ? "Game aborted" : "Game over"}
            {state.result.reason === "repetition" ? " — draw by threefold repetition" : state.result.reason === "insufficient-material" ? " — draw by insufficient material" : state.result.reason === "fifty-move" ? " — draw by 50-move rule" : ""}</h2>
          {state.result.abort && <p>{PLAYER_COLOR_NAME[state.result.abort.actor]} {state.result.abort.classification === "early-resign" ? "resigned" : "timed out"} before every seat completed three moves. No placements are awarded.</p>}
          {state.result.claim && <p>{PLAYER_COLOR_NAME[state.result.claim.actor]} claimed the win. {PLAYER_COLOR_NAME[state.result.claim.trailer]} received 20 points; play ends immediately.</p>}
          <ol className="placements">{state.result.placements.map(p => <li key={p.color} style={{ "--seat-color": PLAYER_COLOR_HEX[p.color] } as CSSProperties} data-testid={p.place === 1 && state.result!.winner !== null ? "winner-name" : undefined}>
            <strong>{PLAYER_COLOR_NAME[p.color]} — {points(p.score)} pts · place {p.place}{p.meanRank !== p.place ? " (shared)" : ""}</strong>
          </li>)}</ol>
          {state.result.reason !== "abort" && <p>Final points determine every placement, including eliminated players.</p>}
          <p>Play again uses these seats and difficulty levels and replaces the saved game. {zen ? "Leave zen mode to export a replay or review the move history." : "Export a replay from More game tools to keep this result."}</p>
          <div className="result-actions">
            <button className="primary-button" type="button" onClick={playAgain}><Icon name="play" />Play again</button>
            <button type="button" onClick={changeSettings}>Change settings</button>
          </div>
        </section>}
      </section>
      {!zen && <aside className="game-sidebar" aria-label="Game controls and history">
        <section className="card controls"><h2>Your game</h2>
          <p>{soloHuman !== undefined ? `You play ${PLAYER_COLOR_NAME[soloHuman]}. ` : `${mode}. `}Highest final points win. Protect your King; checkmated and stalemated armies stay as harmless blockers.</p>
          {state.players[state.turn].isCPU && !state.result && <p className="subtle">CPU level {state.players[state.turn].cpuDifficulty ?? 3}: {CPU_POLICIES[(state.players[state.turn].cpuDifficulty ?? 3) as CpuLevel].label}.</p>}
          <p className="subtle" data-testid="save-message" role="status">{saveMessage}</p>
          {game.saveFailed && <button type="button" onClick={save}><Icon name="save" />Retry save</button>}
          {activeTurn && !state.players[state.turn].isCPU && <div className="button-row game-actions">{resignButton}</div>}
          {ALL_COLORS.filter(color => !state.players[color].isCPU && canClaimWin(state, color)).map(color => <div key={color} className="claim-control">
            <button type="button" disabled={replayBusy} onClick={() => confirmAction(`Claim Win for ${PLAYER_COLOR_NAME[color]}? The other active player receives 20 points. Play ends immediately and final points decide placements.`, () => claim(color))}>Claim Win for {PLAYER_COLOR_NAME[color]}</button>
            <p>End now: the other active player receives 20 points. Final points determine placements.</p>
          </div>)}
          <details className="board-display"><summary>Board display</summary>
          <label><input type="checkbox" checked={showOwnerLetters} onChange={event => changeOwnerLetters(event.target.checked)} />Show piece-owner letters</label>
          <p className="subtle">Letters identify each army. Dead pieces keep their × marker when letters are hidden.</p>
          {sizing.canResize && <div className="board-size-control">
            <label htmlFor={sizeSliderId}>Board size</label>
            <div className="board-size-row">
              <input id={sizeSliderId} type="range" min={sizing.min} max={sizing.max} step={BOARD_SIZE_STEP} value={sizing.value}
                aria-valuetext={`${sizing.value} pixels`} onChange={event => sizing.setSize(Number(event.target.value))} />
              <output htmlFor={sizeSliderId}>{sizing.value} px</output>
            </div>
            <div className="button-row"><button type="button" disabled={!sizing.custom} onClick={sizing.reset}>Fit to window</button></div>
            <p className="subtle">Use this slider on a touchscreen. With a mouse, you can also drag the corner grip or focus it and use arrow keys. The maximum size fits the window; game updates keep your board size steady.</p>
          </div>}
          </details>
          <details className="game-tools"><summary>More game tools</summary>
            <div className="button-row"><button type="button" onClick={save}><Icon name="save" />Save game</button><button type="button" disabled={replayBusy} onClick={() => void exportReplay()}><Icon name="download" />Export replay</button></div>
            <label className="import-control">Import replay<input type="file" accept=".json,application/json" disabled={replayBusy} onChange={event => {
              const file = event.currentTarget.files?.[0]; event.currentTarget.value = ""; if (file) void importReplay(file);
            }} /></label>
            <div className="button-row game-actions">
              <button type="button" onClick={() => confirmAction("Reset this game with the current seats? This replaces the local save. Export a replay first to keep this game.", playAgain)}><Icon name="reset" />Reset game</button>
              {activeTurn && state.players[state.turn].isCPU && resignButton}
              {activeTurn && <button type="button" disabled={replayBusy} onClick={() => confirmAction(opening ? "Record a simulated timeout? This aborts the opening game." : "Record a simulated timeout? This forfeits the current seat and its King walks automatically.", timeout)}>Simulate timeout</button>}
            </div>
          </details>
          {replayMessage && <p role="status" data-testid="replay-message">{replayMessage}</p>}
        </section>
        <section className="card history-card"><h2>Move history</h2>
          <ol data-testid="move-history" className="move-list" tabIndex={0} aria-label="Move history, scroll to inspect earlier moves">{state.moveHistory.map((move, index) => <li key={index}>
            <span className="history-owner" style={{ "--seat-color": PLAYER_COLOR_HEX[move.piece.owner] } as CSSProperties}>{PLAYER_COLOR_NAME[move.piece.owner]}</span> {move.piece.type}{squareLabel(move.from)}{move.captured ? "x" : "-"}{squareLabel(move.to)}{move.promotion ? `=${move.promotion}` : ""}{move.castle ? ` (${move.castle} castle)` : ""}{move.isCheck.length ? "+" : ""}{move.eliminates.length ? " · elimination" : ""}
          </li>)}</ol>
          {!state.moveHistory.length && <p className="subtle">The first move starts the story.</p>}
          <h3>Points</h3><ol data-testid="award-ledger" className="event-list" tabIndex={0} aria-label="Points history">{state.awardLedger.map(award => <li key={award.sequence}>
            {PLAYER_COLOR_NAME[award.recipient]} +{points(award.delta)} {award.rule === "multi-check" ? "multiple kings checked" : award.rule} — {points(award.total)} pts
          </li>)}</ol>
          {!state.awardLedger.length && <p className="subtle">Captures, checks and results earn points.</p>}
          {!!events.length && <><h3>Game events</h3><ol className="event-list" tabIndex={0} aria-label="Game events">{events.map(event => <li key={event.sequence}>{event.text}</li>)}</ol></>}
        </section>
        <section className="card"><RulesHelp /></section>
      </aside>}
    </div>
    <Credits />
  </main>;
}
