import { check } from "./checks.js";
import { mkdtempSync, rmSync, readFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { BrowserContext, Video } from "playwright";
import { config, discover, token } from "./config.js";
import { startApp } from "./lifecycle.js";
import { fingerprint } from "./model.js";
import { chromium, type Browser, type Page } from "playwright";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import {
  outcome,
  recordSchema,
  journey,
  type Journey,
  type Run,
} from "./model.js";
import { snapshot, save, get } from "./store.js";
export const version: string = createRequire(import.meta.url)(
  "../package.json",
).version;
const versions = {
  node: process.version,
  platform: process.platform,
  arch: process.arch,
  playwright: createRequire(import.meta.url)("playwright/package.json")
    .version as string,
  afterburn: version,
};
export const message = (e: unknown) =>
  String(e)
    .replace(/\x1b\[[0-9;]*m/g, "")
    .slice(0, 1500);
async function launch() {
  try {
    return await chromium.launch({ timeout: 15000 });
  } catch (e) {
    throw Error(
      "Cannot start Chromium. Run npx --no-install playwright install chromium --only-shell and check OS dependencies. " +
        message(e),
    );
  }
}
export async function doctor() {
  const project = await discover();
  const browser = await launch();
  try {
    return {
      ...versions,
      chromium: browser.version(),
      workspace: process.cwd(),
      ...project,
    };
  } finally {
    await browser.close();
  }
}
async function step(
  page: Page,
  origin: string,
  s: Journey["steps"][number],
  run: Run,
  issues: string[],
) {
  let observed: string | undefined;
  switch (s.action) {
    case "navigate": {
      const response = await page.goto(origin + s.path, {
        waitUntil: "domcontentloaded",
        timeout: Math.max(8000, run.settings!.timeoutMs),
      });
      if (!response?.ok())
        throw Error("Navigation returned HTTP " + response?.status());
      const reported = token.safeParse(
        response.headers()["x-afterburn-build"],
      ).data;
      const expected = run.build?.expected;
      run.build = {
        expected,
        reported,
        status: expected
          ? !reported
            ? "missing"
            : expected === reported
              ? "match"
              : "mismatch"
          : reported
            ? "reported"
            : "unknown",
      };
      if (expected !== undefined && reported !== expected)
        throw Error(
          "Build check blocked: expected " +
            expected +
            ", received " +
            (reported ?? "no valid X-Afterburn-Build"),
        );
      break;
    }
    case "fill":
      await page.getByLabel(s.label, { exact: true }).fill(s.value);
      break;
    case "click":
      await page.getByRole(s.role, { name: s.name, exact: true }).click();
      break;
    case "url":
      await page.waitForURL((u) => u.href === origin + s.path, {
        waitUntil: "commit",
      });
      break;
    case "visible":
      await page
        .getByText(s.text, { exact: true })
        .waitFor({ state: "visible" });
      break;
    case "screenshot":
      break;
    default:
      observed = await check(page, s, run.settings!.timeoutMs, issues);
  }
  if (new URL(page.url()).origin !== origin)
    throw Error("Left configured origin");
  return observed;
}
export async function execute(
  input: Journey,
  previous?: string,
  signal?: AbortSignal,
  options: {
    managed?: boolean;
    video?: boolean;
    timeoutMs?: number;
    viewport?: { width: number; height: number };
  } = {},
) {
  const j = journey.parse(input);
  const c = config();
  const before = previous ? get(previous) : undefined;
  const settings = {
    mode: options.managed ? ("managed" as const) : ("external" as const),
    timeoutMs: options.timeoutMs ?? c.timeoutMs,
    viewport: options.viewport ?? before?.settings?.viewport ?? c.viewport,
    video: options.video ?? c.video,
  };
  let app: Awaited<ReturnType<typeof startApp>> | undefined;

  const source = snapshot();
  const run: Run = {
    id: randomUUID(),
    schemaVersion: 1,
    journeyDigest: fingerprint(j),
    settings,
    build: { expected: c.expectedBuild, status: "unknown" },
    previous,
    start: new Date().toISOString(),
    finish: "",
    source,
    endSource: source,
    environment: { ...versions },
    journey: j,
    status: "not run",
    results: j.steps.map(() => ({ status: "not run" })),
    logs: [],
    limitations: [
      "Chromium only. Only the listed steps and viewport sizes were exercised. Workspace hashes cannot verify the running build or external data.",
    ],
  };
  save(run.id, "journey.json", JSON.stringify(j, null, 2));
  let browser: Browser | undefined,
    context: BrowserContext | undefined,
    video: Video | null = null,
    temp: string | undefined;
  const issues: string[] = [];
  const issue = (s: string) => {
    if (issues.length < 100) issues.push(s.slice(0, 500));
    else if (issues.length === 100) issues.push("Further issues truncated");
    log(s);
  };

  const stop = () => {
    void browser?.close().catch(() => {});
  };
  const log = (s: string) => {
    if (run.logs.length < 30) run.logs.push(s.slice(0, 500));
  };
  try {
    signal?.throwIfAborted();
    if (options.managed) app = await startApp(c.app, j.origin, log, signal);
    browser = await launch();
    signal?.addEventListener("abort", stop, { once: true });
    signal?.throwIfAborted();
    run.environment.chromium = browser.version();
    if (settings.video) temp = mkdtempSync(join(tmpdir(), "afterburn-video-"));
    context = await browser.newContext({
      recordVideo: temp ? { dir: temp, size: settings.viewport } : undefined,
      viewport: settings.viewport,
      serviceWorkers: "block",
      acceptDownloads: false,
    });
    await context.route("**/*", async (route) => {
      if (new URL(route.request().url()).origin !== j.origin)
        return route.abort();
      try {
        const response = await route.fetch({ maxRedirects: 0, timeout: 8000 });
        if (
          response.status() >= 300 &&
          response.status() < 400 &&
          response.headers().location
        ) {
          log("HTTP redirect blocked by local journey policy");
          return await route.abort();
        }
        await route.fulfill({ response });
      } catch {
        await route.abort().catch(() => {});
      }
    });
    await context.routeWebSocket("**/*", (ws) => ws.close());
    const page = await context.newPage();
    video = page.video();
    page.on("requestfailed", (r) => {
      issue("Request failed " + r.method() + " " + new URL(r.url()).pathname);
    });
    page.on("response", (r) => {
      if (r.status() >= 400)
        issue("HTTP " + r.status() + " " + new URL(r.url()).pathname);
    });
    page.setDefaultTimeout(settings.timeoutMs);
    if (j.steps.some((s) => s.action === "accessibility"))
      run.limitations.push(
        "Automated axe checks only. Review incomplete findings and perform manual accessibility testing.",
      );
    if (j.steps.some((s) => s.action === "layout"))
      run.limitations.push(
        "Layout checks are horizontal heuristics. Inspect clipping and control access manually.",
      );
    page.on("console", (m) => {
      if (m.type() === "error") issue(m.text());
    });
    page.on("pageerror", (e) => issue(message(e)));
    async function capture(i: number) {
      const image = "step-" + (i + 1) + ".png";
      const buffer = await page.screenshot({ timeout: 2500 });
      save(run.id, image, buffer);
      run.results[i].image = image;
    }
    for (const [i, s] of j.steps.entries()) {
      const result = run.results[i];
      try {
        signal?.throwIfAborted();
        if (app && !app.alive()) throw Error("Managed app exited");
        result.observed = await step(page, j.origin, s, run, issues);
        if (s.action === "screenshot") await capture(i);
        else if (before?.results[i].status === "failed")
          await capture(i).catch((e) => log(message(e)));
        signal?.throwIfAborted();
        if (app && !app.alive()) throw Error("Managed app exited");
        result.status = "passed";
      } catch (e) {
        result.status =
          signal?.aborted ||
          page.isClosed() ||
          (app && !app.alive()) ||
          s.action === "navigate" ||
          s.action === "screenshot"
            ? "blocked"
            : "failed";
        result.error = message(e);
        result.observed =
          page.url().slice(0, 500) +
          " " +
          (
            await page
              .locator("body")
              .innerText({ timeout: 700 })
              .catch(() => "")
          ).slice(0, 800);
        await capture(i).catch((e) => log(message(e)));
        break;
      }
    }
  } catch (e) {
    const next = run.results.find((r) => r.status === "not run");
    if (next) Object.assign(next, { status: "blocked", error: message(e) });
    else throw e;
  } finally {
    signal?.removeEventListener("abort", stop);
    try {
      await context?.close();
      if (video && settings.video) {
        const path = await video.path();
        if (statSync(path).size > 32 * 1024 * 1024)
          throw Error("Video exceeds 32 MiB");
        save(run.id, "journey.webm", readFileSync(path));
        run.video = "journey.webm";
      }
    } catch (e) {
      log(message(e));
    } finally {
      try {
        await browser?.close();
      } finally {
        await app?.close();
        if (temp) rmSync(temp, { recursive: true, force: true });
      }
    }
    if (settings.video && !run.video) {
      run.limitations.push(
        "Video requested but unavailable. Check FFmpeg installation and logs.",
      );
      if (run.results.every((s) => s.status === "passed"))
        Object.assign(run.results.at(-1)!, {
          status: "blocked",
          error: "Recording unavailable",
        });
    }
  }
  run.finish = new Date().toISOString();
  run.endSource = snapshot();
  run.status = outcome(run.results.map((r) => r.status));
  save(run.id, "run.json", JSON.stringify(recordSchema.parse(run), null, 2));
  return run;
}
