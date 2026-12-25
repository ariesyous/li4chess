import { createRoot } from "react-dom/client";
import { FriendRoom } from "./FriendRoom.js";
import { ROOM_ID } from "./protocol.js";
import "../styles.css";
import "./rooms.css";

function takeInvite() {
  if (!location.hash) return;
  const room = new URLSearchParams(location.hash.slice(1)).get("room");
  history.replaceState({ friendInvite: room && ROOM_ID.test(room) ? room : "invalid" }, "", location.pathname);
}

const root = createRoot(document.getElementById("root")!);
if (__FRIEND_ROOMS__) {
  // The invite lets anyone join, so it must leave the address before analytics reads it. Zaraz
  // waits for DOMContentLoaded, after this module; Clarity, loaded later still, also checks on popstate.
  takeInvite();
  window.addEventListener("popstate", takeInvite);
  root.render(<FriendRoom />);
} else {
  root.render(<main className="setup-shell"><a href={import.meta.env.BASE_URL}>Return to li4chess</a></main>);
}
