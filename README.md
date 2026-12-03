# Pursuit Study Companion

A local personal study layer for Pursuit. Import curriculum, keep Markdown
notes, find connections, review concepts, annotate lessons, and track the
assignments and deliverables you complete yourself.

This app never answers or submits assignments. Assessments and weekly surveys
stay manual and their questions are excluded from study processing.

## Install the desktop app

When the [latest release](https://github.com/Jonathan-Gaal/pursuit-study-companion/releases/latest)
lists desktop downloads under **Assets**, choose your computer. These downloads
include the runtime and open without Git or Node setup.

- **Mac:** Download the Apple Silicon (`arm64`) or Intel (`x64`) ZIP. Unzip it,
  move **Pursuit Study Companion.app** to Applications, and open it.
- **Windows:** Run **Windows-x64-Setup.exe**, then open **Pursuit Study Companion**
  from Start. Keep the app's console window open while you study and close it
  when finished.

Pilot builds are ad-hoc signed on macOS and unsigned on Windows. Operating system
or school device policy can block these downloads. Use the source setup below
if the release has no desktop download or your device cannot open the package.

Choose **Try an example** to use the app offline, or **Connect to Pursuit** to set
up your own cohort and import curriculum.

## Run from source

Install [Git](https://git-scm.com/downloads) and [Node.js 22.13 or newer](https://nodejs.org/)
(npm is included). Fork the [public repository](https://github.com/Jonathan-Gaal/pursuit-study-companion),
then replace `YOUR-USERNAME` below with your GitHub username. These commands
download and start the app on your computer; they do not install a separate app:

```sh
git clone https://github.com/YOUR-USERNAME/pursuit-study-companion.git
cd pursuit-study-companion
npm ci
npm run dashboard:build
npm start
```

`npm ci` installs the locked dependencies; the build prepares the dashboard;
`npm start` launches it. Keep the terminal open while using the app. It opens
at **http://127.0.0.1:4782** (macOS opens a small native window on first launch;
install Xcode Command Line Tools if prompted). Windows and Linux use the browser.

### Open from an icon after setup

After installing dependencies and building the dashboard, run
`npm run install:shortcut` once on Mac or Windows.

- **Mac:** Double-click **Pursuit Study Companion.app** inside the cloned folder.
  While it’s open, right-click its Dock icon and choose **Options → Keep in Dock**.
- **Windows:** Search for **Pursuit Study Companion (Source)** in Start. The shortcut
  starts the local service and opens your browser. You can pin it to Start.

Keep the cloned folder and Node installation in place. If either moves, rerun
shortcut setup from the new location. After setup, use the icon to reopen the
app.

Choose **Try an example** to open sample lessons without signing in.
Choose **Connect to Pursuit** to save your cohort and a verified starting day
ID, then sign in on macOS or use **Manual token setup** on Windows and Linux.
After connecting, use **Sync with Pursuit** to retry the import if needed.
The same connection fields are also available under **Settings → Advanced setup**.
If your installation already has a different cohort name saved, the selector
shows that exact name and keeps it selected until you choose another cohort.
The L3 preset fills in day ID `2437` for **L3 - November 2026**, which began
Monday, November 30. The next class days are December 1–3 (IDs `2438`–`2440`).
Classes meet Monday through Thursday. For other cohorts, enter a verified day
ID from your Pursuit calendar. Your data stays on your computer.

## Run and configure

The app runs locally; it is not a hosted service. It can run alongside the
original assignment helper on port 4781.

Settings stores credentials in an ignored local `.env`; the UI never returns
your token. Tokens may expire, in which case update yours locally. Never paste a
real token in an issue, commit, screenshot or shared chat.

## Study tools

- Fetch today's curriculum and reported task completion, or import a specific
  verified historical day in Settings.
- Daily Markdown notes, saved lesson sources, personal annotations and preserved
  existing notes on repeated imports.
- Search, self-test cards, spaced review, a concept map and weekly recap.
- Assignment status, links back to Pursuit, and separate **Resources** and
  **Deliverables** sections, with genuine work left to you.
- Saved-day sorting, relative date labels, and read-only **Sync with Pursuit** to fill gaps and refresh saved curriculum.
- Optional **Tell me more** buttons below assignment and sourced concept study
  sections. Expansions persist and are included in Markdown copying and exports.
- Obsidian Markdown previews, ZIP export, and manual vault sync. Sync adds missing
  daily notes and reports conflicts while preserving existing files. The vault
  selection lasts while the export panel is open. After syncing, use **Open in
  Obsidian** for a note in a vault already opened in Obsidian.
- Saved import history and a bounded historical backfill command.

Study notes use offline curated concept material and preserved curriculum text.
The default import does not call an AI service. The catalog is finite; unfamiliar topics may
have lesson notes without a substantive curated deep dive. Completion is what
Pursuit reports, not independent evidence of completed external work.

Current-day discovery still uses a bounded candidate ID scan through a verified
GET route, then validates returned date, ID and cohort. A supported day-listing
endpoint is not yet known. Missing or unverified dates fail closed.

```sh
# Offline sample, no credentials or network
npm run daily -- --fixture --dry-run

# A verified historical day using the cohort in your local configuration
npm run daily -- --day 1648 --dry-run

# Import the known L1/L2 history, without submissions
npm run history:backfill -- --from 2026-07-06 --through 2026-10-08 --min-day 1400 --max-day 1648 --cohort 'L2 - September 2026' --cohort 'L1 - July 2026'
```

The L1/L2 names and IDs above are examples from the verified cohort contracts
used to develop this app; use identities available to your own account. L1
assignments end August 27, with L2 beginning September 21 after a module break.
Backfill candidates are bounded at 500 GETs per run; partial coverage is reported.

## Updates from the original repository

Desktop downloads check for updates and link to the new release from **Settings
→ App updates**. Close the app before installing the new version. Replace the
app in Applications on macOS or run the new installer on Windows. The desktop
app saves your data separately in `~/Library/Application Support/Pursuit Study
Companion` on Mac and `%LOCALAPPDATA%\Pursuit Study Companion` on Windows.
Source checkouts keep their own data in the repository folder.

### Source checkout updates

The canonical release repository is configured in **updates.json**:
`https://github.com/Jonathan-Gaal/pursuit-study-companion`. Student installs use a
clean `main` branch. Public visibility is needed for credential-free updates.

The app automatically checks **published stable GitHub Releases** on startup
and every 30 minutes, rather than every development commit. Returning to the app
refreshes its cached status and starts a check if one is due. **Check for updates**
requests an immediate check. Each release has a version such as `0.1.0`, an immutable-by-policy `v0.1.0`
tag, and release notes. Settings shows installed and latest published versions. A newer release is
reported even if local source edits prevent installing it. See
[the release guide](docs/RELEASING.md) for publishing commands and checks.

**Update & restart** approves the exact displayed release commit. The worker
revalidates the canonical tag, release version, clean branch, and fast-forward
ancestry; it then updates source, installs locked dependencies, rebuilds the
browser app and macOS helper where applicable, and restarts the server. Reopen
the macOS window after updates that change the native helper.

Ignored local credentials, study notes, SQLite history, annotations, and review
progress stay on each student's device. Releases that track local-data paths are
blocked. Local code edits, divergent history, and moved release tags stop updates;
the app never resets, stashes, discards, or pushes student changes.

If install/build fails after a fast-forward, source may already have advanced.
The app does not promise an automatic rollback. Read `.runtime/update-state.json`
and recover in the repository folder with:

```sh
npm ci --include=dev --ignore-scripts
npm run dashboard:build
npm start
```

If a worker is interrupted and leaves locks, verify no study/updater process is
running before removing its `.runtime/update.lock` or `.runtime/study-run.lock`.
Do not bypass locks while an operation is active.

Git's [fast-forward-only merge](https://git-scm.com/docs/git-merge) rejects a
diverged history. [npm ci](https://docs.npmjs.com/cli/v11/commands/npm-ci/)
installs the lockfile's dependency tree and fails when it disagrees with package
metadata. The app uses both as update guardrails.

## Your local data

`study-notes/` stores generated Markdown, `state/` stores local JSON/SQLite
history and annotations, and `.runtime/` stores locks, exports and update state.
These paths and `.env` are ignored by Git. Back them up yourself before moving
machines. Every student starts with an empty history; nobody's personal notes,
credentials or Pursuit conversations ship in this repository.

## Development and publishing

To estimate adoption without adding app telemetry, see
[GitHub adoption metrics](docs/ADOPTION-METRICS.md).

```sh
npm run dev
npm run typecheck
npm test
npm run dashboard:build
```

The shared source includes only sanitized/synthetic fixtures. Tests need no live
credentials or Pursuit network access. GitHub CI checks tests, types and build.
Before publishing, configure `updates.json`, review all tracked files, verify the
read-only app using your own local account, and publish the clean `main` branch.
This is an unofficial student tool, not a supported Pursuit product. Obtain the
supported day-listing/authentication contracts before claiming durable API support.

## Optional AI study expansions

To use **Tell me more**, configure your own `GEMINI_API_KEY` and
`GEMINI_FREE_TIER_CONFIRMED=true` in the ignored local `.env`, then restart the
app. An optional `GROQ_API_KEY` with `GROQ_FREE_TIER_CONFIRMED=true` enables one
fallback when Gemini generation fails. See `.env.example` for model settings.
Use a free-tier/unbilled project; the app cannot verify billing from a key.
Settings preserves these local options without returning keys to the browser.
No keys, notes or student data are copied from the assignment automation app.

Each click asks a dedicated study tutor for deeper mechanisms, worked examples,
trade-offs or failure modes. It includes all eligible notes and previous
expansions for that day, tracks covered subtopics, and rejects repeated subtopic
labels or copied paragraphs. Semantic repetition is discouraged by the prompt,
not perfectly detectable. Input is never silently truncated. Calls, response
sizes and timeouts are bounded; each click makes at most one Gemini and one
Groq attempt, without automatic retries or paid fallback.

Expansions are saved locally in `study-notes/YYYY-MM-DD.md.expansions.json`,
leaving original Markdown intact. Concurrent generations are locked per day.
Assessments and weekly surveys are excluded from model context and cannot be
expanded. The tutor generates study material only: it never answers assignment
questions, generates submission responses, converses with Pursuit or writes to
Pursuit. If no provider is configured, existing offline study tools still work.

Signing in and clicking **Sync with Pursuit** both check for published curriculum
through today, including gaps before the first saved day. A fresh install
starts by verifying its configured day IDs. Sync adds days to the sidebar and
refreshes reported completion. Select a saved day and choose **Generate this
day’s study report** when you want notes for it. Existing notes are preserved.

Discovery uses bounded reads against known curriculum IDs. The app reports
partial coverage if Pursuit denies access or the scan reaches its budget.

## Sign in to Pursuit on macOS

`npm start` now opens a native macOS window. The first launch compiles the wrapper
using Xcode Command Line Tools (`xcode-select --install` if missing). Node and Git
are still required; this is a local wrapper, not a standalone installer.

In Settings, select your cohort and save the verified day IDs (the token field can stay
blank), then click **Sign in to Pursuit**. Sign in yourself in the Pursuit window.
The helper observes a successful authenticated request to Pursuit's known API,
verifies the captured session using an existing allowlisted GET, and only then
saves the token in the owner-only, ignored local `.env`. Successful sign-in starts
the existing read-only sync. Saved study notes are preserved. Verification needs
a saved live task or configured cohort/day anchor; no authentication endpoint is
guessed. Passwords are never collected by the companion. The sign-in window uses
an ephemeral session, independent of Chrome or Safari. If verification fails,
close and reopen sign-in to retry; no new credential is saved.

`npm run start:macos` builds and opens the wrapper directly.
`npm run start:browser` keeps the browser interface on macOS. Windows and Linux
continue to use the browser through `npm start` and local token setup. Browser
dashboards cannot read a Pursuit browser session. The generated `.app` and Swift
cache are local ignored artifacts. No assignment, completion, or conversation
writes are added by this sign-in feature.

### Display languages

Use the language selector at the top for English, French, Russian, Simplified Chinese, Spanish, or Bengali. The choice is saved in this browser. Interface labels, instructions, empty states, and common counted messages use the local translation catalog; dates use the selected locale.

Changing or restoring the display language uses the built-in catalog. Click **Translate visible text with AI** to send eligible visible lesson text and study notes to your configured AI provider. The same button can translate more eligible text on longer pages. Translation uses the existing locally configured, confirmed-free Gemini provider first and one confirmed-free Groq fallback per batch. No provider request is made without its free-tier confirmation flag; the application cannot verify billing tier from a key. A pass allows at most three batches (64 entries and 18,000 source characters each), with no automatic retries. Provider failures leave originals visible.

Translations are display-only and cached in memory for the current browser session, with bounded cache sizes. Saved Markdown, search indexes, personal drafts, exports, copied source material and Pursuit actions continue using original content. Switching to English restores the source display. Code blocks, inline code and link destinations are masked before provider calls and checked on return; Markdown line/heading structure must also match. Some technical identifiers and names intentionally remain unchanged.

The local translation API verifies submitted text against eligible saved curriculum, safe study sections/expansions, or an interface-source allowlist before any provider call. Assessment and weekly-survey content, private annotations (including annotation search results), form values, and unrecognized text are excluded. Unexpected output fails closed to the original display. Imported days are bounded to the newest 365 and study-note inspection to 8 MiB; text outside that source window may remain in its original language. This feature never writes to Pursuit.
