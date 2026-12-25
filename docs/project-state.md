# Project state

Last updated: 2026-12-25.

Read with [ROADMAP.md](../ROADMAP.md), [AGENTS.md](../AGENTS.md) and the working
tree. This file retains current decisions and evidence; Git history preserves
superseded handoffs.

## Current focus

**Plain move marks (2026-12-25, release `c7ec1a9`).** The maintainer disliked the
colored box around the piece that had moved. Each opponent's latest move now uses
flat square tints in that player's color, with no outlines, and the newest move is
back to its original yellow-green alone. Which moves are marked did not change.

[PR #52](https://github.com/ariesyous/li4chess/pull/52) merged as
[`c7ec1a9`](https://github.com/ariesyous/li4chess/commit/c7ec1a9d731d752559ffc9f69c62d0e603f061ee),
and [GitHub Pages](https://github.com/ariesyous/li4chess/actions/runs/51742120696)
published it. [CI on the PR](https://github.com/ariesyous/li4chess/actions/runs/51740350031)
passed, including 196 browser tests and 101 production preview tests. On
[li4chess.org](https://li4chess.org/), six-round CPU games in Chromium and WebKit
showed flat tints with no outlines. In the full local run, one browser test failed:
the rematch test in [solo-flow](../apps/web/e2e/solo-flow.spec.ts) waits five
seconds for an Extra Hard CPU that may search for five. It then passed six of six
alone and passed in CI.

**Friend-room analytics (2026-12-24, release `e03692e`).** The maintainer asked to see
how many people click **Play with friends** and start games with friends, and
directed that analytics be unblocked on the friend-room page. This replaces the
earlier policy that blocked it there. The room page now allows Zaraz (GA4 and
Clarity) and Cloudflare RUM. The invite is still removed from the address before
analytics reads it, and both invite fields are masked in Clarity.

- `li4chess_friends_clicked` fires on the setup link.
- `li4chess_friend_game_started` fires once per game, from the host. A start
  needs at least two connected people, so it never counts a solo game.
- Clarity baseline, 2026-12-06 to 2026-12-24: 20 sessions from 19 users clicked
  **Play with friends**; 11 were on tablets in the Netherlands. Two sessions from
  one user in Canada fall on the release days and may be testing. Starts before
  this release were not recorded anywhere, and neither were guests who opened an
  invite directly.
- Both events are registered as GA4 key events with no monetary value.

Local checks on `7cb262f` plus these changes used Windows, Node 24.18.0 and pnpm
10.33.0. `pnpm lint`, `pnpm test` and `pnpm build` passed. In Chromium, 176
browser tests, 81 production-preview tests and 11 friend-room tests passed at
`/li4chess/`; the relay and PeerJS Cloud cases were skipped. Ports were changed
because another worktree was using the defaults. A root-path build was also
loaded with the live site's injected tags and uploads intercepted: Zaraz, Clarity
and RUM ran without policy errors, and Zaraz read an address without the invite.

**Live verification.** [PR #51](https://github.com/ariesyous/li4chess/pull/51)
passed [CI](https://github.com/ariesyous/li4chess/actions/runs/51722073485) after
merging `main`, and [Pages](https://github.com/ariesyous/li4chess/actions/runs/51723768021)
published `e03692e68306646b83f9b9c6f088d506504ad420`, matched in the live bundle.
Two headless Chromium sessions started one friend game on li4chess.org. GA4
Realtime showed one `li4chess_friends_clicked`, one `li4chess_friend_game_started`
and both room page views. Zaraz read both room addresses without the invite.
That test game is the first entry in each count.

**Following play and slow connections (2026-12-24, release `262c28d`).** An
experience review found three defects. The maintainer asked for those fixes plus
opponent move marks, without animation or sounds.

- **Engine download.** Each CPU turn's Worker fetched the engine files itself, and
  the watchdog ended it after about 5.25 seconds on Medium. On a slow connection
  the network file never finished, so every turn waited and then used native
  search. The [page now downloads the files once](engine/tetrarch-browser-default.md#resource-limits)
  and copies them to each Worker.
- **Solo side.** A solo Blue, Yellow or Green player saw the board from Red's side.
  Their own side now starts at the bottom, as in friend rooms.
- **History.** Move history, points and game events stayed at the first entry.
  They now follow the newest one unless the player has scrolled back.
- **Opponent marks.** [Both ends](../apps/web/src/game/moveMarks.ts) of each
  opponent's latest move stay marked, in solo games and friend rooms.

No rules, bot search, clock, save, wire or replay format changed.

**Measured effect.** Local production builds, Medium CPUs, a phone-sized Chromium
page and a server limited to 1.6 Mbps. Before (`7cb262f`), a full round took about
18 seconds every time and the network file was aborted on every CPU turn. After, the
first round took 4.8 seconds and the next six about 2 seconds each, with one
completed download. Without the limit a round stays at about 1.8 seconds.
This is one run on one machine.

**Live verification.** [PR #50](https://github.com/ariesyous/li4chess/pull/50)
merged as [`262c28d`](https://github.com/ariesyous/li4chess/commit/262c28d333e92eeecb09deb9cd7e46924ee1b938),
and [GitHub Pages](https://github.com/ariesyous/li4chess/actions/runs/51715991069)
published it. [CI on the PR](https://github.com/ariesyous/li4chess/actions/runs/51714306877)
passed lint, the build, 832 unit tests, 182 browser tests and 87 production preview
tests. Eleven friend-room checks passed on the project path and 12, including the
local TURN relay, on the custom-domain path. CI skipped live PeerJS Cloud.

On [li4chess.org](https://li4chess.org/), fresh Chromium 141 and WebKit 26 sessions
confirmed that revision and played six rounds against Medium CPUs. Each engine file
downloaded once, Tetrarch chose moves, every opponent's latest move was marked and
the history stayed at the newest entry. A solo Blue game started with Blue at the
bottom, and no page errors occurred. The room page served the same revision; no live
friend game or slow connection was tested there.

**Local validation.** Tests ran on `7cb262f` plus these changes with
Windows, Node 24.18.0 and pnpm 10.33.0. Lint, the build, 182 Chromium browser
tests, 87 production preview tests and 11 friend-room checks passed. The browser
suite ran as three parallel shards. With base `/`, 17 focused Chromium tests and
the 11 friend-room checks passed. WebKit passed 11 of 12 focused tests there; the
other needs Chromium's CPU throttling. The optional relay and live PeerJS checks
were skipped.

All 832 unit tests passed, but not in one run. In two full runs, one and then two
[arena tests](../packages/arena/test/arena.test.ts) exceeded their five-second
limit. The arena package then passed alone at unchanged limits. Those tests hash
every repository file around each game, which took 1.1–1.2 seconds on a quiet
machine and up to 32 seconds under other load. `FFA-END-08` took 6.7 seconds even in the
passing run, so it can still time out here.

**Premoves (2026-12-19, release `a075e51`).** The maintainer requested
off-turn input and approved publication after validation. Solo games and
friend rooms share [board input](../apps/web/src/game/useMoveInput.ts).
Players can select, tap, drag or use the keyboard to queue one move for
their own seat, replace it or cancel it. A selection can span other turns.
Local games with multiple human seats have no single owner of the device,
so only the current player can move.

The browser checks the queued squares against the current legal moves
when the turn arrives. Only a legal move reaches the usual local journal
or room command path. A capture of the moving piece, loss of control,
room pause, loss of sync or game change clears the queue. No rules,
clock, save, wire or replay format changed.

**Live verification.** [GitHub Pages](https://github.com/ariesyous/li4chess/actions/runs/50455921852)
published [`a075e51`](https://github.com/ariesyous/li4chess/commit/a075e512a2de890d8b9a20255752d29bb48cb28d).
[CI](https://github.com/ariesyous/li4chess/actions/runs/50455921997) passed
lint, the build, 822 unit tests, 176 browser tests, 81 production preview
tests and 11 friend-room tests on each base path. The custom-domain build
also passed the local TURN relay test.

On [li4chess.org](https://li4chess.org/), fresh Chromium 141 and WebKit 26
sessions confirmed that revision, queued h4–h5 during the first CPU
rotation, played it on turn 5 and returned to Red on turn 9. In a live
3+2 friend room, a Chromium guest using touch emulation queued b7–d7
before the host moved. Both browsers exported matching verified replays
after the two CPU replies. The Windows WebKit build lacked WebRTC.

**Local validation.** Tests ran on `40a2822` plus the premove changes
with Windows, Node 24.18.0 and pnpm 10.33.0. Uncached lint, 822 unit tests,
the build, 176 Chromium browser tests, 81 production preview tests and 11
friend-room checks passed. The arena checks detected documentation edits
during the first run and timed out in the sandbox on the second. The
full unit suite passed serially outside it at unchanged limits.
Local runs skipped the optional relay and live PeerJS checks. With base
`/`, the five [premove tests](../apps/web/e2e/premove.spec.ts) passed in
both Chromium and WebKit. Two focused room cases also passed at `/`,
including zero guest commands before the turn and one on the turn.
The local production build of `a075e51` also passed first-turn premoves
as Blue, Yellow and Green with automatic rotation on.

**CPU exchange choice and five difficulties (2026-12-17, release `298e88f`).**
The new menu uses Easy (1), Medium (3, quick start), Hard (6), Extra Hard
(8) and Grandmaster (10) in local games and friend rooms. The maintainer
suggested the names. The mapping retains the default and upper limit. All ten
IDs remain valid for saves, replay imports and rematches. Restored seats can
retain an older setting. These are presets with no measured chess rating.

Tiers 3–10 now prefer the [smallest immediate exchange loss](engine/tetrarch-browser-default.md#exchange-safety)
when every legal move exposes material. The adviser leaves up to 20% of the
turn, capped at 200 ms, for review. In the saved game at ply 60 both Medium
and Hard chose Qg3xf3 in Node and bundled Chromium, reducing estimated loss
from eight to four and saving the queen. No rule, asset or overall time
limit changed.

**Live verification.** [GitHub Pages](https://github.com/ariesyous/li4chess/actions/runs/50128805206)
published [`298e88f`](https://github.com/ariesyous/li4chess/commit/298e88ffef9227c4df7d5c46f974432ecfceeae0)
to [li4chess.org](https://li4chess.org/).
[CI](https://github.com/ariesyous/li4chess/actions/runs/50128805267) passed
lint, build, 810 unit tests, 171 browser tests and 76 production-preview
tests. Ten friend-room checks passed on each URL path. The custom-domain
path also passed the local TURN relay check. CI skipped live PeerJS Cloud.

On Windows, fresh Chromium 141 and WebKit 26 sessions exported verified
replays with that revision. Both showed all five choices, loaded the WASM
and NNUE assets, and returned to Red after g2–g3 and three CPU replies.
Both also reproduced Qg3xf3 on Medium and Hard in the ply 60 position
below. The menu fit at 360 pixels and the friend-room entry opened.
In both browsers, a test replay kept levels 4 and 9 through a rematch,
reload, resume and return to setup.

**Matched rerun.** Same Node and hardware, six concurrent groups, CPU jobs,
assets, tier IDs, opening moves, seat orders, seeds and 400-ply limit as
the original comparison below. On `7e1e1d0` plus the exchange fix, before
the menu changes, the tested tree had fingerprint
`sha256:c29640b1067c43da3ec1bffd31192e7aa6a2de5acfbb57712d8a2763f69a6aa6`.
All 24 games replayed and passed import validation. The arena report matched.
Game `b5-r3` reached the cap, so the comparison excludes that pair. Local
evidence is in `arena-results/levels-2026-12-17-loss-review/comparison.md`.

Across the 23 completed pairs, the reviewed tiers minimized their estimated
loss on 120/120 turns where every choice exposed material, up from 80/102.
This measures the static check. Observed quick piece losses remained similar
(25/1,678 eligible moves before, 27/1,701 after). Sole wins for tiers 1, 3,
4 and 6 went from 0/7/6/10 to 0/4/8/11. Six opening groups, changing turn
histories and three updated opponents in the same games limit strength
inferences. Extra Hard and Grandmaster were outside the schedule.

A separate check replayed all 22 original decisions above the minimum.
The new CPU found the minimum on all 22. Each continuation replayed
successfully. The selected positions are regression cases. This follow-up
used the same CPU logic with the menu changes, fingerprint
`sha256:b4124f5809db666afc0ec147130af1b26188670a65053e1e8907027bab4a184c`.

Validation on Windows x64, Ryzen 5 5600X, Node 24.18.0, pnpm 10.33.0
and Chromium 141 passed lint, build, 810 unit tests, 171 browser tests,
four focused production checks and ten friend-room checks. The optional
relay and PeerJS Cloud cases were skipped. Arena tests timed out under
load and passed in a serial rerun with unchanged limits. Compact CPU
labels fixed overlap on small boards.

**CPU difficulty comparison (2026-12-17, local).** Levels 1, 3,
4 and 6 played 24 standard FFA games after the exchange change. All 24 seat
orders ran across six opening groups, with each level in every color once
per group. One group started normally. Five used four seeded legal plies
each (group seeds 26121701–26121706). All 24 finished within 400 plies,
passed replay and import checks, and matched the arena report. No errors,
aborts or capped games. In level order, sole wins were 0, 7, 6 and 11 and
mean occupied ranks were 3.44, 2.27, 2.25 and 2.04. Level 6 finished ahead
of 3 by 15–9 and 4 by 13–11. Levels 4 and 3 split 12–12. Six groups give
limited evidence for ordering the top three. No ratings or default changes.

The run used the web CPU job with pinned WASM/NNUE and normal budgets in
six concurrent Node 24.18.0 processes on Windows x64, Ryzen 5 5600X, without
browser pacing or the host watchdog. Local evidence in
`arena-results/levels-2026-12-17/` includes the schedule, source changes,
report, scripts and replays on `7e1e1d0` plus the exchange change, fingerprint
`sha256:cf8109dd0b91f5b686ba98130a71e144a3cac9bed76bb88a48b837f82d138ce1`.
In game `b4-r3` at ply 60, level 6 played Qg3xg12+ for a pawn and lost the
queen to f13xg12. Qg3xf3 scored the same point and avoided immediate queen
capture, though a rook remained exposed. All 53 moves failed the static
exchange check on review. The review copy `queen-position.json` has
human seats and stops after the same 59 plies.

**CPU exchange safety (2026-12-17).** The maintainer
reported avoidable piece losses at quick start and level 6. No original game
was available. In a reproduced level-6 opening, Red's k2–k4 left Green an
en passant right. Blue and Yellow each used native fallback and finished only
two plies. Each captured a pawn with a bishop. Red took Blue's bishop and
Blue took Yellow's before either bishop could move again. The
[opening regression](../apps/web/test/cpuJob.test.ts) retains that sequence.

Levels 3–10 now [check exchanges across all active opponents](engine/tetrarch-browser-default.md#exchange-safety)
in bounded native selection and review browser adviser moves within the
existing clock. The engine exposes the capture subset of its legal list.
Rules, default level 3, resource tiers, Tetrarch assets and levels 1–2 are
unchanged. No strength rating is implied. For a future questionable
move, a **More game tools → Export replay** file and turn number let us check
the exact position.

The two baseline self-play prefixes on `7e1e1d0` used the pinned browser
WASM in Node, the standard setup and arena seat seed 17. Level 3 stopped
at 72 plies with web node and depth caps only. Level 6 stopped at 62 with
the web caps and clock. Both unfinished prefixes replayed successfully.
On the working tree, Chromium imported the positions before level-3 plies
22, 23, 54, 60 and level-6 plies 10, 11, 37 with just the mover assigned to
the CPU. The bundled Worker avoided all seven selected losses, including the
queen for a knight at ply 54. Six used native fallback for pending en passant
and one replaced Tetrarch's rook capture. Level-6 ply 30 still scored 21.
All eight continuations replayed successfully. These are selected tactical
checks. They do not measure overall strength or enjoyment.

Two more replay-verified Node runs used the web CPU job, seed 113, eight
seeded opening moves and normal level budgets. Both were unfinished at the
caps of 56 plies (level 3) and 48 (level 6). Under concurrent load, level 3
missed available saves at plies 24 and 26 near the time limit. Chromium
found both saves at normal speed and with fourfold CPU throttling.

Local validation on `7e1e1d0` plus this change used Windows x64, Ryzen 5
5600X, Node 24.18.0, pnpm 10.33.0 and Chromium 141. The tested tree before
this evidence note had fingerprint
`sha256:ce2f7264cca34a08c363164f06ff10fc7e066b8539d8514b9102b1e464bfd78c`.
Lint, 809 unit tests, build, 170 browser tests and 76 production-preview
tests passed. Some arena tests hit timeouts under load. The full unit suite
passed one package at a time without changing timeouts. On `/li4chess/`,
10 friend-room cases passed and the optional relay and PeerJS Cloud cases
were skipped.

**Search and analytics follow-up (2026-12-13, unreleased).** The maintainer
reviewed GA4, Search Console and Clarity (baseline in the
[search growth backlog](growth-backlog.md)). The maintainer approved these
quick fixes and chose organic search as the only growth channel for now.
Outreach is deferred.
The maintainer had already registered the site with Bing Webmaster Tools.

- Guide titles and H1s use "4 player chess" wording. The how-to guide gains
  five common questions with matching FAQ structured data. Both guides have
  Article and breadcrumb data, and the homepage has VideoGame/WebApplication data.
- The setup card's heading is now the homepage's visible H1 ("Play free
  4-player chess"); the screen-reader-only H1 and the no-JavaScript H1 are gone.
- `index.html` holds a static copy of the setup banner and play card that
  React replaces. It reserves the setup screen's measured height. On a
  local production build with the app bundle delayed, layout shift on load fell
  from 1.0 to 0 at 375×812 and from 0.39 to 0 at 1440×1000. Six other sizes
  stayed at or below 0.0004. The cause was the static information section
  painting first and being pushed down by the app.
- About answers whether li4chess is part of Lichess and whether Lichess has
  4-player chess. The variant list was checked on lichess.org on 2026-12-13.
- `li4chess_game_started` and `li4chess_first_legal_move` also go to
  `zaraz.track`. Zaraz's GA4 tool has the automatic Events action enabled,
  which forwards these calls (dashboard checked read-only on 2026-12-13). An
  older custom GA4 action, `local_game_start`, still fires from a CSS click
  listener on the start buttons. It is unchanged, and its retirement is
  in the backlog. GA4 receipt and key-event marking await deployment.

Local checks on `35dc5f0` plus these changes used Windows, Node 24.18.0 and pnpm 10.33.0.
`pnpm lint`, `pnpm test` (84 web unit tests, including 3 new analytics tests) and
`pnpm build` passed. In Chromium, the default suite passed 168 of 170; the two
failures were the new static-copy test, which waited too long. After fixing it,
`seo.spec.ts` passed 8 of 8. Production preview passed 76 of 76 at `/li4chess/`
and 76 of 76 at `/`, including the layout-shift check with a delayed bundle.
The dev server checks only that the static copy matches, since Vite injects
CSS there from the delayed module. Friend-room suites, WebKit and physical
devices were not run.

**Search content pages (written 2026-12-13, released 2026-12-24 as `713c374`).** Backlog items C1 to C8 are implemented as seven
static guides under `apps/web/learn/` (board setup, playing against the computer,
rules quick reference, teams versus free-for-all, openings, scoring, history), each
with Article and breadcrumb data, a sitemap entry and links from the homepage, About
and the older guides. The scoring, board-setup, computer and teams pages carry
FAQ data that matches their visible text. C6 adds a homepage section and a how-to FAQ
answer that use "4 person", "4 way", "four-handed" and "chess for 4". Four new
engine-validated diagrams were generated. New web unit tests check every printed
starting square, the opening moves, the 5 + 20 and 5 + 5 multi-check example and the
CPU level table against the engine and bot sources. The teams and history pages cite
Chess.com and Wikipedia pages read on 2026-12-13; exact Chess.com launch dates were
left out because the sources disagree. The maintainer dropped P3 (PWA/offline) on
2026-12-13, so nothing PWA-related was added.
On 2026-12-24 the branch was brought up to date with `main`, and the computer guide
moved from ten numbered levels to the five named difficulties. Its test now reads
those names from the menu.

**Live verification (2026-12-24).** [PR #49](https://github.com/ariesyous/li4chess/pull/49)
merged as [`713c374`](https://github.com/ariesyous/li4chess/commit/713c3746fa06c123b5ba7838d2e11aedbe9ae451),
and [GitHub Pages](https://github.com/ariesyous/li4chess/actions/runs/51726080325)
published it. [CI on the PR](https://github.com/ariesyous/li4chess/actions/runs/51724481551)
passed lint, the build, 838 unit tests, 196 browser tests and 101 production preview
tests. Eleven friend-room checks passed on the project path and 12 on the
custom-domain path. On [li4chess.org](https://li4chess.org/), all seven guides loaded
at phone width in Chromium with working internal links and sitemap entries. Six-round
CPU games also passed there in Chromium and WebKit. Search results may take
time to change; no effect has been measured.

Validation on Windows, Node 24.18.0, pnpm 10.33.0: `pnpm lint`, `pnpm test` (89 web
unit tests), `pnpm build`, the full Chromium suite (184 passed) and the production
preview suite at `/li4chess/` and at `/` (90 passed each) passed. WebKit, friend-room
suites and physical devices were not run.

**Browser translation during play (2026-12-13).** A browser translator can
replace text nodes after React renders them. Removing a detached node on the
first move, a Zen toggle or a seat change could throw `removeChild` and
leave only the site's information section visible. The game now replaces
whole labels while preserving the controls and the live region. Local and
friend games share the turn label. Browser translation stays enabled.

On Windows, the Chromium regression tests reproduced all three failures on
`c27c86c` with simulated translator markup. With the fix, lint, unit tests
and build passed. In 360×760 touch emulation, Chromium and WebKit kept the
board playable through both Zen toggles, a Red pawn move and three CPU
replies. In a shared game the player cards, orientation and Resign button
updated to match Blue's turn. The checks replace text with nested font
elements locally and require no translation service.

**Piece dragging (2026-12-12, release `439fa2f`).** Players can
drag a piece or select the source and destination separately on the same board.
Only a piece with a legal move for the current human player starts a drag.
Pressing a piece highlights its destinations. The piece follows the pointer
after five pixels of movement. Invalid drops, Escape and interrupted drags
leave the position unchanged. Touch gestures elsewhere still scroll the page.
The game uses the existing move, save and replay paths.

[PR #46](https://github.com/ariesyous/li4chess/pull/46) merged after
[PR checks](https://github.com/ariesyous/li4chess/actions/runs/48937966073) passed.
[GitHub Pages](https://github.com/ariesyous/li4chess/actions/runs/48939000817)
published `439fa2f10fd5718a353a8080ca768694a4932221`, with the same file tree
as the tested branch. Both the PR and [post-merge checks](https://github.com/ariesyous/li4chess/actions/runs/48939000755)
passed 796 unit tests, 163 browser tests and 69 production-preview checks.
Ten friend-room tests passed on each path. The custom-domain path also
passed a TURN relay test.

On li4chess.org, fresh Chromium and WebKit sessions reported the published
revision. A Red drag followed by a Blue click or tap advanced to Yellow.
An invalid drop left the game unchanged. A separate Chromium game resumed
at turn five after a Red drag and three CPU replies. The engine assets loaded
successfully and the browsers reported no page errors.

Local checks used Windows, Node 24.18.0 and pnpm 10.33.0. Lint, unit tests and build
passed. The web suite ran 81 tests and Turbo reused 715 unchanged unit results.
Chromium passed 163 browser tests, 76 production-preview checks including the
seven drag cases, and 10 local friend-room tests. The optional TURN and live
signaling tests were skipped. Host and guest replay hashes matched after both
players dragged pieces. At 320×500, selection kept the board in place and
resume restored the game after a Red drag and three CPU turns.

WebKit passed 22 targeted checks covering drag gestures, taps, board navigation
and layout. A separate setup check failed because Tab skipped the Play with
friends link on both the feature branch and unchanged `e010071`. Touch dragging
was tested with Chromium emulation. No physical device test was performed.

**Friend-room move delivery and clocks (2026-12-07, release `324e097`).** Connected guests receive
each committed action, regenerate its replay events and check the resulting hash.
The committed ID acknowledges a guest move. Guests that reconnect or miss a
revision still catch up from their last verified hash. In timed rooms the guest
displays remaining time and disconnect allowances using its local monotonic
clock. The host supplies balances on changes and every 15 seconds during a
long turn. The host still handles increments, expirations and forfeits.

Pages published `324e0971af5fed1f05a02a001055fd461468023c`. The release passed
workspace type checks, unit tests and build. On Windows, 156 main browser tests,
69 production-preview tests, nine project-path friend tests and ten root-path
friend tests passed. Linux CI also ran the root-path suite through authenticated
coturn over TCP. The browser tests covered a missed pushed move, a lost catch-up
reply, a wrong hash, and a guest counting down through a long turn before the
host's correction arrived. On li4chess.org, four humans recovered an untimed
room after a host refresh and a guest rejoin. A 3+2 room with two humans and two
CPUs also exported matching replays. Both scenarios passed on direct connections
and again with every connection restricted to TURN over TLS on port 443.
[PR #45](https://github.com/ariesyous/li4chess/pull/45) ·
[PR checks](https://github.com/ariesyous/li4chess/actions/runs/47765575657) ·
[Release checks](https://github.com/ariesyous/li4chess/actions/runs/47767135475) ·
[Pages deployment](https://github.com/ariesyous/li4chess/actions/runs/47767135492)

**One relayed guest on the live site.** Four isolated Windows Chromium
141.0.7390.37 players used PeerJS Cloud. Blue connected to the host through
Metered TURN over TLS on port 443. Yellow and Green used direct connections.
Each two-minute game had twelve individual moves across the four seats. The
untimed opening included 30 seconds without a move. At 10+5, a player moved
every ten seconds. All four verified replay exports matched in each game and
identified the deployed commit.

| Live measurement on the relayed link | Untimed | 10+5 |
| --- | ---: | ---: |
| Setup, both ends | 12,682 B | 12,832 B |
| Two minutes of play, both ends | 32,862 B | 34,150 B |
| Game messages during play, counted once | 3,167 B | 4,077 B |
| During play | 16.4 KB/min | 17.1 KB/min |
| Thirty minutes plus one setup | 0.506 MB | 0.525 MB |
| Games per 500 MB with 20% extra traffic per game | ~820 | ~790 |

Blue received twelve verified actions and sent three move commands in each
game. There were zero replay requests, replay replies or separate receipts.
All twelve timed moves carried the host balances. The previous release sent
120 standalone clock updates at this pace. During the 30-second untimed pause,
the game exchanged 24 one-byte pulses and the two ends counted 6,432 bytes
of connection traffic.

The estimates sum the selected connection's sent and received bytes at both
ends, use decimal MB and exclude the two direct links. Projected transfer per
game is one setup plus 30 minutes at the sampled rate. Dividing 500 MB by
1.2 times that figure allows for extra traffic. These browser counters estimate
TURN use. Metered measures ingress and egress at the relay. The same test on
the previous release projected 0.745 MB untimed and 1.206 MB at 10+5. The live
change reduced those estimates by 32% and 56% respectively.
[Metered bandwidth accounting](https://www.metered.ca/pricing)

**Earlier friend-room relay usage (2026-12-07, release `ebb0fed`).** The host sent a full room status
on each new authenticated channel, followed by validated changed fields. Timed
balances came directly from the host. During idle untimed play, each
direction used a one-byte pulse and the existing silence deadline.

Pages published `ebb0fedd16173d38d5e32dd0b4f1c1f0f3905551`. On li4chess.org,
four players completed an untimed opening, refreshed the host, rejoined a guest
and exported matching verified replays. A 3+2 room with two humans and two
CPUs also passed. Each scenario passed on direct connections and again with
every connection forced through TURN over TLS on port 443.
[PR #44](https://github.com/ariesyous/li4chess/pull/44) ·
[PR checks](https://github.com/ariesyous/li4chess/actions/runs/47755184863) ·
[Release checks](https://github.com/ariesyous/li4chess/actions/runs/47756490296) ·
[Pages deployment](https://github.com/ariesyous/li4chess/actions/runs/47756490234)

Windows passed the workspace type checks, unit suite and build, 156 main
browser checks and 69 production-preview checks. Seven friend-room tests
passed on the project path and eight on the custom-domain path with an
authenticated loopback relay. The quiet-room test withheld traffic in each
direction and verified recovery both after a missed move and after the reply
to an outstanding replay pull was lost.

Four isolated Chromium 141.0.7390.37 sessions on Windows forced both ends of
all three host–guest connections through Metered TURN over TLS on port 443.
Each sample covered two minutes and twelve individual opening moves. The
untimed sample included 30 seconds without moves. These are decimal MB/min
from the sum of selected WebRTC connection bytes sent and received across
all four browsers, excluding setup.

| Scenario | Previous release `de56be1` | Preview on `c18c5d0` with these changes | Live release `ebb0fed` |
| --- | ---: | ---: | ---: |
| Untimed | 0.352 | 0.072 | 0.075 |
| Untimed, idle interval only | 0.290 | 0.039 | 0.039 |
| 10 min + 5 sec | 0.370 | 0.120 | 0.121 |

The two live openings used 149,350 bytes untimed and 242,252 bytes timed.
Connecting all four seats used another 30,656 and 36,658 bytes respectively.
Metered counts ingress and egress, including overhead outside these browser
counters. Its account-wide last-minute readings around the live trials were
138 KB for the untimed run and 175 KB for the timed run. For capacity planning,
allow 0.15 MB/min untimed or 0.20 MB/min timed plus 0.1 MB per room for setup.
At this pace, 500 MB covers about 110 half-hour untimed or 80 timed games.
[TURN setup and transport](friend-rooms.md#free-turn-setup)

**One relayed guest (same release and move pace).** In a second pair of live
games, only Blue used TURN over TLS on port 443. The host used its public NAT
address for that link, and Yellow and Green both connected directly. Over two
minutes Blue exchanged 9,482 bytes of game messages untimed and 15,225 bytes
at 10+5. Thirty idle untimed seconds accounted for 25 bytes of heartbeats and
3,350 bytes on Blue's WebRTC connection. Each of the twelve moves had a status
update, a guest request and a replay reply. The timed room also sent 120
clock-only updates totalling 5,280 bytes.

The two ends of Blue's link counted 24.4 KB/min untimed and 39.8 KB/min timed
during play. Metered's account-wide minute readings around the trials included
21.3 KB and 40.0 KB respectively. At six individual moves per minute, those
browser counters project to 0.75 MB and 1.21 MB for thirty minutes including
one setup. Allowing 20% extra traffic per game gives roughly 550 untimed or
350 timed games per 500 MB when only the guest's end needs TURN.

**Friend-room board and relay fix (2026-12-06, released).** The room view had
omitted solo play's display controls and inherited the board component's
visible-letter default. Both screens now use the same controls for piece-owner
letters, board size, rotation and Zen, and show the same move and score history.
Letters default to off. Each browser keeps its own preference.

The initial release relied on the PeerJS client's discontinued TURN service.
The maintainer requested relay support with zero spend. A dedicated credential
was created in the li4chess Metered workspace on its 500 MB, no-card TURN
plan and the browser-scoped lookup URL was saved in GitHub Actions.
[Friend room setup](friend-rooms.md#free-turn-setup)

Pages published `de56be1d87f52df140e5ea91d2b87cb2032caafb`. On li4chess.org,
four independent Chromium 141 sessions played an untimed opening, recovered
after a host refresh and a guest reconnect, and exported identical verified
replays carrying that revision. A timed 3+2 room with two humans and two CPUs
also matched. Both rooms passed with direct connections and again with every
browser restricted to TURN over TLS on port 443. The selected candidates
reported TLS at both ends of all four relayed connections. Across the eight
room document loads in each run, the browser completed zero analytics requests.
A phone-sized solo game also played through three CPU replies. These checks
used one Windows machine. A physical Wi-Fi-to-cellular game remains untested.
[PR #43](https://github.com/ariesyous/li4chess/pull/43) ·
[PR CI](https://github.com/ariesyous/li4chess/actions/runs/47748046544) ·
[Pages deployment](https://github.com/ariesyous/li4chess/actions/runs/47749173900)

Post-merge CI passed lint, unit tests, build, the main browser and production
preview suites, and friend-room tests on both Pages base paths. The root-path
test required two browsers to play through an authenticated coturn TCP relay.
[Main CI](https://github.com/ariesyous/li4chess/actions/runs/47749173864)

The extended multiplayer suite passed on `6e62a42`, whose tree matches the
deployed revision. It covered D1 persistence, GameRoom timing, four-browser
recovery, completed replay export and rematches.
[Extended multiplayer validation](https://github.com/ariesyous/li4chess/actions/runs/47748333846)

On Windows, Chromium passed all 156 solo checks, 69 production-preview checks,
and seven friend-room checks at both Pages base paths. A loopback TURN server
carried moves between two relay-only browsers and their verified replays matched.
The board test exercised solo-to-room preferences, independent host/guest
views, rotation, keyboard resizing and Zen. The inspected 1440×920 view fit
a 700 px board with display settings open. The 390 px guest view kept all
four armies visible at its own orientation.

**Private friend rooms (2026-12-06, released).** Two to four people can play
with host-run CPUs. Untimed is the default and holds an absent active seat.
Timed games offer 3+2, 5+5 and 10+5 with a 60-second guest disconnect bank.
Host downtime freezes balances. The original host tab can recover the room.
[Play with friends](https://li4chess.org/friends/) · [Friend room guide](friend-rooms.md)

GitHub Pages published `8759f050700bd5c0789f7c44ab713433b67074be`.
The public room's exported replay identifies that exact revision.
[PR #42](https://github.com/ariesyous/li4chess/pull/42) ·
[PR CI](https://github.com/ariesyous/li4chess/actions/runs/47742485480) ·
[Pages deployment](https://github.com/ariesyous/li4chess/actions/runs/47743578949)

The deployed revision passed lint, unit tests, build, 156 browser tests and
69 production-preview tests. Five deterministic room tests passed at each
Pages base path. The optional public-signaling check ran separately.
[Main CI](https://github.com/ariesyous/li4chess/actions/runs/47743578984)

The extended D1, Worker and GameRoom suite passed on `f6cce8b`, whose
tree matches the deployed revision. This included complete games,
four-browser recovery, replay export and authenticated rematches.
[Multiplayer integration](https://github.com/ariesyous/li4chess/actions/runs/47742500155)

On the public site, four independent Chromium 141 sessions played an untimed
game, refreshed the host, reopened a guest's invite and exported matching
verified replays. A timed 3+2 game with two humans and two CPUs also produced
matching replays. A phone-sized local game accepted a human move and played
three CPU replies. All four guest connections across the two rooms were direct
from one machine. A forced relay-only join timed out. A physical phone on
cellular against residential Wi-Fi remains a follow-up playtest.

Cloudflare inserted an empty Zaraz queue. The browser blocked its loader and
the analytics beacon. Across eight room document loads there were zero completed
analytics requests. A separate synthetic invite was absent from the queue,
browser storage and subsequent analytics traffic after returning home.

Local validation on 2026-12-06 used `ea71cba` plus the preview changes on Windows,
Node 24.18.0, pnpm 10.33.0 and Chromium 141. Lint, unit tests and builds passed.
Chromium passed all 156 development and 69 production Pages checks, and all six
friend-room checks at both `/` and `/li4chess/`. A guest's unfinished four-ply
export also reopened in the regular game's replay importer. The extended D1,
GameRoom and Worker workflow commands passed locally, including the four-browser
recovery, replay and rematch campaigns. Worker validation now checks local asset
paths, the shipped favicon and the active level-one hybrid CPU limits. The Windows
rematch campaign passed using a short evidence path after workerd returned HTTP
500 during guest creation on a longer path.

The release keyboard check caught a change to the setup tab order before
publication. **Customize game** keeps its original position and the next Tab
reaches **Play with friends** when Customize is collapsed.

**Phone first move (2026-12-06, released).** All seven mobile recordings in the
maintainer's sample ended within 38 seconds, including a shared-device game
abandoned before a move. The phone layout now puts the move hint before the
board. In setup, human seats show **Share this device**.

Clarity receives `li4chess_game_started` when a fresh local game has a human
seat, including rematches and resets. `li4chess_first_legal_move` fires once
after that game's first accepted human move, even if a CPU opened. The event
calls use the existing Zaraz-injected client and carry only event names.
All-CPU games, resume and replay import are outside the measurement.

Once the events appear in Clarity, create a **First move** funnel
with the start event followed by the move event. For the same date range,
filter separately by Device and record completed sessions, started sessions,
and the percentage that completed. Clarity counts sessions, so one visitor
can contribute on multiple visits. Live dashboard counts await funnel setup.
[Clarity funnels](https://learn.microsoft.com/en-us/clarity/setup-and-installation/funnels)
· [Device filters](https://learn.microsoft.com/en-us/clarity/filters/clarity-filters)

Local validation on `72c38b5` plus these changes passed `pnpm lint`, `pnpm test`
and `pnpm build` on Windows with Node 24.18.0 and pnpm 10.33.0. The web tasks ran
with unchanged packages reusing Turbo cache. Chromium passed 155 cases in the
two-worker run. The level-10 adviser hit its watchdog in that run and passed
in isolation with the default single worker. All 14 targeted production-preview
checks passed at `/li4chess/`, including the four [first-move cases](../apps/web/e2e/first-move.spec.ts)
with a test Clarity client.

The maintainer approved deployment. Release `2f48e960aceafe60e8893b9657818f5a53d94841`
reached `main` through [PR #41](https://github.com/ariesyous/li4chess/pull/41)
after [PR CI](https://github.com/ariesyous/li4chess/actions/runs/47618957252)
passed lint, unit tests, build, Chromium and production-preview checks. The
[Pages workflow](https://github.com/ariesyous/li4chess/actions/runs/47619872870)
published it at [li4chess.org](https://li4chess.org/). [Main-branch CI](https://github.com/ariesyous/li4chess/actions/runs/47619872764)
passed the same checks on the deployed revision.

Live Chromium verified the release revision in `/assets/index-DOu5UdHX.js`
and the updated privacy page. At 360×700, the About link led to setup, the
shared-device labels and move hint were visible, and a legal tap-to-move
advanced play. The live Clarity client included both events in outgoing
payloads intercepted before upload. At 1440×1000, a Red move and all three CPU
replies completed with successful WASM, network and parameter asset responses.

**Homepage introduction (2026-11-18, released).** The maintainer requested the
existing social artwork on the homepage after a visitor was unsure what
li4chess.org offered. The setup screen now shows the complete illustration as
a 62 KB WebP above the play controls, with a readable four-player chess label
on narrow screens and an accessible heading and board description.

Local validation on `7317d80` plus the homepage changes passed `pnpm lint`,
`pnpm test` and `pnpm build` on Windows with Node 24.18.0 and pnpm 10.33.0.
All 67 web unit tests ran, and unchanged package tasks reused Turbo cache.
All 152 Chromium browser tests and five homepage checks against the production
build at `/` passed on an alternate local port. The 1440×1000 and 360×800
screenshots show the full banner and play button together.

The maintainer approved deployment after reviewing the homepage. Release
`2520a49a7597bc13a190b6e020ffe8565f02467e` reached `main` through
[PR #40](https://github.com/ariesyous/li4chess/pull/40). The
[PR CI run](https://github.com/ariesyous/li4chess/actions/runs/44342874878)
passed lint, unit tests, build, 152 browser tests and 65 production-preview
tests. The [Pages workflow](https://github.com/ariesyous/li4chess/actions/runs/44344830865)
published the release at [li4chess.org](https://li4chess.org/).

Live Chromium checks at 1440×1000 and 360×800 verified the deployed revision,
the exact banner asset, visible quick start and returning to setup. The
desktop check played a Red move and received all three CPU replies, with
successful WASM, network and parameter asset responses.
[Main-branch CI](https://github.com/ariesyous/li4chess/actions/runs/44344830807)
passed every step on the deployed revision.

**Captured pieces in player cards (2026-11-10, released):** after
trying the desktop sizing fix, the maintainer requested each player's captures
in the empty right side of their corner card. The release adds original-color
piece icons grouped by owner/type and duplicate count, with a bounded four-group
preview and a remaining-piece count. Small boards use a compact total. Clicking
either presentation opens the full list in a keyboard-accessible native dialog;
Escape/Close returns focus to the capture button in Chromium and WebKit.
Compact cards make their whole area tappable without enlarging their layout;
keyboard navigation reaches the board first, then the four capture inventories.
Capture updates keep card and board size steady. The icon area reserves text
space for walking-King labels even at its 600px board-width breakpoint.

Inventories come from canonical move-history captures attributed to the mover,
including zero-point dead-army captures. Promoted Queens retain their pawn
provenance in the full list. Existing saves and validated imported replays need
no migration; rotation and Zen keep inventories attached to the capturing player.
No rules, scoring, save formats or deferred multiplayer behavior changed.
New [browser coverage](../apps/web/e2e/captured-pieces.spec.ts) exercises actual
captures by all four players, duplicate
counts, original colors, rotation, Zen, reload/resume, reset, crowded previews,
small boards and keyboard dialog use. Existing promotion/dead-army browser cases
now check their captured inventories too. The capture suite also runs in the
production-preview configuration.

Fresh validation on `86a0536` plus this working tree used Windows, Node 24.18.0,
pinned pnpm 10.33.0 via Corepack and Playwright 1.56.1. `pnpm lint`, `pnpm test`
and `pnpm build` passed; web checks/build and all 67 web unit tests executed,
while unchanged package tasks reused Turbo cache. All **152 Chromium browser
tests**, **57 WebKit accessibility/capture/layout checks** and **18 local
production-preview capture/sizing checks** passed without retries. The keyboard
regression also passed ten consecutive Chromium runs after fixing delayed focus
restoration. The keyboard fixture waits for the setup screen before its first
Tab, avoiding a render-readiness race in WebKit. Desktop, phone and Zen captures
were inspected. All 152 local Markdown file links in README, ROADMAP and this
file resolve, and `git diff --check` passed. These are local automated-browser
checks. The maintainer confirmed the local result and requested deployment.

Release `33f3762b373b17ed26140119545ad4a0c9d17516` was fast-forwarded to main,
merging [PR #39](https://github.com/ariesyous/li4chess/pull/39), after
[PR CI](https://github.com/ariesyous/li4chess/actions/runs/42959869992) passed
Linux lint, unit checks, build, **152 browser tests** and **65 production-preview
tests** without retries. The existing
[Pages workflow](https://github.com/ariesyous/li4chess/actions/runs/42960820025)
published it successfully at li4chess.org. The live app's JS identifies this
exact source revision, and the new JS/CSS assets return HTTP 200.

All **7 live checks** passed: Chromium and WebKit at 1898×943, 3840×2160 and
360×800 verified captures for all four players, duplicate counts, full lists,
rotation, normal/Zen fitting and reload/resume. At 3840×2160 the live normal/Zen
board sizes are approximately 1942/2078px. A real Red move plus three CPU replies
and subsequent resume passed in Chromium; all WASM/NNUE/parameter requests
returned HTTP 200. Live captures were inspected, and there were no page errors.
[Main-branch CI](https://github.com/ariesyous/li4chess/actions/runs/42960820061)
also passed lint, unit checks, build, all 152 browser tests and all 65
production-preview tests without retries. This documentation closeout uses
`[skip ci]` to retain the verified deployment. Publication and verification are
complete.
The local preview remains `http://127.0.0.1:5173/li4chess/`. No new hosting services
or deferred multiplayer activation are part of this release.

**Desktop board space (2026-11-10, released with captured pieces):** the maintainer
reported an artificially small resize limit on a 4K monitor in normal mode,
then pointed out wasted space in Zen too. These changes were first prepared for
local playtesting. On base `86a0536`, a 1898×943 CSS-pixel viewport reproduced
the screenshot: 577px automatic / 570px maximum board, with 350px of header,
player-card rows and board controls before the remaining margin. At 3840×2160,
automatic normal mode stopped at 760px and Zen at the 1192px shell interior.

The release removes those desktop caps and sizes the shell from the
available fit, keeping the sidebar and slider stationary across custom sizes.
Desktop cards use all four unplayable corners; compact boards retain their text
states and accessible point units. The header is shorter, and desktop Zen shares
one row for turn status and Exit zen mode while reserving its measured credits.
At 1898×943, automatic normal/Zen boards now measure 725/861px; at 3840×2160,
they measure approximately 1942/2078px. Normal and Zen captures were inspected.
Window caps, saved choices, phone/tablet controls, stable game-update sizing and
the small-window scrolling fallback remain covered by the existing regressions.
Real window changes wait for the new media/container layout before fitting;
obsolete fits are cancelled during continuous resizing. This fixes WebKit
occasionally retaining a small fit after a rapid desktop/tablet transition.

New [browser cases](../apps/web/e2e/board-desktop-space.spec.ts) reproduce the
reported desktop space issue, exercise three large viewports, minimum/maximum
resizing, corner clearance, Zen entry/exit and
restoration of a small saved size. A real post-opening resignation fixture
checks walking-King labels at the minimum size. They also run in production-preview
checks. The scrollbar regression now uses a 1320px-tall desktop: the more compact
layout needs that height to actually transition from no scrollbar to a scrollbar
when a checkmate notice appears, while retaining the same board width.
The regression failed on the unmodified layout at 577px. Fresh final validation
on `86a0536` plus this working tree used Windows, Node 24.18.0, pinned pnpm 10.33.0
and Playwright 1.56.1. `pnpm lint`, `pnpm test` and `pnpm build` passed: web
lint/build and all 67 web unit tests executed; unchanged package tasks reused
Turbo cache. All **149 Chromium browser tests**, **45 WebKit layout/control
checks** and **15 local production-preview sizing checks** at `/li4chess/`
passed without retries. The final built normal/Zen captures and the minimum-size
walking-King cards were inspected. All 152 local Markdown file links in README,
ROADMAP and this file resolve, and `git diff --check` passed. These are local
headless-browser/viewport checks. The maintainer then reported that the local
layout was better and requested the captured-piece enhancement above.

The desktop fix and captured-piece enhancement shipped together; publication
and live verification are recorded above.

**Site favicon (2026-11-09, released):** the maintainer requested a favicon
and deployment. All five HTML entry points now declare an original ivory king
on charcoal with the four army colors in board order (Yellow top, Blue left,
Green right, Red bottom). The editable SVG has PNG, 16/32/48px ICO and 180px Apple
touch fallbacks generated by `pnpm --filter @li4chess/web generate:favicons`.
Links use `%BASE_URL%` for both the custom domain and project-path builds.
Fresh Windows validation on `e9bb8bd` plus this change used Node 24.18.0,
pnpm 10.33.0 and Playwright 1.56.1 Chromium. `pnpm lint`, `pnpm test` and
`pnpm build` passed; web lint/build and all 67 web unit tests executed, while
unchanged package tasks used the shared Turbo cache. All **144 browser tests**
passed without retries. Production previews at both `/li4chess/` and `/`
verified all 20 declarations across five pages, all four assets byte-for-byte,
MIME types and browser image decoding without page errors. PNG dimensions and
all three ICO frames passed structural checks; the 32px and 180px renders were
inspected. The normal project-path build was restored. All 105 local links in
README/this file, the generator command and `git diff --check` passed.
Release `73931455a91f4b1fedd5036dcd4906c4f01ef109` was fast-forwarded to main
and published by the existing
[Pages workflow](https://github.com/ariesyous/li4chess/actions/runs/42653925984).
[CI](https://github.com/ariesyous/li4chess/actions/runs/42653926104) passed Linux
lint, unit checks, build, **144 browser tests** and **57 production-preview tests**
without retries. Fresh live Chromium checks verified all five pages and 20 icon
declarations at li4chess.org, byte-identical assets with correct MIME types,
decoding of all four formats, a Red move plus three CPU replies, and reload/resume
at turn 5, with no page errors. The temporary live smoke assertion initially
omitted the existing "Your turn" text; it was corrected and the complete check
passed on rerun. This documentation closeout uses `[skip ci]` to retain the
verified deployment. This is bounded local/CPU site maintenance with no new
milestone or rules change; publication and verification are complete.

**Touch and in-game board stability (2026-11-09, released):**
the maintainer reported that mobile scrolling resized the board and that an
elimination notice changed it again. The earlier desktop drags and viewport-fit
checks did not cover these interactions. Native touch swipes reproduced the
grip capturing a scroll; native visual-viewport zoom plus touch pans changed the
layout width despite an unchanged window. A real Yellow checkmate on a 320×568
phone reproduced the top card's longer status changing the measured height and
shrinking both automatic and saved board sizes.
With real desktop scrollbars enabled, a width-bound saved board also shrank as
the notice introduced a scrollbar, then grew again when the notice cleared.

The grip now handles mouse and keyboard input, is hidden for coarse pointers,
and leaves touch gestures to the browser. Touch resizing uses the explicit
Board display slider. Height fitting uses a measured
[small viewport](https://www.w3.org/TR/css-values-4/#small-viewport-percentage-units) (`100svh`),
excluding browser-bar changes and zoom. Initial layout, an actual window change,
Fit to window or a Zen toggle can fit the board; notices, player
statuses, selection hints and CPU updates cannot restart that fit. Stored-size
restoration and the existing height/width caps are retained. Small-board cards
keep scores on one line and reserve the cut-out corners for status text; the
score unit remains available to assistive technology. Fit iterations only shrink
until settled, preventing compact-card breakpoints from oscillating.
The local game reserves scrollbar space from the start and measures the root's
rendered width, avoiding Chromium's changing `clientWidth` for an empty gutter.

New coverage observes every board-width change during native phone/tablet swipes,
zoom and pans, explicit touch-slider input, real checkmate notices appearing and
clearing, selection and real CPU replies in normal and Zen modes. The checkmate
cases cover narrow phones through desktop and automatic/saved sizes. They also
check that the frame remains in the window after mate, with cards clear of
playable squares and real scrollbar space enabled in the width-bound case.
Viewport captures avoid the screenshot tool's temporary full-page viewport
resizes during gameplay measurements.

Fresh final local validation on `7f62725` plus this working tree used Windows,
Node 24.18.0, pnpm 10.33.0 and Playwright 1.56.1 Chromium/WebKit. Lint, unit
checks and build passed: **782 unit results**, with 67 web tests executed and
715 unchanged results reused from Turbo cache; web lint/build tasks executed.
All **144 Chromium browser tests**, **37 WebKit layout/control checks** and
**57 production-preview tests at each base path** passed without retries. The
default project-path build was restored. Final narrow-phone captures before and
after checkmate were inspected. These are headless browser and viewport-emulation
checks, including native touch swipes and browser page-scale changes; no physical
phone or mobile browser toolbar was tested. The existing push/deploy direction
covered publication. Rules, bot policy, hosting configuration and deferred
scope are unchanged.

[PR #37](https://github.com/ariesyous/li4chess/pull/37) merged as
`9359757df3a37c195f95f771f08a8d4083e60be7` after
[PR CI](https://github.com/ariesyous/li4chess/actions/runs/42649091963)
passed on exact head `9701f2c`: fresh Linux lint, all **782 unit tests**, build,
**144 browser tests** and **57 production-preview tests**, without retries.
The merge was guarded by its head SHA, and its file tree matches the validated
head exactly. The existing
[Pages deployment](https://github.com/ariesyous/li4chess/actions/runs/42650646429)
succeeded for `9359757`.
[Post-merge CI](https://github.com/ariesyous/li4chess/actions/runs/42650646574)
also passed fresh Linux lint, all **782 unit tests**, build, **144 browser tests**
and **57 production-preview tests**, without retries.

Fresh live sessions verified release `9359757` in `/assets/index-DAWAWFLc.js`.
All **49 live Chromium board checks** and **28 live WebKit fit/transition checks**
passed without retries. The reported touch swipes, browser zoom/pans, actual
checkmate notices and real scrollbar transitions preserved board width and the
stored size. Explicit touch-slider changes worked; player cards stayed clear of
playable squares, the full frame remained visible after mate, and selection/CPU
turns retained size in normal and Zen modes. The live phone grip was hidden and
Board display provided the sizing control. Local Chromium and live WebKit
before/after mate captures were inspected. A Red move plus three CPU replies
reached turn 5; reload/resume, keyboard sizing, Zen toggles and all four static
information pages passed the deployment smoke checks, with no page errors.
The [deployment evidence](board-stability-deployment-20261109.json) retains the
exact revision, environment, actual suite counts and functional checks.

Publication and verification are complete. This documentation/evidence closeout
changes ROADMAP, this state file and the live JSON summary only. Local Markdown
links, JSON parsing and diff-format checks passed. Its commit carries `[skip ci]`
to preserve the verified deployment and bundle revision.

**Board height cap (2026-11-08, released):** the maintainer
requested a dynamic cap so the board is not cut off at the bottom. This replaces
the earlier allowance for custom boards taller than the window. Both the range
and grip now share a maximum derived from available width and measured height
after the header, player cards and board controls. Automatic boards and custom
sizes respect that height. A larger stored preference is capped for display
without being overwritten, and returns when the window grows. Initial layout
is measured before clamping a stored size, preventing a zero-width feedback loop.

Normal custom choices retain the 280px minimum. When less height remains, the
board can fit below that minimum and ineffective resize controls are hidden.
A 200px fitted minimum keeps very short windows usable with scrolling. Compact
side cards on short screens omit the decorative turn marker and retain their
names, points and text states while clearing playable squares. The stationary
native slider, Fit to window, rotation and Zen behavior are preserved.

New browser coverage checks seven viewport sizes, no card/square overlap,
oversized saves, shrink/reload/grow restoration, grip bounds and very short
landscape fallback. Tall-window native drags retain coverage beyond the original
858px layout, alongside normal-height drags. The whole-frame regression failed
before the change, and the first 39 focused display checks passed after it.
The new height checks also run against production bundles. Fresh local validation
used Windows, Node 24.18.0, pnpm 10.33.0 and Playwright 1.56.1 Chromium. Lint,
unit tests and build passed: 782 unit results, with 67 web tests executed and 715
unchanged results reused from Turbo cache. The default browser run passed 117
cases; its one failure was the new 200px test expecting an exact CSS string when
Chromium reported 199.984px. After using the existing rounded-width convention,
that case passed its targeted rerun. All 31 production-preview tests passed at
each base path without retries, and the default project-path build was restored.
Final short-desktop and narrow-phone captures were inspected. This is headless
Chromium evidence, without physical-device or Safari testing. The previous
push/deploy direction covers this bounded follow-up. Rules, CPU policies and
deferred hosted scope are unchanged.

[PR #35](https://github.com/ariesyous/li4chess/pull/35) merged as
`dac9088e078024279f34ed715625b3f7198132b8` after
[PR CI](https://github.com/ariesyous/li4chess/actions/runs/42560161864)
passed on exact head `340ff92`: fresh Linux lint, all **782 unit tests**, build,
**118 browser tests** and **31 production-preview tests**, without retries.
The merge was guarded by its head SHA, and its file tree matches the validated
head exactly. The existing
[Pages deployment](https://github.com/ariesyous/li4chess/actions/runs/42560861485)
succeeded for `dac9088`.
[Post-merge CI](https://github.com/ariesyous/li4chess/actions/runs/42560861364)
also passed fresh Linux lint, all **782 unit tests**, build, **118 browser tests**
and **31 production-preview tests**, without retries.

Fresh live Chromium sessions verified release `dac9088` in
`/assets/index-Cwdm3OEY.js`. All **10 height-cap cases** and **four native-slider
drag cases** passed without retries. The seven normal viewports retained the
whole board frame with no card/square overlap; larger stored sizes survived
shrink/reload/grow, and both resizing controls stopped at the height limit.
The very short landscape fallback also passed. Native drags stayed monotonic
with a stationary track at 1440px and 1920px in normal and tall windows. Desktop
and narrow-phone live captures were inspected. A Red move and three CPU replies
reached turn 5; keyboard sizing persisted across reload/resume, Zen mode entered
and exited, the phone grip stayed visible, and all four information pages served
HTTP 200 with correct headings/canonicals and loaded diagrams. The smoke run
reported no page errors. The [deployment evidence](board-height-deployment-20261108.json)
retains the revision, environment and actual live case results. Hosting settings
and deferred multiplayer were unchanged.

Publication and verification are complete. This documentation/evidence closeout
changes ROADMAP, this state file and the live JSON summary only; all 145 local
Markdown links, JSON parsing and diff-format checks passed. Its commit carries
`[skip ci]` to preserve the verified deployment and bundle revision.

**Board-size slider oscillation (2026-11-08, released):** the maintainer's QA
walk-through showed large board sizes alternating with the 280px minimum during
a continuous slider drag. Reproduction on base `e0195e6` confirmed 1130 → 280px
while the pointer continued rightward. Above the default layout's board width,
the chosen size widened the centered shell and moved the sidebar's native range
under the pointer, feeding its changed position back into the next input event.

While Board display is open, the local-game shell now uses the available window
width so the controls keep a fixed horizontal position during a drag. The board
still resizes live; its dynamic width limit, remembered sizes, Fit to window, corner
grip and Zen mode retain their contracts. Large custom boards can still require
vertical scrolling. Two real-mouse regressions at 1440px and 1920px check smooth
dragging in both directions, stationary controls and both bounds. Both failed
before the fix and passed afterwards. Fresh validation on `e0195e6` plus this
working tree used Windows, Node 24.18.0, pnpm 10.33.0 and Playwright 1.56.1
Chromium. `pnpm lint`, `pnpm test` (**782 unit results**, with 67 web tests
executed and 715 unchanged results reused from Turbo cache), and `pnpm build`
passed; the web lint/build tasks executed. All **106 browser tests** and **21
production-preview tests at each base path** passed without retries. A direct
production-bundle drag check also passed: no opposite-direction size changes,
no horizontal track movement and no page errors across the same pointer
sequence that reproduced the bug. Its capture was inspected. All 61 local
Markdown file links and diff-format checks passed. This is headless Chromium
evidence; physical devices and Safari were not tested. The maintainer subsequently
requested pushing and deploying the fix.

[PR #33](https://github.com/ariesyous/li4chess/pull/33) merged as
`bd92c069c6afb75db3cd835d6d88302839eeff6d` after
[PR CI](https://github.com/ariesyous/li4chess/actions/runs/42555642508)
passed on exact head `25ecaac`: fresh Linux lint, all **782 unit tests**, build,
**106 browser tests** and **21 production-preview tests**, without retries.
The merge was guarded by its head SHA, and its file tree matches the validated
head exactly. The existing
[Pages deployment](https://github.com/ariesyous/li4chess/actions/runs/42556300435)
succeeded for `bd92c06`. [Post-merge CI](https://github.com/ariesyous/li4chess/actions/runs/42556300386)
also passed fresh Linux lint, all **782 unit tests**, build, **106 browser tests**
and **21 production-preview tests**, without retries.

Fresh live Chromium sessions verified release `bd92c06` in
`/assets/index-D8Cv8jT4.js`. The reported back-and-forth drag sequence produced
no reversed size changes, no horizontal slider movement and no page errors over
63 pointer samples. The same two real-mouse regressions also passed on the live
site at 1440px and 1920px, including both bounds. A Red move and three CPU
replies reached turn 5; keyboard resizing persisted through reload/resume,
Zen mode entered/exited correctly, and phone layout retained a visible grip
without horizontal overflow. All four information pages returned HTTP 200 with
correct headings/canonicals and loaded diagrams. The live tablet, phone and
slider captures were inspected. The
[deployment evidence](slider-deployment-20261108.json) retains the revision,
runtime and functional checks. Hosting/DNS/analytics settings and deferred
multiplayer were unchanged.

Publication and verification are complete. This documentation/evidence closeout
changes ROADMAP, this state file and the live JSON summary only; all 104 local
Markdown file links, JSON parsing and diff-format checks passed. Its commit
carries `[skip ci]` to preserve the verified deployment and bundle revision.

**Safe PR integration (2026-11-08, merged and live verified):** the maintainer
requested review and safe merging of all open PRs. All three were reviewed and
merged in order, after fresh CI passed on their final heads:

| PR | Change | Validated head | Merge |
| --- | --- | --- | --- |
| [#29](https://github.com/ariesyous/li4chess/pull/29) | Last-move square contrast | `48cec13` ([CI](https://github.com/ariesyous/li4chess/actions/runs/42546017439)) | `6e1800c` |
| [#30](https://github.com/ariesyous/li4chess/pull/30) | Guides and project information | `0033bf2` ([CI](https://github.com/ariesyous/li4chess/actions/runs/42546089299)) | `f98f290` |
| [#31](https://github.com/ariesyous/li4chess/pull/31) | Tablet board fitting and resizing | `73946fd` ([CI](https://github.com/ariesyous/li4chess/actions/runs/42546131443)) | `02435b0` |

All three original heads passed Linux lint, units and build but failed browser
installation: `ubuntu-latest` selected Ubuntu 26.04, unsupported by pinned
Playwright 1.56.1. Default CI now pins Ubuntu 24.04. Dependencies, assertions and
timeouts are unchanged; browser checks were retained. Integration preserved all
three changes, resolving conflicts only in ROADMAP and this state file. The
obsolete guide-review publication restriction was updated for the later merge
request. Expected-head SHA guards protected each merge; each prospective and
actual merge tree matched its validated PR head. Final release
`02435b05651bad5806816b85bc947f8fcf0a3d53` has the identical file tree to the
combined head `73946fd7e615d4ac6f228f6458b89aae2b3edea0` tested locally and in CI.

Fresh local validation on combined head `73946fd` used Windows, Node 24.18.0,
pnpm 10.33.0 and Playwright 1.56.1 Chromium. `pnpm lint`, `pnpm test` (**782
unit results**) and `pnpm build` passed. The first uncached unit run timed out
the existing arena auto-claim test at its unchanged five-second limit; a rerun
passed all 13 arena tests and reused the other 769 successful results from that
same working tree. All **104 default browser tests** and **21 production-preview
tests at each of `/li4chess/` and `/`** passed without retries. Diagram
regeneration verification, all 149 local Markdown file links and diff-format
checks passed. Tablet/phone game renders and desktop/phone information-page
renders were inspected. The default project-path build was restored afterwards.

The existing [Pages deployment](https://github.com/ariesyous/li4chess/actions/runs/42546852654)
succeeded for `02435b0`. [Post-merge CI](https://github.com/ariesyous/li4chess/actions/runs/42546852609)
also passed fresh Linux lint, all **782 unit tests**, build, **104 browser tests**
and **21 production-preview tests**, without browser retries.

A fresh live Chromium session at `https://li4chess.org/` verified that
`/assets/index-B-gcO_gW.js` contains the exact release SHA. All four new pages
returned HTTP 200 with correct headings/canonicals, loaded diagrams and no
horizontal overflow. A real Red move and three CPU replies reached turn 5;
the two last-move endpoints retained their square colors under distinct 30%/50%
tints. Tablet keyboard resizing survived reload/resume with all four moves,
Zen mode entered/exited correctly, and the phone grip was visible without
horizontal overflow. No page errors occurred. The first live probe preceded
publication and still saw the old bundle; the post-publication check passed.
The [live summary](pr-integration-20261108.json) records the release and checks.
This is Chromium viewport emulation; physical devices and Safari were not tested.
Deferred multiplayer campaigns, analytics settings and hosting configuration
were not changed or audited. Frozen bot sources and archived research remain
untouched; no new feature phase or maintenance commitment is implied.

No release blocker or outstanding integration task remains. This documentation
and live-evidence closeout changes only ROADMAP, this state file and its JSON
summary; 102 local Markdown file links, JSON parsing and diff-format checks
passed. Its commit carries `[skip ci]` to preserve the verified deployment and
bundle revision, as with earlier documentation-only release records.

**Guides and trust information (2026-11-08, implemented for review):** the
maintainer selected two evergreen guides and visible project/trust information,
then requested PR #30 after local review. The implementation is based on
`8a7f28e`; its original validation below predates the combined PR review.
The later safe-merge request above authorizes integration and the existing
automatic Pages publication. No rules, engine research or hosted scope changed.

The web build now includes four additional real HTML entry points:
`learn/how-to-play-four-player-chess/`, `learn/four-player-chess-strategy/`,
`about/` and `privacy/`. Their full text, headings, navigation, descriptions,
canonical/social metadata and images are available without application rendering.
The two guides explain the implemented standard FFA contract, common mistakes,
score-based endings and practical habits without strength/rating guarantees.
Three original SVG diagrams reuse the credited Cburnett shapes. The generator
and focused tests validate setup, all four promotion orientations, the complete
four-move capture trap and the eliminated-high-scorer Claim Win example against
the actual engine. Sparse examples are labeled teaching checkpoints/crops,
without claims of prior reachability from a played Modern game.

Setup, static homepage content and local-game credits link to the pages; source,
license, credits and the existing GitHub Issues destination remain easy to find.
The About page describes an independent project inspired by Lichess, with no
affiliation or promised feature schedule. The sitemap lists the homepage and
four new canonical pages. Vite uses explicit multi-page entries; links and
assets follow the `/li4chess/` or `/` build base.

Privacy evidence: the 2026-10-18 Zaraz setup record below documents GA4 and
Clarity. The original checkout's 2026-10-24 project-state records were read
without editing: GA4 was receiving pageviews, Search Console domain ownership
was verified and linked to GA4, and its then-one-URL sitemap was successfully
processed. These resolve the earlier receipt uncertainty, without supplying
current search performance data. The 2026-10-31 deployment record below also
observed Cloudflare RUM beacons. The privacy page distinguishes browser saves
and exported game replays from page/interaction analytics, including Clarity
session replay, hosting request data and public GitHub reports. Official Google,
Microsoft, Cloudflare and GitHub documentation informs linked vendor details.
No account IDs/emails, invented retention or consent configuration, blanket
no-tracking promise or analytics configuration changes were added. Current
provider account settings have not been audited in this task.

Fresh validation on `8a7f28e` plus this working tree used Windows, Node 24.18.0,
Corepack pnpm 10.33.0 and Playwright 1.56.1 Chromium. `pnpm lint`, `pnpm test`
and `pnpm build` passed. All **67 web unit tests**, including four new guide
tests, executed; **715 unchanged unit results** came from Turbo cache (**782
total**). Web lint/build executed; unchanged package tasks used cache. All
**96 default browser tests** passed without retries, including the retained
keyboard quick-start flow, CPU turns/recovery, save/replay and zen/resize checks.
The production-preview suite passed **21 tests at `/li4chess/` and 21 at `/`**,
the latter after `pnpm --filter @li4chess/web build --base /`. Both production
runs cover the final privacy wording. The default base is restored for local use.

The page checks cover raw HTML, consistent metadata, all five sitemap locations,
crawl files, same-origin links and SVG MIME/loading, no-JavaScript direct loads,
skip links, section navigation and returning to play. The diagram generator's
`--check` passed; 149 local Markdown file links in the changed documentation
resolved, and `git diff --check` passed. Desktop and phone captures of all four
pages and the diagrams were inspected. An additional local layout pass checked
all pages at 1440×1000, 360×800 and 320×800, with no horizontal overflow or page
errors; its captures/summary remain in ignored `.generated/growth-review/`.
This is headless Chromium viewport emulation, not physical-device or
screen-reader evidence. Deferred backend campaigns and live analytics settings
were not audited, and publication/search indexing are not validation claims.

The original PR follow-up pinned generated SVGs to LF so fresh Windows checkouts
retain byte-for-byte diagram verification. Generator verification and the Git
checkout filter were checked again; implementation validation above is from the
local implementation work, not a new test run.

**Last-move square contrast (2026-11-08, local implementation):** the maintainer
requested Lichess-style highlights that retain each square's light/dark color
and distinguish the source from the destination. The shared board now overlays
a translucent green tint on its original square colors, with a softer source
(30%) and stronger destination (50%). These opacity values are reversible
implementation choices. Selection, check indicators and piece opacity retain
their existing appearance. Validation on base `8a7f28e` plus this working tree
used Windows, Node 24.18.0 and Corepack pnpm 10.33.0. `pnpm lint`, `pnpm test`
(778 unit results: 63 web tests executed, 715 unchanged results reused from
Turbo cache), and `pnpm build` passed; the changed UI kit and web lint/build
tasks executed. All **86 browser tests** passed without retries using
`pnpm --filter @li4chess/web test:e2e --config .generated/playwright.highlights.config.ts`.
That ignored temporary config retains the default suite and uses port 5186 with
a direct Vite invocation, because port 5183 already serves another checkout;
localhost access required running outside the network sandbox. Desktop captures
of all four source/destination light/dark pairings and a 360 px phone capture
were inspected, with the original square colors, distinct tint opacities and
fully opaque pieces verified in Chromium. This is viewport emulation, not
physical-device evidence. Local documentation links and diff-format checks
passed. No local blocker remains; the maintainer requested a PR for review.

**Tablet resizing (2026-11-08, implemented for review):** the maintainer requested a
bottom-right grip after observing a clipped board in a tablet recording, then
asked for a focused PR. This follow-up is based on `8a7f28e`, preserving the
released board-size preference, custom wide-screen layout and Zen mode. The grip
moves below the lower-right player card with a 44px touch target, horizontal or
vertical pointer capture and keyboard slider semantics. The custom minimum is
280px, so phones also offer a useful resize range. The existing size slider,
10px steps, Fit to window and double-click reset remain available.

Automatic fitting now measures the actual player panels, controls and wrapped
help against the viewport height, including visual-viewport changes. Scrolling
does not change the fit. Explicit custom widths retain their prior behavior:
they are limited by available width and can be taller than the viewport, with
page scrolling. The 280px floor can also require scrolling on very short screens.
The grip and slider share the current preference, so consecutive keyboard input
does not depend on a delayed ResizeObserver notification. Zen still ignores the
custom size and restores it on exit. Storage failures leave the controls usable.

Eight new browser cases cover viewport fitting, mouse drag/resume with legal
input, real Chromium vertical touch dragging without scroll or board selection,
keyboard and slider bounds/reset, viewport changes and blocked storage. Existing
board-size, wide-screen, phone and Zen cases are retained and updated for the
new fit and minimum. Validation on base `8a7f28e` plus this working tree used
Windows, Node 24.18.0 and Corepack pnpm 10.33.0. `pnpm lint`, `pnpm test`
(**778 unit results**: 63 web tests freshly executed, 715 unchanged results from
Turbo cache), `pnpm build`, and all **94 browser tests** passed with no retries.
The web lint/build tasks executed freshly; unchanged package tasks reused cache.
The tablet touch capture was visually inspected; all 135 local Markdown file
links in README, ROADMAP and this state file resolved, and `git diff --check`
passed. This evidence is from the original resize implementation; combined
integration is covered by the safe-merge work above. No physical tablet or Safari
claim is made. Rules, CPU behavior and deferred multiplayer are unchanged.

**Board size and zen mode (2026-10-30, released 2026-10-31):** the maintainer
asked for usability improvements, starting with a resizable board
and an optional zen mode. Both are browser-local display choices on the local
game screen. Rules, CPU search, save/replay formats, hosting and the private
multiplayer screen are unchanged; no analytics or hosting settings were touched.

*Board size.* **Board display → Board size** is a slider (390 px minimum, 10 px
steps) with **Fit to window**; a pointer-only grip in the board's empty top-right
corner resizes by dragging sideways (double-click fits the window). The chosen
width is remembered in browser storage and clamped to what the window holds. A
larger board widens the page past the former 1240 px shell and 760 px board limits
instead of squeezing the side panel. Without a choice, the existing fit (window
height − 335 px, at most 760 px) is unchanged: board sizes measured at six
viewports from 360 to 2560 px wide matched their pre-change values. Where the
board already fills the window (phones) no resize controls appear. Keyboard users
resize with the slider; the grip is hidden from assistive technology.

*Zen mode.* A header button (visibly "Zen" on phones; its accessible name is "Zen
mode") hides the header chrome, side panel (controls, history, rules), rotate
toggle and visible help, and fits the board to the window without scrolling down
to the 390 px board floor. It keeps the turn banner, all four player panels with
points, the board, notices, the result card and the credits line
([THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md) promises credits on game
screens). Because the side panel's save status is hidden, an autosave failure is
shown in zen mode with a retry button, and the result card points to leaving zen
mode for replay export and move history. The choice is remembered. Zen always
fits the window and ignores a custom board size, which returns on exit. Focus
stays on the same toggle button, and a status message announces each change.

Decisions made without a maintainer ruling, easy to reverse: scores stay visible
in zen; no keyboard shortcut was added (a single-key shortcut would need an
accessibility safeguard); resizing and zen are not offered on the private
multiplayer board. Move review and mobile zoom remain future ideas. These choices
shipped unchanged; the maintainer asked for the merge without changing them.

[PR #27](https://github.com/ariesyous/li4chess/pull/27) merged as
`1de1ec5a5d97021fac399729b9dcf88e2d5389c3` at the maintainer's request after
[PR CI](https://github.com/ariesyous/li4chess/actions/runs/41115496353) passed
on the exact head `a56fd90` on a fresh Linux runner: lint, all **778 unit
tests**, build, **86 browser tests** and **11 production-preview tests**. The
merge commit's tree is identical to that head's tree, so `main` holds exactly
the validated content. The maintainer asked for the merge, not a separate
deployment; the existing
[Pages deployment](https://github.com/ariesyous/li4chess/actions/runs/41172739961),
which publishes every push to `main`, succeeded, and GitHub's `github-pages`
deployment record shows `1de1ec5` as successful.
[Post-merge CI](https://github.com/ariesyous/li4chess/actions/runs/41172739966)
also passed fresh lint, all 778 unit tests, build, 86 browser tests and 11
production-preview tests.

A fresh headless Chromium session at `https://li4chess.org/` verified the merged
revision. The homepage (last modified 05:29:14 GMT) referenced
`/assets/index-DDv0cfyi.js`, which embeds `sourceRevision` `1de1ec5…` with a
clean working tree and contains the zen-mode, board-size and resize-grip code;
the live `index-Bre2JPP0.css` is byte-identical to the CSS of the locally
validated production build. Thirteen checks passed at 1440×900 and 360×800: the
unchanged 565 px default board; the Board size slider (390–1050 px at that
width) with a remembered 700 px size and **Fit to window**; grip dragging
(565 → 770 → 565 px) and double-click reset; a real CPU round (a Red move, three
CPU replies, Red to move at turn 5); zen mode (642 px board, no scrolling, side
panel hidden, four players and credits kept, remembered across reload, clean
exit); and the phone layout (full-width board, no resize controls, no horizontal
overflow, zen toggled by touch). The CPU worker, parameter, WASM and NNUE assets,
robots.txt, the one-URL sitemap and the social image returned HTTP 200, and the
canonical link and the old project URL's redirect to li4chess.org are unchanged.
No console warnings, page errors or HTTP errors occurred; the only failed
requests were Cloudflare Zaraz, Cloudflare RUM and Microsoft Clarity beacons
aborted by the script's page reloads, and the reload-free phone session had none.
These sessions add a few pageviews to analytics. This is functional deployment
verification, not a performance benchmark or physical-device evidence. This
record's commit carries `[skip ci]` so that recording it does not redeploy and
re-stamp the live bundle's revision.

Validation on base `4ddc844` plus this change's working tree (run before it was
committed) used Windows 11, Node 24.18.0,
Corepack pnpm 10.33.0 and Playwright Chromium 1.56.1. `pnpm lint` and `pnpm test`
passed (**778 unit results**, including 7 new display-preference tests; the web,
arena and game-room tasks executed and the other packages were Turbo cache hits
from an earlier run with identical inputs). `pnpm build` passed from cache, and an
uncached `pnpm --filter @li4chess/web build` passed. All **86 browser tests** (69
existing plus 17 new for board size and zen mode) and all **11 production-preview
tests** passed with no retries. Desktop, short-desktop and 320–430 px renders were
inspected, including the production bundle, with no console warnings or errors;
this is Chromium viewport emulation. The grip was exercised with mouse pointer
events only: touch dragging, physical devices and screen readers were not tested.
Deferred multiplayer campaigns were not run.

Two process notes. Turborepo needed a `pnpm` binary on PATH, which a throwaway
shim outside the repository supplied (no global Corepack change). An intermediate
unit run failed five arena tests with "Source/build identity changed during this
run" after a tracked file was edited mid-run; the rerun on an unchanged tree
passed with no assertion or timeout changed. The release record and the earlier
documentation closeout edits were made after the final local application runs and
were checked for local links and diff format without rerunning application tests
locally.

**CPU levels 1–10 (2026-10-24, released):** the
maintainer requested a maximum level of 10 with up to ten seconds of thinking
per turn. Levels 6–10 add 2/3.5/5/7.5/10-second allowances with larger adviser
and native node/depth caps; levels 1–5 and quick-start level 3 retain their tiers.
The browser shares one ten-second computation deadline across adviser and
native recovery, with a publication margin; asset loading and move pacing are
separate. Setup, metadata, saves/replays and rematches support all ten levels.
See [the resource table and recovery contract](engine/tetrarch-browser-default.md).
Rules, pinned WASM/NNUE assets, frozen classic and archived measurements are
unchanged. No new playing-strength/rating claim is made. The maintainer explicitly
requested deployment to li4chess.org after local validation.

[PR #26](https://github.com/ariesyous/li4chess/pull/26) merged as
`5aedee35319215a71341e07dcd5caf44f394568d` after
[PR CI](https://github.com/ariesyous/li4chess/actions/runs/40061774098) passed
fresh lint, all **771 unit tests**, build, **69 browser tests** and **11
production-preview tests**, with no browser retries. The existing
[Pages deployment](https://github.com/ariesyous/li4chess/actions/runs/40062140097)
succeeded. [Post-merge CI](https://github.com/ariesyous/li4chess/actions/runs/40062140058)
also passed fresh lint, all 771 unit tests, build, 69 browser tests and 11
production-preview tests, with no browser retries.

A fresh headless Chromium session at `https://li4chess.org/` verified the merged
revision in `/assets/index-DdS0v5Qe.js`, all ten difficulty choices and a level-10
Tetrarch turn with the ten-second request budget. Exactly one move advanced to
Blue; reload/resume retained CPU L10, all 160 square labels and move history.
WASM/parameters/NNUE returned HTTP 200 with no page errors. The desktop game
capture was inspected. [Live evidence](engine/cpu-levels-deployment-20261024.json)
records revision, assets, diagnostics and environment; this is functional
deployment verification, not a performance or strength benchmark. Local root-base
build and all **11 production-preview tests at `/`** also passed on release head
`b72b534`. Hosting, DNS, analytics and deferred multiplayer settings are unchanged.

Validation on base `f92c9c2` plus this working tree used Windows, Node 24.18.0
and Corepack pnpm 10.33.0. `pnpm lint`, `pnpm test` (**771 unit results**, with
Turbo cache reuse), `pnpm build`, all **69 browser tests**, and all **11
production-preview tests** at `/li4chess/` passed. Changed bot/protocol/web tests
executed during this validation; the final unit rerun freshly executed the 13
arena tests and reused the other results. Real level-10 adviser and native
fallback turns, exact reconstructed resume state, imported rematch settings,
responsive controls/cancellation, per-tier diagnostics and the shared hard
deadline have coverage. The build verifies pinned runtime assets. The comparison
harness adapter retains its original five-level type; frozen sources and
historical measurements are intact. The phone setup capture was inspected.

An initial unit run rejected source drift from concurrent documentation edits;
an existing arena test later timed out under concurrent build/browser load.
The fixed-tree final unit run passed with no assertions or timeouts changed.
Local Markdown file links and diff-format checks passed. Deferred multiplayer
campaigns and physical-device/playing-strength tests were not run. No blocker
remains for local use. Publication, post-merge CI and live-site verification are
complete. The release-record closeout changes documentation/evidence only; local
Markdown file links, JSON parsing and diff-format checks passed without rerunning
application tests. No additional release task remains.

**README polish (2026-10-23):** reorganized the OSS front page around play,
features, local setup, checks, package responsibilities and contributing. Reused
the existing social-preview board banner and added CI/license badges. Detailed
rules, CPU research and deferred multiplayer remain in linked documentation;
removed stale early-development and launch-status wording. Documentation only
on base `b5522e1`: local Markdown file/heading links in README and this state file,
README commands/toolchain against package scripts, and `git diff --check` passed.
Code, unit/browser tests and builds were not run for this documentation change.

**Usability and search-discovery release (2026-10-23):** the maintainer
explicitly requested deployment of both follow-ups to `https://li4chess.org/`.
[PR #25](https://github.com/ariesyous/li4chess/pull/25) merged as
`2f8250a1d50f2408e94a33742ba3143c49d25dff` after
[PR CI](https://github.com/ariesyous/li4chess/actions/runs/39993254462) passed:
fresh lint, all **759 unit tests**, build, **66 browser tests** and **9 production
preview tests**, without browser retries. The Ubuntu runner's package downloads
delayed Chromium installation but completed successfully. The existing
[Pages deployment](https://github.com/ariesyous/li4chess/actions/runs/39995357556)
succeeded. [Main CI](https://github.com/ariesyous/li4chess/actions/runs/39995357651)
also passed lint, all 759 freshly executed unit tests, build, 66 browser tests
and 9 production-preview tests, with no browser retries.

Live HTTPS verification returned HTTP 200 for the homepage, `robots.txt`,
`sitemap.xml` and the WASM/parameter/NNUE assets. The homepage has the new title,
canonical URL and descriptive initial HTML. Robots is served as `text/plain`
and references the sitemap; the sitemap is valid `application/xml` with only
`https://li4chess.org/`. The public `/assets/index-ChyemFr0.js` identifies the
exact merged revision above. In the live Chromium browser, quick start produced
Red human plus three level-3 CPUs; Red's h2-h4 was followed by all three CPU
replies, returning to Red at turn 5. Resume restored that saved position, and
the information section hid during play and returned on setup. No browser
warnings/errors were observed. The live desktop screenshot was inspected; local
and CI phone checks remain viewport emulation, not physical-device evidence.
No hosting/DNS/analytics settings or search-console registrations/submissions
were changed; hosted multiplayer remains deferred.

**Search discovery follow-up (2026-10-23, released):** the
maintainer requested robots.txt, a sitemap and more descriptive homepage content.
The public crawl files permit crawling and list only `https://li4chess.org/`.
The HTML now has a canonical link and aligned title/search/social descriptions.
A visible About section below setup explains CPU levels, FFA scoring, same-device
friends, browser-local saves and controls; it is present before JavaScript runs
and hidden only during play/private-room screens. The static section owns the
setup footer; game footers remain unchanged. A no-JavaScript notice explains the
requirement to enable it to play. No new routes, dependencies, search accounts,
analytics access, crawler blocking or ranking guarantees were introduced.

Both development `/li4chess/` and the Pages custom-domain `/` builds retain the
canonical `https://li4chess.org/` URLs. Current code preserves the prior usability
follow-up and the pre-existing analytics note. Both follow-ups are published in
the release above; no search-console registration or sitemap submission occurred.

Validation on base `7990cb6` plus the cumulative working-tree changes used Windows,
Node 24.18.0 and Corepack pnpm 10.33.0. Final `pnpm lint`, `pnpm test` and
`pnpm build` passed: 51 web unit tests executed, with 708 unchanged unit results
reused from Turbo cache. The final default browser run passed **66 tests** with
no retries. Production-preview checks passed **9 tests at `/li4chess/` and 9 at
`/`**, after an explicit `pnpm --filter @li4chess/web build --base /` for the
custom-domain variant. These verify raw HTML content, canonical/social metadata,
robots MIME/content, a parseable one-URL sitemap, JavaScript-disabled readability,
desktop/phone setup visibility and real CPU runtime loading/recovery. Current
desktop/phone screenshots were visually inspected; this is Chromium emulation.
An initial browser attempt was stopped after descriptive copy exposed ambiguous
text selectors; tests now target the actual menu summaries. The no-JavaScript
assertion now checks the visible notice child rather than Playwright's excluded
`noscript` text. Gameplay assertions are unchanged. Final diff-format checks
passed. Deferred Worker/multiplayer campaigns were not run.

**Local/CPU usability follow-up (2026-10-23, released):** the
maintainer accepted the first batch from the site/code review: one-click default
CPU play, a concise rules primer and solo identity/turn guidance, secondary game
tools, and immediate same-settings rematches. Setup checks for saved data without
parsing or overwriting it; resume retains full replay validation. Custom settings
stay available during the visit, including settings from imported games. Results
offer Play again and Change settings; the sole eliminated human can watch the
finish or return to setup while retaining the save. Normal human resignation,
Claim Win and save-error retry remain visible; manual save, replay files, reset,
CPU-seat resignation and simulated timeout are under More game tools.

Rules, CPU search/pacing, replay/save formats and hosting are unchanged. Move
review and mobile zoom remain future ideas. The maintainer chose site/code-only
analysis; no analytics data or settings were accessed. The existing October 18
analytics documentation change is preserved. Publication and live verification
are recorded in the release above.

Validation on base `7990cb6` plus these working-tree changes used Windows,
Node 24.18.0 and Corepack pnpm 10.33.0. `pnpm lint` and `pnpm build` passed
(web/Worker tasks executed; unchanged package tasks used Turbo cache). `pnpm test`
passed: 51 web unit tests executed, with 708 unchanged package unit results
reused from cache. All **61 Playwright tests** passed freshly with no retries,
including conditional/blocked/corrupt saves, stale resume prevention, keyboard
focus, custom/imported rematches, elimination watching, CPU recovery and replay
lineage. The earlier focused browser run passed 17 tests. Final lint included the
updated retained Worker acceptance/campaign UI callers; those deferred campaigns
were not run. Reviewed current desktop and phone setup/game/result screenshots
from `apps/web/test-results`; this is Chromium viewport emulation, not physical
phone or screen-reader evidence. `git diff --check` passed. Rules, engine search
and backend campaign assertions were not weakened.

**Cloudflare Zaraz analytics configuration (2026-10-18):** the maintainer
explicitly requested Google Analytics and Microsoft Clarity for li4chess.org
at the Cloudflare edge. Both services' signed-in profiles were verified as
`aries@magnascale.com`. Created GA4 property `li4chess` (`559483714`) in the
existing MagnascaleWebsite account, with web stream `li4chess.org`
(`16154793036`), measurement ID `G-LNE52KRLMZ`, US Dollar and New York reporting
time. Created Clarity project `li4chess` (`yztm85z68z`). Zaraz has enabled GA4
automatic actions and a Microsoft Clarity Custom HTML action on Pageview, with
Ignore SPA enabled and an initialization guard. Automatic pageview tracking,
SPA support and auto-injection are enabled; Preview & Publish is off, so saves
apply directly. The four apex GitHub Pages A records and the `www` CNAME were
changed from DNS only to Proxied to support edge injection; their origin values
and TXT records are unchanged. GitHub Pages remains the origin; hosted
multiplayer remains deferred. Google Public DNS returned Cloudflare addresses
`104.21.56.153` and `172.67.152.193`, but this Chrome session still received
GitHub's 404 for `/cdn-cgi/trace` and no injected scripts on the homepage.
Live injection and analytics receipt therefore remain unverified; retry after
the browser/resolver's old direct-origin route expires. No application tracking
code was added on repository base `7990cb6`; this configuration is external to
the repository. The documentation diff was reviewed and `git diff --check`
passed. No application checks were run for this account configuration and
documentation-only change.

**Default browser hybrid released (2026-09-09):**
the maintainer explicitly requested the hybrid as the default, superseding the
opt-in/browser deferral below. CPU turns now use a browser WASM/NNUE adviser with
canonical matching, native fallback for unsupported roots/assets, and native
Worker retry after a crash or watchdog. Pinned browser runtime bytes and build
inputs are verified during normal web builds; no local compiler is needed for
normal CI or Pages builds. All five levels have bounded hybrid resource tiers.
See [browser integration](engine/tetrarch-browser-default.md). Fresh lint, **759 unit
tests**, build, **57 browser tests**, and **four production-bundle tests** passed,
including real default WASM/NNUE, missing/corrupt assets, native crash recovery,
cancellation and fourfold CPU throttling. PR #24 merged as `836a750` after CI passed.
[Pages deployment](https://github.com/ariesyous/li4chess/actions/runs/34427239734)
succeeded. A fresh browser at `https://li4chess.org/` loaded WASM, parameters and
NNUE with HTTP 200; the default level-3 CPU returned a Tetrarch move and advanced
to Blue with no page errors. [Live verification](engine/tetrarch-browser-deployment-20260909.json)
records the deployed revision and observed assets. The hybrid is now the live default.

**Tetrarch hybrid experiment completed (2026-09-09):** the maintainer accepted
using unmodified Tetrarch as an imperfect move adviser with the existing bounded
bot as fallback, while keeping all game authority canonical. The
[bounded plan](engine/tetrarch-hybrid-plan.md) reopens arena testing on the
existing branch/PR #24. It replaces the earlier stop-before-arena decision below;
the original incompatibility evidence remains valid. The
[hybrid report](engine/tetrarch-hybrid-report.md) records clean implementation
commit `275f07d`: 20 games / 5,096 measured plies, all replay-verified; 14/16 mixed
games completed, two capped; 3/4 controls completed, one capped. The hybrid took
first in 9/14 completed games at the declared 20k-node / native-level-3 settings.
It supplied 980/985 moves; five pending-EP roots used native fallback, with zero
candidate rejection/crash/watchdog events. Median hybrid turn 104.6 ms, p95 124.7 ms.
Worker cancellation/recovery and routing tests pass; local lint, 755 unit tests,
build and CI's 53 browser tests passed. Retain the opt-in arena experiment; no C
fork was needed for this slice. A browser prototype or larger matched-budget,
held-out comparison needs separate scope. No browser switch, merge or deployment.

**Initial Tetrarch v8 spike (2026-09-09, historical gate):** the maintainer explicitly reopened bounded
external-engine research after L1. Based on latest fetched main `c62507e`, branch
`codex/tetrarch-v8-integration-spike` isolates pinned upstream v8
`4a35cea06b710a6633302c2226ebfebbba52d7a4`, MIT notices, reproducible Emscripten
build, Python-free runtime adapter and canonical differential diagnostics.
The [report](engine/tetrarch-v8-report.md) records **NO-GO for unmodified v8**:
active-king capture, mate/stalemate attribution and survival-based terminal utility
are incompatible. The production capability predicate rejects every state;
the existing bot, rules, arena, Worker and deployed assets remain unchanged.
WASM/NNUE execution is proven; root legal-set agreement alone does not certify
search semantics. At that checkpoint arena and browser integration stopped at
the failed gate. The subsequently accepted advisory hybrid above supersedes the
stop-before-arena decision and the proposed need for a compatibility fork.
Final Windows/Node 24.18.0/pnpm 10.33.0 frozen install, uncached lint/build,
**742 unit tests** and **53 Playwright tests** passed. The 4,385-position root
campaign compared 162,787 canonical moves: six explained king-capture mismatch
positions, zero unexplained, 46 root exclusions. All 51 measured source hashes
were verified; long-budget Node results include observed time overruns. An initial
unit run was rejected by the provenance guard because its log changed the tracked
tree; the fixed-tree rerun passed with no weakened check.
[Draft PR #24](https://github.com/ariesyous/li4chess/pull/24) contains the pushed
architecture, implementation and evidence commits. Nothing is merged or deployed.

**Start-game viewport recovery (2026-09-09):** changing from the setup screen
to a game now resets the document scroll position. A narrow, short viewport
could retain its 397 px setup offset after Start Game, leaving the game above
the visible viewport and appearing blank. The focused Playwright regression
test covers that transition. Fresh Windows/Node 24.18.0/pnpm 10.33.0 checks
passed: `pnpm lint`, `pnpm test`, `pnpm build`, and all 53 Playwright tests.

**Social share preview correction (2026-09-09):** visual review found that the
original free-form render gave some armies a second pawn rank. The replacement
[`apps/web/public/social-preview.png`](../apps/web/public/social-preview.png) is
a deterministic top-down rendering of the canonical setup using the retained
Cburnett pieces and app palette. The checked-in `generate:social-preview` script
asserts 160 playable squares, 64 distinct occupied squares, 32 total pawns and
16 pieces for each color before writing the 1734 × 907 asset. Open Graph/Twitter
metadata and accessible alternative text remain unchanged. Fresh Windows/Node
24.18.0/pnpm 10.33.0 validation passed: the generator, `pnpm lint`, all 759 unit
tests and `pnpm build`; the built PNG is byte-identical to the source asset
(`sha256:4b8b3a48d226facdd5af94a41f813f9cd3f966ec4c070eb2db761fce1865206f`).
Browser tests were not rerun because the change is confined to a static social
asset and its offline generator. Refresh social platforms' cached cards after
the next deployment.

**Custom-domain deployment repair (2026-09-09):** GitHub Pages is configured
for li4chess.org and redirects the former project URL there. The release HTML
requested `/li4chess/assets/` (404), while assets existed under `/assets/` (200),
leaving the page blank. The Pages workflow now configures Pages before building
and passes its actual `base_path` to Vite. Local project-path builds and deferred
Workers hosting remain unchanged. This supersedes earlier statements that the
live site still uses the project path; historical release evidence is retained.
On base `2423d27` plus this repair, Windows/Node 24.18.0/pnpm 10.33.0 lint,
unit tests (Turbo cache reused), build and all 52 fresh Playwright tests passed.
The explicit `build --base /` also passed and emitted root-relative asset URLs;
154 local documentation links and `git diff --check` passed. An initial unit
command passed a Turbo flag to Vitest incorrectly; the corrected invocation
passed. Remote CI and hosted repair verification follow publication.

**L1 release checkpoint complete (2026-09-09):** the local/CPU GitHub Pages
release is tagged and its immutable GitHub release records the exact commit,
final CI and Pages workflow links, and hosted browser review. The release scope,
limitations and update/rollback procedure are in [l1-release.md](l1-release.md).
The live site remains [https://ariesyous.github.io/li4chess/](https://ariesyous.github.io/li4chess/).
Hosted verification is explicitly browser desktop and mobile emulation, not
physical-device or screen-reader evidence. L1 fixed misleading setup recovery
copy: the resume control no longer implies a browser-local save exists.

**Owner letters default off (2026-09-08):** new local games with no saved display
choice start with **Show piece-owner letters** unchecked, including when browser
storage is unavailable. Explicit saved on/off choices remain honored. This
supersedes the original default-on description below. On base `06c0de0` plus
this follow-up, five focused Chromium tests passed on Windows/Node 24.18.0/pnpm
10.33.0, covering the default, persistence of both choices, accessible names and
passive-dead markers. Final PR CI supplies the four local-release checks.

UI1 and streamlined CI were published by PR #20 at `06c0de0`: the
[Pages run](https://github.com/ariesyous/li4chess/actions/runs/34274417133) and
[main CI](https://github.com/ariesyous/li4chess/actions/runs/34274417049) passed.
Hosted Chromium desktop and emulated-phone checks verified that exact revision,
CPU moves, owner-letter persistence, saves, replay round trips and opening aborts.
L1 release tagging remains separate.

**CI scope aligned with local/CPU release (2026-09-08):** after the maintainer
questioned the hosted-backend checks blocking this publication, default PR/main
CI retains lint, all unit tests, build and local-game Playwright tests. The
unchanged full D1/Worker/multiplayer validation sequence and artifact retention
are preserved in the manual
[extended workflow](../.github/workflows/validate-multiplayer.yml). Invoke it for
deferred-backend changes or intentional shared-dependency validation. This keeps
the accepted local multiplayer implementation and evidence without making its
long campaigns a routine Pages merge gate.

**UI1 publication authorized (2026-09-08):** the maintainer requested commit,
merge and deployment of the completed refresh and owner-letter toggle.
[PR #20](https://github.com/ariesyous/li4chess/pull/20) targets `main`, whose
existing Pages workflow publishes the
[local/CPU site](https://ariesyous.github.io/li4chess/). Earlier no-merge/deploy
statements below describe the original implementation task. L1 release tagging,
release notes and the remaining checkpoint evidence are still separate work;
this publication does not mark L1 complete or activate hosted multiplayer.

**UI1 display follow-up (2026-09-08):** the local game's **Your game → Board
display → Show piece-owner letters** checkbox can hide corner initials and
remembers the choice in browser storage. It defaults on, preserves passive-dead
× markers and accessible ownership names, and leaves the shared online board's
default intact. On base `9f09457` plus this follow-up, fresh Windows/Node
24.18.0/Corepack pnpm 10.33.0 lint, **731 unit tests**, build and **52 Playwright
tests** passed. Unit packages ran serially after the concurrent run hit the
existing FFA-END-08 5000 ms timeout; no timeout or gameplay assertion changed.
Production-preview Chromium inspection covered desktop and an emulated 360 px
phone viewport with letters hidden and the menu open. Earlier UI1 captures and
source hashes below remain evidence for their original revision. L1 remains next;
this follow-up does not deploy or tag.

**UI1 complete (2026-09-08); L1 is next.** The bounded visual refresh retains
li4chess identity and the existing renderer, with warm board colors, outlined
four-army Cburnett SVGs, compact controls, directional seat panels and consistent
setup/history/result surfaces. Source/credits links and the
[asset notices](../THIRD_PARTY_NOTICES.md) record upstream revision, author,
licenses, retained SVG sources and reproducible recoloring.

[UI1 evidence](ui1-evidence/README.md) records before/after inspection at desktop,
short-desktop, tablet and phone sizes, checked/passive/walking states, shared
placements, keyboard/touch controls and bounded histories. The actual local
multiplayer test found and fixed phone overflow from state hashes and invitation
labels. The final local multiplayer run passed 14 groups; default Worker acceptance
passed four browser checks and preserved the Pages build. Local production preview
at /li4chess/ loaded the pieces and completed a human/three-CPU rotation.

Final Windows/Node 24.18.0/Corepack pnpm 10.33.0 checks on base `6ef0425` plus
the UI1 implementation passed uncached lint, **731 unit tests**, build and
**51 Playwright tests**, with no retries. The evidence manifest records the exact
tested dirty-tree fingerprint and source hashes. Earlier provenance-guard failures,
a concurrent arena timeout and obsolete glyph assertions are explicitly recorded;
no timeout, rule, CPU policy or gameplay assertion was weakened. No physical-device,
screen-reader, remote CI or live Pages deployment validation is claimed.
Closeout review verified all 53 recorded source hashes, byte-identical piece
regeneration, 200 local documentation links and diff-format checks. Raw tool
logs retain their original whitespace under the evidence attributes.

The pre-existing seven-file D14 documentation update was preserved in its own
commit `6ef0425` on `codex/ui1-lichess-refresh`, based on `c5e74f4`. This UI1 task
does not merge, deploy or tag. The bounded [L1 handoff](local-launch-handoff.md)
owns release-candidate review, exact-revision CI, actual /li4chess/ Pages verification,
release notes/tag and update/rollback instructions. Cloudflare/domain launch,
hosted multiplayer and further bot research remain shelved under D14.

## Earlier 2026-09-08 checkpoint context

The following records predate UI1 implementation and retain their original scope.

**Bounded bot endgame follow-up complete (2026-09-08):** the
[implementation and evidence](engine/endgame-evidence-20260908/README.md) preserve
the original replay and independently reconstruct all 240 moves, including the
77 quiet final moves and unchanged draw counters. A small level-3–5 evaluation
term guides kings toward pawn support and credits clear, conservatively screened
promotion routes only in king-and-pawn endings. Rules, search budgets, Worker
cancellation/watchdog behavior, frozen classic, UI and hosting are unchanged.

The deterministic regression gets an escorted pawn exchange on continuation
plies 23/26/27, versus 32 more quiet baseline moves. Seed 41 still waits until
ply 123, but Yellow's king can now recapture; both 160-ply continuations remain
unfinished. Long shuffling is not solved. Exact depth 5 alone also retains the
original king-move preference. No winning pawn push is claimed.

Fresh Windows/Node 24.18.0/Corepack pnpm 10.33.0 validation on base `9a49a80`
plus preserved documentation and this implementation: lint, **731 unit tests**,
build and **47 browser tests** passed, all uncached with no browser retries.
The 48 balanced equal-budget validation games all replay-validated and completed;
candidate/baseline mean rank was 2.453/2.547 and king returns 223/245. Quiet king
moves overall did not decrease. Three artificial positions and two correlated
seed blocks cannot establish general strength. The report retains source
snapshots, hashes, timing, tactical checks, corrected exploratory fixture and
the reversed assignments added to balance pawn ownership. Further tuning needs
new validation positions/seeds; UI1/L1 remains the next accepted sequence.
Final diff/whitespace checks and 154 local links passed. Paired initial states,
reversed assignments, artifact checksums and archived source hashes were verified.

**Current sequence (2026-09-08): UI1 visual sprint, then L1 polished local/CPU
GitHub Pages checkpoint.** D14 records the maintainer's accepted stopping point:
keep the existing /li4chess/ project site, review the complete local experience,
fix concrete release defects, verify checks and deployment, then tag a release
with known limitations and update/rollback instructions. Human players share one
device; CPUs run in the browser. Further bot research is outside this release
unless a serious defect needs fixing. Afterwards, focus on bugs and occasional
feedback, with no promised feature schedule.

Cloudflare, the li4chess.org launch and hosted multiplayer are shelved; no hosted
phase automatically follows L1. Preserve local multiplayer and its evidence.
Matchmaking/ratings remain deferred; learning/community expansion is uncommitted.
D14 supersedes D12/D13's domain and hosted follow-up plans while retaining their
minimal-maintenance direction and bounded UI sprint.

The maintainer previously reported owning li4chess.org in Cloudflare. This
scope change does not change account/domain settings or remove infrastructure
code. M3 remains paused and incomplete. The [UI sprint](ui-sprint-lichess.md)
is next, followed by the [Pages checkpoint](local-launch-handoff.md); the
[preserved hosted handoff](m3-hosted-handoff.md) requires a new scope decision.
This task updates documentation only; no implementation, deployment, tag,
purchase or account change is part of this update. The working tree was clean
at the start. Inspected the actual Pages workflow and Vite configuration:
Pages publishes apps/web/dist, uses /li4chess/, and disables multiplayer.
Live deployment and remote CI were not checked in this documentation task.

D14 documentation validation (2026-09-08): all 153 local file links across seven
changed Markdown files resolved. Release commands match the root/web package
scripts; the Pages workflow and Vite base/feature gate match the handoff.
Reviewed the documentation diff and passed git diff --check. No code, rules,
configuration or evidence artifacts changed; unit/build/browser suites were not
rerun. UI1 and L1 remain planned; M3 remains paused and incomplete.

UI1 planning validation (2026-09-08): reviewed upstream Lila COPYING and
Chessground licensing, checked 151 local file links across eight changed
documents, and passed git diff --check. Sprint commands match the existing
package scripts. No assets were imported or UI code changed; tests/build were
not rerun. Existing uncommitted scope-reset documentation was preserved and
updated for UI1 and the GitHub Pages clarification.

Earlier scope-reset validation on 2026-09-08 against 9a49a80 plus documentation edits:
143 local file links across all six changed documents resolved; referenced
commands were checked against package scripts; git diff --check passed.
Reviewed the diff: no code, rules, configuration or evidence artifacts changed.
Unit, browser and build suites were not rerun for this documentation-only task.

## Completed implementation and historical handoffs

The records below retain their original validation scope. Historical next-task
and authorization statements do not override D14 or the current task queue.

**M3-08 is complete within its local acceptance scope (2026-09-08).**
Four original authenticated principals independently consent before one fresh
successor is allocated. Entry and readiness remain deliberate; original results,
replays, seats and clock policy are preserved with fresh identity and seed.
See the [inventory](m3-08-acceptance.md), [contract](multiplayer-v1.md) and
[reviewed Windows/Linux evidence](m3-08-evidence/README.md).

PR #18 merged at 229e325c7f4ee4ebae7abe53f025047f070aa5f9 after independent
review and green exact-head CI. Post-merge CI 34180878295 and Pages 34180878310
passed before M3-08 implementation on codex/m3-08-private-rematches.

Reviewed implementation 44cfc48 and diagnostic revision
9cad92f435d7d4a949cc038d7e3447c2351a0252 passed all 18 fresh Windows commands.
[Linux CI 34185544401](https://github.com/ariesyous/li4chess/actions/runs/34185544401)
passed on the latter exact head. Each platform passed 716 units, 47 local browser
tests, 83/27 full-campaign observations/starts, 11/3 replay observations/starts and
16/21 rematch observations/starts. Independent server, browser, protocol and fresh
evidence reviews resolved substantive findings and verified canonical replay,
source maps, recovered genesis and credential redaction. Source remained frozen
during the full validation runs.

The first Linux attempt failed during browser startup before rematch construction;
its cause remains undetermined. Retained failed evidence is separate from acceptance.
Reviewed diagnostics preserve the original failure and add no assertion retries.
PR #19 is now merged at 9a49a80, verified by the 2026-09-08 pull. Its earlier
draft handoff is superseded by L1 above. Historical CI results in this file are
not fresh validation of this merge.

**M3-07 is complete within its local acceptance scope (2026-09-07).**
Authenticated room members can download completed private replay-v2 artifacts
without taking control, preserving initial state, events, results, random facts,
original producer and source lineage. Browser export guards room/session races
and supports safe retry and existing local import. The
[pre-change inventory](m3-07-acceptance.md), [contracts](multiplayer-v1.md) and
[Windows/Linux evidence](m3-07-evidence/README.md) define the precise boundary.
Rematches were excluded from M3-07 and are now covered by M3-08 above.
Hosted activation and M4 remain separate; M3 stays incomplete.

Reviewed implementation `c29885d` and test-driver correction
`f9c54928d7faece4b18e0b39f1cb317a258b2777` passed all 17 fresh Windows commands:
695 units, 47 local browser tests, all earlier integrations and both campaigns.
Each platform passed 83 full-campaign observations/27 starts and 11 focused replay
observations/3 starts. [CI 34171318234](https://github.com/ariesyous/li4chess/actions/runs/34171318234)
passed on exact head `f9c5492`; original CI merge tree and bytes are retained.
Independent source/evidence reviews resolved substantive findings and verified
source maps, canonical/download/import agreement, lineage and credential redaction.
[PR #18](https://github.com/ariesyous/li4chess/pull/18) is merged as verified above.
The [next bounded handoff](m3-08-handoff.md) proposes private rematch consent and
new-game creation without authorizing that work or any hosted activation.

The first clean implementation `c29885d` passed all 17 Windows invocations,
including 695 units, 47 local browser tests and both real-runtime campaigns.
Linux CI 34170371852 failed on a test-driver socket hang-up after successful
ordinary replay exports. The reviewed correction isolates driver HTTP sockets,
keeps retries at zero, and sanitizes thrown fixture errors. Browser/server product
behavior is unchanged. The failed run and redacted log are retained separately;
corrected acceptance passed as recorded above.

Verified M3-06 merge: PR #17 merged at
`eddbcad64d340ed7b4df4fe2baa277d4db5424f0`; post-merge CI 34166793615 and Pages
34166793571 both succeeded. Historical draft/unmerged wording below and in M3-06
evidence is superseded. The clean dedicated M3-07 branch starts from fetched
origin/main. Node 24.18.0 and Corepack pnpm 10.33.0 were verified; the global
pnpm 11 wrapper is not used. Initial independent contract review requires
proof-free member reads, post-await credential checks, bounded genesis audit and
a separate read-only path that cannot invoke gameplay recovery or producer relabeling.

**M3-06 is complete within its local acceptance scope.** The
[inventory](m3-06-acceptance.md) preceded changes, and
[Windows/Linux evidence](m3-06-evidence/README.md) records 70 campaign observations,
27 runtime starts and 13 terminal histories per platform. Six ordinary-setup
completions include two injected-clock endings and one recovery game; five endings
use source-linked checkpoints, two terminal histories are opening aborts, and six
incident/credential-loss rooms remain deliberately unfinished. Normal Modern games
complete through authenticated private-room UI creation/join/seats/readiness.

Clean implementation `d44847e8f4b281fbd9e6d8576e1c08a2af8e2b3a` passed all sixteen
required Windows invocations: 678 units, 46 local-play browser tests, all existing
runtime suites and the new campaign. [CI 34151136700](https://github.com/ariesyous/li4chess/actions/runs/34151136700)
passed on that head. Exact source maps, canonical/replay comparisons, four-client
results, clock conservation, failed attempts and tool/configuration identity are
retained. Fresh independent source and evidence reviewers resolved all substantive
findings and independently verified both platforms' artifacts and histories.
[PR #17](https://github.com/ariesyous/li4chess/pull/17) is merged; its final head
`270adfc6038332f09885c480a24ce5f249da9e3c` passed CI 34152475886. The merge and
post-merge checks above supersede the historical draft handoff.

Browser fixes make unresolved takeover IDs visible and retain both takeover and
game-command intentions across failed storage writes. Same-ID recovery survives
refresh/reconnect; explicit abandonment remains deliberate. Six prepare/commit/
finalize/activation boundaries and D1 rollback recover without outage debit,
duplicate increments or rerolled actions. Missing/incompatible timing, divergent
history and stale ownership stay unavailable/quarantined. Test adapters reuse the
maintained authority; deployable bundle checks exclude fixtures/time/admin hooks.
No rules, migrations, default hosting, classic bot or archived evidence changed.

M3 remains in progress: replay retrieval/export has completed M3-07 acceptance;
rematches have completed local acceptance; hosted TLS/origin/cookies, latency/load,
eviction/hibernation, restore and rollout/rollback need separate authorization.
The [next bounded handoff](m3-07-handoff.md) proposes completed-game replay export
first and separates rematches and hosted gates. No launch clock or public policy
is selected. Hosted activation and M4 were not started.

Verified M3-05 baseline: PR #16 merged at
`e8d5494898bcd7b88491aa3ea2ccc19e01d13816`; final head
`c0a418a1388472f34d301d3d10ca97443993d574` passed CI 34136255021.
Merge CI 34147880230 and Pages 34147880224 passed, verified before M3-06 behavior
changes. The dedicated branch started from fetched origin/main without replacing
existing work. Historical draft language is superseded by this verified merge.

**M3-05 is complete within its acceptance scope.** The authenticated private-room
service, strict public wire format and browser reconnect/resync flow are implemented
against maintained GameRoom. See the [pre-change plan](m3-05-acceptance.md),
[wire contract](multiplayer-v1.md), [evidence](m3-05-evidence/README.md), and concrete
[M3-06 handoff](m3-06-handoff.md). [PR #16](https://github.com/ariesyous/li4chess/pull/16) is merged; verified final
head and merge checks are recorded above. The following M3-05 implementation
and validation history remains historical evidence. M3 remains incomplete.
Verified M3-04 baseline: PR #15 merged at
`1d12d4ba81330d65134b6b7d3afd2c76809fbc91`. Final PR-head CI 34087298251,
post-merge Pages 34126884525 and post-merge CI 34126885407 all succeeded;
the last was verified before M3-05 behavior changes. Branch
`codex/m3-05-multiplayer-protocol` was created from fetched origin/main, preserving
unrelated work. Acceptance plan `630bc6f` preceded implementation.

Guest credentials are server-issued, digest-stored, absolutely expiring and
revocable, with session rotation. Private invitation membership and atomic seats
freeze four immutable grants. Public bodies cannot supply identity/control facts.
Cookie + exact origin + bounded first-frame tab proof protects transport. Strict
snapshots, receipts, controls and errors preserve canonical IDs, admission facts,
clock suspension and producer lineage. Observer tabs, explicit takeover, copied-tab
locks, reconnect epochs and deliberate old-identity cleanup preserve browser intent.

Independent substantive and final reviewers resolved expiry ordering, late socket
cleanup, ambiguous post-commit fences, suspension delivery, artifact mode isolation,
peer notification failures and browser identity/takeover/lobby response races.
Clean implementation `c0d8457` passed all 15 required local command invocations:
671 units, 46 browser tests, 14 architecture groups, nine persistence groups,
22 room groups/25 starts, default Workers build/dry-runs/runtime/lifecycle, and
14 authenticated multiplayer groups. Source fingerprint
`sha256:8397459b17078c188db89248f0afe9fcb09d4f7261396c9e5c070b22a88ff0b8`
and exact 448-file Git source map were independently verified.

CI 34133514555 exposed a retained mixed-game test's unsafe single-pawn corridor:
a legal CPU response could immobilize walking Kings. Test-only correction `45bbcff`
and reviewed `9efe602` preserve all exact ending assertions, prepare actual legal
King mobility and verify preconditions. No rules/gameplay change or test retries.
Standalone live revocation coverage was also strengthened. Fresh reviewed lint,
671 units, build, 46 browser tests and all 14 multiplayer groups passed on Windows;
all required suites then passed Linux CI. The independently reconstructed reviewed
494-file fingerprint is `sha256:b295d0047cfae663e0fe9a5c00c48b1a265fcebfabce970b12b0db1ffc84b1b1`.
Failed exploratory/CI evidence and the causal counterexample are retained separately.

Only explicit local configuration enables multiplayer. Default Pages and Worker
deployment are unchanged. No account, resource, live secret, deployment, paid plan
or launch time control was selected. Hosted TLS/cookie/lifecycle, load, rollout and
coordinated restore remain separate gates. M3 remains incomplete.

## M3-04 completed baseline

M3-04 authority/timing/persistence evidence remains in
[m3-04-evidence](m3-04-evidence/README.md). Its maintained SQLite room serializes
prepare, exact D1 commit, finalize, activation and publication with immutable
terminal results, persisted clocks/disconnect banks and seeded walking turns.
M3-05 preserves M1 rules, state-v2/replay-v2, command-v1/v2, source lineage and
released migrations. Historical measurements remain labeled with their own revision.

## M3-03 completed baseline

**M3-03 is complete**, scoped to the [acceptance contract](m3-03-acceptance.md),
with [reviewed evidence](m3-03-evidence/README.md) and a concrete
[M3-04 GameRoom handoff](m3-03-handoff.md). Dedicated branch
`codex/m3-03-d1-persistence` began at fetched clean `origin/main`
`6530c64aa9be910cff9c63e8d737ea6fc4b9d4ef`. PR #12/#13 merges and post-merge
CI 34079300521 / Pages 34079300482 were verified before work. The acceptance
contract was committed as `1511319`; maintained persistence as `5018521`; the
reviewed stable-request lookup and clean-CI setup fix as `098aaad`.

Final implementation `098aaadbc1348eee4a340dcf9468e2526748e242` passed
[CI 34081508076](https://github.com/ariesyous/li4chess/actions/runs/34081508076).
The clean Windows acceptance run used Node 24.18.0 / Corepack pnpm 10.33.0 and
source fingerprint `sha256:fb9fa0597d1861d254895805f8027e6f2469ce4613abcb975eef9d48030f3229`.
All 342 source files are retained and independently verified. Fresh checks passed:
frozen install, lint, 608 units, build, eight maintained D1 groups/four runtime
starts, 46 browser tests, 14 preserved architecture groups, Workers build, both
environment dry-runs and four Worker HTTP/browser tests plus lifecycle checks.
Linux CI ran the same suite. The initial CI failure was missing parent evidence
directory creation, fixed without relaxing assertions or adding retries.

`packages/persistence` owns normalized migrations, aborting SQL owner/head fences,
stable pre-admission receipt lookup, exact prepared reconciliation, ordered events,
immutable terminal results, two retained checkpoints and bounded recovery/audit.
Producer/source lineage and M1 rules/state-v2/replay-v2 are preserved. The measured
256-command/293-event history is unfinished/censored, not strength or capacity
proof. Fresh independent design, substantive, final-code and final-evidence reviews
resolved all substantive findings, including complete successor validation and
consistent producer/record-policy checks. Hosted failover, Time Travel, coordinated
D1/DO restore, quotas, regional latency and deployment behavior remain unproved.

[Draft PR #14](https://github.com/ariesyous/li4chess/pull/14) targets main. Final
documentation/evidence-revision CI is checked again before closeout and linked
from its PR description. No merge, main push, hosted connection, provisioning,
secret, deployment or paid plan was performed. Application Worker and Pages
configuration, frozen classic and archived evidence remain intact.

The M3-03 handoff is now implemented by the completed M3-04 slice above.

## Previous completed slice

**M3-02 is complete**, scoped to the [Workers acceptance plan](m3-02-acceptance.md).
Implementation `5508cdb18a1d9166177d5ef4f2ed736a9a9870c9` and final evidence
`4859395` passed CI. The maintainer later authorized merges: PR #12 merged at
`145001ae579a53bd3dc08a1a9ee3d070add92339`; PR #13 merged at
`6530c64aa9be910cff9c63e8d737ea6fc4b9d4ef`, verified with post-merge CI and Pages
above. [Accepted evidence](m3-02-evidence/README.md) retains the clean 302-file
source snapshot, both output builds, HTTP/browser tests, environment dry runs,
and reviewed lifecycle/CPU/layout fixes. The [operations handoff](m3-02-operations.md)
still defines separately authorized account/hosting/build/deployment gates.
Application Worker root-path assets and Pages deployment remain unchanged.
**M3-01 is complete**, scoped to isolated Cloudflare prototypes and the
[architecture ADR](m3-01-adr.md), [acceptance plan](m3-01-acceptance.md) and
[official-source research](m3-01-platform-research.md). [Acceptance evidence](m3-01-evidence/README.md), independent review,
fresh local checks and [implementation CI](https://github.com/ariesyous/li4chess/actions/runs/34062822436)
passed. Implementation/evidence commit is `c23746b3b3611b322132b637c3ee76be93e4b46e`;
[PR #12](https://github.com/ariesyous/li4chess/pull/12) has since merged, as recorded above.
M3 as a whole is incomplete. M3-02 Workers foundation is complete;
the ADR contains the concrete M3-02 through M3-06 handoff and hosted gates.
Cloudflare deployment, provisioning and purchases remain unauthorized.

**M2 is complete and merged.** [PR #11](https://github.com/ariesyous/li4chess/pull/11)
merged at `d0249a3deffe0ed3e147b49b33e50ebc8b5c6f05`.
[Post-merge CI](https://github.com/ariesyous/li4chess/actions/runs/34060918247) and
[Pages deployment](https://github.com/ariesyous/li4chess/actions/runs/34060918157)
were independently verified successful at that revision on 2026-09-06.
M3-01 started on `codex/m3-01-architecture` from that fetched remote baseline.
Pre-existing Wrangler dependency/workspace edits were preserved and reused for
the authorized prototype; their original patch was saved outside the checkout.

**M1 is complete.** M1-01/M1-02/M1-03 are complete and
all D/O requirements in the accepted contract have executable coverage. The
implementation activates `li4chess-ffa-standard-v1` after independently
reviewed rule and replay implementations. Preserve its accepted contract.

M2 began from clean fetched `origin/main`, merge `7f2593c96301853c6b3a9ebeaaaf6ea4683dc698`,
on dedicated `codex/m2-completion`. GitHub verifies [M1 PR #10](https://github.com/ariesyous/li4chess/pull/10)
merged with passing checks. Human Git identity is Aries Youssefian. Node 24.18.0
and pinned pnpm 10.33.0 via temporary Corepack shims are verified. Current M3-04 completion and M3-05 handoff are stated above.

Local hotseat/CPU play now follows standard FFA points and actions. CPU search
uses the bounded Worker path with measured resource policies. Internal server clocks
and disconnect-bank tracking are implemented in M3-04. Public multiplayer, accounts,
matchmaking and ratings remain M3/M4 work. The local UI retains simulated timeout;
the shared engine/replay also consumes server-authoritative timeout/disconnect facts.

## M2 slice 1: bounded Worker search

Implemented from `7f2593c` on 2026-09-06. `chooseBoundedCpuMove` retains the
production evaluator and exact contender semantics under one iterative node/time
budget. Browser requests validate state-v2, hash/game/request/seat identities and
move intentions. Cancellation terminates the Worker; initialization, crash,
decode, malformed and watchdog failures use a current legal fallback. Request
diagnostics separate search, startup and round-trip time and identify recovery.
Reset/import/teardown invalidate asynchronous operations. Walking/Claim Win remain
canonical M1 actions. No engine, frozen classic or archived evidence changed.

Fresh independent reviews covered search suitability and the actual Worker diff.
The laboratory terminal-scale mismatch was avoided; the diagnostics finding was
resolved. Browser tests exposed redundant cleanup termination, now idempotent.
Acceptance inputs and remaining calibration/UI/save gates:
[M2 acceptance](m2-acceptance.md). Unit/browser test sources now type-check in lint;
one existing bot test helper had its unnecessarily readonly return annotation fixed.

Validation on Windows, Node 24.18.0, pnpm 10.33.0 against `7f2593c` plus this
slice: fresh `pnpm lint --force`, `pnpm test --force` (**597 tests**: engine 471,
bot 63, protocol 36, arena 11, web 16), and `pnpm build --force` passed.
`pnpm --filter @li4chess/web test:e2e` passed **27 browser tests**, including real
busy-Worker exit/import/terminal interruption and constructor/crash/hung-Worker
recovery, without retries. Local Markdown file
links: 201 resolved; `git diff --check` passed. These are correctness/lifecycle
checks, not difficulty calibration or playing-strength measurements.

Subsequent slices below add persistence, the frame, production calibration and
complete-game evidence. M3 remains outside this goal.

## M2 slice 2: validated local save/resume

Implemented from `839aa46` on 2026-09-06. One atomic synchronous local journal
retains a state-v2 initial checkpoint, strict action intentions, producer and
source replay hash. Resume rebuilds and validates through M1 replay-v2 before
mounting the game; every accepted action autosaves, with an explicit retry control.
Setup offers Resume saved game after refresh. Unavailable/corrupt/incompatible
storage reports an error while play/setup/replay export remain usable. Human
seat difficulty is retained as well as CPU difficulty.

Fresh independent review found no blocking defect and requested added coverage
for pending terminal recovery and obsolete resume completion. Both were added,
alongside strict rejection of unknown journal action fields. The new cases
verify interrupted award import → autosave → refresh → resume → export, exact
awards/result/source lineage, and a latched old resume losing to Start game.
Real active-search refresh preserves CPU L5 and applies exactly one resumed move.

Fresh final checks on `839aa46` plus this slice, Windows/Node 24.18.0/pnpm 10.33.0:
`pnpm lint --force`, `pnpm test --force` (**602 tests**), `pnpm build --force`,
and `pnpm --filter @li4chess/web test:e2e` (**33 passed**, no retries) succeeded.
All 202 local Markdown links resolved; diff formatting and preserved paths passed.
An earlier browser run was stopped after concurrent source edits invalidated
Vite fixture routes; the final full run used stable files. Later slices below
record the frame, accessibility, calibration and complete-game evidence.

## M1 implementation history

- SETUP/CORE/EP, CASTLE and DEAD were verified at the baseline. Their full
  four-orientation coverage remains in [the fixture map](m1-03-fixtures.md).
- `4c331f2` implements eighth-rank automatic one-point Queens; `f3a0101` adds
  capture/own-army multi-check ledgers; `5361be7` adds deferred SCORE attribution,
  walking Kings and opening aborts; `11bdfae` adds points/shared ranks, immediate
  claims and survivor awards; `9a5c8c5` adds automatic draws/counters/flat awards.
  Each slice was independently reviewed, validated and pushed.
- `e0adfd5` implements explicit state-v2/result-v2/replay-v2,
  canonical SHA-256, validated actions/effects, recorded random provenance,
  resumable pending transactions, complete Modern starts and content-addressed
  checkpoints, actual producer identities, and explicit legacy rejection.
  [Format details](state-replay-v2.md) and [acceptance](m1-replay-acceptance.md).
- The app exports/imports and resumes verified games with imported CPU controls;
  a new export records its producer and source replay hash. Arena version-2
  writers and reports validate all games, metadata, environment and branching;
  walking moves are excluded from engine search metrics. Runs detect source drift.
- Two complete Modern games provide cross-feature evidence: 12 opening moves
  followed by three forfeits and survivor +60; a 16-ply legal Knight cycle ending
  in threefold repetition and four shared first places. Rotated replay fixtures
  cover promotion capture, capture/check/mate stacking and three-way mate thirds.
- [Legacy quarantine](legacy-replay-manifest.json) hashes 29 unchanged archived
  artifacts and rejects all 14 replay logs by default. Their declared baseline
  cannot prove an exact producing build, so classification remains unclassified.
  No historical result was rerun/reaggregated under the new engine. Frozen classic
  and the historical house specification remain unchanged.

## Final M1 validation

REPLAY core and consumer reviewers approved after fixes to checkpoint identity,
producer attribution, EP validation, terminal/claim consistency, causal namespaces,
walking metrics and source drift. The final Node-only bootstrap also passed
independent review. Fresh checks on `9a5c8c5` plus the final REPLAY implementation
passed on Windows, Node 24.18.0 and pinned pnpm 10.33.0 (2026-09-06):

- `pnpm lint --force` and `pnpm build --force` passed for all packages.
- `pnpm test --force`: **571 unit tests** (471 engine, 53 bot, 36 protocol, 11 arena).
- `pnpm --filter @li4chess/web test:e2e`: **21 browser tests**.
- Strict standalone TypeScript checks passed for changed/new engine, protocol,
  arena and browser tests; the JSDoc Node bootstrap is checked by package lint.
- `pnpm install --frozen-lockfile` and a direct Node bootstrap import passed.

The maintainer requested Node 24 for CI. Both validation and Pages build workflows
now select Node 24, and the documented/package runtime floor is 24. This changes
future build configuration only; no deployment was run.

[CI run 34052398852](https://github.com/ariesyous/li4chess/actions/runs/34052398852)
passed on final implementation commit `e0adfd5b79f5f16c1a8283355e946725bcb1461d`
using Ubuntu/Node 24 and pinned pnpm: install, lint, unit tests, build and browser
tests all succeeded. Local links (197 across 24 Markdown files), diff checks and
frozen-path checks also passed. This closeout changes documentation only; CI on
its pushed revision is checked again before ending the goal. No merge or deployment.

## Accepted decisions

| ID | Date | Decision and rationale |
| --- | --- | --- |
| D01 | 2026-09-06 | Scope narrowed by D12; retained aspiration: build a four-player Lichess equivalent covering play, competition, learning, and community over time. This is the maintainer's product vision. |
| D02 | 2026-09-06 | Superseded by D12. Earlier first public release targeted FFA public matchmaking and ratings. The earlier policy limited invite rooms to internal testing; that restriction no longer applies. |
| D03 | 2026-09-06 | Free access, no ads, anonymous play, and CPU opponents are initial requirements. Competitive fairness and community governance are longer-term guiding principles. |
| D04 | 2026-09-06 | Match Chess.com's standard FFA rules. Existing house rules must be audited and migrated before launch, rather than assumed compatible. |
| D05 | 2026-09-06 | Superseded by D09. The earlier hosting direction was a VPS behind Cloudflare plus PostgreSQL, with Aiven only a candidate. Preserve this row as decision history; do not implement it as the current plan. |
| D06 | 2026-09-06 | Repository licensing is AGPL v3, declared as `AGPL-3.0-only` in `package.json`. Preserve original research evidence and human Git attribution. |
| D07 | 2026-09-06 | Launch timing superseded by D12. If matchmaking is pursued, anonymous players get casual matchmaking; anonymous CPU play remains required. Accounts are required for rated play and persistent leaderboards; confirmed after the initial planning questions. |
| D08 | 2026-09-06 | The game UI/UX should take a board-first, four-player-panel reference direction similar in interaction quality to the observed Chess.com FFA client, while using original li4chess design and accessible non-colour cues. |
| D09 | 2026-09-06 | M3 will start with a Cloudflare-native architecture: React/Vite via Workers Static Assets, a TypeScript Worker API, one authoritative `GameRoom` Durable Object per active game with WebSockets, and D1 as the initial canonical SQL store. Local development uses Wrangler, Vite, and workerd on Windows; deployment targets Cloudflare's GitHub build integration. R2, Queues, Containers, PostgreSQL, or other infrastructure require demonstrated need. M3-01 must validate this direction in an architecture spike and ADR before implementation. |
| D10 | 2026-09-06 | Accept the M1-02 standard-FFA migration contract as written: the five product identifiers, replay v2 invariants, canonical state/hash policy, and provenance-based legacy classification are authoritative for M1-03. Acceptance does not claim the target ruleset is implemented; `li4chess-ffa-standard-v1` remains reserved until its fixtures and implementation pass. |
| D11 | 2026-09-06 | Clarify standard FFA SCORE attribution: active checking owners split +20 equally at scheduled mate, nonchecking escape-blockers get zero; the last actor changing legal moves from positive to zero determines self/opponent stalemate, rescue clears that cause; other-owner checking pieces never contribute to mover multi-check count or Queen tier. [Acceptance cases](m1-score-acceptance.md). |
| D12 | 2026-09-08 | Domain and hosted follow-up plans superseded by D14. Maintainer accepts minimal-time scope: launch existing local/CPU play at li4chess.org first, retain Cloudflare, then optionally host casual friend-invite games using completed local multiplayer. Matchmaking, then accounts/ratings, depend on demand and operating capacity; M5-M7 are uncommitted ideas. Supersedes D01's comprehensive commitment, D02 and D07's launch timing, and the old task sequence. Preserve rules, evidence, licensing and conditional account eligibility. Agents own routine engineering within scope; ask for maintainer involvement only when necessary for access, spending or material decisions. Domain ownership in Cloudflare is maintainer-reported; no deployment is implied. |
| D13 | 2026-09-08 | Domain hosting plan superseded by D14; UI1 retained. Add UI1 before L1: closely follow Lichess interface/board/icon style with verified licensed reuse, adapting four armies and retaining li4chess identity. Updates D08 visual direction without changing rules. Use existing GitHub Pages for L1 with Cloudflare DNS; Workers frontend migration is optional later. Asset choice and implementation remain sprint work. |
| D14 | 2026-09-08 | Maintainer accepts a polished local/CPU GitHub Pages checkpoint at the existing /li4chess/ site. Retain UI1, then bound L1 to full local-play review, concrete defect fixes, required checks, actual Pages verification, a release tag, known limitations and update/rollback instructions. Cloudflare, li4chess.org launch and hosted multiplayer are shelved with no automatic next phase; preserve local multiplayer and evidence. Further bot research is outside this release unless needed for a serious defect. Afterwards focus on bugs and occasional feedback without a feature schedule. Supersedes D12/D13's domain and hosted follow-up plans; D09 remains the preserved local M3 architecture, not active deployment work. |

The roadmap's UI1 then L1 sequence under D14 is current. Completed milestones and historical
engineering contracts retain their evidence; deferred features are not commitments.

## Next actionable tasks

1. **Search discovery:** Search Console and Bing Webmaster Tools are registered.
   The candidates in the [search growth backlog](growth-backlog.md) are picked by the
   maintainer. No indexing or ranking guarantee is made.
2. **After L1: maintenance checkpoint.** Focus on bugs and occasional feedback;
   no promised feature schedule. Additional hosting work and hosted multiplayer
   remain shelved. The [preserved hosted handoff](m3-hosted-handoff.md) needs a new
   scope decision. Matchmaking/ratings and other ideas have no active task queue.

Do not change game rules while merely collecting comparison evidence. Preserve
the accepted M1 contract and its coverage. Do not treat the old recommendation's
throughput figures or strongest configured bot level as measurements of the new ruleset.

## Open decisions and verification needs

| ID | Question | Working proposal / next step | Needed by |
| --- | --- | --- | --- |
| Q2 | Which launch time controls? | Rule-level disconnect/abort facts are settled and implemented locally; authoritative clocks are implemented locally; select a small hosted friend-invite policy when M3 resumes. | Deferred hosted M3 |
| Q3 | Must rating calculations exactly match Chess.com's? | Rules compatibility is accepted. Use its rating overview as a reference; document ties, parameters, and corrections before choosing an implementation. | Deferred M4, only if pursued |
| Q4 | Which Cloudflare plan, data location, budget ceiling, and load target meet the release needs? | Shelved under D14; revisit only if hosted M3 is explicitly resumed. No Cloudflare choice blocks the existing Pages checkpoint. | Shelved hosted M3 |
| Q5 | How should mixed online human/CPU games work? | Local anonymous CPU play is required. Shared online CPUs are optional; propose explicit opt-in, labels, server ownership, and exclusion from human rating pools. | Before adding online CPU seats |

Q1 (anonymous rating eligibility) is resolved by D07. Q6 (remaining rule
evidence), Q7 (authoritative-randomness replay fields), and the M1-02 contract
gate are resolved by D10. M3 must supply server authority for those replay fields.
No unresolved question blocks M1 completion. Only ask for decisions when the
current work depends on them; do not reopen already accepted requirements.

## Historical evidence and validation

- Baseline validation earlier in this conversation on 2026-09-06: `pnpm lint`,
  all **91 unit tests**, `pnpm build`, and **2 Playwright tests** passed against
  code revision `5c089934d736bd19199875637a864e4bd395055b`. These are earlier runs,
  not fresh validation of future edits or proof of rules compatibility.
- Environment for that baseline: Windows, Node 24.18.0; host pnpm wrapper reported
  11.19.0 although the repository pins 10.33.0. esbuild initially hit sandbox
  filesystem restrictions; tests/build/browser tests succeeded outside that
  restriction. Record environment differences in future results.
- Planning validation on 2026-09-06: local Markdown links resolved across README,
  AGENTS, ROADMAP, this state file, and the rules specification; `git diff --check`
  passed. Documentation only; unit/browser tests and benchmarks were not rerun.
- M1-01 audit validation on 2026-09-06: retrieved and reviewed the current
  official [Chess.com 4PC help](https://support.chess.com/en/articles/8614233-4-player-chess-4pc)
  article (published 2025-10-10) and the official 2026 4PC event rulebook;
  inspected the engine, local UI, protocol, bot, arena, and their cited tests.
  The audit intentionally records documentation gaps as unresolved rather than
  treating Teams, Solo, custom variants, or historic community posts as FFA
  authority. Fresh local Markdown-link and diff-format checks are required at
  the end of this documentation change; unit/browser tests are not required for
  documentation-only edits.
- M1-02 planning validation on 2026-09-06: inspected the current engine state,
  protocol serialization, arena record/replay path, and bot/arena consumers.
  The new [ruleset/replay proposal](ruleset-versioning.md) preserves legacy
  artifacts by provenance or quarantine and requires deterministic random-action
  events. It is a design document only; no engine/protocol/arena code or historic
  result changed. Validate its local links and formatting before committing.
- M1-02 live-configuration observation on 2026-09-06: inspected the signed-in,
  read-only Chess.com FFA / Modern analysis editor without creating a game or
  challenge. Its generated header included `DeadKingWalking EnPassant
  PromoteTo=D`; the visible defaults also showed a 14×14 four-army board,
  eighth-rank 1-point-queen promotion, +20 mate, points to the stalemated
  player, and disabled No En Passant/Capture the King rules. These are observed
  configuration facts, recorded in [the compatibility audit](rules-compatibility.md)
  and [versioning contract](ruleset-versioning.md); the behavior-specific replay
  fixtures remain M1-03 implementation work.
- M1-02 live standard-game observation on 2026-09-06: reviewed the completed
  linked [1 | 7 FFA / Modern replay](https://www.chess.com/variants/4-player-chess/game/108222020)
  read-only. It observed `O-O-O`/`O-O` castling, `=Q` promotion notation,
  timeout `T Ki1` with a grey dead army and live king, resignation `R` events,
  and terminal `Yellow +60` after the timeout and two resignations. The replay
  does not settle special-move rights, dead-piece geometry, random selection,
  promotion value, award predicate, or placements/ties. These facts are linked
  into the audit and versioning proposal; no game, engine, bot, protocol, or
  historical artifact was modified.
- M1-02 contract refinement on 2026-09-06: retained the M1-01 audit as the
  evidence baseline and made the target's proposed identifiers explicit:
  `li4chess-house-ffa-v1`, reserved `li4chess-ffa-standard-v1`,
  `li4chess-replay-v2`/numeric schema 2, `li4chess-state-v2`, and
  `legacy-arena-v1`. The contract now requires canonical event hashes, state
  inputs, score awards, terminal/abort facts, and recorded walking-king actions;
  it quarantines legacy records without provenance. Each unresolved
  release-affecting rule has a D/O/V/M evidence status and a standard-FFA
  verification procedure. This is documentation only and does not complete M1
  or M1-02.
- M1-02 refinement validation on 2026-09-06: rechecked the current official
  [Chess.com 4PC help](https://support.chess.com/en/articles/8614233-4-player-chess-4pc)
  against the D rows; all release-affecting gaps remain V rather than inferred.
  Local file and heading links resolved across the 16 repository Markdown files,
  and `git diff --check` passed, including a no-index check for the untracked
  migration contract. Documentation only; no code, bot behavior, UI, or
  historical experiment artifact changed.
- M1-02 castling update on 2026-09-06: the maintainer reported live standard
  FFA castling uses ordinary two-player king/rook destinations, rights loss,
  and check/path restrictions; a dead piece still blocks a required-clear
  castle path. This is recorded as maintainer-provided O evidence, not as an
  official-source claim. The later clarification closes dead-piece attacks;
  only unreported special-right semantics remain V. The terminal-point conflict
  has since been reconciled; no implementation changed.
- M1-02 terms-source update on 2026-09-06: reviewed Chess.com's current
  [4 Player Chess terms article](https://www.chess.com/terms/4-player-chess).
  Its standard-FFA section documents Red-first clockwise play on 160 squares,
  automatic Queen promotion worth one point when captured, ordinary
  checkmate/stalemate making an army inactive, random walking kings after
  resign/timeout, named stalemate/draw awards, and the two-player 21-point
  victory claim. The maintainer also clarified that dead pieces do not attack.
  The audit and contract now distinguish these D/O facts from still-open event
  timing, counter, tie, final-award, en-passant, and special-right V cases.
- M1-02 maintainer-rule update on 2026-09-06: recorded per-player en-passant
  opportunity/expiry; deferred mate/stalemate and active-king non-capture;
  regular-turn uniform server-PRNG walking kings; direct-only, stacking
  multi-check awards; automatic draw triggers and resets; shared placements;
  and dead-piece zero-value/attack/en-passant/castling behavior. It initially
  exposed a terminal-award conflict pending clarification.
- M1-02 terminal-scoring clarification on 2026-09-06: named draws award a flat,
  non-stacking +10 to every active player; the two-player 21-point claim gives
  only the trailing player +20 while the leader gets +0; Standard Modern sole
  survivors get +20 per live walking king, with +40 legacy/custom only. Queen
  multi-check is +1/+5 and non-Queen is +5/+20. This resolves the recorded
  conflict; executable evidence fixtures remain M1-03 work, not target-score
  guessing.
- M1-02 complete rule-answer update on 2026-09-06: maintainer-provided standard
  FFA behavior resolved canonical setup/orientation, normal self-check/pin/king
  legality, en-passant pin legality, passive dead-piece semantics, pawn-Queen
  classification/no spare king, Queen-priority mixed checks, full draw identity
  and thresholds/material predicates, immediate Claim Win, and cumulative
  disconnect-bank behavior. The contract classifies every release-affecting game
  rule D/O; the maintainer subsequently accepted its product-owned identifiers
  and replay/legacy policy in D10.
- Documentation validation on 2026-09-06: local Markdown links in the audit,
  versioning proposal, project state, and roadmap resolve; `git diff --check`
  also passed (including the untracked proposal). The official help and event
  rulebook links opened successfully. The linked game replay was inspected in
  the signed-in client; do not treat its availability as a public-API contract.
- M1-02 acceptance and closeout on 2026-09-06: the maintainer explicitly
  accepted the migration contract as written. D10 records acceptance of the five
  identifiers, replay v2 invariants, canonical state/hash policy, and
  provenance-based legacy policy. M1-02 is complete; M1-03 starts with executable
  setup, core-legality, and en-passant fixtures before behavior changes.
  `li4chess-ffa-standard-v1` remains reserved until implementation and validation.
  Local links in all 12 Markdown files containing links resolved, and
  `git diff --check` passed. Documentation only; code tests were not rerun.
- UI/UX reference observation on 2026-09-06: inspected the completed FFA game
  screen on a narrow client viewport and documented the observed board-first
  hierarchy, four edge player panels, compact context header, terminal result,
  and replay/chat controls in [ui-ux-reference.md](ui-ux-reference.md). This
  is a product direction (D08), not a visual copy, rules claim, or implemented
  UI change.
- M3 architecture planning update on 2026-09-06: replaced the superseded
  VPS/PostgreSQL direction with accepted decision D09 and an explicit M3-01 through
  M3-06 work breakdown. The intended initial stack is Workers Static Assets,
  Workers, a per-game authoritative Durable Object with WebSockets, and D1;
  optional Cloudflare services and database migration require evidence. This is a
  documentation-only decision record: no runtime code, account, paid plan,
  infrastructure, or deployment changed. Local links across all 12 Markdown files
  containing links resolved, and `git diff --check` passed.
- Historical production/research measurements remain in
  [engine/reconciliation.md](engine/reconciliation.md) and linked artifacts.

## Session handoff procedure

1. Read this file, the roadmap, repository instructions, and `git status`; verify
   that the stated baseline and outstanding changes still apply.
2. Identify the active task and its exit criteria. Mark work in progress only
   when it starts; do not interpret the entire roadmap as authorization to
   implement all milestones, provision services, or launch the site.
3. After meaningful work, update the current focus, next tasks, decisions,
   blockers, and actual checks with the date and relevant code revision or
   dirty-tree context. Link files, commits, or PRs when available.
4. Update milestone status only with evidence for its exit criteria. Keep
   README's implemented features distinct from roadmap targets.
5. Remove stale handoff notes as they are resolved. Keep a concise decision
   ledger; move substantial designs to dedicated docs and link them here.

## M2 slice 3: responsive frame and accessibility

Implemented from `a61031b`: original board-first frame, directional player cards,
seat resource labels, contextual rules help, bounded scrollable histories, explicit
results, native confirmation for consequential controls, and keyboard board
navigation using shared transforms. Reset preserves the currently loaded seats.
Text/initials/status and shape supplement hue; focus is visible and reduced motion
is respected. [Actual captures and manual observations](m2-evidence/ui-inspection.md)
cover 360/768/1280 widths, touch emulation, long histories and terminal layout.
Independent review found missing score/non-current-check/elimination announcements;
a concise action summary and active/walking King regression cases resolve them.
No screen-reader or physical-device test is claimed. Fresh final validation on Windows/Node 24.18.0/pnpm 10.33.0 passed:
`pnpm lint --force`, `pnpm test --force` (602 unit tests),
`pnpm build --force`, and all 43 Playwright tests without retries.
Changed tests type-check in lint; 211 local Markdown links and diff checks pass.
No engine, frozen classic or archived research paths changed.
Calibration and complete-game proof are now recorded in slice 4 below.


## M2 slice 4: measured budgets and complete-game evidence

[Evidence report](m2-evidence/README.md) records 214 legal production searches,
360 active-search input frames across four positions and three viewports, and
the unchanged five resource policies. Every declared timing gate passed; no
recovery/fallback/watchdog event occurred. Exact code/tree/asset/environment
provenance, inputs and raw observations are retained. Complete Modern hotseat
(16 plies), mixed (13 ordinary +2 walking moves), and uninterrupted four-CPU
(465 plies) games reached terminal results, replay-validated and resumed exactly.
Actual result captures were inspected. These are correctness and responsiveness
checks, not playing-strength evidence. Physical phones/screen readers were not tested.

Independent review verified Worker/replay correspondence and the CI test fix.
The first calibration fixture was rejected before measurement, then corrected
to a valid elimination timestamp. The full frozen source snapshot was preserved
before fixing its subtree-scoped collector. No runtime/rules change was needed.

CI on frame commit `386ca59` failed the existing REPLAY-10 test at its five-second
timeout ([run 34057195819](https://github.com/ariesyous/li4chess/actions/runs/34057195819)).
The test now batch-records the same canonical complete game, preserving every
assertion and adding full final-state equality after independent replay validation.
This removes quadratic repeated prefix reads without extending the timeout.
All 36 protocol tests passed; protocol test files now type-check in package lint.
Independent review recomputed all 28 calibration groups and verified request/state
identities, legal results, resource caps, full-game replay and source snapshots.
An additional reviewed browser case injects failure during confirmed production
search and verifies one legal recovery move with no late response.

Fresh final checks on `386ca59` plus this slice, Windows/Node 24.18.0/pnpm 10.33.0,
passed: `pnpm lint --force`, `pnpm test --force` (**602 unit tests**),
`pnpm build --force`, and `pnpm --filter @li4chess/web test:e2e`
(**46 browser tests**, no retries). All 234 local Markdown links and diff checks
passed. The built Worker hash still matches the measured production asset.
All substantive independent review findings are resolved, including a final
cross-check against the full goal and roadmap. Slice 4 is committed as `e02a0ad`.
[CI run 34058335008](https://github.com/ariesyous/li4chess/actions/runs/34058335008)
passed on `e02a0adf6c95e812912eb8dbebdf5d38e0261198`: frozen install, lint, unit
tests, build and browser tests on Ubuntu/Node 24/pnpm 10.33.0. Every M2 exit
criterion has evidence; M2 is complete. This final closeout changes documentation
only, with links/diff checks and pushed-revision CI verified again before ending
the goal. This was the M2 closeout state; PR #11 has since merged, and its successful
post-merge CI/deployment are verified in the current focus above.

## M3-01 validation and handoff

Retain D09's Worker/Static Assets, per-game SQLite Durable Object and canonical
D1 topology under the [ADR](m3-01-adr.md). Durable prepare records exact intent;
D1 commit precedes acknowledgement/gameplay broadcast, with predecessor/prefix
checks and stable receipts. Explicit resyncRequired handles ambiguous responses
without waiting for local TCP close. There is no cross-store atomic transaction.

Independent reviewers verified consistency, authorization, source/artifact hashes
and all 34 distinct recorded replays. The accepted local run passed 14 groups
across 8 runtime starts, including complete repetition and walking/survivor games,
real D1 failure, concurrent arrivals, boundary restarts and exact recovery. The
272-file source snapshot records base d0249a3 and dirty fingerprint
`sha256:f2df1ffc9634697115e700338d9ee6436650d8a77ffb380ef20049527ea9b1f3`.
Unsuccessful attempts remain explicitly labelled; stream handling and close
notification fixes were validated without weakening canonical-state assertions.

Fresh Windows/Node 24.18.0/pnpm 10.33.0 checks passed: frozen install, lint,
606 unit tests, build and all 46 browser tests without retries; the final runtime
source and changed tests additionally passed the complete integration and lint.
All 260 local Markdown file links resolved before closeout and diff checks passed.
The shipped engine/protocol/web/bot, frozen classic, archived experiments and
Pages deployment workflow have no changes. Historical archive byte-preservation
attributes remain alongside the new M3 evidence attribute.

[CI run 34062822436](https://github.com/ariesyous/li4chess/actions/runs/34062822436)
passed every step on PR head `c23746b3b3611b322132b637c3ee76be93e4b46e`.
Its clean PR merge checkout was `76ed445c0c70d1e60811647edd6a395bb21c298d`;
the uploaded runtime artifact was inspected: all 14 groups and 8 starts passed
on Linux/Node 24.20.0, pnpm 10.33.0, Wrangler 4.129.0 and workerd 1.20260903.1.
The documentation-only closeout is checked again through the draft PR's checks.

M3-02 should establish the actual Worker/Static Assets foundation and local
workflow without promoting fixture credentials/fault hooks. M3-03 owns normalized
D1 migrations; M3-04 owns clocks/alarms/room authority; M3-05 owns multiplayer
protocol and guest/reconnect UX; M3-06 proves four-browser complete/recoverable
games. Hosted latency, hibernation, failover, restoration, rollback and costs
require separately authorized staging. Launch time controls, operating plan,
region, load target and budget remain open; none blocks this local architecture
conclusion. That M3-01 task ended with M3 incomplete and PR #12 a draft; no merge,
publication, provisioning, purchase or M3-02 implementation occurred in that task.
The subsequent M3-02 completion and current handoff are recorded above.
