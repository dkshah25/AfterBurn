import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  writeFileSync,
  readFileSync,
  cpSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { createServer } from "node:net";
import { once } from "node:events";
import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
test(
  "controlled inbox, findings, matrix, video and visual review",
  { timeout: 120000 },
  async (t) => {
    const cwd = mkdtempSync(join(tmpdir(), "quality gate "));
    t.after(() => rmSync(cwd, { recursive: true, force: true }));
    for (const folder of ["examples", "journeys"])
      cpSync(folder, join(cwd, folder), { recursive: true });
    const server = createServer().listen(0, "127.0.0.1");
    await once(server, "listening");
    const port = String(server.address().port);
    server.close();
    await once(server, "close");
    const read = (f) => readFileSync(join(cwd, f), "utf8");
    const write = (f, data) => writeFileSync(join(cwd, f), data);
    const config = JSON.parse(read("examples/afterburn.json"));
    config.app.args.push(port);
    config.app.origin = "http://127.0.0.1:" + port;
    write("afterburn.json", JSON.stringify(config));
    const command = (code, ...args) => {
      try {
        const result = JSON.parse(
          execFileSync(
            process.execPath,
            [resolve("dist/cli.js"), ...args, "--json"],
            { cwd, timeout: 40000 },
          ),
        );
        assert.equal(code, 0);
        return result;
      } catch (e) {
        if (e.status !== code || !e.stdout)
          throw Error(String(e.stdout).slice(-1300) || String(e));
        return JSON.parse(e.stdout);
      }
    };
    function run(name, code = 0, ...args) {
      const file = "journeys/" + name + ".json";
      write(file, read(file).replace("127.0.0.1:4286", "127.0.0.1:" + port));
      return command(code, "run", file, "--managed", ...args);
    }
    for (const name of [
      "quality",
      "keyboard",
      "reverse-tab",
      "states",
      "accessibility",
    ])
      assert.equal(run(name).status, "passed");
    for (const [name, reason] of [
      ["unnamed", /button-name/],
      ["errors", /Fixture error/],
      ["overflow", /overflow/],
    ]) {
      const r = run(name, 1);
      assert.match(r.results.find((s) => s.status === "failed").error, reason);
      if (name === "errors") assert(r.logs.some((l) => l.includes("404")));
    }
    const a = run("inbox", 0, "--video");
    assert(a.video);
    const copy = join(cwd, "portable.html");
    write("portable.html", read(a.report.html));
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage({ offline: true });
      await page.goto(pathToFileURL(copy).href);
      assert(await page.locator("img").evaluate((i) => i.naturalWidth > 0));
      const url = await page.locator("a[download]").getAttribute("href");
      assert.equal(
        url,
        "data:video/webm;base64," +
          readFileSync(join(cwd, ".afterburn", "runs", a.id, a.video)).toString(
            "base64",
          ),
      );
    } finally {
      await browser.close();
    }
    const b = run("inbox", 0, "--video");
    assert.equal(command(0, "visual", a.id, b.id, "6").different, 0);
    write(
      "examples/inbox.html",
      read("examples/inbox.html").replace("#f6f6ef", "#202020"),
    );
    const c = run("inbox", 0, "--video");
    assert(command(1, "visual", a.id, c.id, "6").different > 0);
    const matrix = command(
      0,
      "matrix",
      "journeys/inbox.json",
      "375x812",
      "1280x720",
      "--managed",
    );
    assert.equal(matrix.runs.length, 2);
    assert.equal(
      command(0, "get", matrix.runs[0].id).settings.viewport.width,
      375,
    );
    assert.equal(
      command(2, "matrix", "journeys/inbox.json", "375x812").runs[0].status,
      "blocked",
    );
  },
);
