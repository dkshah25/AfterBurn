# Release notes

## Expanded alpha candidate · unreleased

Same package identity, expanded local distribution. Existing checkout journeys and legacy records remain readable. New capabilities include versioned configuration, explicit CLI startup, cooperative build checks, eight MCP tools, viewport matrices, keyboard and axe checks, PNG comparison, offline video and deliberate retention. The 20 shared skill procedures have different verification levels. See [the support matrix](docs/SKILLS.md). All hosted platform results and Claude skill execution remain unverified.

## v0.1.0-alpha — local candidate for developer testing

Run a loopback browser journey, preserve failure evidence and replay the same criteria. Review HTML and JSON locally. The package includes the CLI, stdio MCP server, synthetic checkout and three project skills. Install the local tarball using [the README](README.md#use-it-in-another-project). No registry release is required.

- Windows x64 validation covered the checkout and an independent task filter. CLI and SDK MCP calls reproduced the failure and replayed unchanged checks after correction.
- A stale server exposed misleading wording. Receipts now say “Passed on replay” and warn that a workspace fingerprint cannot verify the running build. Confirm the served build yourself.
- Claude Code connectivity was checked separately. Autonomous skill use, Linux, macOS and hosted CI results remain unverified.

Please try one synthetic journey in a disposable project and report any difference between visible behavior and the receipt. Keep raw evidence private.
