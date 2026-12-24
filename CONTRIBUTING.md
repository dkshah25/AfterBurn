# Contributing

Start with Node 24, npm ci, npm run build and the browser install in [README](README.md). No agent subscription is needed. Run npm run check, npm run lint and npm test. The test command builds and exercises Chromium and an SDK stdio client in temporary projects. Use `npx --no-install prettier --write src tests scripts` to format. Use `node scripts/validate-independent.mjs` for the separate task fixture and `npm pack --dry-run` for package inspection. CI targets Windows, Linux and macOS. Only Windows x64 was verified locally.

For a defect, add a failing test first. Keep decisions in the shared core. Preserve old evidence, synthetic input and strict validation. Explain new dependencies and any file, process or network access. Never commit real run directories.

## Add a skill

Copy [the template](docs/SKILL-TEMPLATE.md) to skills/your-name/SKILL.md. Match the lowercase hyphenated directory name and metadata. Give one narrow trigger, prerequisites, actual commands, safe stopping rules and one realistic example. List the exact skill path in package.json files. That manifest drives both installers. Extend tests/catalog.mjs and the relevant fixture tests. Update docs/SKILLS.md with observed evidence. Run node scripts/package-check.mjs to check a clean install from the packed distribution. It writes the candidate under .afterburn/candidate and may require npm network access. Include an observable success and a blocked or failing case. Validate in a disposable checkout with the named tools. Attach sanitized observations and identify any untested client behavior.

Keep pull requests focused. Describe expected and observed results, platform and checks run. Flag changes to journey semantics, permissions or stored records.
