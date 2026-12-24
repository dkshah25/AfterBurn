import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  writeFileSync,
  readFileSync,
  mkdirSync,
  rmSync,
  symlinkSync,
  existsSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import { chromium } from "playwright";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { shop } from "../dist/demo.js";
import { journey, outcome, compare, file, id } from "../dist/model.js";
import { escape } from "../dist/report.js";
import { skillNames, get, picture } from "../dist/store.js";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
const cli = resolve("dist/cli.js");
const sample = JSON.parse(readFileSync("journeys/checkout.json"));
test("strict local criteria and containment", () => {
  assert(journey.safeParse(sample).success);
  for (const change of [
    { origin: "https://example.org" },
    { origin: "http://localhost@evil.com" },
    { steps: [{ action: "navigate", path: "//evil.com" }, sample.steps[1]] },
    { steps: [sample.steps[0], { action: "eval" }] },
    { steps: sample.steps.slice(0, 1) },
    { script: "bad" },
  ])
    assert(!journey.safeParse({ ...sample, ...change }).success);
  for (const s of [
    "../run",
    "journeys/../x.json",
    "C:/x.json",
    "journeys/a.json:bad",
  ])
    assert(!file.safeParse(s).success);
  assert(!id.safeParse("../outside").success);
  assert.throws(() => get("../outside"));
  assert.throws(() => picture(crypto.randomUUID(), "../outside"));
  assert.equal(escape('<script>&"'), "&lt;script&gt;&amp;&quot;");
});
test("incomplete work and changed criteria cannot resolve failures", () => {
  for (const status of ["blocked", "skipped", "failed", "not run"])
    assert.equal(outcome(["passed", status]), status);
  assert.equal(outcome([]), "not run");
  const r = (...states) => ({
    journey: sample,
    results: states.map((status) => ({ status })),
  });
  assert.deepEqual(
    compare(
      r("failed", "passed", "failed", "failed"),
      r("passed", "failed", "blocked", "failed"),
    ).rows,
    ["Passed on replay", "New failure", "Unverified failure", "Still failing"],
  );
  assert(
    compare(r("failed"), {
      ...r("passed"),
      journey: { ...sample, name: "changed" },
    }).changed,
  );
});
test("CLI diagnostics", () => {
  const invoke = (args, env) =>
    spawnSync(process.execPath, [cli, ...args, "--json"], {
      encoding: "utf8",
      env,
    });
  assert.equal(invoke(["get", "../"]).status, 2);
  const result = invoke(["doctor"], {
    ...process.env,
    PLAYWRIGHT_BROWSERS_PATH: join(tmpdir(), crypto.randomUUID()),
  });
  assert.equal(result.status, 2);
  assert.match(JSON.parse(result.stdout).error, /install chromium/);
});
test(
  "browser → failed CLI → MCP replay → offline receipt and cleanup",
  { timeout: 120000 },
  async (t) => {
    const cwd = mkdtempSync(join(tmpdir(), "afterburn space "));
    t.after(() => rmSync(cwd, { recursive: true, force: true }));
    const pricing = join(cwd, "pricing.json");
    const set = (n) => writeFileSync(pricing, JSON.stringify({ SAVE20: n }));
    set(0);
    const server = shop(pricing);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    t.after(() => {
      server.closeAllConnections();
      server.close();
    });
    const j = {
      ...sample,
      origin: "http://127.0.0.1:" + server.address().port,
      name: "<img src=x onerror=alert(1)>",
    };
    const name = "journeys/cart test.json";
    mkdirSync(join(cwd, "journeys"));
    writeFileSync(join(cwd, name), JSON.stringify(j));
    async function call(...args) {
      try {
        return {
          code: 0,
          data: JSON.parse(
            (
              await promisify(execFile)(
                process.execPath,
                [cli, ...args, "--json"],
                { cwd },
              )
            ).stdout,
          ),
        };
      } catch (e) {
        return { code: e.code, data: JSON.parse(e.stdout) };
      }
    }
    const { data: a, code } = await call("run", name);
    assert.equal(code, 1);
    assert.equal(a.results[4].status, "failed");
    assert.match(a.results[4].observed, /100\.00/);
    assert(a.results[4].image);
    assert.equal(a.results[5].status, "not run");
    assert.match(a.logs.join(" "), /Coupon/);
    set(20);
    writeFileSync(join(cwd, name), "{}");
    const client = new Client({ name: "smoke", version: "1" });
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: [cli, "mcp"],
      cwd,
    });
    await client.connect(transport);
    t.after(() => client.close());
    assert.deepEqual(
      (await client.listTools()).tools.map((x) => x.name).sort(),
      [
        "artifact",
        "compare",
        "doctor",
        "get",
        "replay",
        "report",
        "run",
        "validate",
      ],
    );
    const tool = (name, args) => client.callTool({ name, arguments: args });
    assert((await tool("get", { id: "../x" })).isError);
    assert((await tool("run", { file: "../x.json" })).isError);
    assert.equal(
      (await tool("get", { id: a.id })).structuredContent.status,
      "failed",
    );
    assert((await tool("doctor", {})).structuredContent.chromium);
    const b = (await tool("replay", { id: a.id })).structuredContent;
    assert.equal(b.status, "passed");
    assert.equal(
      (await tool("compare", { id: a.id, other: b.id })).structuredContent
        .changed,
      false,
    );
    assert.equal(
      (await tool("artifact", { id: a.id, step: 5 })).content[0].type,
      "image",
    );
    assert((await tool("artifact", { id: a.id, step: 0 })).isError);
    writeFileSync(join(cwd, name), JSON.stringify(j));
    assert.equal(
      (await tool("validate", { file: name })).structuredContent.digest,
      b.journeyDigest,
    );
    assert.deepEqual(a.journey, b.journey);
    assert.notEqual(a.source.digest, b.source.digest);
    assert.equal(b.report.comparison.rows[4], "Passed on replay");
    assert.equal(b.report.stale, false);
    assert.equal((await call("replay", a.id)).code, 0);
    set(0);
    assert.equal(
      (await tool("report", { id: b.id })).structuredContent.stale,
      true,
    );
    // No journey action emits skipped. Exercise the stored-record boundary
    // using a separate synthetic record, without editing either real run.
    const skipped = structuredClone(b);
    skipped.id = crypto.randomUUID();
    delete skipped.previous;
    delete skipped.report;
    skipped.results.at(-1).status = "skipped";
    delete skipped.results.at(-1).image;
    const synthetic = join(cwd, ".afterburn", "runs", skipped.id);
    mkdirSync(synthetic);
    for (const step of skipped.results) delete step.image;
    const store = () =>
      writeFileSync(join(synthetic, "run.json"), JSON.stringify(skipped));
    store();
    assert.match(
      (await call("get", skipped.id)).data.error,
      /Inconsistent recorded results/,
    );
    skipped.status = "skipped";
    store();
    assert.equal((await call("get", skipped.id)).code, 2);
    const receipt = (await tool("report", { id: skipped.id }))
      .structuredContent;
    assert.equal(
      JSON.parse(readFileSync(join(cwd, receipt.json))).run.status,
      "skipped",
    );
    assert.match(
      readFileSync(join(cwd, receipt.html), "utf8"),
      /class="skipped">skipped/,
    );
    const pid = transport.pid;
    await client.close();
    assert.throws(() => process.kill(pid, 0));
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage({
        offline: true,
        viewport: { width: 375, height: 800 },
      });
      await page.goto(pathToFileURL(join(cwd, b.report.html)).href);
      assert.equal(await page.title(), j.name + " | AFTERBURN");
      assert.equal(await page.locator("script").count(), 0);
      assert.equal(await page.locator("img").count(), 3);
      assert(
        await page
          .locator("img")
          .evaluateAll((imgs) => imgs.every((i) => i.naturalWidth > 0)),
      );
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    } finally {
      await browser.close();
    }
    assert(!browser.isConnected());
    const outside = join(cwd, "outside");
    mkdirSync(outside);
    const link = crypto.randomUUID();
    symlinkSync(outside, join(cwd, ".afterburn", "runs", link), "junction");
    writeFileSync(join(outside, "run.json"), "{}");
    const bad = await call("get", link);
    assert.match(bad.data.error, /Unsafe link/);
    assert(existsSync(join(cwd, b.report.json)));
  },
);
test("skills install keeps user edits and missing dependencies are actionable", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "skills space "));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const run = (path, cmd) =>
    spawnSync(process.execPath, [path, cmd, "--json"], {
      cwd,
      encoding: "utf8",
    });
  assert.equal(
    JSON.parse(run(cli, "skills").stdout).installed.length,
    skillNames.length,
  );
  const path = join(cwd, ".claude", "skills", "walkthrough", "SKILL.md");
  writeFileSync(path, "local instructions");
  assert.equal(
    JSON.parse(run(cli, "skills").stdout).kept.length,
    skillNames.length,
  );
  assert.equal(readFileSync(path, "utf8"), "local instructions");
  const codex = (action) =>
    spawnSync(process.execPath, [cli, "skills", action, "codex", "--json"], {
      cwd,
      encoding: "utf8",
    });
  assert.equal(codex("check").status, 2);
  assert.equal(codex("install").status, 0);
  assert.equal(codex("check").status, 0);
  const copy = join(cwd, "cli.mjs");
  writeFileSync(copy, readFileSync(cli));
  assert.match(JSON.parse(run(copy, "doctor").stdout).error, /npm ci/);
});
test("cancellation and unavailable targets block rather than pass", async (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "blocked space "));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const { stdout } = await promisify(execFile)(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `
import {execute} from '${pathToFileURL(resolve("dist/engine.js")).href}';
const j=${JSON.stringify({ ...sample, origin: "http://127.0.0.1:1" })};
const a=await execute(j,undefined,AbortSignal.timeout(50));
const b=await execute(j);
console.log(JSON.stringify([a.status,b.status,b.results[1].status]))
`,
    ],
    { cwd, timeout: 20000 },
  );
  assert.deepEqual(JSON.parse(stdout), ["blocked", "blocked", "not run"]);
});
