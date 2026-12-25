import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  cpSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createServer } from "node:http";
import { once } from "node:events";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createHash } from "node:crypto";
import { configSchema, portFree } from "../dist/config.js";
import { startApp } from "../dist/lifecycle.js";
export const cli = resolve("dist/cli.js");
test("managed readiness, ownership, build mismatch and retention", async (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "local check "));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  async function cmd(code, ...args) {
    const r = await promisify(execFile)(
      process.execPath,
      [cli, ...args, "--json"],
      { cwd, timeout: 30000 },
    ).catch((e) => e);
    assert.equal(r.code ?? 0, code, r.stdout || r.stderr);
    return JSON.parse(r.stdout);
  }
  await cmd(0, "init");
  await cmd(2, "init");
  const set = (value) =>
    writeFileSync(join(cwd, "afterburn.json"), JSON.stringify(value));
  set({ version: 2 });
  assert.match((await cmd(2, "doctor")).error, /schema v1/);
  assert.throws(() => configSchema.parse({ version: 1, timeoutMs: 0 }));
  const server = createServer((_, r) => r.end("unrelated")).listen(
    0,
    "127.0.0.1",
  );
  await once(server, "listening");
  t.after(() => server.close());
  const port = String(server.address().port),
    origin = "http://127.0.0.1:" + port;
  cpSync("examples", join(cwd, "examples"), { recursive: true });
  const file = "journeys/inbox.json";
  const j = JSON.parse(readFileSync(file));
  j.origin = origin;
  const { mkdirSync } = await import("node:fs");
  mkdirSync(join(cwd, "journeys"));
  writeFileSync(join(cwd, file), JSON.stringify(j));
  const app = { command: "node", args: ["examples/inbox.mjs", port], origin };
  set({ version: 1, app, expectedBuild: "wrong" });
  assert.equal((await cmd(0, "doctor")).startup.portAvailable, false);
  const blocked = await cmd(2, "run", file, "--managed");
  assert.match(blocked.results[0].error, /Port unavailable/);
  assert.equal(await (await fetch(origin)).text(), "unrelated");
  server.close();
  await once(server, "close");
  const a = await cmd(2, "run", file, "--managed");
  assert.equal(a.build.status, "mismatch");
  assert(a.report.stale);
  assert(await portFree(origin));
  const expectedBuild = createHash("sha256")
    .update(readFileSync("examples/inbox.html"))
    .digest("hex");
  set({ version: 1, expectedBuild, timeoutMs: 500, app });
  const b = await cmd(0, "replay", a.id, "--managed", "--timeout=2500");
  assert.equal(b.build.status, "match");
  assert.equal(b.settings.timeoutMs, 2500);
  assert(b.logs.some((s) => s.includes("Inbox ready")));
  assert(await portFree(origin));
  assert.equal((await cmd(0, "prune", a.id)).linked.length, 1);
  await cmd(2, "prune", a.id, "--confirm");
  assert.equal((await cmd(0, "prune", b.id, "--confirm")).deleted, true);
  assert.equal((await cmd(0, "prune", a.id)).linked.length, 0);
  const runDir = join(cwd, ".afterburn", "runs", a.id);
  const runFile = join(runDir, "run.json");
  const runBefore = readFileSync(runFile, "utf8");
  const unexpected = join(runDir, "unexpected.txt");
  writeFileSync(unexpected, "harmless synthetic file");
  const refused = await cmd(2, "prune", a.id, "--confirm");
  assert.match(refused.error, /Unexpected artifact; refusing deletion/);
  assert.equal(readFileSync(unexpected, "utf8"), "harmless synthetic file");
  assert.equal(readFileSync(runFile, "utf8"), runBefore);
  const config = configSchema.parse({
    version: 1,
    app: { ...app, readyPath: "/missing", startupMs: 600 },
  });
  await assert.rejects(
    startApp(config.app, origin, () => {}),
    /timed out/,
  );
  assert(await portFree(origin));
  await assert.rejects(
    startApp(config.app, origin, () => {}, AbortSignal.timeout(120)),
    /abort/i,
  );
  assert(await portFree(origin));
});
