# Private friend rooms

The static web app supports invite-only four-player FFA. Open **Play with friends**
on li4chess.org. The host plays Red and runs the rules engine, clocks and CPU workers.
Each of up to three guests connects to the host over a reliable WebRTC data
channel. PeerJS Cloud establishes connections. Established channels can continue
during a signaling outage. Joining and rejoining require signaling and a working
network path. This is casual play among friends who trust the host.

## Play

1. Choose **Play with friends**, then **Host a game**. Copy the private link.
2. Each friend opens the link in the same build, chooses an available color and
   selects **Ready to play**. Changing seats, clock or CPU settings resets readiness.
3. Start once at least one guest is ready and all human seats are connected and
   ready. Each empty color uses its displayed CPU level (initially 3).

Your seat starts at the bottom. **Your game → Board display** lets you toggle
piece-owner letters and resize the board. The letters, size and Zen preference
carry over from solo play in the same browser. Each player controls their own
view, including optional rotation to the mover. The move list, score ledger,
capture details and marks for each opponent's latest move use the same displays
as solo play.

While another player moves, select or drag one of your pieces to queue a
premove. Tap **×**, press **Escape** or right-click the board to cancel.
The queue stays in your tab. Once your verified turn arrives, a legal premove
uses the ordinary move command and clock rules. A pause or loss of sync
clears the queue. A reload restores only moves already played or sent.

| Clock | Guest loses connection | Host becomes unavailable |
| --- | --- | --- |
| Untimed (default) | Pause for every missing active human. | Wait for the host. |
| 3+2, 5+5 or 10+5 | The active seat's main clock runs. Each disconnected active human also spends a cumulative 60-second allowance, even off-turn. | Freeze clocks and allowances at the last accounted balances. |

Timed presets specify minutes per seat and seconds added after a legal ordinary
move. The shared GameRoom timer resolves the earliest deadline. On ties the main
clock expires first, followed by disconnects in seat order. The engine applies
opening aborts, walking kings, awards and final placements. Host elimination
leaves room coordination with the same browser.

Refresh the host **in the same tab** to restore play. A guest can reopen the
original link in the same browser profile. Closing the host permanently ends live
play. Each browser can export its verified history, including an unfinished game.
To continue from that position locally, open **More game tools** in a local game
and choose **Import replay**. Browser storage is required. Local hotseat saves
use their own storage key.

## Run and validate

From the repository root with the pinned pnpm:

```sh
pnpm --filter @li4chess/web dev
pnpm --filter @li4chess/web build
pnpm --filter @li4chess/web test:e2e:friends
```

Pages publishes `apps/web/dist`, including `friends/index.html`. For the root-domain
test, build with `--base /` and run the suite with `LI4CHESS_PREVIEW_BASE=/`.
The automated browser suite substitutes a local
signaling broker and negotiates real RTC data channels between independent
browser contexts. To exercise the public broker using four browsers on the test
machine, set `LI4CHESS_LIVE_SIGNAL=1` and run the suite with
`--grep "PeerJS Cloud"`. Add `LI4CHESS_RELAY_ONLY=1` to test the available relay
paths specifically. The test reports only the selected route types.

## Free TURN setup

PeerJS Cloud still provides signaling. Its maintainers discontinued the public
TURN service. The Pages build can fetch ICE servers from a Metered Free account.
WebRTC selects a direct or relayed connection for each guest. The returned
configuration includes UDP, TCP and TLS routes. A quota or provider outage
can prevent a relay-only join. Direct games can still connect.
[PeerJS announcement](https://github.com/orgs/peers/discussions/1172)

The li4chess workspace uses **Free Trial · Global**, with 500 MB per month and
a hard stop at the limit. The separate **Free · 20 GB** tier is for development
and testing. Its smaller server pool excludes the TURN REST API used by the
live game. Metered counts both incoming and outgoing relay traffic.
[Workspace plan comparison](https://dashboard.metered.ca/v2/plans) ·
[Open Relay guide](https://www.metered.ca/tools/openrelay/) ·
[Metered pricing](https://www.metered.ca/stun-turn)

With one relayed guest and two guests connected directly to the host, 500 MB
covers roughly **820 untimed or 790 timed half-hour games** at six individual
moves per minute. In the live test, thirty minutes at the measured rate plus
one room setup came to 0.506 MB untimed and 0.525 MB at 10+5. The game counts
include 20% extra traffic per game. Pace, reconnects and network conditions
affect usage.
[Measurement method and results](project-state.md#current-focus)

1. In the Metered workspace, select the **500 MB Free** TURN plan. Leave
   auto-reload off. Open **TURN Server & SFU → Credentials**, create a credential
   for li4chess, and use **Get credential → Show API Key**.
2. Add `FRIEND_TURN_CREDENTIALS_URL` as an Actions repository secret. Its value
   is the full `https://<app>.metered.live/api/v1/turn/credentials?apiKey=<key>`
   URL with the workspace's actual domain from **Developers**. Use the key
   from the individual credential. It is intended for browsers and grants
   lookup for that credential. Keep the account management secret private.
3. Run the Pages workflow after setting or replacing the URL. For a local
   preview, set the same environment variable before building. Hosting or
   joining fetches the current relay configuration, with no cookies, referrer,
   invite or seat token. The page permits the provider's credential endpoint
   in its connection policy. Fresh connections can pick up rotated relay
   credentials without interrupting existing channels.
   [Metered TURN quickstart](https://www.metered.ca/docs/turn-server-service/quickstart/)

The root-path CI build uses a fixture endpoint and a loopback coturn server.
Both Chromium peers must select relay candidates, play moves and export
matching verified replays. This check runs without a provider account.

## Protocol and recovery

The `li4chess-p2p-v1` handshake checks the producing build. The invite names the
hash of a browser-generated host public key. The host signs a fresh challenge
before a guest sends its private seat credential over the data channel. The host
binds each command to that connection's color. The invite appears in the URL
fragment and is removed upon entry.

Each newly authenticated or reconnected channel receives the full room status.
For each new move, the host sends its command ID, action, revision and resulting
position hash in one frame. Each guest applies the action to its last verified
position, regenerates score and result events, and checks the hash before
showing the move. The same frame acknowledges the moving guest's command.

Timed guests count down from the latest host balances using their own elapsed
time. The host includes fresh balances on moves, seat changes, pauses and
reconnects. During a long turn it also corrects the clocks every 15 seconds.
Guests freeze the display if the host goes silent. Only the host decides a
timeout or a disconnect forfeit.

During an untimed thinking break, each direction sends a one-byte pulse on
the next one-second tick after two seconds without outgoing data. Normal game
messages count as signs of life. The five-second silence check still detects
a missing player. If traffic resumes on a stalled channel, the guest requests
a fresh status, catches up from its last verified move and retries any pending
command with its original ID. WebRTC and TURN add their own transport traffic.

The host processes one command at a time and saves its ID, action, resulting
hash and clocks before acknowledging it. Reconnects can repeat the original
request. A guest that falls behind requests one missing event batch at a time
from its verified hash, then resumes direct move delivery.
Each room supports 2,048 commands and bounded 60,000-byte frames. Export uses the
existing replay-v2 format. Timers and seat credentials stay outside that format.

## Connectivity and privacy checks

On li4chess.org, four Chromium browsers played an untimed opening, recovered
after a host refresh and a guest reconnect, and exported identical verified
replays. A 3+2 room with two humans and two CPUs also matched. Both rooms
passed with direct connections and with every browser restricted to TURN over
TLS on port 443. [Deployment record](project-state.md#current-focus)

- Play a complete game with the same HTTPS build on separate home Wi-Fi and
  cellular networks, including a phone host. Exercise background/sleep, host
  reload, guest return and a failed join followed by retry. Use browser WebRTC
  stats to record only **direct**, **relayed** or **failed**, the browsers and
  network classes. Keep invite links, credentials, SDP and IP addresses private.
- On the custom domain, verify live network traffic during room creation, joining
  and recovery. The room's HTML limits scripts and connections to this site, the
  signaling broker, the configured credential endpoint and the analytics hosts
  used by Zaraz, Clarity and Cloudflare RUM. Cloudflare adds its nonce to that policy.
- Analytics runs in the room, so the invite must stay out of it: anyone holding
  the invite can join. The room script moves it from the address into history state
  before `DOMContentLoaded`, when Zaraz reads the address, and again if an invite is
  opened in the same tab. Both invite fields carry `data-clarity-mask`. The browser
  tests check this with a stand-in for Cloudflare's injected loader.
- The host reports `li4chess_friend_game_started` once per game. Guests report nothing.
- A failed connection can be retried or tried from another network. Track
  direct and relay-dependent failures separately when evaluating relay coverage.
  The Worker/D1 service has a separate
  [wire contract](multiplayer-v1.md).
