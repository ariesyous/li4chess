import type { PlayerColor } from "@li4chess/engine";
import { PLAYER_COLOR_NAME } from "@li4chess/ui-kit";
import { useId, useState, type ReactNode } from "react";
import { BOARD_SIZE_STEP, readOwnerLetters, readZenMode, writeOwnerLetters, writeZenMode } from "../game/displayPrefs.js";
import { useBoardSize } from "../game/useBoardSize.js";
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
