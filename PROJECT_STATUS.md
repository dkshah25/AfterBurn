# AFTERBURN implementation record

Windows x64, Node 24.16.0. No AGENTS.md or Git repository at inspection. Existing CLI doctor launched Chromium 161.0.8219.4. Kept the TypeScript core, stdio SDK, local storage and checkout. Baseline gaps include disk-only freshness, external-only startup, six journey actions and three skills.

## Ordered backlog and gates

1. Baseline inspected. Preserve legacy journeys, exit codes and receipts.
2. Configuration, lifecycle, identity and evidence. Test invalid config, explicit startup, cleanup, mismatched builds and unchanged replay via CLI/MCP.
3. Foundation depends on shared commands. Validate skill metadata, installation and examples.
4. Browser pack depends on journey primitives. Test controls, axe, viewport, console, video and pixels.
5. Evidence skills depend on comparisons and artifacts. Check examples and portable output.
6. Integrate SDK, independent app and fresh tarball under a path with spaces.
7. Document results separately from unobserved hosted CI and model/client claims. No publication.

Phase 2 checkpoint. Added src/config.ts and lifecycle.ts, extended engine/model/store/core/CLI/MCP/report and added inbox fixture. npm run build and node --test tests/managed.mjs passed on Windows. Verified existing listener protection, timeout, abort, matched and mismatched cooperative headers, CLI overrides and linked-run deletion guard. Next gate is SDK and skill installation.

Phase 3 checkpoint. Added project-doctor, first-run, journey-author and repair-loop to the three shared skills, CLI install/check/list and scripts/package-check.mjs. Six workflow groups passed including SDK artifact and comparison calls, both clients' skill copies and legacy behavior. Offline packed install exercised six inbox steps in a fresh temporary directory. Next gate is browser quality.

Phase 4 checkpoint. Added checks.ts, visual.ts, quality fixtures, video export and tests/quality.mjs. Fixed a select label exposed by the first browser run. The rerun passed controls, state transitions, keyboard activation, expected axe violations, overflow and network negatives, matrix, intentional PNG changes and offline exported video bytes. Browser quality skills use those same journeys. Next gate is evidence workflows and catalog checks.

Phase 5. Added the six remaining delivery procedures and tests/catalog.mjs. Audit and impact analysis are agent instructions, not automatic coverage inference. CI handoff uses local fixture reports and never uploads by default. Next gate is catalog and release integration.

Phase 6 integration. TypeScript, Prettier and all nine test groups passed. Independent task fixture passed including the deliberate stale-server scenario. Disposable checkout reproduced failure twice and passed nine unchanged steps after reference edit. All 20 project skills matched installed files. Isolated fresh Codex app-server listed 20 and returned a real validate result over MCP. No new model session, no global changes. Next gate is final manifest and package installation after docs.

## Phase 7 handoff

The expanded alpha is built. Updated README, REFERENCE, SKILLS, SECURITY, CONTRIBUTING, CHANGELOG, THIRD_PARTY, validation, templates, CI and synthetic receipt screenshot. The source checkout retains earlier builds for comparison. Use .afterburn/candidate/afterburn-local-0.1.0-alpha.tgz for this milestone. Exact runs, tests and hashes are in VALIDATION.md. Nine test groups, independent validation and offline tarball check passed. No publishing or remote work.

Known limits. Windows x64 Chromium only observed. Loopback only, including for project settings. No general remote origin opt-in, multi-browser parity, trace recording, descendant process supervision, independent build attestation or certification of accessibility. Video is opt-in. Skills are guidance composed over shared tools. Only three have model-directed evidence. Activation in a fresh native chat and automatic selection require separate observations. Historical videos use older wording.

Next task. In a new trusted Codex chat with the source checkout and node examples/inbox.mjs running, explicitly invoke $keyboard-check for journeys/keyboard.json. Inspect the transcript for skill loading, actual tool calls, the screenshot before Enter and the saved status. Record focus-ring review separately. Stop the server and add only observed facts to docs/SKILLS.md. Then test automatic selection in a separate chat without naming the skill. No new subscriptions or global settings needed for these checks if the existing Codex session has the project tools.
