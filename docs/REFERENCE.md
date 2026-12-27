# Execution reference

## Architecture

The CLI and stdio server share src/core.ts. Zod validates settings and journey JSON. src/lifecycle.ts owns explicitly started processes. src/engine.ts owns Chromium, network policy and capture. src/checks.ts handles additional actions and assertions. src/store.ts handles fixed artifact paths and disk fingerprints. src/model.ts validates records and compares criteria. src/report.ts produces offline HTML and JSON. src/visual.ts reads two stored PNGs. Local administrative actions stay in the CLI.

## Commands and MCP

Run from the workspace root. Use `node dist/cli.js` from source or `npx --no-install afterburn` after local installation. Add `--json` to data commands for a single JSON response. Use forward slashes in journey names. Quote paths containing spaces.

| CLI arguments | MCP name and arguments | Result |
|---|---|---|
| doctor | doctor `{}` | Versions, browser launch, workspace, lockfiles, known scripts and port probe if configured |
| validate journeys/inbox.json | validate `{"file":"journeys/inbox.json"}` | Schema validation, name, steps, digest. No browser |
| run journeys/inbox.json | run `{"file":"journeys/inbox.json"}` | New run and receipt |
| get UUID | get `{"id":"UUID"}` | Saved observations and limitations |
| replay UUID | replay `{"id":"UUID"}` | New run using the original stored journey |
| compare FIRST SECOND | compare `{"id":"FIRST","other":"SECOND"}` | Criteria change, conditions, outcomes and step comparison |
| report UUID | report `{"id":"UUID"}` | Fresh HTML/JSON paths, stale flag, warning and comparison |
| artifact UUID 5 | artifact `{"id":"UUID","step":5}` | PNG from a recorded step. CLI base64, MCP image content and MIME metadata |

Start stdio with `node dist/cli.js mcp` using a trusted root. Tools return structuredContent plus text or image content. Invalid requests return tool errors. Inspect the run status even on a successful protocol call. MCP cannot start arbitrary apps, manage skills or delete evidence. The client controls approval. For slow journeys adjust the client's request deadline. See [client setup](../README.md#codex).

CLI-only operations

- `init` creates afterburn.json exclusively. `runs` lists recorded runs and unreadable entries.
- `skills list`, `skills install codex`, `skills check codex`. Substitute claude for Codex. Bare skills preserves the original Claude install behavior. Install never replaces existing copies. Check compares bytes and exits 2 on missing or different files. Review local edits before manually updating.
- `matrix journeys/quality.json 375x812 1280x720 --managed` executes sequentially at one to six initial sizes, returning every run ID and report. Repeat for each file. Explicit viewport steps override initial dimensions.
- `visual BASELINE CURRENT 6` compares exact decoded RGBA pixels at an explicit screenshot step of two passing runs. Criteria, settings, environment and dimensions must agree. Select a baseline only after reviewing it. Approval is the explicit UUID choice. No baseline file is overwritten. Retain both IDs and review pixel differences manually.
- `prune UUID` previews a single run's files and dependent IDs. `prune UUID --confirm` permanently removes only recognized files in that run. Linked replays, unexpected files or links prevent deletion. Remove dependent runs first only if their evidence is no longer needed. No automatic expiration.

Exit 0 indicates success, 1 a failed journey or visual difference, 2 invalid input, blocked/incomplete work or runtime error. get mirrors the stored status. compare and report exit for successful analysis, even for failed records. A mixed matrix gives incomplete work precedence. Failed, blocked, skipped and not run are distinct. After a failed step later steps remain not run. Skipped is reserved for explicitly omitted recorded work.

## Optional settings

```json
{
  "version": 1,
  "timeoutMs": 3000,
  "viewport": {"width": 1080, "height": 720},
  "video": false,
  "app": {
    "command": "node",
    "args": ["examples/inbox.mjs"],
    "cwd": ".",
    "origin": "http://127.0.0.1:4286",
    "readyPath": "/",
    "startupMs": 5000
  }
}
```

No file means these defaults without app. App cwd defaults to the project root, readiness to / and startup to 10000 ms (500–60000 allowed). Unknown keys and versions fail validation. Keep the old file, generate a fresh version in a scratch workspace, migrate fields manually and run doctor. There is no automatic rewrite. Legacy run records may lack build, settings or schema metadata.

Precedence is defaults, project afterburn.json, then explicit CLI options. Replay restores the previous initial viewport. Subsequent viewport steps always win. run, replay and matrix accept `--timeout=MS` (250–15000 per action), `--video` and `--managed`. Reapply desired flags on replay. Navigation uses the larger of eight seconds and the action timeout, routed fetches have an eight-second deadline, screenshots 2.5 seconds and axe 15 seconds.

Managed startup requires reviewed configuration, an available matching origin and a direct foreground executable. No shell interpolation. Use node with a JS entry point rather than shell wrappers, daemonizers or process trees. The child inherits the environment. Readiness requires a 2xx GET without redirection. The runner signals only its own direct child on normal exit or cancellation, then escalates if still alive. Windows may terminate directly. A forced parent kill cannot guarantee cleanup. Default external mode leaves the app alone. Never point a readiness check at a mutating route.

### Build identity

A cooperating app can return `X-Afterburn-Build` on explicit navigate responses. Use 1–128 letters, digits, underscores, dots or hyphens. Set optional top-level `expectedBuild` to an independent identifier from your build. Each explicit navigation is checked and the last signal recorded. Missing or different required IDs block interaction and flag evidence as potentially stale. Without an expectation the signal is reported or unknown. The inbox server hashes the HTML it cached at startup. This does not cover its server code, asset dependencies or later client navigation.

The workspace SHA-256 includes relative file names and file digests at start and finish, including untracked files, excluding links, .git, .afterburn, node_modules, dist, coverage, .env-prefixed and .tgz entries. Git HEAD and dirty status are optional. Filesystem separators and local settings can change a digest. A matching ID is cooperative evidence only. A stale disk snapshot cannot establish what is running. Rebuild or restart and verify independently.

Worked example with the inbox fixture (`examples/inbox.mjs` + `journeys/inbox.json`) and synthetic `expectedBuild` values:

| Scenario | `X-Afterburn-Build` | `expectedBuild` | `build.status` | Exit code |
|---|---|---|---|---|
| Missing required header | *(absent)* | `build-001` | `missing` | `1` |
| Mismatched ID | `build-000` | `build-001` | `mismatch` | `1` |
| Matching cooperative ID | `build-001` | `build-001` | `match` | `0` |

## Journey format

Use a JSON object with name, origin and steps. See [the controls example](../journeys/quality.json). Single-level journeys/ filenames begin with an alphanumeric character and contain letters, digits, spaces, underscores or hyphens plus .json. Limit 64 KiB, 2–30 steps. Start with navigate and include an assertion. Only canonical HTTP(S) origins on localhost, 127.0.0.1 or [::1], without a trailing slash. No remote opt-in in this release. Paths start with one slash. No executable steps.

| action | Fields and semantics |
|---|---|
| navigate, url | path with query/hash. Navigate loads a page. url waits for the exact URL |
| click | role button or link and exact name |
| fill, value | exact label and value. Fill writes, value asserts |
| select | label and option by visible option label |
| check, uncheck | label for checkbox |
| key | key from Tab, Shift+Tab, Enter, Space, Escape, ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Home, End, Backspace |
| visible, hidden | exact text. Hidden includes absence |
| text, count | role and optional exact name plus text or numeric count |
| focused, disabled | role and optional name. disabled requires a boolean disabled field |
| viewport | width 240–1920, height 240–1440 in CSS pixels |
| upload | label, simple filename ending in .txt and synthetic content up to 2048 characters. No disk file reads |
| screenshot | saves a viewport PNG |
| layout | flags horizontal document overflow or controls outside the viewport. Manual review remains necessary |
| accessibility | runs axe in the current state. Review incomplete checks and manually test keyboard, screen-reader and visual access |
| clean | checks console errors, page errors, HTTP errors and failed requests observed so far. Optional ignore is a list of up to ten exact messages. Place after a state assertion. Inspect exclusions and late traffic manually |

Role assertions support button, link, textbox, combobox, checkbox, listitem, heading, status and list. Use unique targets except for count. Capture is bounded to 30 log entries and the first 100 browser issues plus a truncation marker. Avoid real data.

## Evidence and troubleshooting

Runs live in `.afterburn/runs/UUID/`. Preserve run.json, journey.json and referenced PNG and WebM artifacts for replay and report generation. HTML contains its screenshot and optional video bytes and works alone offline. JSON references companion artifacts. Videos need Playwright FFmpeg and are limited to 32 MiB per run. Never share without review. Regenerating report uses a new filename. A successful retry only establishes observed behavior. A reported change in conditions may be unrelated to the fix.

If doctor fails, check Node 24, npm ci, the Chromium download and OS dependencies. Use npm.cmd and npx.cmd on Windows when PowerShell blocks scripts. For blocked startup inspect the app origin, ready path and logs. Stop your own existing server or use external mode. A redirect, separate API origin or WebSocket may be blocked. A matching port alone does not establish readiness. For stale evidence inspect settings, build signal and both workspace fingerprints, then rerun the original ID. See [security boundaries](../SECURITY.md).
