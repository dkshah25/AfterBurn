# AFTERBURN validation

## Expanded alpha milestone · Windows x64

Node 24.16.0, Playwright 1.66.1, Chromium 161.0.8219.4. No Git metadata available here. All release paths below are private, ignored local outputs. No paid inference or hosted jobs were started.

- npm run check, npm run lint and npm test passed including production compilation and nine behavior groups. CLI tests covered config, child ownership, cancellation, header mismatch and retention. Browser tests exercised the inbox, keyboard focus, loading and disabled states, controls, synthetic upload, axe and horizontal layout. Expected failures included an unnamed button, HTTP 404, console error, overflow, stopped server and a pixel change. An offline copied HTML report decoded the PNG and contained byte-identical WebM data. Manual screen-reader testing and video playback across players remain unverified.
- node scripts/validate-independent.mjs passed. The original task-filter failure was b25cfd14-b42f-4f31-a24f-ce50998161e7. The stale process still passed against restored broken disk files, with an explicit unknown-build warning. Restarting reproduced failure. Final corrected run 29611071-5296-4c45-8e4b-96325020aa3b is under .afterburn/tasks-WmoJXK/.afterburn/runs/. All three offline report images matched saved PNGs.
- The current model followed walkthrough, bug-replay and release-receipt via CLI in .afterburn/verification-milestone. The fixture used explicit managed startup. The initial a3a4f3a8-e55c-4c0f-b8aa-d3f0516ffa91 and 772edecc-aaa9-4546-85ca-74013dfe39ab both observed $100 at step 5. One known reference edit changed SAVE20 from 0 to 20 in the copy. 597c859b-d310-4c36-b95c-457a0065c4ca passed 9/9 with unchanged criteria. Only the source fingerprint differed among recorded comparison conditions. Build unknown. [Actual screenshot](docs/checkout-replay.png).
- Fresh isolated Codex 0.179.0 app-server, temporary trusted project configuration and no inference turn. 20 enabled repository skills, eight MCP tools and a successful 18-step validate response. Discovery and tool invocation are separate from model-driven work. No native slash or dollar invocation, auto-selection, Claude skill execution, hosted Linux/macOS or hosted Windows job was observed. See [support matrix](docs/SKILLS.md).
- node scripts/package-check.mjs passed offline with cached dependencies and browser. Installed the exact 55-file tarball in a new temporary path with spaces. Checked allowlist and common credential patterns, CLI bin, Codex copies, SDK connection and validate, managed six-step browser result and report. No missing relative links found in packaged Markdown. Current local artifact is .afterburn/candidate/afterburn-local-0.1.0-alpha.tgz, SHA-256 d28d9d29861f5973efb694266122ede7545a758d02228cade58c8c003f966d22. Prior root tarballs and earlier IDs below are historical.

## Earlier independent validation

**Result** — The CLI and SDK stdio client reproduced and replayed a task-filter failure on Windows. No Claude model or skill ran. `claude.cmd auth status --json` returned `loggedIn=false` and `authMethod=none`, including outside the sandbox. No paid call or global configuration change was made.

## Reproduce from the checkout after dependency and browser installation

```powershell
npm.cmd run build
npm.cmd run check
npm.cmd run lint
npm.cmd test
node scripts/validate-independent.mjs
```

All passed. The script copies [the fixture](tests/fixtures/tasks) into a fresh ignored workspace, starts a loopback server and stops it on exit. It calls the absolute CLI path from that workspace with `run journeys/open.json --json`, `replay UUID --json` and `report UUID --json`. It starts `node dist/cli.js mcp` by absolute path and calls doctor, get, run, replay and report.

## Observations

- CLI run failed at step 4, exit 1. “Show open tasks” hid Draft agenda and left Book room visible. MCP run reproduced the observation. With the server stopped, CLI replay returned blocked, exit 2. The original failure remained unverified.
- The fixture correction changed the hidden state from open to done. After restart, MCP replay and the final CLI replay passed all six steps with identical saved journey definitions. The served HTML matched the corrected file byte-for-byte. Independently hashing index.html, server.mjs and journeys/open.json matched both endpoint snapshots for every run. Digest prefixes were `dcd8463a6647` seeded and `b8c5c0a61e62` corrected. No Git repository was available.
- The regenerated report opened offline. All three embedded images decoded and matched the referenced PNG bytes. Both run records and both saved journeys matched the JSON bundle.

Historical evidence is excluded from the distribution. The original local evidence is under `.afterburn/tasks-LfxAdZ/.afterburn/runs/`. The original ID is `7abb2f35-4a8a-4bd7-85ee-0ab0ef2fabcc`. The final folder is `523f7fe9-78be-4435-9371-40c8f2265392` with `report-ca997f47-27d2-42f4-9bb3-612bdb39494c.html` and its JSON sibling. Reruns print fresh paths.

## Defect and limits

Restoring broken source on disk while the fixed server stayed alive produced a browser pass with “Resolved” and “Matches workspace”. Restarting without editing failed. Comparison text now says “Passed on replay”. The CLI and report summaries, including MCP and JSON, explicitly warn that the running build is unverified. A pass and exit 0 describe served behavior only. The stale flag compares disk snapshots. AFTERBURN cannot automatically attest a running build. The validation script checks served bytes separately.

Reviewed all six test groups for schema and path rejection, outcome aggregation and comparisons, CLI diagnostics, browser/MCP replay and offline rendering, skill preservation and cancellation/unavailable targets. Existing skipped coverage only checked aggregation. Extended the integration assertions to reject a falsely passing record and verify skipped status through CLI, HTML and JSON using a synthetic copy. No live action emits skipped. The independent script covers the stale-server case separately from npm test.

## v0.1.0-alpha candidate

Windows x64, Node 24.16.0 and npm 11.13.0. Clean offline npm ci, type checking, Prettier, build, six test groups and the independent workflow passed again. The final independent replay was `de0580a5-091e-44f9-828e-f5010346ed8d` in `.afterburn/tasks-1JwnJK`.

Packed `afterburn-local-0.1.0-alpha.tgz` (18 files). Inspected the manifest and scanned the installed files for local paths and common credential patterns. No matches. SHA-256 for this local artifact is `08ea4e6574d1ebdc89fb9a716f2992b0cfeeeecc2e144218d4bf56f0ce8b4b3e`.

Tested the README tarball instructions in an empty temporary project outside the checkout, using cached npm dependencies and Chromium. Install, browser setup, doctor, three skill copies, seeded failure, nine-step replay, get, report and SDK stdio replay passed. Both interfaces reported 0.1.0-alpha. No authenticated skill execution. Workflow YAML parsed with all three OS targets. No hosted jobs were observed.

## Codex session validation on Windows

Codex desktop bundled CLI 0.179.0. The app server's `skills/list` reported all three project skills enabled. Each installed SKILL.md matched its shared source byte-for-byte. The normal CLI did not load the new project MCP entry. In an isolated CODEX_HOME trusting this workspace, `mcpServerStatus/list` found all five tools and `doctor` launched Chromium 161.0.8219.4. The README process-only override also passed `codex mcp get afterburn`. No global trust or configuration change.

The active Codex model explicitly read the three skill files and chose each action using observations from the previous step. Since this chat lacked native AFTERBURN tools, it sent individual `mcpServer/tool/call` requests through the installed local app server. No second inference session or scripted end-to-end test supplied these results. Automatic selection, native skill invocation and fresh desktop chat attachment were not tested.

- walkthrough — `f639c667-b229-4114-baf8-bb7700de474b` failed at step 5. SAVE20 was accepted but the total remained $100. Four steps did not run.
- bug-replay — `94a0b932-f11f-4637-aa6a-9c25046a1f45` reproduced the failure on the same fingerprint. One known fixture edit changed SAVE20 from 0 to 20. The served response contained the updated subtraction. Replay of the original UUID passed all nine steps including the $80 receipt. Journey SHA-256 remained `1434308BE44C2B74A193CF9A95EA1B072CCAC6F2DCC36FC78846CEA59E463C82`.
- release-receipt — MCP get and report confirmed unchanged criteria, matching start/end disk fingerprints and no Git metadata. Local files under `.afterburn/runs/d98b1bb2-0eca-4823-84d2-8286b596b39e/` are `report-155d64d0-f086-403b-8d9c-a95daa5c9fbb.html` and its JSON sibling. Fresh at generation, historical after restoring the seed and updating docs. The tool cannot attest the running build. Claude Code skill execution remains unverified.
