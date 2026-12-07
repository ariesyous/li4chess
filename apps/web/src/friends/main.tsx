import { createRoot } from "react-dom/client";
import { FriendRoom } from "./FriendRoom.js";
import { ROOM_ID } from "./protocol.js";
import "../styles.css";
import "./rooms.css";

const root = createRoot(document.getElementById("root")!);
if (__FRIEND_ROOMS__) {
  if (location.hash) {
    const room = new URLSearchParams(location.hash.slice(1)).get("room");
    history.replaceState({ friendInvite: room && ROOM_ID.test(room) ? room : "invalid" }, "", location.pathname);
  }
  root.render(<FriendRoom />);
} else {
  root.render(<main className="setup-shell"><a href={import.meta.env.BASE_URL}>Return to li4chess</a></main>);
}
