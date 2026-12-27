#!/usr/bin/env node
const help = `AFTERBURN  /  Give your AI agent a finish button.

afterburn skills [list|install|check] [codex|claude]   Default install claude, keep existing files
afterburn init                     Create afterburn.json if absent
afterburn validate journeys/x.json Check a journey without running
afterburn runs                     List local records
afterburn matrix FILE 375x812 1280x720  Run at 1–6 initial sizes
afterburn visual BASELINE CURRENT STEP  Compare approved screenshot pixels
afterburn compare BEFORE AFTER     Compare two run UUIDs
afterburn artifact UUID STEP       Read a screenshot as base64 JSON
afterburn prune UUID [--confirm]   Preview or delete one unreferenced run
afterburn doctor                   Check browser launch and versions
afterburn run journeys/name.json   Run a loopback journey and save evidence
afterburn get UUID                 Read a stored run
afterburn replay UUID              Run identical steps and compare
afterburn report UUID              Write another HTML and JSON receipt
afterburn manifest UUID            Compute SHA-256 manifest of run artifacts
afterburn handoff UUID             Export portable cross-agent handoff packet
afterburn mcp                      Serve MCP over stdio

run/replay/matrix accept --managed to start a reviewed app, --timeout=MS (250..15000), --video.
Use --json for machine output. Run from the workspace root.
Exit 0 success, 1 failed or pixel difference, 2 blocked/incomplete or invalid input.`;
const args = process.argv.slice(2);
const json = args.includes("--json");
const flags = args.filter(
  (a) => a.startsWith("--") && a !== "--json" && a !== "--help",
);
const [cmd, arg, ...extra] = args.filter(
  (a) => a !== "--json" && !flags.includes(a),
);
const output = (v: unknown) =>
  console.log(JSON.stringify(v, null, json ? 0 : 2));
try {
  for (const flag of flags)
    if (!(
      ((cmd === "run" || cmd === "replay" || cmd === "matrix") &&
        /^--(managed|video|stop-on-fail|timeout=\d+)$/.test(flag)) ||
      (cmd === "prune" && flag === "--confirm")
    ))
      throw Error("Invalid flag " + flag);
  const timeoutMs = Number(
    flags.find((f) => f.startsWith("--timeout="))?.split("=")[1] ?? 3000,
  );
  if (timeoutMs < 250 || timeoutMs > 15000)
    throw Error("timeout must be 250..15000");
  const opts = {
    managed: flags.includes("--managed"),
    video: flags.includes("--video") || undefined,
    timeoutMs: flags.some((f) => f.startsWith("--timeout="))
      ? timeoutMs
      : undefined,
  };
  if (cmd === "visual" && arg && extra.length === 2) {
    const result = (await import("./visual.js")).visual(
      arg,
      extra[0],
      Number(extra[1]),
    );
    output(result);
    if (result.changed) process.exitCode = 1;
  } else if (cmd === "matrix" && arg && extra.length && extra.length <= 6) {
    const { viewport } = await import("./config.js");
    const { invoke } = await import("./core.js");
    const sizes = extra.map((size) => {
      if (!/^\d+x\d+$/.test(size)) throw Error("Use WIDTHxHEIGHT");
      const [width, height] = size.split("x").map(Number);
      return viewport.parse({ width, height });
    });
    const controller = new AbortController();
    for (const signal of ["SIGINT", "SIGTERM"])
      process.once(signal, () => controller.abort());
    const runs = [];
    for (const size of sizes) {
      if (controller.signal.aborted) {
        runs.push({ size, status: "not run" });
        continue;
      }
      const r = await invoke("run", arg, controller.signal, "", {
        ...opts,
        viewport: size,
      });
      if ("report" in r)
        runs.push({ size, id: r.id, status: r.status, report: r.report });
    }
    output({ runs });
    if (runs.some((x) => x.status !== "passed"))
      process.exitCode = runs.some(
        (x) => x.status !== "failed" && x.status !== "passed",
      )
        ? 2
        : 1;
  } else if (cmd === "init" && !arg)
    output((await import("./config.js")).init());
  else if (cmd === "runs" && !arg)
    output((await import("./store.js")).listRuns());
  else if (cmd === "prune" && arg && !extra.length)
    output(
      (await import("./store.js")).prune(arg, flags.includes("--confirm")),
    );
  else if (!cmd || cmd === "--help" || cmd === "-h") console.log(help);
  else if (cmd === "skills") {
    const { skillNames, installSkills } = await import("./store.js");
    if (arg === "list" && !extra.length) output({ skills: skillNames });
    else if (
      (!arg || arg === "install" || arg === "check") &&
      extra.length <= 1
    ) {
      const info = installSkills(extra[0], arg === "check");
      output(info);
      if (info.missing.length || info.different.length) process.exitCode = 2;
    } else throw Error("See afterburn --help");
  } else if (cmd === "manifest" && arg && !extra.length) {
    output((await import("./store.js")).manifest(arg));
  } else if (cmd === "handoff" && arg && !extra.length) {
    output((await import("./store.js")).handoffExport(arg));
  } else if (cmd === "mcp" && !arg && !json)
    await (await import("./mcp.js")).serve();
  else {
    const { commands, invoke } = await import("./core.js");
    const command = commands.find((c) => c === cmd);
    if (
      !command ||
      extra.length !== (cmd === "compare" || cmd === "artifact" ? 1 : 0) ||
      Boolean(arg) !== (command !== "doctor")
    )
      throw Error("Invalid arguments. See afterburn --help");
    const controller = new AbortController();
    for (const signal of ["SIGTERM", "SIGINT"])
      process.once(signal, () => controller.abort());
    const result = await invoke(
      command,
      arg,
      controller.signal,
      extra[0],
      opts,
    );
    if ("status" in result) {
      process.exitCode =
        result.status === "passed" ? 0 : result.status === "failed" ? 1 : 2;
      if (!json) {
        console.log(
          result.status.toUpperCase(),
          result.journey.name,
          result.id,
        );
        result.results.forEach((s, i) =>
          console.log(
            i + 1,
            s.status,
            Object.values(result.journey.steps[i]).join(" "),
            s.error ?? "",
            s.observed ?? "",
          ),
        );
        console.log('Replay: node "' + process.argv[1] + '" replay', result.id);
        if ("report" in result)
          console.log(result.report.html, "\n" + result.report.warning);
        else console.log(result.limitations.join(" "));
      }
    }
    if (json || !("status" in result))
      console.log(JSON.stringify(result, null, json ? 0 : 2));
  }
} catch (e) {
  const error =
    (e as NodeJS.ErrnoException).code === "ERR_MODULE_NOT_FOUND"
      ? "Missing dependency or build. Run npm ci and npm run build in the checkout. " +
        String(e)
      : String(e);
  if (json) console.log(JSON.stringify({ error }));
  else console.error(error);
  process.exitCode = 2;
}
