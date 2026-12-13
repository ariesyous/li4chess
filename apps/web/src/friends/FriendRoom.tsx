import { ALL_COLORS, canClaimWin, hasLiveKing, isLivePiece, isPlayerInCheck, legalMoves, type PlayerColor } from "@li4chess/engine";
import { Board, PLAYER_COLOR_HEX, PLAYER_COLOR_NAME } from "@li4chess/ui-kit";
import { useEffect, useMemo, useReducer, useState, type CSSProperties } from "react";
import { BoardDisplaySettings, BoardTools, GameHeader, useBoardDisplay } from "../components/BoardDisplay.js";
import { GameHistoryPanel, GameResultPanel, PlayerPanels, TurnStatus, squareLabel } from "../components/GamePanels.js";
import { Icon } from "../components/Icon.js";
import { inviteLink, inviteRoom } from "./identity.js";
import { MAX_COMMANDS, PRESETS, ROOM_ID, type Preset } from "./protocol.js";
import { FriendSession } from "./session.js";
import peerLicense from "peerjs/LICENSE?url";

const name = (c: PlayerColor) => PLAYER_COLOR_NAME[c];
function clockText(ms: number) {
  const seconds = Math.ceil(ms / 1000);
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}
function Leave({ session }: { session: FriendSession }) {
  const leave = () => {
    if (session.history && !session.history.game.result && !window.confirm(session.role === "host"
      ? "Close the room for everyone? Export a replay first to keep the moves."
      : "Leave this game? You can rejoin with the invite in this browser.")) return;
    session.leave();
  };
  return <button type="button" onClick={leave}>Leave room</button>;
}
function RoomBoard({ session }: { session: FriendSession }) {
  const h = session.history!, state = h.game, seat = session.seat!, s = session.status;
  const display = useBoardDisplay();
  const { sizing, zen } = display;
  const bottomColor = display.rotateToMover ? state.turn : seat;
  const [selection, setSelection] = useState<{ hash: string; square: number } | null>(null);
  const [exportMessage, setExportMessage] = useState("");
  const selected = selection?.hash === h.hash ? selection.square : null;
  const usable = session.synchronized && !session.fault && !s?.paused && !session.pending && !state.result;
  const canMove = usable && state.turn === seat && state.players[seat].status === "active";
  const legal = useMemo(() => state.turn === seat && !state.result ? legalMoves(state, seat) : [], [state, seat]);
  const movableSquares = canMove ? new Set(legal.map(m => m.from)) : undefined;
  const targets = new Set(canMove ? legal.filter(m => m.from === selected).map(m => m.to) : []);
  const checked = new Set(ALL_COLORS.filter(c => hasLiveKing(state, c) && isPlayerInCheck(state, c)));
  const dead = new Set(state.board.flatMap((p, i) => p && !isLivePiece(state, p) ? [i] : []));
  const click = (square: number) => {
    if (!canMove) return;
    if (selected !== null && targets.has(square)) {
      session.act({ type: "move", from: selected, to: square }); setSelection(null);
    } else setSelection(selected !== square && movableSquares?.has(square) ? { hash: h.hash, square } : null);
  };
  const download = async () => {
    try {
      const text = await h.export(), url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
      const a = document.createElement("a"); a.href = url; a.download = "li4chess-friends-replay-v2.json"; a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000); setExportMessage("Replay exported.");
    } catch { setExportMessage("Could not verify the replay for export."); }
  };
  const missing = s?.seats.flatMap((v, i) => v.human && !v.connected && state.players[i as PlayerColor].status === "active" ? [name(i)] : []) ?? [];
  const statusText = session.fault ? session.notice : state.result ? "Game finished" :
    h.records.length >= MAX_COMMANDS ? "Room history limit reached. Export your replay." : !session.synchronized ? "Reconnecting to the host…" :
    s?.paused ? missing.length ? "Paused · Waiting for " + missing.join(", ") : "Host paused" : session.pending ? "Confirming move…" :
    (canMove ? "Your turn · " : "") + name(state.turn) + " to move";
  return <main className={`game-shell local-game friends-game${zen ? " zen" : ""}`} style={sizing.style} ref={sizing.shellRef}>
    <div className="board-viewport" aria-hidden="true" ref={sizing.viewportRef} />
    <GameHeader display={display} context={"Friend game · " + PRESETS[h.start.clock].label}>
      <Leave session={session} />
    </GameHeader>
    <div className="game-layout" ref={sizing.layoutRef}>
      <section className="play-area" aria-label="Game board and players" ref={sizing.boardAreaRef}>
        <div className="board-frame" ref={sizing.frameRef}>
          <div className="turn-banner" data-testid="friend-turn" role="status" aria-atomic="true">
            <TurnStatus turnNumber={state.turnNumber} status={statusText} check={!state.result && checked.has(state.turn)} />
          </div>
          <p className={zen ? "sr-only" : "board-help"} role="status">{selected === null || !canMove
            ? "You play " + name(seat) + ". Select a piece, then a marked square. Or drag it there."
            : squareLabel(selected) + " selected · " + targets.size + " legal destinations. Choose a marked square."}</p>
          <div className="arena">
            <div className="board-slot" ref={sizing.boardRef}><Board board={state.board} selectedSquare={canMove ? selected : null}
              onSquareClick={click} onClearSelection={() => setSelection(null)} bottomColor={bottomColor} legalTargets={targets}
              showOwnerLetters={display.showOwnerLetters} movableSquares={movableSquares}
              checkedColors={checked} deadSquares={dead} lastMove={state.moveHistory.at(-1) ?? null} /></div>
            <PlayerPanels state={state} bottomColor={bottomColor} checkedColors={checked} ownSeat={seat} clocks={s?.remaining?.map(clockText)} />
          </div>
          <BoardTools display={display} bottomColor={bottomColor} />
        </div>
        {zen && session.notice && <p className="notice" role="status">{session.notice}</p>}
        {zen && !session.synchronized && !session.fault && <button onClick={() => session.retry()}>Retry connection</button>}
        <GameResultPanel state={state}><button type="button" onClick={() => void download()}>Download result replay</button></GameResultPanel>
      </section>
      {!zen && <aside className="game-sidebar" aria-label="Game controls and history">
        <section className="card controls"><h2>Your game</h2><p>{name(seat)} · {session.role === "host" ? "You host this room" : "Your seat"}</p>
          {s?.banks && s.seats.map((v, i) => v.human && !v.connected && state.players[i as PlayerColor].status === "active" &&
            <p key={i}>{name(i)} disconnected · {clockText(s.banks![i])} allowance left</p>)}
          {session.notice && <p role="status">{session.notice}</p>}
          {!session.synchronized && !session.fault && <button onClick={() => session.retry()}>Retry connection</button>}
          <div className="button-row">
            <button onClick={() => void download()}><Icon name="download" />Export replay</button>
            {!state.result && state.players[seat].status === "active" && <button disabled={!usable} onClick={() => {
              const opening = ALL_COLORS.some(c => state.completedMoves[c] < 3);
              if (confirm(opening ? "Resign and abort this opening game for everyone?" : "Resign your seat? Your King will walk automatically.")) session.act({ type: "resign" });
            }}>Resign {name(seat)}</button>}
            {canClaimWin(state, seat) && <button disabled={!usable} onClick={() => {
              if (confirm("Claim the win and end this game? Final points determine placements.")) session.act({ type: "claimWin" });
            }}>Claim Win</button>}
          </div>
          {exportMessage && <p role="status">{exportMessage}</p>}
          <BoardDisplaySettings display={display} />
        </section>
        <GameHistoryPanel state={state} moveListId="friend-history" />
      </aside>}
    </div>
  </main>;
}

export function FriendRoom() {
  const [, refresh] = useReducer(n => n + 1, 0);
  const [session] = useState(() => new FriendSession(refresh));
  const [loaded, setLoaded] = useState(false);
  const [restoreFailed, setRestoreFailed] = useState(false);
  const [message, setMessage] = useState("");
  const [input, setInput] = useState("");
  const [showInvite, setShowInvite] = useState(false);
  useEffect(() => {
    let current = true;
    if (!window.isSecureContext || !window.crypto?.subtle || !window.RTCPeerConnection) {
      setMessage("Friend rooms need HTTPS or localhost and a browser with WebRTC support.");
      return;
    }
    const invite: unknown = history.state?.friendInvite;
    if (invite === "invalid") setMessage("This invitation is incomplete. Ask the host for a fresh link.");
    void session.initialize(typeof invite === "string" && ROOM_ID.test(invite) ? invite : null).then(() => {
      if (current) setLoaded(true);
    }).catch(() => { if (current) {
      setRestoreFailed(true);
      setMessage("Could not restore this room. Reopen it with the original build or discard this tab’s recovery data.");
    } });
    return () => { current = false; session.close(); };
  }, [session]);
  if (session.history && session.seat !== null) return <RoomBoard session={session} />;
  const s = session.status, seat = session.seat, hosting = session.role === "host";
  const copy = async () => {
    const link = inviteLink(session.room!);
    try { await navigator.clipboard.writeText(link); setMessage("Invite link copied."); }
    catch { setShowInvite(true); setMessage("Copy the link below and send it to your friends."); }
  };
  return <main className="setup-shell friends-lobby">
    <header className="app-header"><h1>{session.role ? "Friend room" : "Play with friends"}</h1>
      {session.role ? <Leave session={session} /> : <a href={import.meta.env.BASE_URL}>Back to setup</a>}</header>
    {!session.role && <section className="card"><h2>{session.room ? "You’re invited" : "Start a private game"}</h2>
      <p>Two to four people can play on their own devices. The host’s browser runs the computers in open seats.</p>
      {session.room ? <button className="primary-button" disabled={!loaded} onClick={() => session.join(session.room!)}>Join room</button> :
        <><button className="primary-button" disabled={!loaded} onClick={() => session.create()}>Host a game</button>
          <form onSubmit={event => { event.preventDefault(); const room = inviteRoom(input);
            if (room) { setMessage(""); session.join(room); } else setMessage("Paste a complete li4chess friend invite."); }}>
            <label>Invite link<input type="text" autoComplete="off" value={input} onChange={e => setInput(e.target.value)} /></label>
            <button disabled={!loaded || !input.trim()}>Join room</button>
          </form></>}
      <p className="subtle">PeerJS Cloud connects the browsers. {__FRIEND_TURN_URL__ && "Metered can relay the encrypted connection when needed. "}Other participants may see your network address.
        {" "}<a href={import.meta.env.BASE_URL + "privacy/#friend-rooms"}>Privacy</a> · <a download="PeerJS-LICENSE.txt" href={peerLicense}>PeerJS license</a></p>
    </section>}
    {s && <section className="card">
      {hosting && <><h2>Invite your friends</h2><div className="button-row">
        <button className="primary-button" disabled={!session.brokerOpen} onClick={() => void copy()}>Copy invite link</button>
        <button disabled={!session.brokerOpen} onClick={() => setShowInvite(!showInvite)}>{showInvite ? "Hide invite link" : "Show invite link"}</button>
      </div>{showInvite && <label>Room invite<input data-clarity-mask="true" readOnly value={inviteLink(session.room!)} onFocus={e => e.target.select()} /></label>}</>}
      <label>Time control {hosting ? <select value={s.clock} onChange={e => session.configure(e.target.value as Preset)}>
        {Object.entries(PRESETS).map(([key, v]) => <option key={key} value={key}>{v.label}</option>)}</select> : <strong>{PRESETS[s.clock].label}</strong>}</label>
      <div className="seat-grid">{ALL_COLORS.map(c => {
        const v = s.seats[c];
        return <section key={c} className="seat-row" aria-label={name(c) + " seat"} style={{ "--seat-color": PLAYER_COLOR_HEX[c] } as CSSProperties}>
          <h2>{name(c)}</h2><p>{v.human ? (seat === c ? "You" : c === 0 ? "Host" : "Friend") + " · " + (v.connected ? v.ready ? "Ready" : "Choosing" : "Reconnecting") : "Open · CPU level " + v.level}</p>
          {!v.human && (hosting ? <label>CPU level<select aria-label={name(c) + " CPU level"} value={v.level}
            onChange={e => session.configure(s.clock, c, Number(e.target.value))}>
            {Array.from({ length: 10 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></label> :
            <button disabled={!session.synchronized} onClick={() => session.pick(c)}>Take {name(c)}</button>)}
        </section>;
      })}</div>
      {hosting ? <button className="primary-button" disabled={!session.canStart || session.fault} onClick={() => session.start()}>Start friend game</button> :
        seat !== null && <button className="primary-button" disabled={!session.synchronized} onClick={() => session.ready(!s.seats[seat].ready)}>
          {s.seats[seat].ready ? "Cancel ready" : "Ready to play"}</button>}
    </section>}
    {session.notice && <p className="notice" role="status">{session.notice}</p>}
    {message && <p role="status">{message}</p>}
    {restoreFailed && <button onClick={() => { if (confirm("Discard this tab’s room recovery data?")) session.leave(); }}>Discard room recovery</button>}
    {session.role && !session.fault && (!session.brokerOpen || !hosting && !session.synchronized) &&
      <button onClick={() => session.retry()}>Retry connection</button>}
  </main>;
}
