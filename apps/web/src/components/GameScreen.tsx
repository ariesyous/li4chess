import { ALL_COLORS, PlayerColor, isPlayerInCheck, isLivePiece, hasLiveKing, canClaimWin } from "@li4chess/engine";
import { CPU_POLICIES } from "@li4chess/bot";
import type { CpuLevel } from "@li4chess/bot";
import { Board, PLAYER_COLOR_NAME } from "@li4chess/ui-kit";
import { useEffect, useRef, useState } from "react";
import { SeatSetups, useLocalGame } from "../game/useLocalGame.js";
import type { ResumedGame } from "../game/localSave.js";
import { BoardDisplaySettings, BoardTools, GameHeader, useBoardDisplay } from "./BoardDisplay.js";
import { GameHistoryPanel, GameResultPanel, PlayerPanels, TurnStatus, squareLabel } from "./GamePanels.js";
import { RulesHelp } from "./RulesHelp.js";
import { Credits } from "./Credits.js";
import { Icon } from "./Icon.js";

const points = (value: number) => Number.isInteger(value) ? String(value) : value.toFixed(2);

export function GameScreen({ seats, onRestart, resumed }: { seats: SeatSetups; onRestart: (next?: SeatSetups) => void; resumed?: ResumedGame }) {
  const game = useLocalGame(seats, resumed);
  const { state, selectedSquare, legalTargets, selectSquare, clearSelection, reset, resign, timeout, claim,
    exportReplay, importReplay, replayBusy, replayMessage, cpuStatus, cpuNotice, save, saveMessage } = game;
  const [watchingFinish, setWatchingFinish] = useState(false);
  const display = useBoardDisplay();
  const { zen, sizing, rotateToMover, showOwnerLetters } = display;
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const turnBanner = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.result) resultHeading.current?.focus();
    else turnBanner.current?.focus();
  }, [state.result]);
  const bottomColor = rotateToMover ? state.turn : PlayerColor.Red;
  const lastMove = state.moveHistory.at(-1) ?? null;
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
  const turnStatus = (soloHuman === state.turn && !humanEliminated ? "Your turn · " : "") + PLAYER_COLOR_NAME[state.turn] + " to move";
  useEffect(() => { setWatchingFinish(false); }, [soloHuman, humanEliminated]);
  const mode = humanCount === 4 ? "Hotseat" : humanCount === 0 ? "Four CPUs" : "Human + CPU";
  const opening = ALL_COLORS.some(color => state.completedMoves[color] < 3);
  const confirmAction = (message: string, action: () => void) => { if (window.confirm(message)) action(); };
  const changeSettings = () => onRestart(Object.fromEntries(ALL_COLORS.map(color => [color, {
    isCPU: state.players[color].isCPU, difficulty: state.players[color].cpuDifficulty ?? 3,
  }])) as SeatSetups);
  const playAgain = () => { reset(); window.scrollTo({ top: 0, left: 0, behavior: "auto" }); };
  const activeTurn = !state.result && state.players[state.turn].status === "active";
  const resignButton = <button type="button" disabled={replayBusy} onClick={() => confirmAction(opening ? `Resign ${PLAYER_COLOR_NAME[state.turn]}? This aborts the game because not everyone has completed three moves.` : `Resign ${PLAYER_COLOR_NAME[state.turn]}? Your army becomes dead and your King walks automatically.`, resign)}>{`Resign ${PLAYER_COLOR_NAME[state.turn]}`}</button>;
  return <main className={`game-shell local-game${zen ? " zen" : ""}`} ref={sizing.shellRef} style={sizing.style}>
    <div className="board-viewport" aria-hidden="true" ref={sizing.viewportRef} />
    <GameHeader display={display} context={mode + " · Local · No clock"} onSetup={changeSettings}>
      <button type="button" onClick={changeSettings}>New game</button>
    </GameHeader>
    <div className="game-layout" ref={sizing.layoutRef}>
      <section className="play-area" ref={sizing.boardAreaRef} aria-label="Game board and players">
        <div className="board-frame" ref={sizing.frameRef}>
        <div className="turn-banner" data-testid="turn-banner" ref={turnBanner} tabIndex={-1} aria-live="polite" aria-atomic="true">
          {state.result ? <span>{state.result.reason === "abort" ? "Game aborted" : "Game finished"} · Results below</span> :
            <TurnStatus turnNumber={state.turnNumber} status={turnStatus} check={checkedColors.has(state.turn)} />}
          <span data-testid="cpu-status">{cpuStatus}</span>
          <span className="sr-only" data-testid="action-announcement">{actionAnnouncement}</span>
        </div>
        <p className={zen ? "sr-only" : "board-help"} role="status">{selectedSquare === null
          ? "Select a piece, then a marked square. Or drag it there. Arrows navigate. Enter or Space selects."
          : `${squareLabel(selectedSquare)} selected · ${legalTargets.size} legal destinations. Choose a marked square. Escape clears.`}</p>
        <div className="arena">
          <div className="board-slot" ref={sizing.boardRef}><Board board={state.board} onSquareClick={selectSquare} onClearSelection={clearSelection}
            showOwnerLetters={showOwnerLetters} movableSquares={game.movableSquares}
            selectedSquare={selectedSquare} legalTargets={legalTargets} checkedColors={checkedColors} deadSquares={deadSquares}
            lastMove={lastMove ? { from: lastMove.from, to: lastMove.to } : null} bottomColor={bottomColor} /></div>
          <PlayerPanels state={state} bottomColor={bottomColor} checkedColors={checkedColors} ownSeat={soloHuman} />
        </div>
        <BoardTools display={display} bottomColor={bottomColor} />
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
        {state.result && <GameResultPanel state={state} headingRef={resultHeading}>
          <p>Play again uses these seats and difficulty levels and replaces the saved game. {zen ? "Leave zen mode to export a replay or review the move history." : "Export a replay from More game tools to keep this result."}</p>
          <div className="result-actions">
            <button className="primary-button" type="button" onClick={playAgain}><Icon name="play" />Play again</button>
            <button type="button" onClick={changeSettings}>Change settings</button>
          </div>
        </GameResultPanel>}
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
          <BoardDisplaySettings display={display} />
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
        <GameHistoryPanel state={state} />
        <section className="card"><RulesHelp /></section>
      </aside>}
    </div>
    <Credits />
  </main>;
}
