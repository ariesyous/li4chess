# Search growth backlog

Created 2026-12-13 from the maintainer's analytics review. The maintainer chose
**organic search** as the only growth channel for now. Outreach, link building,
directory listings and launch posts are deferred. This is a backlog of candidate
work, not a schedule. Each item ships only when the maintainer picks it.

## Baseline (2026-12-13)

Measured on 2026-12-13. The windows differ by source.

| Source | Window | Figures |
|---|---|---|
| Google Analytics 4 | Oct 18 – Dec 12 | 340 sessions, 274 users. Organic search 158 sessions: Bing 86, Google 50, DuckDuckGo 12. Organic sessions rose 26% between the two four-week halves. The homepage had 89% of page views; the two guides had 12 views together. |
| Google Search Console | Oct 23 – Dec 11 | 41 clicks, 949 impressions, 4.3% CTR, average position 17.3. About 50 impressions a day in December. All five sitemap URLs are indexed. |
| Microsoft Clarity | Last 30 days | 135 sessions, 111 users, 14% returning. 51 sessions clicked Play. 16 game starts led to 13 first moves (since Dec 6). Mobile is about 40% of sessions. CLS was "poor" at 0.34 from 36 page views. |
| Clarity AI visibility | Last 30 days | Copilot cited the homepage 51 times for "4 player chess" queries (14% share). No AI referrals yet. |

Search Console queries that show demand (impressions, average position):

| Query group | Impr. | Position | Covered by |
|---|---|---|---|
| lichess 4 player chess, 4 player chess lichess, lichess4 | 90 | 3–10 | About page (Lichess answer added 2026-12-13) |
| how to play 4 player chess (and variants) | ~65 | 7–9 | How-to guide (retitled 2026-12-13) |
| how to win / how to start 4 player chess | 19 | 6–9 | How-to guide common questions |
| 4 player chess | 59 | 47 | Homepage |
| four player chess, 4 person/way/people chess, chess for 4 | ~60 | 32–73 | Nothing specific |
| 4 player chess board setup | 4 | 84 | How-to guide (one answer only) |
| 4 player chess strategy, openings | 8 | 10–17 | Strategy guide; no openings page |
| 4 player chess vs computer, engine | 5 | 8–11 | Homepage |
| 4 player chess rules, 4 person chess rules, 4 way chess rules | 6 | 35–50 | How-to guide |

## Already done (2026-12-13)

- Guide titles use the searched wording ("4 Player Chess"). The how-to guide answers
  how to start, how to win, board setup, computer opponents and teams.
- Homepage: a visible H1 and the setup card in the initial HTML.
  VideoGame/WebApplication structured data. Layout shift on load went from 1.0
  to 0 on a 375×812 phone and from 0.39 to 0 on desktop.
- Article, breadcrumb and FAQ structured data on the guides.
- About answers "Is li4chess part of Lichess?" and "Does Lichess have 4-player chess?".
- GA4 receives `li4chess_game_started` and `li4chess_first_legal_move` through Zaraz.
- Bing Webmaster Tools registration (by the maintainer).

## Done: search content (2026-12-13, unreleased)

C1 to C8 are written, listed in the sitemap and linked from the homepage, About and
the existing guides: `learn/four-player-chess-board-setup/`,
`learn/play-four-player-chess-against-computer/`, `learn/four-player-chess-rules/`,
`learn/four-player-chess-teams-vs-free-for-all/`, `learn/four-player-chess-openings/`,
`learn/four-player-chess-scoring/` and `learn/history-of-four-player-chess/`. C6 is a
homepage section plus a how-to FAQ answer. Search Console impressions for these pages
cannot exist before deployment, so none of them has evidence of effect yet. Opening
traps (in C5's original scope) were not written: the page gives only practical first
moves. P3 was dropped by the maintainer on 2026-12-13 (not needed).

## Content backlog (C1 to C8 done, see above)

Ordered by evidence of demand and effort. Each page should answer a query in its
first paragraph, use li4chess diagrams checked by the engine, link to play, and be
added to the sitemap. Keep rules claims tied to `li4chess-ffa-standard-v1`.

| # | Page | Target queries | Why now |
|---|---|---|---|
| C1 (done) | **4-player chess board setup**: diagram for each army, square count, corners, King and Queen placement by colour | board setup, how is a 4 player chess board set up | Position 84; reuses existing diagrams |
| C2 (done) | **Play 4-player chess against the computer**: levels 1–10, what each level does, no account | 4 player chess vs computer, 4 player chess bot, engine | Position 8–11 today. It is li4chess's clearest difference from Chess.com, whose 4-player mode runs only on its website. |
| C3 (done) | **4-player chess rules quick reference**: one-screen summary and scoring table, linking to the full guide | 4 player chess rules, 4 way/person chess rules | Position 35–50; a short page matches the intent better than the long guide |
| C4 (done) | **Teams vs free-for-all**: how the formats differ and what li4chess offers | 4 player chess teams, teams vs FFA | Common question; also explains why there is no teams mode yet |
| C5 (done) | **4-player chess openings**: first moves for each colour, opening traps | 4 player chess openings | Low volume today but evergreen; can use engine-checked positions |
| C6 (done) | **Synonym coverage**: homepage copy and one FAQ that uses "4 person", "4 way", "four handed", "chess for 4" naturally | 4 person chess, 4 way chess, chess for 4 | 60 impressions at positions 32–73 with no matching wording |
| C7 (done) | **Scoring explained**: points table, checkmate split, multi-check bonus, worked examples | 4 player chess points, scoring | Points are FFA's defining rule; extends the guide's scoring section |
| C8 (done) | **History of four-player chess**: short, sourced article | four handed chess, history | Informational queries; good for AI citations |

Also consider: an `llms.txt` summary, and `lastmod` dates in the sitemap when
pages change.

## Product backlog

Features that make li4chess worth returning to and give search engines more to index.

| # | Feature | Notes |
|---|---|---|
| P1 | **Shareable game results**: a result card or link at game end | Turns finished games into shareable pages; needs a privacy review of what a link exposes |
| P2 | **Daily puzzle or position** | A reason to return; each puzzle can be an indexable page. Generate from engine-validated positions. |
| P3 | ~~Installable app with offline play (PWA)~~ | Dropped by the maintainer on 2026-12-13 (not needed). Nothing was implemented. |
| P4 | **Teams mode** | The other main 4-player format. A rules change: needs a versioned specification, engine and bot support, and fixtures for all four orientations. |
| P5 | **GA4 key events**: mark `li4chess_game_started` and `li4chess_first_legal_move` as key events. Add a Clarity "First move" funnel. | Account settings, not code. Mark them once the events appear in GA4. |
| P6 | **Retire the old Zaraz `local_game_start` action** once the app events are verified in GA4 | It is a CSS click listener on the start buttons, counts all-CPU games and misses rematches |
| P7 | **Other languages** | Iran, Germany, the Netherlands and France are among the top countries. Defer until English pages rank. |

## Deferred: outreach and links

Deferred by the maintainer on 2026-12-13. The head term "4 player chess" sits at
position 47 against Chess.com. Ranking there likely needs links from other sites
as well as content.
