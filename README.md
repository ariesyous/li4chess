# li4chess

Free, ad-free, open-source four-player chess. Play against computers, share one
device or invite friends to play online. Inspired by [lichess](https://lichess.org).

[![CI](https://github.com/ariesyous/li4chess/actions/workflows/ci.yml/badge.svg)](https://github.com/ariesyous/li4chess/actions/workflows/ci.yml)
[![License: AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)

**[Play now](https://li4chess.org/)** · [Run locally](#run-locally) ·
[Contribute](#contributing) · [Roadmap](ROADMAP.md)

[![li4chess: four armies on a cross-shaped chessboard](apps/web/public/social-preview.png)](https://li4chess.org/)

## Play your way

The homepage shows all four armies on the cross-shaped board above the
quick-start controls.

- **Jump straight in.** Choose **Play against computers** to play Red against
  three computers on Medium, or **Customize game** to mix human and CPU seats. Human
  seats show **Share this device**. All four seats can be computers, too.
- **Choose your challenge.** Pick Easy, Medium, Hard, Extra Hard or Grandmaster
  for each computer, including open seats in friend rooms. These presets give
  the browser CPU up to ten seconds per turn. They carry no chess rating.
  From Medium up, the Tetrarch advisory hybrid and native fallback check what
  opponents could take before the next turn. When every move exposes material,
  the bot tries to minimize its biggest immediate loss. li4chess validates
  moves and determines all rules and results. Older games keep their original
  difficulty settings on resume, replay import and rematch.
- **Follow the action.** Each opponent's latest move stays marked in that player's
  color. Legal-move highlights, check indicators, optional board rotation,
  captured pieces in each player's card, move history and a points ledger help
  you keep track of four armies.
- **Premove while you wait.** Queue your next move against computers or in a
  friend room. It plays automatically if it's legal when your turn arrives.
- **Pick up where you left off.** Games autosave in this browser. Resume from
  setup, or export and import validated replay files for portable backups.
- **Play comfortably.** A responsive board, keyboard controls, optional
  piece-owner letters and text labels supplement the four player colors. Resize
  the board to suit your screen, or switch on **Zen mode** to keep just the board,
  the players and whose turn it is.
- **Go again.** **Play again** starts a rematch with the same seats and difficulty
  levels; **Change settings** returns to setup with those choices retained.

### Play with friends

Choose **Play with friends**, host a room and share the invite. Two to four people
can play including the host. Guests choose a color and ready up. The host runs
CPUs in the remaining seats. **Untimed** is the default. Timed rooms offer 3+2,
5+5 and 10+5. [Open a friend room](https://li4chess.org/friends/).

Keep the host tab open. A returning guest can reopen the invite in the same browser.
Each player can export the moves they have received. **Your game → Board display**
has the same piece-owner letters and size controls as solo play. Letters default
to off. Zen mode and display preferences stay on each player's browser.

PeerJS Cloud introduces the browsers. WebRTC can use a direct connection or
a configured TURN relay, including TLS on port 443 when a network blocks UDP.
Guests verify each move as it arrives. Their clocks count down locally. The host
corrects them on moves and every 15 seconds during a long turn, and decides timeouts.
During an untimed thinking break the game sends only one-byte heartbeats.
[Friend room setup, clocks and recovery](docs/friend-rooms.md)

### A quick rules primer

Four armies take turns **Red → Blue → Yellow → Green** on a cross-shaped board
with 160 playable squares. Final points determine placements, including those of
eliminated players, and tied scores share a place.

Castling, en passant and automatic queen promotion are supported. Checkmate and
stalemate resolve when the affected player's turn arrives; their pieces remain
as passive blockers that can be captured for zero points. Resignation after the
opening guard leaves a king that moves automatically on its regular turn.

See the [standard FFA rules specification](docs/rules-spec.md) for scoring,
endings and special cases. The implemented ruleset is `li4chess-ffa-standard-v1`.

### Guides and project information

The local build includes illustrated, static guides:
[How to play 4-player chess](apps/web/learn/how-to-play-four-player-chess/index.html),
with common questions, and [4-player chess strategy for beginners](apps/web/learn/four-player-chess-strategy/index.html).
Seven shorter guides cover the [board setup](apps/web/learn/four-player-chess-board-setup/index.html),
[playing against the computer](apps/web/learn/play-four-player-chess-against-computer/index.html),
a [rules quick reference](apps/web/learn/four-player-chess-rules/index.html),
[teams versus free-for-all](apps/web/learn/four-player-chess-teams-vs-free-for-all/index.html),
[openings](apps/web/learn/four-player-chess-openings/index.html),
[scoring](apps/web/learn/four-player-chess-scoring/index.html) and the
[history of four-player chess](apps/web/learn/history-of-four-player-chess/index.html).
Their rules, squares, level limits and examples are checked by the web unit tests.
An [About page](apps/web/about/index.html) explains the independent project,
feedback, source and credits. The [privacy explanation](apps/web/privacy/index.html)
covers local saves, hosting and the existing GA4/Clarity analytics loaded through
Cloudflare Zaraz, including in friend rooms. Both receive four named events: a new
local game with a human seat, its first human move, a click on **Play with friends**
and the start of a friend game. Local game storage does not imply an analytics-free public site.

These pages are linked from setup and the game footer and remain readable without
JavaScript. With `pnpm dev`, open `/li4chess/learn/how-to-play-four-player-chess/`,
`/li4chess/learn/four-player-chess-strategy/`, the other guides under
`/li4chess/learn/`, `/li4chess/about/` or `/li4chess/privacy/`.

### Controls and saves

Click or tap a piece and then a highlighted square, or drag the piece there
and release. A drop anywhere else returns the piece to its original square.
With a keyboard, **Tab** enters the board, **arrow keys** navigate,
**Enter/Space** select or move, and **Escape** clears the selection.

Against three computers or in a friend room, use the same controls during
someone else's turn to queue **one premove**. Purple marks show the start
and destination. You can anticipate a
capture, including a recapture on a threatened piece. Choose another move to
replace it, or cancel with **Escape**, a right-click on the board or the **×**
beside the premove. If the piece is taken or the move is illegal on your turn,
the premove clears. Only played moves enter saves and replays. Local games
with several human seats accept moves only from the current player.

The squares where each opponent's latest move started and ended are tinted in that
player's color, a little stronger where the piece landed. The newest move on the
board is yellow-green instead. Piece-owner letters label the starting squares too. On a
shared device the marks show everyone except the player to move. An army that can
no longer move has no marks.

A solo player's own side starts at the bottom, whichever color they choose. Local
games with several human seats, or none, start from Red's side. Move history and
points follow the latest entry until you scroll back; return to the end to follow
again.

Each player's card shows the pieces **that player captured**, in their original
army colors, with duplicate pieces grouped by count. Click the capture area for
the full list; small boards show a compact total and let you tap the whole card.
Captures also appear
in Zen mode and are restored from saved games and imported replays.

**Board display** sets the board size with a slider. On a touchscreen, swipe
from an empty square or a piece you cannot move to scroll the page. With a mouse,
drag the bottom-right grip or double-click it to fit the window again. Focus the
grip and use arrow keys to resize with a keyboard. The size is
remembered in this browser and limited by the available width and height,
including space for the player panels and board controls. On desktop, the four
player cards occupy the board's unused corners, and automatic sizing uses the
available window space without a fixed desktop width cap. Resizing the window
temporarily caps a larger saved choice; that choice returns when there is room.
Moves, checkmate notices, touch scrolling and zoom keep the board's layout size
steady. The height fit uses the stable viewport with room for browser controls.
Phone users can shrink the board too. Very short windows keep a small usable
board and allow scrolling; other controls and history can also need scrolling.
**Zen mode**, in the header, hides the
header, side panel and help text and fits the board to the window; the desktop
turn status shares a row with **Exit zen mode** to leave more board space. It is
remembered too. Leave zen mode to resign, save, export replays or review moves;
the result, notices and any autosave problem still appear inside it.

**More game tools** contains manual saving, replay import/export, reset and
simulated timeout. The browser keeps one local save; starting a new game or a
rematch replaces it. Export a replay first to keep a portable copy.

## Run locally

Use **Node.js 24+** and **pnpm 10.33.0** (pinned in `package.json`). From the
repository root:

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [localhost:5173/li4chess/](http://localhost:5173/li4chess/).

### Checks

```sh
pnpm lint                          # TypeScript checks
pnpm test                          # Unit tests
pnpm build                         # Production build
pnpm --filter @li4chess/web exec playwright install chromium
pnpm --filter @li4chess/web test:e2e # Browser tests; starts its own Vite server
```

[CI](.github/workflows/ci.yml) runs these checks on pull requests and pushes to
`main`, plus production-preview checks for the bundled CPU runtime and static pages.
To run those preview checks locally after building:

```sh
pnpm --filter @li4chess/web test:e2e:production
pnpm --filter @li4chess/web test:e2e:friends
```

### Deployment

The [GitHub Pages workflow](.github/workflows/deploy-pages.yml) publishes
`apps/web/dist` from `main`. It uses the base path supplied by Pages: `/` for
[li4chess.org](https://li4chess.org/). Local builds default to `/li4chess/`.
See the [release notes and rollback procedure](docs/l1-release.md).

Homepage metadata lives in [`apps/web/index.html`](apps/web/index.html); the
information pages keep their metadata and full content in their own `index.html`
files. The homepage HTML also carries a static copy of the setup screen's banner, H1 and
play card, which React replaces on start; it keeps the first paint from shifting. The
homepage and guides include schema.org structured data. Vite builds twelve indexable pages and the private room entry for static hosting. Internal links
follow the configured base, while canonical/search/social URLs use li4chess.org.
Crawl files live in [`apps/web/public`](apps/web/public); keep every canonical
URL and the sitemap in sync if the public domain changes. Candidate search work is
listed in the [search growth backlog](docs/growth-backlog.md).

The site uses an original four-color king favicon. Its editable source is
[`favicon.svg`](apps/web/public/favicon.svg); regenerate the PNG, multi-size ICO
and Apple touch icon with `pnpm --filter @li4chess/web generate:favicons`
after installing Playwright Chromium.

Guide diagrams reuse the credited piece SVGs and engine-validated teaching
positions. Regenerate them with `pnpm --filter @li4chess/web generate:guide-diagrams`,
or add `--check` to verify the checked-in output. No browser rendering is needed
to read the guides' HTML.

## Project structure

TypeScript, React and Vite, organized with pnpm workspaces and Turborepo.

| Location | Responsibility |
| --- | --- |
| [`apps/web`](apps/web) | Browser app, seat setup, saves and CPU turn scheduling. |
| [`packages/engine`](packages/engine) | Pure rules, legal moves, scoring and game results. |
| [`packages/ui-kit`](packages/ui-kit) | Board, SVG pieces and theme. |
| [`packages/bot`](packages/bot) | Native CPU search, frozen classic bot and experimental search. |
| [`packages/tetrarch-engine`](packages/tetrarch-engine) | Tetrarch WASM adviser, runtime assets and hybrid integration. |
| [`packages/protocol`](packages/protocol) | Validated state/replay formats, canonical hashes and multiplayer schemas. |
| [`packages/arena`](packages/arena) | Seeded tournaments, replay validation and benchmarks. |
| [`apps/worker`](apps/worker) | Static Assets runtime and opt-in local private multiplayer. |
| [`packages/game-room`](packages/game-room) | Guest/lobby service, authoritative rooms, clocks and recovery. |
| [`packages/persistence`](packages/persistence) | D1 migrations, command/event history and replay reconstruction. |
| [`packages/architecture-spike`](packages/architecture-spike) | Preserved local multiplayer architecture prototype. |

[`useLocalGame`](apps/web/src/game/useLocalGame.ts) coordinates local play and CPU
turns. The rules engine owns legality and scoring; game state is immutable and
JSON-shaped.

## Contributing

Bug reports, usability feedback and focused fixes are welcome. Use
[GitHub Issues](https://github.com/ariesyous/li4chess/issues) to report a problem;
include steps to reproduce it, your browser and a replay file when useful.

Before making a change, read [AGENTS.md](AGENTS.md) for repository conventions
and validation requirements. The [roadmap](ROADMAP.md) describes product scope;
[project state](docs/project-state.md) records current work and accepted decisions.
The released local/CPU game is in maintenance, with no promised feature schedule.

For code changes, run lint, unit tests and the build. Run browser tests when
browser behavior is affected, including rules or CPU changes. For documentation
changes, check local links, referenced commands and `git diff --check`.

### Deeper documentation

- **Rules and replays:** [standard FFA contract](docs/rules-spec.md) and
  [protocol package](packages/protocol).
- **Browser CPU:** [Tetrarch integration, resource tiers and recovery](docs/engine/tetrarch-browser-default.md).
- **Bot research:** [arena methodology](docs/engine/arena-methodology.md),
  [production reconciliation](docs/engine/reconciliation.md) and
  [experiment ledger](docs/engine/experiments.md). Preserve frozen classic sources
  and archived evidence; label new measurements with their code and environment.
  Replay-validate games and treat ply-capped games as unfinished. Historical
  timings and small comparisons do not establish current performance or strength.
- **Local private multiplayer:** [setup](apps/worker/README.md#explicit-local-authenticated-multiplayer),
  [wire contract](docs/multiplayer-v1.md) and
  [deferred hosted handoff](docs/m3-hosted-handoff.md). The
  [extended validation workflow](.github/workflows/validate-multiplayer.yml)
  covers Worker/D1/multiplayer campaigns separately from default Pages CI.

## License and credits

li4chess is licensed under **GNU AGPL v3 only**. See [LICENSE](LICENSE).

The interface takes inspiration from Lichess. Chess pieces are adapted from
Colin M. L. Burnett's Cburnett SVG set under GPL-2.0-or-later. See
[third-party notices](THIRD_PARTY_NOTICES.md) for asset sources, licenses and
modifications, including the Tetrarch runtime.
