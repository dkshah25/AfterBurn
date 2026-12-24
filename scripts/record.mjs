// Capture actual CLI output, browser artifacts and report. Only edit a fresh fixture copy.
import { chromium } from "playwright";
import { shop } from "../dist/demo.js";
import { escape } from "../dist/report.js";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { setTimeout as wait } from "node:timers/promises";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";
import {
  mkdirSync,
  mkdtempSync,
  copyFileSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import assert from "node:assert/strict";
const cli = resolve("dist/cli.js");
mkdirSync(".afterburn", { recursive: true });
const cwd = mkdtempSync(resolve(".afterburn", "launch-"));
const dir = join(cwd, ".afterburn");
console.log(cwd);
for (const name of ["demo", "journeys"]) mkdirSync(join(cwd, name));
for (const file of ["demo/pricing.json", "journeys/checkout.json"])
  copyFileSync(file, join(cwd, file));
const pricing = join(cwd, "demo/pricing.json");
assert.equal(JSON.parse(readFileSync(pricing)).SAVE20, 0);
const server = shop(pricing);
await new Promise((ok, no) =>
  server.once("error", no).listen(4173, "127.0.0.1", ok),
);
let browser;
try {
  browser = await chromium.launch();
  const size = { width: 1280, height: 800 };
  const context = await browser.newContext({
    viewport: size,
    recordVideo: { dir, size },
  });
  const page = await context.newPage();
  const video = page.video();
  async function card(title, body) {
    await page.setContent(
      `<style>*{box-sizing:border-box}body{margin:0;background:#102923;color:#f6f7ef;font:22px system-ui;padding:55px 80px}small{color:#dafa81;letter-spacing:4px;font-weight:bold}h1{font-size:52px;letter-spacing:-2px;margin:20px 0}pre{font:21px/1.45 Consolas,monospace;white-space:pre-wrap;color:#cae3d8}img{max-height:540px;border-radius:12px}</style><small>/// AFTERBURN &nbsp; · &nbsp; LOCAL DEMO</small><h1>${title}</h1>${body}`,
    );
  }
  async function run(...args) {
    const task = promisify(execFile)(process.execPath, [cli, ...args], {
      cwd,
    }).catch((e) => e);
    const { stdout, stderr } = await task;
    const id = stdout.match(/[0-9a-f-]{36}/)?.[0];
    assert(id, stderr);
    const result = JSON.parse(readFileSync(join(dir, "runs", id, "run.json")));
    console.log(stdout);
    return { result, stdout };
  }
  await card(
    "Give your AI agent a finish button.",
    "Fieldwork checkout &nbsp; / &nbsp; Does SAVE20 take $100 down to $80?<pre>node dist/cli.js run journeys/checkout.json</pre>",
  );
  const first = await run("run", "journeys/checkout.json");
  assert.equal(first.result.status, "failed");
  const id = first.result.id;
  function screenshot(r) {
    return (
      '<img src="data:image/png;base64,' +
      readFileSync(join(dir, "runs", r.id, r.results[4].image)).toString(
        "base64",
      ) +
      '">'
    );
  }
  await card("Discount accepted. Total still $100.", screenshot(first.result));
  await wait(5200);
  await card(
    "Step 5 failed. Four steps never ran.",
    "<pre>" +
      escape(
        first.stdout.split("Observed")[0].split("\n").slice(0, 11).join("\n"),
      ) +
      "</pre>",
  );
  await wait(4300);
  await card(
    "Replay the saved journey.",
    "<pre>node dist/cli.js replay " + id + "</pre>",
  );
  const confirmed = await run("replay", id);
  assert.equal(confirmed.result.status, "failed");
  await card(
    "Reproduced on the same source.",
    "<pre>" +
      escape(confirmed.stdout.split("\n").slice(0, 9).join("\n")) +
      "</pre>",
  );
  await wait(3300);
  copyFileSync(pricing, join(dir, "seed.json"));
  writeFileSync(pricing, JSON.stringify({ SAVE20: 20 }) + "\n");
  const diff = await promisify(execFile)(
    "git",
    ["diff", "--no-index", "--", ".afterburn/seed.json", "demo/pricing.json"],
    { cwd },
  ).catch((e) => e);
  assert.equal(diff.code, 1);
  await card(
    "Reference edit · demonstration fixture",
    "<pre>" +
      escape(diff.stdout) +
      "</pre>One pricing rule changed. The journey stays untouched.",
  );
  await wait(5800);
  const after = await run("replay", id);
  assert.equal(after.result.status, "passed");
  await card(
    "Same check. All nine steps passed.",
    "<pre>" + escape(after.stdout) + "</pre>",
  );
  await wait(5000);
  const html = join(dir, "runs", after.result.id, "report.html");
  console.log(html);
  await page.goto(pathToFileURL(html).href);
  await page.screenshot({ path: join(dir, "receipt.png") });
  await wait(6500);
  await page
    .locator("h2")
    .first()
    .evaluate((el) => el.scrollIntoView({ behavior: "smooth" }));
  await wait(6800);
  await page
    .locator("details")
    .first()
    .evaluate((el) => {
      el.open = true;
      el.querySelector("h2").scrollIntoView({ behavior: "smooth" });
    });
  await wait(3400);
  await context.close();
  console.log(await video.path());
} finally {
  await browser?.close();
  server.closeAllConnections();
  server.close();
}
