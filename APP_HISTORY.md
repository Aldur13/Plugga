# Plugga – APP_HISTORY

This timeline is reconstructed from the repository's available README, source files and Git commit history. It records only changes supported by those sources. It is not a claim that every historical deployment or database migration was independently reproduced.

## 2026-06-27 – Initial repository project
- The earliest commit currently present in this repository is an Alien Siege tower-defence game.
- A same-day follow-up expanded that game. The existing Git history does not establish anything earlier than these commits.

## 2026-09-07 to 2026-09-08 – Shift to learning application and Plugga identity
- The game was replaced with a flashcard-learning application focused on the Flodkulturerna study material.
- A shared API-key pool with provider failover was added.
- Later commits changed the product branding to Plugga; the v5.0 branding change is recorded below. A repository-name transition also appears in the source history, but the available records do not establish its exact date relative to the product rebrand.

## 2026-11-21 to 2026-11-23 – Learning content, language and accounts
- Geography study content was expanded with 66 questions about Earth's internal and external processes.
- Subject/category navigation, language vocabulary and translation workflows were added.
- Competition play, profiles, JSON export and pronunciation-related features appear in the November 22 commit history.
- Supabase authentication and cloud progress were added on November 23.

## 2026-11-24 – Multiplayer and AI assessment architecture
- Flashcards v4.1 added team and spectator functionality.
- Reconnection and automatic match-history work followed.
- Multiple AI judges, judge failover, SambaNova support and diagnostics were added.
- An authenticated encrypted API-key vault and its Supabase Edge Function were introduced. The SQL schema restricts direct table access to the service role; the Edge Function validates the caller's Supabase user session and encrypts the stored payload with AES-GCM.
- A SambaNova proxy with a bounded request timeout and supporting tests was added.

## 2026-11-26 to 2026-11-30 – Progress tools, writing and branding
- v4.6 added a merit-grade calculator with account synchronization.
- v4.7 added grade forecasts and comparisons with published Malmö cutoffs.
- Repository history records further geography/math study content, stability work and the v4.8-era competition improvements documented in README.
- v4.9 introduced writing tasks, drafts, writing assessment and writing competitions.
- v5.0 rebranded the product as Plugga and documented the writing workflow.

## 2026-12-01 – v5.1
- Added an answer log in the Register area.
- Fixed shared-card upload permissions for the normalized question column used to suppress duplicates.
- Corrected authentication email redirects to the Plugga GitHub Pages URL.
- Added another set of geometry exam-practice questions.

## 2026-12-03 – Geography and connection work
- A dedicated Geography tab and app were added, with bundled Leaflet, TopoJSON and country-boundary data.
- Solo geography modes and room-based multiplayer were introduced.
- Repository history records PeerJS/TURN-based connection work and a diagnostics log. The current Geography adapter is different; see the December 24 entry.

## 2026-12-08 – v5.8
- Added Geography Survival, Endless and Timed modes in solo and multiplayer.
- Expanded competitions with safer AI question variations, host appeals and majority voting.
- Added daily competitions, automatic difficulty estimates, animated live leaderboards and score-derived tournament brackets.
- Preserved previously documented team answers, spectator mode, reconnect work and match history. The tournament bracket is a post-match display derived from scores, not a series of independent playoff matches.

## 2026-12-24 – Geography Realtime transport update
- The merged `fix/geografi-supabase` change replaced Geography's PeerJS transport with a Supabase Realtime adapter.
- A subsequent commit removed the labelled map background because it exposed city/capital answers.
- The Geography README had not been updated at that point and still described PeerJS/TURN; the v6.0 audit branch corrects that documentation.

## v6.0 audit branch – 2026-12-24
- Fixed the Geography solo-round wrapper's captured-function identifier mismatch, which produced `baseBeginSoloRound58 is not defined`.
- Added a regression test for that exact identifier and a mocked bidirectional Supabase Realtime host/guest transport test.
- Added a Geography lobby admission cap of 30 participants including the host.
- Added propagation of Supabase send/Presence/channel failures to the app's error handler and cleanup of failed Geography sessions.
- Deferred transport error events so listeners can attach after construction; resolved Presence statuses other than `ok` now fail explicitly, channel error objects are retained, and repeated `SUBSCRIBED` callbacks do not reset app state.
- Added regression tests for synchronous channel construction errors and resolved Presence timeout status. The latest CI run passed 154 tests with zero failures.
- Escaped remote Geography question content before rendering, permitting only the existing plain `<span>` emphasis; added a regression test against HTML injection from room messages.
- CI now packages the tracked v6.0 web source into a ZIP artifact on pushes to the audit branch.
- Added a secondary CDN source for the Supabase JavaScript client, refreshed v6.0 web cache identifiers and updated Geography transport documentation.
- Extended CI syntax checks to include `geografi/assets/rum-net.js`.

## Historical gaps and interpretation
- The current README and available commit history do not provide a complete, authoritative feature-by-feature account for every number in the 5.x sequence. Versions 5.3, 5.4 and 5.6 are not described as distinct releases in the available project documentation and are intentionally not reconstructed here.
- Internal filenames such as `flashcards-v41.js`, `flashcards-v58-tavla.js` and `sprak-v57.js` are retained for compatibility and historical reasons; they are not the public app version.
- The v6.0 branch is a web-source audit candidate, not an Android release. The repository does not contain a native Android application or build project.
