# AFTERBURN

**Give your AI agent a finish button.**

Exercise a real browser journey, save the failure, review a small edit and replay the original assertions. The local receipt shows the exact step that failed, the observed page, the replay and the work never attempted.

[Quickstart](#quickstart) · [Codex](#codex) · [20 skills and validation status](docs/SKILLS.md) · [CLI, MCP and journey reference](docs/REFERENCE.md) · [Security](SECURITY.md)

![Actual checkout replay comparing the original $100 total with the corrected $80 total, with running build unverified](docs/checkout-replay.png)

## Quickstart

Use a trusted source checkout, Node 24 LTS and npm. Initial dependency and Chromium downloads may take several minutes. `playwright` and `@axe-core/playwright` are runtime dependencies because the CLI and MCP server launch local Chromium to execute journeys and run accessibility audits. No global install, toolkit account, telemetry, model or separate API key. After setup the local examples run offline. Your agent uses its own allowance or API plan. Local compute and disk usage are yours.

```sh
npm ci
npm run build
npx --no-install playwright install chromium --only-shell
node dist/cli.js doctor
npm run demo
```

Leave the synthetic shop running at http://127.0.0.1:4173. Open a second terminal at the same root.

```sh
node dist/cli.js run journeys/checkout.json
```

**Expect exit 1.** SAVE20 is accepted but the $100 total stays unchanged. Step 5 expects $80. Copy the failed UUID. Run `node dist/cli.js replay FAILED_UUID` to reproduce it. Apply this known fixture correction in [demo/pricing.json](demo/pricing.json). The app reloads it on each request.

```diff
-{"SAVE20": 0}
+{"SAVE20": 20}
```

```sh
node dist/cli.js replay FAILED_UUID
```

Expect nine passing steps including the $80 receipt. Open the printed `.afterburn/runs/NEW_UUID/report.html` directly. The JSON is alongside it. Restore the seed to 0 and stop the shop with Ctrl+C. The receipt now describes a previous state. The source checkout also includes a [recording guide](docs/DEMO.md).

## Beyond checkout

Start `node examples/inbox.mjs` and use another terminal. The first three commands should succeed. The last two intentionally demonstrate failures.

```sh
node dist/cli.js matrix journeys/quality.json 375x812 1280x720
node dist/cli.js run journeys/keyboard.json --video
node dist/cli.js run journeys/accessibility.json
node dist/cli.js run journeys/unnamed.json
node dist/cli.js run journeys/overflow.json
```

For managed execution, first stop the server. Review [examples/afterburn.json](examples/afterburn.json), copy it to an unused afterburn.json at the root and run `node dist/cli.js run journeys/inbox.json --managed`. Only this explicit CLI flag allows configured startup. The server reports its cached HTML digest. Use [expectedBuild](docs/REFERENCE.md#build-identity) to block a mismatch. A disk fingerprint alone cannot verify a running build.

## Codex

From the built checkout run these once. Existing local edits are kept.

```sh
node dist/cli.js skills install codex
node dist/cli.js skills check codex
```

Codex discovers project instructions under .agents/skills. In a trusted checkout add this entry once to .codex/config.toml, replacing both path tokens with your actual absolute project root using forward slashes. Keep machine-specific values local. Use an absolute path to node if your client lacks it on PATH.

```toml
[mcp_servers.afterburn]
command = "node"
args = ["PROJECT_ROOT/dist/cli.js", "mcp"]
cwd = "PROJECT_ROOT"
```

Open a fresh project chat. Restart Codex if needed. Review trust before enabling project settings. `codex mcp get afterburn` checks configuration. Ask for MCP doctor and check its workspace before running a journey. In the source checkout with a seeded shop running, try this prompt.

> Use $walkthrough on journeys/checkout.json through AFTERBURN MCP. Use $bug-replay to reproduce step 5 before one edit confined to demo/pricing.json. Replay the original UUID. Use $release-receipt to link both runs and identify unverified behavior. Stop if the skills or tools are unavailable.

Confirm actual skill loads and tool calls in the transcript. Codex discovery, MCP connectivity and model-directed work were checked separately. Native invocation and automatic selection remain unverified. See [Codex skills](https://developers.openai.com/codex/skills) and [MCP](https://developers.openai.com/codex/mcp).

## Use it in another project

Build in the source checkout and run `npm pack`. From a trusted project with package.json, replace FILE with the full local tarball path.

```sh
npm install -D "FILE"
npx --no-install playwright install chromium --only-shell
npx --no-install afterburn doctor
npx --no-install afterburn skills install codex
```

Use the absolute path to node_modules/afterburn-local/dist/cli.js for MCP, retaining the target project's cwd. Ignore .afterburn/ in Git. Review and adapt a sample from node_modules/afterburn-local/journeys into your own journeys directory. Start your app yourself. Use `npx --no-install afterburn run journeys/name.json`. Package examples that assume source paths need adaptation.

## Optional Claude Code setup

With existing eligible access only, use `node dist/cli.js skills install claude` in the source checkout, then `claude mcp add --scope local --transport stdio afterburn -- node "PROJECT_ROOT/dist/cli.js" mcp` with the actual absolute path. Check `claude mcp get afterburn` and restart the client. Try the three procedures above using slash commands instead of dollar signs. Inspect actual tool calls and edits. Claude skill execution remains unverified. No subscription is needed to use AFTERBURN itself.

## Scope

Windows x64 and Chromium were tested locally, including an independent task-filter app. Linux and macOS CI is configured but unobserved. Local loopback only. No cross-origin, redirect or WebSocket support. Automated accessibility and layout checks are partial. Reports are editable local evidence, not security attestations. Keep private screenshots, logs and recordings out of version control.

[Architecture and troubleshooting](docs/REFERENCE.md) · [Release notes](CHANGELOG.md) · [MIT](LICENSE) · [Dependency notices](THIRD_PARTY.md). Source contributors should start with CONTRIBUTING.md and VALIDATION.md. AFTERBURN is a working name. No registry availability or unique-name claim is made.
