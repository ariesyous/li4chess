import type { PlayerColor } from "@li4chess/engine";
import { PLAYER_COLOR_NAME } from "@li4chess/ui-kit";
import { useId, useState, type ReactNode } from "react";
import { BOARD_SIZE_STEP, readOwnerLetters, readZenMode, writeOwnerLetters, writeZenMode } from "../game/displayPrefs.js";
import { useBoardSize } from "../game/useBoardSize.js";
import type { useMoveInput } from "../game/useMoveInput.js";
import { squareLabel } from "./GamePanels.js";
import { BoardResizer } from "./BoardResizer.js";
import { Icon } from "./Icon.js";

export function useBoardDisplay() {
  const [showOwnerLetters, setShowOwnerLetters] = useState(readOwnerLetters);
  const [rotateToMover, setRotateToMover] = useState(false);
  const [zen, setZen] = useState(readZenMode);
  const [zenStatus, setZenStatus] = useState("");
  const sizing = useBoardSize(zen);

  function changeOwnerLetters(show: boolean) {
    setShowOwnerLetters(show);
    writeOwnerLetters(show);
  }
  function toggleZen() {
    const next = !zen;
    setZen(next);
    writeZenMode(next);
    setZenStatus(next ? "Zen mode on. Controls and history are hidden." : "Zen mode off. Controls and history are shown.");
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }
  return { showOwnerLetters, changeOwnerLetters, rotateToMover, setRotateToMover, sizing, zen, zenStatus, toggleZen };
}

type Display = ReturnType<typeof useBoardDisplay>;
type MoveInput = ReturnType<typeof useMoveInput>;

export function PremoveButton({ input }: { input: MoveInput }) {
  const { premove, onClearSelection } = input.board;
  if (!premove) return null;
  const from = squareLabel(premove.from), to = squareLabel(premove.to);
  return <button type="button" className="premove-button" onClick={onClearSelection}
    aria-label={`Cancel premove ${from} to ${to}`} title="Cancel premove (Escape)">
    <span>Premove</span> {`${from} → ${to}`} <strong aria-hidden="true">×</strong>
  </button>;
}

export function BoardHelp({ input, zen, seat }: { input: MoveInput; zen: boolean; seat?: PlayerColor }) {
  const { selectedSquare, legalTargets, premove, premoving } = input.board;
  let text = seat === undefined
    ? "Select a piece, then a marked square. Or drag it there. Arrows navigate. Enter or Space selects."
    : `You play ${PLAYER_COLOR_NAME[seat]}. Select a piece, then a marked square. Or drag it there.`;
  if (premove) {
    text = `Premove ${squareLabel(premove.from)} → ${squareLabel(premove.to)} queued. Plays if legal. Press Escape or tap × to cancel.`;
  } else if (selectedSquare !== null) {
    const kind = premoving ? "premove" : "legal";
    text = `${squareLabel(selectedSquare)} selected · ${legalTargets.size} ${kind} destinations. Choose a marked square. Escape clears.`;
  } else if (input.premoveInvalid) {
    text = "Premove cancelled. The position changed. Choose another move.";
  } else if (premoving) {
    text = "While you wait, select or drag a piece to premove. It plays on your turn if legal.";
  }
  return <p className={zen ? "sr-only" : "board-help"} role="status">{text}</p>;
}

export function GameHeader({ display, context, onSetup, children }: {
  display: Display; context: string; onSetup?: () => void; children: ReactNode;
}) {
  const { zen, toggleZen, zenStatus } = display;
  const brand = <>li4chess<span>Four players. One board.</span></>;
  return <header className="app-header">
    {!zen && (onSetup
      ? <a className="brand" href="#" onClick={event => { event.preventDefault(); onSetup(); }}>{brand}</a>
      : <h1 className="brand">{brand}</h1>)}
    {!zen && <div className="context"><strong>Standard FFA</strong><span>{context}</span></div>}
    <div className="header-actions">
      <button type="button" className="zen-toggle" onClick={toggleZen}
        title={zen ? "Show the header, side panels and controls again" : "Hide the header and side panels to focus on the board"}>
        <Icon name="zen" />
        {zen ? <span key="exit">Exit zen mode</span> : <span key="enter">Zen<span className="zen-toggle-more"> mode</span></span>}
      </button>
      {!zen && children}
      <span className="sr-only" role="status" data-testid="zen-status">{zenStatus}</span>
    </div>
  </header>;
}

export function BoardTools({ display, bottomColor }: { display: Display; bottomColor: PlayerColor }) {
  const { sizing, rotateToMover, setRotateToMover } = display;
  if (display.zen) return null;
  return <div className="board-tools">
    <label><input type="checkbox" checked={rotateToMover} onChange={event => setRotateToMover(event.target.checked)} /> Rotate board to current player</label>
    <span>{`Bottom: ${PLAYER_COLOR_NAME[bottomColor]}`}</span>
    {sizing.canResize && <BoardResizer getWidth={sizing.currentWidth} onResize={sizing.setSize} onReset={sizing.reset}
      min={sizing.min} max={sizing.max} value={sizing.value} />}
  </div>;
}

export function BoardDisplaySettings({ display }: { display: Display }) {
  const sizeId = useId();
  const { sizing, showOwnerLetters, changeOwnerLetters } = display;
  return <details className="board-display"><summary>Board display</summary>
    <label><input type="checkbox" checked={showOwnerLetters} onChange={event => changeOwnerLetters(event.target.checked)} />Show piece-owner letters</label>
    <p className="subtle">Letters identify each army. Dead pieces keep their × marker when letters are hidden.</p>
    {sizing.canResize && <div className="board-size-control">
      <label htmlFor={sizeId}>Board size</label>
      <div className="board-size-row">
        <input id={sizeId} type="range" min={sizing.min} max={sizing.max} step={BOARD_SIZE_STEP} value={sizing.value}
          aria-valuetext={sizing.value + " pixels"} onChange={event => sizing.setSize(Number(event.target.value))} />
        <output htmlFor={sizeId}>{sizing.value} px</output>
      </div>
      <div className="button-row"><button type="button" disabled={!sizing.custom} onClick={sizing.reset}>Fit to window</button></div>
      <p className="subtle">Use this slider on a touchscreen. With a mouse, you can also drag the corner grip or focus it and use arrow keys. The maximum size fits the window; game updates keep your board size steady.</p>
    </div>}
  </details>;
}
