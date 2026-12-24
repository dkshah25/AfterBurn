import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createHash } from "node:crypto";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join, resolve, basename } from "node:path";
import { pathToFileURL } from "node:url";
import { once } from "node:events";
import { chromium } from "playwright";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

mkdirSync(".afterburn", { recursive: true });
const cwd = mkdtempSync(resolve(".afterburn", "tasks-"));
console.log(cwd);
cpSync("tests/fixtures/tasks", cwd, { recursive: true });
const { tasks } = await import(pathToFileURL(join(cwd, "server.mjs")).href);
const app = join(cwd, "index.html");
const seed = readFileSync(app, "utf8");
const fixed = seed.replace('=== "open"', '=== "done"');
const cli = resolve("dist/cli.js");
const file = "journeys/open.json";
const client = new Client({ name: "independent", version: "1" });
let server,
  port = 0;
async function start() {
  server = tasks(app).listen(port, "127.0.0.1");
  await once(server, "listening");
  port = server.address().port;
}
async function stop() {
  if (server?.listening) {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
}
async function command(code, ...args) {
  const result = await promisify(execFile)(
    process.execPath,
    [cli, ...args, "--json"],
    { cwd, timeout: 25000 },
  ).catch((e) => e);
  assert.equal(result.code ?? 0, code, result.stdout || result.stderr);
  return JSON.parse(result.stdout);
}
async function tool(name, args = {}) {
  const r = await client.callTool({ name, arguments: args });
  assert(!r.isError, r.content[0].text);
  return r.structuredContent;
}
const read = (p) => readFileSync(join(cwd, p), "utf8");
const json = (p) => JSON.parse(read(p));
function check(r, status) {
  console.log(r.id, r.status, r.source.digest.slice(0, 12));
  assert.equal(r.status, status);
  assert.deepEqual(r.journey, json(file));
  assert.equal(r.source.workspace, basename(cwd));
  // Compute from the three known input files only, independently of the toolkit.
  const hash = createHash("sha256");
  for (const p of ["index.html", join("journeys", "open.json"), "server.mjs"]) {
    hash.update(
      JSON.stringify([p, createHash("sha256").update(read(p)).digest("hex")]),
    );
  }
  assert.equal(r.source.digest, hash.digest("hex"));
  assert.deepEqual(r.endSource, r.source);
}
try {
  await start();
  const origin = "http://127.0.0.1:" + port;
  mkdirSync(join(cwd, "journeys"));
  writeFileSync(
    join(cwd, file),
    JSON.stringify(
      {
        name: "Filter open tasks",
        origin,
        steps: [
          { action: "navigate", path: "/" },
          { action: "visible", text: "Book room" },
          { action: "click", role: "button", name: "Show open tasks" },
          { action: "visible", text: "Draft agenda" },
          { action: "visible", text: "Open tasks" },
          { action: "screenshot" },
        ],
      },
      null,
      2,
    ),
  );
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [cli, "mcp"],
      cwd,
    }),
  );
  assert.equal((await tool("doctor")).workspace, cwd);
  const a = await command(1, "run", file);
  check(a, "failed");
  const { id } = a;
  assert.match(a.results[3].observed, /Book room/);
  assert.equal(a.results[4].status, "not run");
  assert.deepEqual((await tool("get", { id })).results, a.results);
  const repeat = await tool("run", { file });
  check(repeat, "failed");
  assert.equal(repeat.results[3].observed, a.results[3].observed);
  await stop();
  const blocked = await command(2, "replay", id);
  check(blocked, "blocked");
  assert.equal(blocked.report.comparison.rows[3], "Unverified failure");
  assert.equal(json(blocked.report.json).run.status, "blocked");
  assert.equal(json(a.report.json).run.status, "failed");
  writeFileSync(app, fixed);
  await start();
  assert.equal(await (await fetch(origin)).text(), fixed);
  const b = await tool("replay", { id });
  check(b, "passed");
  assert.deepEqual(b.journey, a.journey);
  assert.equal(b.report.comparison.changed, false);
  assert.equal(b.report.comparison.rows[3], "Passed on replay");
  // Put broken code back on disk, leaving the known-good server running.
  writeFileSync(app, seed);
  assert.equal(await (await fetch(origin)).text(), fixed);
  const cached = await command(0, "replay", id);
  check(cached, "passed");
  assert.equal(cached.source.digest, a.source.digest);
  assert.match(cached.report.warning, /Running build unverified/);
  assert.match(
    read(cached.report.html),
    /<section>[^]*Running build unverified[^]*<\/section>/,
  );
  assert.doesNotMatch(read(cached.report.html), /Resolved|Matches workspace/);
  assert.equal(json(cached.report.json).warning, cached.report.warning);
  const summary = await command(0, "report", cached.id);
  assert.equal(summary.warning, cached.report.warning);
  assert.equal(summary.stale, false);
  assert.equal((await tool("report", { id: b.id })).stale, true);
  await stop();
  await start();
  check(await command(1, "replay", id), "failed");
  await stop();
  writeFileSync(app, fixed);
  await start();
  assert.equal(await (await fetch(origin)).text(), fixed);
  const final = await command(0, "replay", id);
  check(final, "passed");
  assert.deepEqual(final.journey, a.journey);
  const report = await tool("report", { id: final.id });
  assert.equal(report.stale, false);
  assert.match(report.warning, /Running build unverified/);
  const bundle = json(report.json);
  assert.equal(bundle.before.id, id);
  assert.equal(bundle.run.id, final.id);
  const images = [];
  for (const r of [bundle.before, bundle.run]) {
    const dir = join(".afterburn", "runs", r.id);
    assert.deepEqual(json(join(dir, "run.json")), r);
    assert.deepEqual(json(join(dir, "journey.json")), a.journey);
    for (const step of r.results)
      if (step.image)
        images.push(
          "data:image/png;base64," +
            readFileSync(join(cwd, dir, step.image)).toString("base64"),
        );
  }
  assert.equal(images.length, 3);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ offline: true });
    await page.goto(pathToFileURL(join(cwd, report.html)).href);
    assert.deepEqual(
      await page
        .locator("[src],[href]")
        .evaluateAll((nodes) =>
          nodes.map((n) => (n.naturalWidth > 0 ? n.src : n.href)),
        ),
      images,
    );
  } finally {
    await browser.close();
  }
  console.log(report.html, report.json);
} finally {
  await stop();
  await client.close();
}
