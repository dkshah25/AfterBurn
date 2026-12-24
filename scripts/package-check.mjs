import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { spawnSync } from "node:child_process";
import { join, resolve } from "node:path";
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  copyFileSync,
  mkdirSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
const cwd = mkdtempSync(join(tmpdir(), "afterburn fresh "));
const read = (path) => JSON.parse(readFileSync(path));
const pkg = read("package.json");
function run(args, dir = cwd, code = 0) {
  const [exe, ...rest] = args;
  const r = spawnSync(exe, rest, {
    cwd: dir,
    windowsHide: true,
    encoding: "utf8",
    timeout: 120000,
  });
  assert.equal(r.status, code, r.stderr || r.stdout || String(r.error));
  return r.stdout;
}
const npm =
  process.platform === "win32" ? ["cmd.exe", "/d", "/c", "npm.cmd"] : ["npm"];
try {
  mkdirSync(".afterburn/candidate", { recursive: true });
  const [packed] = JSON.parse(
    run(
      [
        ...npm,
        "pack",
        "--pack-destination",
        ".afterburn/candidate",
        "--json",
        "--ignore-scripts",
      ],
      process.cwd(),
    ),
  );
  const tar = resolve(".afterburn/candidate", packed.filename);
  console.log(
    packed.filename,
    packed.size,
    packed.files.length,
    "files",
    packed.integrity,
  );
  assert.deepEqual(
    packed.files.map((x) => x.path).sort(),
    [...pkg.files, "README.md", "LICENSE", "package.json"].sort(),
  );
  assert(
    !packed.files.some((x) =>
      /(^|\/)\.|\.webm$|\.env|\.log$|^tests\//.test(x.path),
    ),
  );
  copyFileSync(tar, join(cwd, "package.tgz"));
  writeFileSync(join(cwd, "package.json"), '{"private":true}');
  run([
    ...npm,
    "install",
    "--ignore-scripts",
    "--no-audit",
    "--no-fund",
    "./package.tgz",
  ]);
  const tool = (...args) =>
    JSON.parse(
      run([
        process.execPath,
        "node_modules/afterburn-local/dist/cli.js",
        ...args,
        "--json",
      ]),
    );
  const bin =
    process.platform === "win32"
      ? ["cmd.exe", "/d", "/c", "node_modules\\.bin\\afterburn.cmd"]
      : ["./node_modules/.bin/afterburn"];
  assert.equal(
    JSON.parse(run([...bin, "doctor", "--json"])).afterburn,
    pkg.version,
  );
  for (const file of packed.files) {
    if (file.path.endsWith(".png")) continue;
    const data = readFileSync(
      join(cwd, "node_modules/afterburn-local", file.path),
      "utf8",
    );
    assert(
      !/(?:[A-Z]:[\\/]Users[\\/]|BEGIN PRIVATE KEY|ghp_[a-zA-Z0-9]{20}|_authToken=|sk-[a-zA-Z0-9]{24})/.test(
        data,
      ),
      "Review possible private data: " + file.path,
    );
  }
  tool("skills", "install", "codex");
  assert.equal(
    tool("skills", "check", "codex").kept.length,
    tool("skills", "list").skills.length,
  );
  const server = createServer().listen(0, "127.0.0.1");
  await once(server, "listening");
  const port = String(server.address().port);
  server.close();
  await once(server, "close");
  const file = "journeys/inbox.json",
    root = join(cwd, "node_modules/afterburn-local");
  const j = read(join(root, file)),
    config = read(join(root, "examples/afterburn.json"));
  config.app.origin = j.origin = "http://127.0.0.1:" + port;
  config.app.args = ["node_modules/afterburn-local/examples/inbox.mjs", port];
  mkdirSync(join(cwd, "journeys"));
  writeFileSync(join(cwd, file), JSON.stringify(j));
  writeFileSync(join(cwd, "afterburn.json"), JSON.stringify(config));
  const client = new Client({ name: "pack-test", version: "1" });
  try {
    await client.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: [join(root, "dist/cli.js"), "mcp"],
        cwd,
      }),
    );
    assert.equal(client.getServerVersion().version, pkg.version);
    assert.equal(
      (await client.callTool({ name: "validate", arguments: { file } }))
        .structuredContent.valid,
      true,
    );
  } finally {
    await client.close();
  }
  const r = tool("run", file, "--managed");
  assert.equal(r.status, "passed");
  assert.equal(read(join(cwd, r.report.json)).run.status, "passed");
  assert.match(
    readFileSync(join(cwd, r.report.html), "utf8"),
    /data:image\/png/,
  );
  console.log(
    "Fresh package verified",
    r.environment.afterburn,
    r.results.length,
    "steps",
    r.build.status,
  );
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
