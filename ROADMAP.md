# li4chess roadmap

Last reviewed: 2026-12-19. This is a capability roadmap, not a dated delivery
promise. Milestone order and implementation choices are the working plan; the
product decisions below were confirmed by the maintainer.

## Vision and product decisions

Build an enjoyable, free, ad-free, open-source four-player chess game that is
practical to maintain with minimal ongoing maintainer time. A popular community
remains an aspiration, not a release requirement. The maintainer accepted this
smaller direction on 2026-09-08; it supersedes the earlier launch scope.

- **Release checkpoint on GitHub Pages:** polish and validate anonymous local/CPU
  play at the existing /li4chess/ project site, then tag a release. Human players
  share one device; the browser runs CPU opponents.
- **UI sprint before launch:** bring the interface, board and icons close to
  Lichess's visual style, reusing suitably licensed assets and adapting them to
  four players. See [UI1](docs/ui-sprint-lichess.md). Retain li4chess branding.
- **After the checkpoint:** bug fixes and occasional feedback, with no promised
  feature schedule. Cloudflare, the li4chess.org launch and hosted friend-invite
  multiplayer are shelved. Preserve implemented local private rooms, guests,
  clocks, reconnects, replays and rematches; resumption needs a new scope decision.
- **Only with demand and capacity:** public matchmaking, then accounts and
  ratings. Broader community and learning features are uncommitted ideas.
- **Rules target:** match Chess.com's standard FFA rules. M1 implements the
  accepted contract; the former house rules remain versioned history.
- **Access:** free access, no ads, anonymous local play and CPU opponents.
  If rated play and persistent leaderboards are pursued later, they require accounts.
- **Keep:** competitive fairness, accessibility and AGPL-3.0-only licensing.
- **Constraints:** no target date; lean operating costs; keep the system simple.
  Keep GitHub Pages and the existing /li4chess/ asset base. Domain/DNS changes,
  Workers hosting and service provisioning are outside this release. Preserve
  the local Cloudflare implementation and architecture as deferred work.
  Further bot research is outside the checkpoint unless a serious defect needs
  fixing; "best possible" means a bounded polished release, not open-ended tuning.
- **Working relationship:** agents handle routine engineering decisions,
  validation and concise documentation within the authorized scope. Maintainer
  involvement focuses on occasional playtesting, necessary account access,
  spending and meaningful product decisions. No comprehensive planning assignment
  or community-operations commitment is expected of the maintainer.

Teams/2v2 and other variants remain ideas. The local/CPU Pages release is a
standalone outcome; no automatic progression to hosted play is planned.

## Current baseline

**Following play (2026-12-24, not yet released).** Each opponent's latest move
stays marked in that player's color, solo players see the board from their own
side, and move history follows the newest entry. The CPU engine downloads once
per page load, so slow connections no longer delay every computer turn.
[Changes and validation](docs/project-state.md#current-focus)

**Premoves (2026-12-19, released).** Solo players and friend-room participants can
queue one move while waiting. The browser checks it against the position
when their turn arrives. Local shared-device games keep turn-by-turn input.
[Controls](README.md#controls-and-saves) · [Validation](docs/project-state.md#current-focus)

**CPU play (2026-12-17, released).** Local games and friend rooms offer
Easy, Medium, Hard, Extra Hard and Grandmaster. Quick start stays on Medium.
From Medium up, the CPU checks for immediate piece losses and tries to
minimize the cost when a loss is unavoidable. Saved games and replays
retain all ten original levels.
[Release verification and comparison](docs/project-state.md#current-focus)

**Piece dragging (2026-12-12, released).** Players can drag a piece to
a legal square or select the piece and destination separately. Both gestures
work alongside keyboard controls in local games and friend rooms.
[PR #46](https://github.com/ariesyous/li4chess/pull/46) · [Release verification](docs/project-state.md#current-focus)

**Private peer-to-peer rooms (2026-12-06, released).** Two to four friends can
play on li4chess.org with host-run CPUs and a choice of timed or untimed play.
Friend rooms now share the solo game's board controls and can use a capped free
TURN relay. Both timed and untimed rooms passed on the public site with every
connection restricted to TLS on port 443. A game between physical Wi-Fi and
cellular devices remains a follow-up playtest.
Guests verify pushed moves, count clocks down locally between host corrections
and use one-byte heartbeats during quiet periods.
The deferred Worker/D1 service has its own deployment decision.
[Friend rooms](docs/friend-rooms.md) · [Bandwidth measurements](docs/project-state.md#current-focus)

The 2026-11-10 desktop sizing and captured-piece follow-up shipped through
[PR #39](https://github.com/ariesyous/li4chess/pull/39) at release `33f3762` after
the maintainer's local playtest and deployment approval. Desktop boards use the
available window space, player cards occupy the unused corners, and Zen shares
one row for turn status and its exit control. Each card shows the player's
captures with original colors, duplicate counts and an accessible full list;
existing saves and replays need no migration. These maintenance changes add no
milestone; validation and publication evidence are in
[project state](docs/project-state.md).

The 2026-11-09 favicon follow-up shipped at release `7393145`. All five public
pages share an original four-color king mark with SVG, PNG, multi-size ICO and
Apple touch assets. Local checks, Linux CI, Pages publication and live icon/game
verification are recorded in [project state](docs/project-state.md). This bounded
site maintenance adds no milestone.

The 2026-11-09 board-stability follow-up shipped through
[PR #37](https://github.com/ariesyous/li4chess/pull/37) at release `9359757`.
Touch sizing is explicit in Board display; scrolling, zoom, game updates and
scrollbar transitions keep layout size steady. Reproduction, CI and live Chromium
and WebKit checks are recorded in [project state](docs/project-state.md).
This bounded maintenance work adds no milestone.

The 2026-11-08 dynamic board-height cap shipped through
[PR #35](https://github.com/ariesyous/li4chess/pull/35) at release `dac9088`,
following the slider repair. Custom sizes now use the available window height
as well as width, with larger saved choices retained for roomier windows. CI,
publication and live checks are recorded in [project state](docs/project-state.md).
This bounded local/CPU maintenance follow-up adds no milestone.

The 2026-11-08 Board size slider oscillation follow-up shipped through
[PR #33](https://github.com/ariesyous/li4chess/pull/33) at release `bd92c06`.
Controls keep a fixed horizontal position while Board display is open, so
native dragging remains smooth across the available width. CI and live checks
are recorded in [project state](docs/project-state.md). This is maintenance of
the local/CPU product; milestone status and deferred hosted scope are unchanged.

The maintainer's 2026-11-08 safe-integration request merged
[PR #29](https://github.com/ariesyous/li4chess/pull/29) (move highlights),
[#30](https://github.com/ariesyous/li4chess/pull/30) (guides and project pages),
and [#31](https://github.com/ariesyous/li4chess/pull/31) (tablet resizing).
Their combined file tree passed local and Linux CI validation; the existing
Pages workflow published release `02435b0`, verified at li4chess.org. Validation,
the CI runner compatibility fix, post-merge CI and live evidence are recorded in
[project state](docs/project-state.md). Milestone status and deferred hosted
scope are unchanged.

The maintainer selected two evergreen beginner guides and clearer project/trust
information on 2026-11-08: static rules and strategy pages, About, privacy,
feedback links and navigation. After local implementation, the maintainer
requested a PR and then safe merging of all open PRs, including this work and
the highlight/resize fixes. This bounded local/CPU maintenance work adds no
milestone or ongoing publishing schedule. The existing Pages workflow publishes
main; analytics configuration, new gameplay tracking, outreach and hosted work
remain outside the request. Implementation and validation are tracked in
[project state](docs/project-state.md).

The maintainer requested a bottom-right resize grip on 2026-11-08 after observing
tablet clipping. This maintenance follow-up builds on the released board-size
controls: mouse/touch and keyboard dragging, phone resizing and height-aware
automatic fitting. Existing custom sizes and Zen mode are retained; no new
milestone is added. Implementation and validation are tracked in project state.

The maintainer asked for usability improvements on 2026-10-30, starting with a
resizable board and an optional zen mode. Both are browser-local display choices
on the local game screen, with no rules, CPU, save/replay, hosting or multiplayer
change and no new milestone. They were merged through
[PR #27](https://github.com/ariesyous/li4chess/pull/27) and published to
li4chess.org by the existing Pages workflow on 2026-10-31; decisions, CI and live
verification are in [project state](docs/project-state.md).

The maintainer requested CPU levels through 10 on 2026-10-24, allowing up to ten
seconds of thinking per turn. This bounded resource-tier extension retains
levels 1–5, the advisory hybrid and canonical game authority. It adds no engine
research campaign or hosted milestone; validation is tracked in project state.
The extension was published to li4chess.org through
[PR #26](https://github.com/ariesyous/li4chess/pull/26); the Pages deployment and
live level-10 turn/resume verification are recorded in project state.

The maintainer selected a bounded local/CPU usability follow-up on 2026-10-23:
quick start, clearer solo guidance, simpler controls and same-settings rematches.
Implementation and validation are tracked in [project state](docs/project-state.md).
This is maintenance of the released product, with no new hosted milestone.
CPU pacing, move-by-move review and mobile zoom remain future ideas; visitor
analytics access was declined for this review.
The maintainer also requested a bounded search-discovery follow-up on the same
date: robots.txt, a canonical homepage sitemap, clearer metadata and useful
homepage information readable before JavaScript. This adds no services or
ongoing content schedule; implementation and validation remain in project state.
Both follow-ups were published to li4chess.org through
[PR #25](https://github.com/ariesyous/li4chess/pull/25) on 2026-10-23;
the release revision, CI, Pages and live checks are recorded in project state.

The explicitly requested 2026-09-09
[Tetrarch v8 integration spike](docs/engine/tetrarch-v8-report.md) is separate
from the completed release checkpoint. Its decision is **NO-GO for unmodified
v8**: WASM/NNUE work, but search legality, scoring and terminal utility conflict
with the canonical rules. The research package remains isolated; no production
switch or automatic follow-on engine research is authorized by this result.
The maintainer subsequently accepted a [bounded hybrid experiment](docs/engine/tetrarch-hybrid-plan.md):
Tetrarch advises, li4chess validates/adjudicates, and the existing bot handles
unsupported roots or adviser failures. The [completed arena comparison](docs/engine/tetrarch-hybrid-report.md)
replayed all 20 games; Tetrarch supplied 980/985 hybrid moves, with five native EP
fallbacks. Its nine first places in 14 completed mixed games are limited evidence
at the declared budgets; two mixed games were capped. This does not authorize a
browser switch or an automatic follow-on campaign by itself. The maintainer then
explicitly selected the [browser hybrid as default](docs/engine/tetrarch-browser-default.md).
PR #24 implemented that choice with canonical authority, native recovery,
verified runtime assets and bounded difficulty tiers. It merged as `836a750` and
[deployed successfully](https://github.com/ariesyous/li4chess/actions/runs/34427239734)
on 2026-09-09 local; a live browser verified a real Tetrarch CPU turn at li4chess.org.

The 2026-09-09 deployment repair accommodates the existing li4chess.org custom
domain on GitHub Pages. Its build base follows actual Pages settings; the older
project URL redirects there. This corrects the historical domain assumptions
below without activating Cloudflare hosting or multiplayer.

The repository has local hotseat and CPU games, a pure TypeScript rules engine,
a React board, production bot search, a separate research laboratory, and CI.
An internal authoritative GameRoom implements clocks, disconnect banks and D1
persistence through an explicit local Worker binding. Explicit local authenticated private multiplayer is implemented. Durable
player accounts, queues, ratings and hosted activation remain unimplemented.
Local replay export/import is implemented.

The protocol package validates state-v2 and replay-v2, including canonical hashes
and producer provenance. The strict private multiplayer protocol is implemented; M3-06 has local Windows/Linux complete-game and recovery evidence. Browser CPU search
runs in a bounded Worker; M2 validation is complete. M1 fixtures cover the accepted FFA contract.

See [README.md](README.md) for implemented capabilities and
[project state](docs/project-state.md) for the current focus and evidence.

The bounded 2026-09-08 bot endgame follow-up is implemented and
[validated](docs/engine/endgame-evidence-20260908/README.md). It adds pawn-route
and king-escort guidance within existing CPU budgets. This does not change
milestone status or the UI1 → L1 sequence.

## Milestones

Status vocabulary: **planned**, **in progress**, **blocked**, **paused**,
**deferred**, **complete**.
Complete means the exit criteria have supporting evidence. Existing partial
capabilities do not make a milestone complete.

| ID | Milestone | Status | Depends on | Player outcome |
| --- | --- | --- | --- | --- |
| M1 | Compatible, versioned FFA rules | Complete | Existing engine | The game behaves as a Chess.com FFA player expects. |
| M2 | Responsive local and CPU play | Complete | M1 for final validation | Anyone can play an enjoyable game on desktop or phone. |
| UI1 | Lichess-style interface, board and icons | Complete | M2 | A familiar, cohesive four-player interface. |
| L1 | Polished local/CPU GitHub Pages checkpoint | Complete — 2026-09-09 | M1, M2, UI1 | Visitors can play a verified release without an account or remote opponents. |
| M3 | Reliable friend-invite online game service | Paused — hosted plans shelved | M1; new scope decision required | Four friends could finish and recover a hosted casual game if resumed. |
| M4 | Public matchmaking and rated beta | Deferred | Demand and operating capacity after M3 | Players can find opponents and build a credible rating. |
| M5 | Analysis and learning | Deferred — uncommitted ideas | Player interest | Players can understand and improve their play. |
| M6 | Community and organized competition | Deferred — uncommitted ideas | Demand and willing operators | Communities can organize and follow events. |
| M7 | Sustainable open platform | Deferred — uncommitted expansion | Public usage and maintenance capacity | Contributors can maintain, operate, and extend the service. |

### UI1 — Lichess-style UI sprint

**Complete (2026-09-08).** [Captures and validation](docs/ui1-evidence/README.md)
cover four viewport sizes, preserved local controls, SVG asset provenance and
the opt-in multiplayer phone overflow fix. All 731 units, 51 local browser tests,
four Worker browser checks and 14 multiplayer groups passed, alongside lint/build.
The existing renderer, rules and CPU policies are retained. L1 is the next slice.

The maintainer requested a close Lichess visual reference
on 2026-09-08, including board, pieces and icons, with licensed reuse encouraged.
The [bounded sprint](docs/ui-sprint-lichess.md) covers the existing setup/game
screens, four-seat presentation, responsive layouts and asset provenance.

**Exit criteria:** inspected desktop/mobile captures demonstrate the intended
style; four armies and passive pieces remain legible; keyboard/touch and game
controls remain usable; selected assets have source, license and attribution
records; repository-required checks pass. No rules, networking or new product
features are required. Retain the existing renderer unless a bounded technical
assessment establishes a clear reason to replace it.

### L1 — Polished local/CPU GitHub Pages checkpoint

**Complete (2026-09-09).** The checkpoint retains the existing GitHub Pages
workflow and `/li4chess/` project path. The [release handoff](docs/local-launch-handoff.md)
records the candidate evidence, release procedure, known limitations and the
post-release maintenance boundary. The release tag targets this checkpoint; tag
creation does not deploy—only a `main` push or workflow dispatch deploys Pages.

**Exit criteria:** review setup, play, CPU turns, saving/resuming and results;
resolve concrete release-blocking usability/reliability defects. Required lint,
unit, build and browser checks pass. The actual Pages HTTPS deployment loads
assets under /li4chess/ and desktop/mobile checks demonstrate complete games,
responsive CPU turns, refresh/resume and replay export/import. Record the
deployed revision and hosted checks separately from local evidence. The site
clearly describes local/CPU play; a release tag, known limitations and repeatable
deployment/rollback instructions establish the checkpoint.

The release remains bounded: no domain migration, Cloudflare provisioning, hosted
multiplayer or open-ended bot tuning. After L1, focus on bugs and occasional
feedback unless the maintainer selects new work.

### M1 — Compatible, versioned FFA rules

**Status note (2026-09-06):** All accepted M1 rule groups and replay-v2/state-v2
are implemented and independently reviewed. `li4chess-ffa-standard-v1` is
activated in the current implementation. Complete Modern games, rotated
cross-feature awards, checkpoint recovery, browser controls, arena reports and
legacy rejection have executable evidence. Fresh local validation passed with
571 unit tests and 21 browser tests; [Node 24 CI passed on the final implementation](https://github.com/ariesyous/li4chess/actions/runs/34052398852).
M1 is complete. See the [fixture map](docs/m1-03-fixtures.md),
[format implementation](docs/state-replay-v2.md), and [validation evidence](docs/project-state.md).

**Capabilities**

- A sourced compatibility matrix covering setup, movement, check, castling,
  en passant, promotion, scoring, elimination, resignation, timeout, draws,
  placement ties, and early aborts. Distinguish documented behavior, observed
  behavior, unresolved questions, and deliberate deviations.
- An executable specification with regression positions for all four seats,
  multiplayer interactions, and complete game endings.
- Explicit ruleset and replay/schema versions so later changes cannot silently
  reinterpret saved games or research records.
- Engine, UI explanations, bot outcome evaluation, and arena reporting aligned
  with the agreed FFA objective.

**Exit criteria:** each compatibility requirement has a test or documented
verification method; unresolved release-affecting behavior is resolved; full
validation passes; known king-capture and castling-ownership issues are audited
against the target rules. Old evidence remains unchanged: replay it only through
a verified producing revision or explicit compatibility path; quarantine and
reject records whose producing provenance cannot be established.

**Historical initial research:** the audited house engine and the published FFA overview differed
in these areas. This is a starting inventory, not a complete specification.

| Area | Audited historical engine | Published Chess.com FFA target |
| --- | --- | --- |
| Winner | Last active player | Highest points total |
| Promotion | Far local rank | Player's eighth rank |
| Eliminated army | Mate armies removed; stalemated armies frozen | Dead pieces remain; captures give no points |
| Scoring | Capture values; bishop worth 3 | Bishop worth 5; mate, stalemate, and multi-check awards |
| Resignation/timeout | No complete game action | Dead army with a live king that moves randomly |
| Draw ending | Repetition ties active players first | Draw awards affect final points |

Source: [Chess.com 4PC help](https://support.chess.com/en/articles/8614233-4-player-chess-4pc),
reviewed 2026-09-06. The overview leaves details to investigate, including ties,
some final awards, promotion choices, and special-move interactions. Do not
infer a complete ruleset from this table or silently retain house rules where
the reference is unclear. Record reproducible observations where documentation
is insufficient. Preserve the existing specification as versioned history when
implementing the replacement.

### M2 — Responsive local and CPU play

**Complete (2026-09-06):** authorized from merged M1 `7f2593c`. Bounded Worker
implementation is committed as `839aa46`. Validated local autosave/resume is the
second slice (`a61031b`). The responsive frame and keyboard navigation are
`386ca59`. [Acceptance plan](docs/m2-acceptance.md) records inputs and thresholds.
[Production calibration, complete games and inspected captures](docs/m2-evidence/README.md)
satisfy the local capability gates in `e02a0ad`. Independent review and fresh full
validation (602 unit tests, 46 browser tests, lint and build) passed, as did
[CI on the final implementation](https://github.com/ariesyous/li4chess/actions/runs/34058335008).
PR #11 merged at `d0249a3`; its post-merge CI and Pages deployment passed.
Physical-device and screen-reader testing remain documented limitations.

**Capabilities**

- Bounded CPU search in a Web Worker, request IDs, reset cancellation,
  stale-result rejection, and a legal fallback after failure or a watchdog expiry.
- Difficulty levels with measured response budgets and understandable behavior;
  evaluation aligned with M1. Stronger-search research remains a separate track.
- Anonymous CPU and hotseat play, local save/resume, explicit CPU labels, and
  onboarding that explains scoring, turns, elimination, and results.
- Responsive board and controls for phones/tablets; keyboard operation, readable
  contrast, and player identification that does not depend only on color.
- Promotion interaction and game controls consistent with the verified rules.

**Exit criteria:** desktop and phone testing demonstrates a complete playable
game, refresh/resume, readable results, and usable controls during CPU thinking.
Cancellation and worker failure cannot apply a move to a replaced game. Published
difficulty budgets identify code version, device, and runtime. Tests cover the
behavior, including mixed human/CPU and four-CPU play.

Worker infrastructure and UI improvements can start alongside M1, but final bot
and game-result validation depends on the new rules. Expensive analysis and
training infrastructure are not prerequisites for responsive CPU games.

**UI/UX direction (2026-09-06):** Use the board-first, four-player information
architecture in the [UI/UX reference](docs/ui-ux-reference.md): original
li4chess components, stable edge player panels, concise game context, readable
event/replay history, and mobile/accessibility parity. This is a product
direction, not Chess.com visual copying or a claim of implemented parity.

### M3 — Reliable online game service (internal alpha)

**Paused (2026-09-08); hosted plans shelved.** Local implementation is retained;
resumption requires a new maintainer scope decision, with no scheduled phase
after L1. M3 remains incomplete and is not a prerequisite for L1.
The completed slices below retain their original evidence and acceptance scope.

**M3-01 complete (2026-09-06):** the isolated local prototype and
[ADR](docs/m3-01-adr.md) validate consistency/recovery boundaries, with
[reviewed evidence](docs/m3-01-evidence/README.md) and
[passing CI](https://github.com/ariesyous/li4chess/actions/runs/34062822436).
The accepted topology is retained subject to explicit hosted gates. No online
service is shipped or provisioned. **M3-02 complete (2026-09-06):** the maintained
application Worker, isolated builds, runtime/browser checks, environment dry runs
and operational handoff have [reviewed evidence](docs/m3-02-evidence/README.md)
and [passing implementation CI](https://github.com/ariesyous/li4chess/actions/runs/34078142730).
Hosted activation remains separate. **M3-03 complete (2026-09-07):** maintained
D1 migrations, atomic fenced commits, stable receipts, bounded reconstruction,
retention and restore quarantine have [reviewed local/CI evidence](docs/m3-03-evidence/README.md).
**M3-04 complete (2026-09-07):** maintained SQLite GameRoom authority, persisted
clocks/disconnect banks, exact D1 commit/recovery and room-owned connections have
[reviewed Windows/Linux evidence](docs/m3-04-evidence/README.md) and
[passing implementation CI](https://github.com/ariesyous/li4chess/actions/runs/34086306609).
**M3-05 complete (2026-09-07):** authenticated guests, private membership/seats,
strict commands/receipts, takeover and browser reconnect/resync have
[reviewed Windows/Linux evidence](docs/m3-05-evidence/README.md) and
[passing CI](https://github.com/ariesyous/li4chess/actions/runs/34135203998).
**M3-06 locally complete (2026-09-07):** [inventory](docs/m3-06-acceptance.md),
[reviewed evidence](docs/m3-06-evidence/README.md) and
[next bounded handoff](docs/m3-07-handoff.md) distinguish ordinary games, assisted
endings, recoverable outages and unfinished incidents.
**M3-07 locally complete (2026-09-07):** authenticated completed private replay
retrieval and browser export preserve canonical history and original producer,
with [reviewed Windows/Linux evidence](docs/m3-07-evidence/README.md). The
historical [rematch handoff](docs/m3-08-handoff.md) preceded M3-08.
**M3-08 locally complete (2026-09-08):** authenticated unanimous private rematches
have [reviewed evidence](docs/m3-08-evidence/README.md). The
[deferred handoff](docs/m3-hosted-handoff.md) retains hosted acceptance needs.
M3 is incomplete; local evidence does not discharge the hosted gates.

**Capabilities**

- An architecture spike and ADR that validate the Cloudflare design against game
  ownership, WebSocket lifecycle, D1 consistency and recovery, local development,
  deployment, observability, limits, costs, and failure modes before runtime code
  commits the project to the design.
- A TypeScript Worker reusing the engine, serving the React/Vite application with
  Workers Static Assets and exposing HTTP interfaces. Use Wrangler, Vite, and
  workerd for local Windows development, and Cloudflare's GitHub build integration
  for deployment.
- Rooms, invite links, ready/start flow, guest sessions, and complete game actions.
  One authoritative `GameRoom` Durable Object per active game owns legal moves,
  clocks, timeouts, final results, sequence numbers, WebSockets, and randomness
  required by the rules; clients send intentions rather than trusted game state.
- A runtime-validated, versioned multiplayer protocol covering commands, events,
  seat authorization, duplicate and stale commands, reconnect/resynchronization,
  and a documented disconnect/abort policy.
- D1 migrations and durable users, games, and events sufficient for replay and
  recovery. D1 is the initial canonical SQL store; moving to PostgreSQL or another
  database requires demonstrated limitations. Persist rule-driven random actions
  so replay is deterministic.
- Authenticated completed-private-game replay retrieval/export is implemented.
  Authenticated unanimous private rematches are implemented locally. Client-side CPU games remain available
  independently; any shared online CPU seats need a separate server-owned design.
- R2 is reserved for blobs, Queues for asynchronous work, and Containers for
  compute that cannot remain in the browser or Worker; none is an initial M3
  dependency without evidence.

**Exit criteria:** four independent browser sessions complete games with clocks;
refresh, reconnect, duplicate commands, out-of-turn commands, and late moves
cannot desynchronize results. Durable Object restart/eviction and D1-failure tests
demonstrate the specified recovery/abort behavior, without inventing moves or
silently changing results. Server tests and four-browser Playwright scenarios are
added to CI and cover refresh, disconnect, restart, and recovery.

**Initial work breakdown**

| ID | Work item | Outcome |
| --- | --- | --- |
| M3-01 | Cloudflare architecture spike and ADR | **Complete 2026-09-06.** Topology, consistency/recovery, limits, costs, workflow and fallback criteria have an ADR, independent review, real local runtime/restart evidence and passing Windows/Ubuntu checks. Hosted validation gates remain explicit. |
| M3-02 | Workers deployment foundation | **Complete 2026-09-06.** Actual React/Vite Static Assets, bounded HTTP identification, separate Pages/Workers builds, Windows/workerd/browser evidence, CI and exact later GitHub Builds setup. No hosted activation; M3 remains incomplete. |
| M3-03 | D1 persistence model | **Complete 2026-09-07.** Versioned migrations, atomic owner/head fencing, stable receipts, ordered events/results, bounded recovery, retention and divergent-restore quarantine have independent review, Windows/Linux runtime evidence and passing implementation CI. No hosted activation. |
| M3-04 | Authoritative `GameRoom` Durable Object | **Complete 2026-09-07.** Maintained SQLite owner serializes internal authority, clocks/disconnect banks, exact D1 commits, controller connections and durable alarm recovery; reviewed real Windows/Linux runtime evidence. No public multiplayer or hosted activation. |
| M3-05 | Multiplayer protocol | **Complete 2026-09-07.** Authenticated guests, private membership/seats, strict wire schemas, exact retries, takeover and browser reconnect/resync; reviewed real Windows/Linux runtime evidence. Opt-in local configuration only. |
| M3-06 | Four-browser multiplayer validation | **Locally complete 2026-09-07.** Windows/Linux each passed 70 observations, 27 starts and 13 terminal histories; independent canonical/replay/source review and all existing suites passed. See [evidence](docs/m3-06-evidence/README.md). PR #17 merged at `eddbcad`; merge CI and Pages passed. Hosted gates and remaining M3 product work are separate. |
| M3-07 | Completed private replay retrieval/export | **Locally complete 2026-09-07.** Reviewed authenticated proof-free member downloads preserve canonical replay/producer/lineage. All 17 Windows commands and Linux CI 34171318234 passed; each platform passed 83/27 full and 11/3 focused campaign observations/starts. See [evidence](docs/m3-07-evidence/README.md), PR #18 merged at 229e325 with passing post-merge CI/Pages. Rematches are covered by M3-08; hosted activation remains separate. |
| M3-08 | Authenticated private rematch consent and fresh creation | **Locally complete 2026-09-08.** All 18 Windows commands and Linux CI 34185544401 passed on reviewed 9cad92f: 716 units, 47 local browser tests and 16 rematch observations/21 starts per platform. See [inventory](docs/m3-08-acceptance.md), [evidence](docs/m3-08-evidence/README.md), PR #19 (merged at 9a49a80) and [deferred handoff](docs/m3-hosted-handoff.md). Hosted activation and M4 remain separate. |

### M4 — Public matchmaking and rated beta (deferred)

Reconsider only after friend-invite usage suggests enough simultaneous players
and someone has capacity for support, abuse reports and service operation.
Public casual matchmaking should precede accounts and ratings. If rated play
is pursued, accounts remain required and anonymous games remain casual; CPU
opponents must be clearly labeled. Rating policy, integrity and operational
requirements need a bounded scope at that time. None blocks L1 or casual invites.

### M5 — Analysis and learning (uncommitted ideas)

Position editing, annotated replays, studies, lessons and puzzles are candidates
based on player interest. Preserve existing replay functionality. No additional
analysis or bot research is required for launch.

### M6 — Community and organized competition (uncommitted ideas)

Clubs, chat, spectating, tournaments and Teams/2v2 remain ideas. Consider them
only with demonstrated demand and a willing operator for their ongoing duties.

### M7 — Sustainable open platform (uncommitted expansion)

Localization, public APIs, formal governance and funding mechanisms are possible
future work. Basic maintainability, accessibility, security fixes and clear
operating instructions remain part of maintaining what is actually shipped.

## Architecture direction and scope control

L1 uses the existing browser game and GitHub Pages at /li4chess/, with no domain
or DNS migration. The retained multiplayer architecture below is shelved for
hosted use and applies only if the maintainer explicitly resumes that work:

| Responsibility | Initial direction |
| --- | --- |
| Frontend and static assets | React/Vite through Workers Static Assets |
| HTTP API | Cloudflare Workers |
| Active game ownership and realtime | One `GameRoom` Durable Object per game, with WebSockets |
| Canonical SQL persistence | D1 |
| Assets and blobs | R2 when required |
| Asynchronous work | Queues when required |
| Heavy engine compute | Browser initially; Containers only if justified |
| Deployment | Cloudflare GitHub build integration |
| Local development | Wrangler, Vite, and workerd on Windows |

Keep rules, Worker, Durable Object, persistence, protocol, UI, and bot
responsibilities modular. Treat D1 as the initial canonical SQL store; a move to
PostgreSQL or another database requires measured limits or missing capabilities,
an explicit migration decision, and a recovery plan. This is a planning direction,
not authorization to create accounts, purchase a plan, provision resources, or
deploy the application.

Specify Durable Object lifecycle, command ordering, persistence boundaries,
alarms/clocks, WebSocket behavior, crash recovery, and deployment rollback before
depending on the topology. M3-01 recorded local architecture evidence. Recheck
current platform limits, pricing,
data-location options, development tooling, D1 transaction/consistency behavior,
and observability. Choose a concrete operating budget and load target when
deployment work becomes actionable.

Do not introduce Kubernetes, a service mesh, distributed queues, Redis, a native
app, PostgreSQL, Containers, R2, Queues, or a language rewrite without a
demonstrated requirement. Keep CPU practice and early analysis in the browser to
limit server compute. Accessibility, fairness, observability, and documentation
are ongoing work, not deferred until M7.

Stronger bots, Teams, correspondence play, advanced anti-cheat automation,
donations, and public datasets are uncommitted ideas. Define scope and privacy
implications before implementation; none is an implicit M4 launch requirement.

## Keeping the plan current

Use stable milestone IDs in tasks and decision notes. Keep implementation detail,
the immediate task queue, open questions, and dated validation in
[docs/project-state.md](docs/project-state.md). Link substantial design decisions
to focused documents when they outgrow that file. Follow the session workflow
in [AGENTS.md](AGENTS.md), and update README when implemented capabilities change.
