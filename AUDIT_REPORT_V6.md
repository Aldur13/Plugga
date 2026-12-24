# Plugga v6.0 – technical audit and verification report

**Audit date:** 2026-12-24  
**Repository:** [Aldur13/Plugga](https://github.com/Aldur13/Plugga)  
**Baseline reviewed:** `a7bd4d9caaa38ffb3282cb8bef2fe7e22b75dd8b` (default branch `claude/website-launch-setup-u4g39j`)  
**Working branch:** `v6.0-audit-fixes`  
**Status:** Web audit candidate; not a completed native Android release and not yet a production-certified multiplayer release.

## Executive summary

A concrete Geography solo-mode defect was found and corrected. The v5.8 wrapper captured the original function in `baseBeginSolo58` but called `baseBeginSoloRound58`, which was never declared. That mismatch explains the reported `ReferenceError` when the overridden round function executes.

The current Geography multiplayer implementation is not PeerJS. The December 24 merge replaced its PeerJS implementation with a custom PeerJS-shaped adapter over Supabase Realtime. The app was still using PeerJS-specific loader names and diagnostic messages, and `geografi/README.md` still described PeerJS/TURN. The audit branch renames those internal helpers and messages, adds Supabase CDN fallback and failure propagation, updates the Geography documentation, and adds a simulated host-to-guest-to-host adapter test.

The repository does not contain a native Android application. It contains a static website and browser JavaScript application, but no Android manifest, Gradle project, Kotlin/Java app source, wrapper, or APK/AAB build workflow. An Android application update cannot be produced from this repository as it currently exists.

This branch addresses the verified web defect and improves automated coverage. It does **not** establish that the overall requirements for 30 players, five simultaneous 15-minute matches, native Android operation, or server-authoritative multiplayer have been met.

## Scope and method

The repository tree was enumerated recursively. The baseline contained 80 tracked paths, covering the primary HTML app, versioned JavaScript extensions, CSS, Geography app and local map assets, Supabase SQL and Edge Functions, test suite, CI/deployment workflows, attribution and documentation.

The focused source review covered:
- the root HTML entry point and script load order;
- Geography startup, solo-round overrides, map data, room lifecycle and Realtime adapter;
- language import/validation and multiplayer core;
- main Tävla/PeerJS and Supabase fallback paths;
- account/cloud progress and API-key vault integration;
- Supabase table definitions, grants and RLS policies;
- existing test files, package scripts, Actions workflows and commit history.

The review was source-based. It was not a line-by-line formal verification of every byte of third-party bundled library, nor a runtime audit of every browser/device combination.

## Findings and changes

### 1. Critical: Geography solo-round wrapper called an undefined identifier

**Observed:** `geografi/assets/app.js` declared `const baseBeginSolo58 = beginSoloRound;` but its replacement function called `baseBeginSoloRound58()` in both the no-game path and the normal path.

**Impact:** Executing the overridden `beginSoloRound` raised `ReferenceError: baseBeginSoloRound58 is not defined`. The normal solo round path could not safely delegate to the original implementation.

**Change:** The captured function now uses the identifier that the wrapper calls: `baseBeginSoloRound58`.

**Regression coverage:** Added an explicit test for the capture and both calls. The automated test checks source consistency; it does not replace a full interactive browser test of a geography round from start through completion.

### 2. Geography Multiplayer: PeerJS labels did not match the implementation

**Observed:** The latest baseline implementation creates `RumPeer` instances and uses Supabase Realtime Broadcast and Presence. The loader was called `loadPeerLibrary`, diagnostics described a PeerJS signal server, and the Geography README incorrectly described PeerJS/TURN as its multiplayer transport.

**Change:** The loader and error helper now identify Supabase Realtime. Host/guest diagnostics use Realtime terminology. The Geography README now describes the actual transport and its limits. The Supabase JavaScript client has a second CDN source if jsDelivr fails.

**Error handling:** Realtime send promises, synchronous send exceptions, Presence tracking failures and channel error/timeout/closed statuses are now propagated through the adapter's error event. The Geography app cleans up the failed local room session and gives the user a visible message.

**Remaining limitation:** The adapter still depends on a working network connection and Supabase Realtime. The browser test uses a mock Supabase client; it does not prove that the configured production Supabase project accepts connections from Samsung Browser, Android 10, school networks or mobile carriers.

### 3. Geography lobby capacity

**Observed:** The host admission code had no explicit Geography participant cap.

**Change:** The host rejects new joins after 30 total participants, including the host. The limit is checked before accepting the next guest and again in the admission helper.

**Remaining limitation:** This is a client-side host admission rule. It is not a backend-enforced quota, load test, or capacity proof. Five simultaneous matches and 30 participants per match have not been tested under realistic load.

### 4. Geography synchronization and trust model

**Observed:** The Geography host browser selects questions, owns the state and computes scores. Guests send guesses over public-client Supabase Realtime channels. The host checks room phase, round, deadline, coordinate ranges and whether a player has already guessed.

**Risk:** A browser-hosted authority is not a trusted server. A modified host or client can falsify state; a public publishable key is expected to be visible in browser code and does not authenticate a player as a trusted match participant. The current Realtime channels do not establish server-verified player identities or server-side score adjudication.

**Status:** Documented, not redesigned. A safe migration to server-authoritative matches requires backend functions/schema, channel authorization, authenticated participants, validation and rate limits. It should not be simulated by a client-side fallback.

### 5. Geography reconnect and room lifecycle

**Observed:** Presence leave events can close the local connection, and the app can clean up failed local sessions. Geography does not have the same explicit token-based recovery path documented for the main Tävla implementation. The host browser must remain open; no host migration or durable room service is implemented in this subsystem.

**Status:** Documented as a remaining limitation. Rejoining a Geography match after losing the guest connection has not been implemented or verified in this branch.

### 6. Version metadata and cache identifiers

**Observed:** The published source identified itself as v5.8, and several active modules and asset query strings carried v5.8 metadata.

**Change:** The main page, version stamps and Geography page now identify the web candidate as v6.0. Cache query identifiers for the updated main script chain and Geography assets were refreshed. Historical module filenames such as `flashcards-v58-tavla.js` and internal `*58` function names are retained because they are implementation identifiers, not public version metadata.

**Android version:** No Android versionCode/versionName can be updated because no Android build project exists in this repository.

### 7. Automated test coverage and CI

**Observed:** Geography tests checked script wiring and source markers but did not check the captured original function name or perform a two-way transport exchange. CI did not run `node --check` on `geografi/assets/rum-net.js`.

**Change:** Added tests for:
- the exact solo-round captured-function identifier;
- the 30-person Geography lobby limit;
- a mocked Supabase Realtime guest → host message and host → guest reply;
- v6.0 Geography metadata and the Supabase CDN fallback.

CI now syntax-checks `geografi/assets/rum-net.js`.

**Baseline CI evidence:** Before these branch changes, GitHub Actions reported the default-branch test workflow and Pages build/deployment as successful for baseline commit `a7bd4d9caaa38ffb3282cb8bef2fe7e22b75dd8b`. This is not evidence that the new branch passed. Check the v6.0 branch Actions runs for the post-change result.

### 8. Language import and game rules

The existing language tests exercise JSON import through `words` and exported `decks` bundles, invalid JSON/text, speech-transcription scoring, locale selection, language multiplayer round state, the 20-player language room limit, single-answer enforcement, and answer visibility before reveal. The score for pronunciation is a text-transcription similarity score, not acoustic or phonetic evaluation.

No claim is made here that every customer-created legacy JSON variant is compatible. New import fixtures should be added when actual failing user files are available.

### 9. Supabase, authentication and data access

The SQL sources reviewed contain RLS on the account progress, shared cards, merit grades, match history and API-key vault tables.

- `supabase/setup.sql` enables and forces RLS on `progress`, restricting authenticated users to their own row; an update trigger preserves the row owner.
- `supabase/v4.4-shared-cards.sql` intentionally permits reading public/non-hidden shared cards. Its policies restrict insertion and deletion by owner. The normalized question column has a read grant used by duplicate detection.
- `supabase/v4.6-merit.sql` restricts merit data by authenticated user ID.
- `supabase/v4.1-match-history.sql` permits authenticated hosts to insert their own match history and exposes a public read view. That public view is a product choice and should not contain private personal data.
- `supabase/api-keys-vault.sql` revokes direct client table privileges and grants access to the service role. The Edge Function validates the caller token through Supabase Auth and uses AES-GCM with the server-side `FLASHCARDS_VAULT_KEY` secret.
- `keys.json` currently contains no active keys and explicitly warns that entries there are public. The Geography `sb_publishable_` key is a public client key, not a service-role secret.

**Verification boundary:** SQL and Edge Function source were reviewed, but production RLS policies, deployed function environment variables, secret rotation and live database behavior were not queried. No service-role key or private credential was added to the repository.

### 10. Website routes, responsiveness and browser compatibility

The project is a static GitHub Pages application. The root page contains the application areas, and Geography is both embedded from the root page and directly served from `/Plugga/geografi/`. Other in-app destinations are client-side views rather than a server-side route table.

The source contains responsive CSS and touch-oriented UI, but this audit did not execute a browser matrix, inspect every screen at mobile/tablet/desktop breakpoints, or run Samsung Browser 31 on Android 10. The live site could not be exercised in an interactive browser in this environment. A successful Pages workflow on the baseline only proves that the Pages deployment workflow completed for that revision.

## Android audit result

**Not deliverable from the current repository.** No Android native project or build configuration was present in the enumerated repository tree. Consequently, this audit could not inspect or build:
- Application manifest, Gradle dependencies or versionCode/versionName;
- WebView settings, JavaScript bridge or origin restrictions;
- Android runtime permissions and lifecycle callbacks;
- back handling, keyboard/IME integration, orientation, background/foreground transitions;
- offline cache/service worker and network security configuration;
- phone/tablet emulator behavior, APK/AAB signing or Android instrumentation tests.

A website in Chrome/Samsung Browser is not a native Android build. No APK/AAB was created, and no Android device test is claimed.

## Test evidence and remaining verification

| Verification | Evidence / result |
|---|---|
| Baseline CI before branch changes | Green at `a7bd4d9`; see [Actions run](https://github.com/Aldur13/Plugga/actions/runs/51640979882) |
| Baseline Pages deployment | Green at `a7bd4d9`; see [Pages run](https://github.com/Aldur13/Plugga/actions/runs/51640968713) |
| v6.0 branch CI | Green at head `9f821d1fa791`; 155/155 `npm test` tests passed, account/storage regressions passed, both Supabase Edge Functions type-checked, all listed production JavaScript syntax checks passed, and geography data validation passed. [Latest branch run](https://github.com/Aldur13/Plugga/actions/runs/51647433092) |
| Geography solo round in a real browser | Not run |
| Geography Supabase adapter with mock channels | Added as an automated test; depends on branch CI execution |
| Real Supabase host/guest test | Not run |
| 30 players × 5 rooms × 15 minutes | Not load-tested |
| Samsung Browser 31 / Android 10 | Not tested on device |
| Other mobile/desktop browser matrix | Not run |
| Native Android build and instrumentation | Not possible; Android project absent |
| Live RLS and Edge Function config | Source reviewed; live deployment not verified |
| Accessibility audit | Not run with assistive technology |
| Complete HTML/CSS validation and Lighthouse | Not run |

## Recommended release gates

1. Merge only after reviewing the open pull request and confirming its CI is green.
2. Run an interactive Geography solo flow: start, answer, timeout, next round, finish, restart and each Survival/Endless/Timed mode.
3. Test Geography host/guest on two real devices, including a Samsung/Android 10 device, with network interruption and rejoin attempts.
4. Decide whether Geography needs durable server-authoritative rooms. If yes, implement authenticated room membership and server-side scoring before treating results as competitive or tamper-resistant.
5. Load-test the target of 30 participants per match and five concurrent matches for at least 15 minutes against the configured Supabase project.
6. If a native Android deliverable is required, add or provide the Android project first, then audit its WebView/native boundary and build signed test artifacts separately.
7. Validate production Supabase RLS, Edge Function secrets and redirect URLs in the actual project environment.

## Release disposition

The branch contains targeted, source-backed v6.0 web fixes and expanded automated coverage. It should be treated as a **review candidate**, not as proof that all requested Android, live multiplayer, load, security and browser acceptance criteria are complete.


## Follow-up hardening after the initial audit

A focused review of the Supabase Realtime adapter found two additional failure cases:

- The Supabase Presence `track()` method can resolve to a status such as `error` or `timed out`, not only reject its Promise. The previous adapter treated every resolved value as success. The v6.0 branch now accepts only `ok` and reports other resolved statuses as transport errors.
- Channel construction can throw synchronously while a new transport object is being created, before the application registers its `error` listener. Error delivery is now deferred to the next microtask, preserving the failure for listeners attached immediately after construction.
- The channel status error object is included in reported errors, and a repeated `SUBSCRIBED` callback cannot rerun the adapter's ready callback and reset application state.

Automated tests cover the constructor failure and a resolved Presence timeout. The mock transport test also covers bidirectional guest/host data events. Supabase Realtime's published implementation documents the Presence response status values; these tests still do not replace a real connection to the deployed Supabase project.

## Final branch CI evidence

At commit `325bdd412d0a`, GitHub Actions completed successfully:
- `npm test`: 154 tests, 154 passed, 0 failed.
- `npm run test:account`: completed successfully.
- Deno type-checks completed for `sambanova-proxy` and `api-keys-vault`.
- Production JavaScript syntax checks completed, including Geography's `rum-net.js`.
- Geography data check: 131 countries, 196 city/capital points, 108 region points.
- The source archive is generated as a GitHub Actions artifact on pushes to `v6.0-audit-fixes`; the artifact is a ZIP of tracked repository content, not an Android package.

No interactive browser, live two-device Supabase session, Android emulator/device, or load test was run.


## Additional untrusted-content protection

The Geography guest renderer previously assigned the host-supplied question string directly to `innerHTML`. Because room messages cross a browser/network trust boundary, the v6.0 candidate now HTML-escapes the full value and restores only the exact empty-attribute `<span>` and `</span>` tags used for emphasis. Other tags and attributes remain encoded text. A regression test executes the renderer against an image tag with an event-handler attribute and confirms that it remains escaped. This is a focused fix for the remote Geography question field, not a claim that every dynamic HTML sink across the large inline web application has undergone a full sanitizer review.
