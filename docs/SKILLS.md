# Skill support matrix

All 20 instructions are authored and installed in the local Codex project. Each linked SKILL.md includes prerequisites, example and completion checks. The middle column lists deterministic support exercised on Windows, including negative fixtures. It does not establish the quality of model judgment. Agent-led audit, impact selection and repair decisions have no automatic coverage oracle.

| Skill | Supporting behavior checked | Model-directed procedure |
|---|---|---|
| [project-doctor](../skills/project-doctor/SKILL.md) | doctor reports runtime and readiness inputs | Unverified |
| [first-run](../skills/first-run/SKILL.md) | packaged clean install | Unverified |
| [journey-author](../skills/journey-author/SKILL.md) | journey validation and invalid schemas | Unverified |
| [walkthrough](../skills/walkthrough/SKILL.md) | observed step failure | Yes |
| [bug-replay](../skills/bug-replay/SKILL.md) | unchanged replay | Yes |
| [repair-loop](../skills/repair-loop/SKILL.md) | retained failed retry and corrected replay | Unverified |
| [responsive-check](../skills/responsive-check/SKILL.md) | overflow fixture | Unverified |
| [keyboard-check](../skills/keyboard-check/SKILL.md) | focus and Enter | Unverified |
| [accessibility-check](../skills/accessibility-check/SKILL.md) | axe including button-name | Unverified |
| [ui-state-check](../skills/ui-state-check/SKILL.md) | forced states and saved status | Unverified |
| [console-network-check](../skills/console-network-check/SKILL.md) | console and HTTP 404 | Unverified |
| [visual-diff](../skills/visual-diff/SKILL.md) | zero and positive pixel counts | Unverified |
| [journey-matrix](../skills/journey-matrix/SKILL.md) | viewport and blocked rows | Unverified |
| [acceptance-audit](../skills/acceptance-audit/SKILL.md) | stored assertions for audit | Unverified |
| [change-impact](../skills/change-impact/SKILL.md) | inventory and relevant keyboard journey | Unverified |
| [build-identity](../skills/build-identity/SKILL.md) | expected header match and mismatch | Unverified |
| [evidence-compare](../skills/evidence-compare/SKILL.md) | changed criteria and comparisons | Unverified |
| [release-receipt](../skills/release-receipt/SKILL.md) | offline receipt and stale workspace | Yes |
| [demo-director](../skills/demo-director/SKILL.md) | embedded WebM | Unverified |
| [ci-handoff](../skills/ci-handoff/SKILL.md) | local gates and synthetic reports | Unverified |

The first six entries are foundation, the next seven browser quality and the last seven evidence and delivery. Start the checkout with npm run demo or inbox with node examples/inbox.mjs from source unless using reviewed managed settings. Stop the fixture afterward. Replace UUID tokens with real output. Source-only first-run and ci-handoff procedures need the full checkout.

| Environment | Discovery and tools | Explicit native invocation | Automatic selection |
|---|---|---|---|
| Codex desktop bundled CLI 0.179.0, Windows | 20 enabled repo skills and eight MCP tools in a fresh isolated trusted app server. validate called successfully | Unverified. Three procedures explicitly read and followed in this session | Unverified |
| Claude Code | Project copies checked. Earlier alpha connection only | Unverified | Unverified |
| SDK stdio client | Request and response tests including real browser replay | Not applicable | Not applicable |

Windows x64 and headless Chromium were exercised. Linux and macOS are configured in CI only. No hosted job or other browser is claimed. Real client validation must record a transcript showing skill loading separately from a successful MCP call.
