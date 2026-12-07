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

## Protocol and recovery

The `li4chess-p2p-v1` handshake checks the producing build. The invite names the
hash of a browser-generated host public key. The host signs a fresh challenge
before a guest sends its private seat credential over the data channel. The host
binds each command to that connection's color. The invite appears in the URL
fragment and is removed upon entry.

The host processes one command at a time and saves its ID, action, resulting
hash and clocks before acknowledging it. Reconnects can repeat the original
request. Peers verify complete command batches from a Modern setup through the
existing replay reader. A guest requests the next batch at its verified hash.
Each room supports 2,048 commands and bounded 60,000-byte frames. Export uses the
existing replay-v2 format. Timers and seat credentials stay outside that format.

## Connectivity and privacy checks

Direct connections worked on the public site in the release playtest. A forced
relay-only join timed out. Players on networks that require a relay may be unable
to join. [Release verification](project-state.md#current-focus)

- Play a complete game with the same HTTPS build on separate home Wi-Fi and
  cellular networks, including a phone host. Exercise background/sleep, host
  reload, guest return and a failed join followed by retry. Use browser WebRTC
  stats to record only **direct**, **relayed** or **failed**, the browsers and
  network classes. Keep invite links, credentials, SDP and IP addresses private.
- On the custom domain, verify live network traffic during room creation, joining
  and recovery. The room's HTML restricts scripts, workers and game data to the
  site's asset directory and allows connections to the signaling broker. The
  browser tests exercise inline and external analytics loaders. On the public
  site, Cloudflare injected a Zaraz queue but its library and beacon were
  blocked. A Cloudflare configuration rule can additionally suppress injection.
  [Cloudflare selective loading](https://developers.cloudflare.com/zaraz/advanced/load-selectively/)
- A failed connection can be retried or tried from another network. Track
  direct and relay-dependent failures separately when evaluating relay coverage.
  The Worker/D1 service has a separate
  [wire contract](multiplayer-v1.md).
