# AGENTS.md

This file provides guidance to coding agents (Claude Code etc.) working with code in this repository. `CLAUDE.md` is a symlink to this file so Claude Code auto-loads it.

## Project

FLEB (Fast Log Entry in-Browser) is a Vue 3 + TypeScript single-page web app for ham-radio contact logging. It is a browser reimplementation of DF3CB's FLE: the operator writes free-form plaintext shorthand in a textarea, and FLEB parses each line into a QSO record and exports ADIF. Live build is deployed to GitHub Pages at https://mpolla.github.io/fleb/.

## Commands

- `npm start` — webpack-dev-server with hot reload, auto-opens browser.
- `npm run build` — production webpack build into `dist/`.
- `npm test` — runs Jest (ts-jest) over `fleb.test.ts`.
- `npx jest -t 'Parse call'` — run a single test by name (e.g., the `Parse call` block).
- `npm run deploy` — publishes `dist/` to the `gh-pages` branch via the `gh-pages` package. CI also auto-deploys on push to `master` (see `.github/workflows/webpack.yml`).

## Architecture

Two layers, intentionally decoupled:

### 1. The parser/exporter (`src/fleb.ts`)
Pure TypeScript, no Vue. This is the heart of the app and the only thing tested. It exposes:
- `makeJsonArray(text, interpolate, consecutiveserials)` — turns the multiline FLE text into an array of QSO objects. This is the main pipeline: it walks lines top-down, maintaining mutable module-level state (`MYCALL`, `MYGRID`, `DATE`, `BAND`, `FREQ`, `MODE`, `STX`, etc.) that header lines mutate and QSO lines read.
- `printAdif(qsos, raw)` — serializes a QSO array to ADIF via the local `AdiWriter` (adapted from the `adif` npm package; field types live in `src/fields.ts`).
- Per-token parsers: `parseCall`, `parseTime`, `parseMode`, `parseGrid`, `parseName`, `parseQsoComment`, `parseQsoQslMsg`, `parseSotaref`, `parsePotaref`, `parseSTX`, `parseSRX`, `parseNick`, `parseWwffref`, `detectband`.
- Post-processing helpers: `interpolateTimes`, `fillTimes`, `fixSerials` (consecutive serial numbering for contests).
- `downloadAdif` / `downloadTxt` / `downloadCsv` / `notesReset` — DOM-level actions wired to the App.vue toolbar; they read the live `<textarea id="notes">`.

The FLE text format is positional and stateful: header lines like `mycall`, `mygrid`, `operator`, `date`, a band token (`20m`), or a frequency (`14.044`) set state that subsequent QSO lines inherit until overridden. `day +` increments the date. Sigils used in QSO lines: `@name`, `#GRID`, `<qso comment>`, `{qslmsg}`, `,stx .srx` (contest serials), `pota K-1234`, `sota SM/NB-011`, WWFF `OHFF-1234`.

### 2. DXCC flag lookup (`src/flags.ts`)
A small standalone module: a `dxccFlags: Record<number, string>` table mapping ARRL DXCC entity numbers to flag emoji (~333 entries), plus `flagIcon(call)` which delegates prefix-matching to `findDxcc` from `@ham-core/fast-dxcc` and looks up the emoji by entity number. Only consumer is `src/components/QsoTable.vue`. Calls with no DXCC match (or matched to an entity intentionally omitted from the table — ITU/UN HQ, SMOM, Spratly, Scarborough Reef) fall through to a `&nbsp;&nbsp;&nbsp;` placeholder.

### 3. The Vue 3 app (`src/index.ts`, `src/App.vue`, `src/components/`)
- `index.ts` is the entry point. It mounts the Vue app and ALSO attaches `highlight-within-textarea` to `#notes` with a long list of regex/className pairs that colorize tokens live as the user types. These regexes are deliberately separate from the parser regexes in `fleb.ts` — they exist for visual feedback only and can drift from the parser's behaviour. When changing parser tokenization, update both.
- `App.vue` holds top-level state: the parsed QSO array `kdata`, the QTH grid, display toggles, and real-time/interpolation flags. It composes `FlebEditor`, `QsoTable`, `QsoStatistics`, `QsoMap`, `SyntaxHelp`.
- Panel layout: `App.vue` keeps `view: { log, list, map }` (persisted in `localStorage` as `fleb.view`; first-visit default on narrow screens is Log + List). The toolbar toggle group shows/hides panels (the last visible one can't be hidden), each panel's full-screen / exit-full-screen corner button (Material icons, as on YouTube) and Alt+1/2/3 focus one panel and restore the previous set, Alt+0 shows all. The container gets a class like `.view-log-map`, and `style.css` maps each class to `grid-template-areas`; no JS layout. The editor panel uses `v-show`, never `v-if`: it does the parsing for every other panel and the exports read `#notes` from the DOM. `QsoMap` watches its own size with a `ResizeObserver` and calls Leaflet's `invalidateSize()`. On phone-size viewports (≤600px) the full-screen button also enters an `immersive` layout: header/footer hidden, browser full screen via `requestFullscreen()` where supported (not iPhone Safari), and the panel sized to `--app-h`, the `visualViewport` height set in `index.ts`, so the editor ends above the soft keyboard. The exit icon, Alt+0/digit and the browser's own full-screen exit (`fullscreenchange`, e.g. Android back) all restore the previous panels. Desktop deliberately keeps the in-page behaviour.
- Panel sizes: `ResizeHandle.vue` is a splitter bar (drag, double click or Enter to reset, arrow keys) under each panel and, on wide screens, between the log column and the rest. Sizes are px in `sizes` (persisted as `fleb.sizes`, null = CSS default) and reach CSS only as the variables `--log-w`, `--log-h`, `--list-h`, `--map-h` on the container, set only while more than one panel is visible, so solo and immersive layouts are untouched. Minimums: log 10rem, list 5rem, map its CSS `min-height`, log column 20rem with 300px left for the other column. A list set lower than its summary plus `LIST_TABLE_MIN_REM` hides the QSO table and shows only `QsoStatistics` (`listCompact`, measured with a `ResizeObserver`).
- `SyntaxHelp.vue` is a hand-written FLE cheat sheet in a non-modal side drawer (toolbar `? Syntax`, Ctrl+/, Esc; open state in `localStorage`). It never takes focus from the textarea. It reuses the `mark.fleb-*` highlight classes from `style.css`. It is the third place to update when the parser syntax changes, after `fleb.ts` and the highlighter regexes.
- `FlebEditor.vue` owns the `<textarea>` and re-runs `parseLog` (the line-aware variant of `makeJsonArray`) on every change, pushing the QSOs up to `App.vue` via `$parent`. It runs `validateLog` from `src/validate.ts` (pure TS, unit tested) and shows the result in a fixed-height status strip under the textarea. Diagnostics on the line being typed are held back until the cursor leaves it or the user pauses for 2 s. Affected lines get a wavy underline through the highlighter's `extraRanges` hook, fed by `src/diagnostics.ts`. Export is never blocked. When adding syntax, consider whether `validate.ts` needs a rule. It also implements real-time mode (auto-prepend `hhmm` on Enter when the line has a callsign) and the F1/F2 keyboard shortcuts to insert date/time.
- jQuery is provided globally via `webpack.ProvidePlugin` because `highlight-within-textarea` requires it.

### 4. PWA layer (offline install)
FLEB is an installable, offline-capable PWA. The pieces:
- `src/pwa/manifest.webmanifest` + `src/pwa/icon.svg` / `icon-maskable.svg` — static files copied verbatim into `dist/` root by `copy-webpack-plugin` (see `webpack.config.js`). `start_url`/`scope`/icon paths are hard-coded to the `/fleb/` publicPath, same as everything else.
- The service worker is generated by `workbox-webpack-plugin` (`GenerateSW`) **in production builds only** — a SW under `webpack-dev-server` would fight hot reload. It precaches the whole app shell (webpack emits stable, unhashed filenames, so Workbox adds a content `revision` per file for cache-busting), falls back to the cached `index.html` for SPA navigations, and runtime-caches OpenStreetMap tiles (StaleWhileRevalidate). Registration lives at the end of `src/index.ts`, guarded by the `__PROD__` DefinePlugin flag.
- **Build requires the `NODE_OPTIONS=--experimental-global-webcrypto` flag** (baked into the `build` npm script) because Node 18 (EOL) doesn't expose the Web Crypto global Workbox's terser worker needs. Remove the flag once the toolchain moves to Node 20+.
- When you change what assets the app loads at runtime, the precache list regenerates automatically on build — but new cross-origin fetches (e.g. a different tile server) need a matching `runtimeCaching` rule to work offline.

### Tests
`fleb.test.ts` lives in the project root (not under `src/`). It exercises individual parser functions AND does golden-file round-trip tests: `src/test/*.txt` is parsed and compared to `src/test/*.adi`. The FLEB-emitted ADIF differs from DF3CB's FLE in the program-id header line only, so the test fixtures originally come from FLE and the test replaces `FLE_ADIF_HEADER`/`FLE_ID` with FLEB's equivalents before comparing. **When adding parser features that change ADIF output, regenerate the matching `.adi` fixture rather than hand-editing it.**

## Conventions to be aware of

- The parser uses module-level mutable state. `makeJsonArray` is not reentrant-safe; calls do not isolate state from each other within the same module load. Tests pass because Jest re-imports per test file.
- Variable and function names mix English and Finnish (`nootit` = notes, `kdata`, `lataileadif` = "download ADIF"). This is intentional — don't rename them as cleanup.
- TypeScript is configured loosely (`noImplicitAny: false`). The codebase is effectively typed JS in many places; don't introduce strict-mode breakage without intent.
- The webpack `publicPath` is hard-coded to `/fleb/` for GitHub Pages. Changing it breaks the deployed build.
