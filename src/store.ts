import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  unlinkSync,
  rmdirSync,
  existsSync,
  openSync,
  closeSync,
  readSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import { join, basename, relative } from "node:path";
import { file, id, journey, recordSchema } from "./model.js";
const root = realpathSync(process.cwd());
function safe(parts: string[], create = false) {
  let p = root;
  for (const part of parts) {
    if (!part || part === "." || part === ".." || /[\\/:]/.test(part))
      throw Error("Invalid artifact path");
    p = join(p, part);
    if (create) {
      try {
        mkdirSync(p, { mode: 0o700 });
      } catch (e: any) {
        if (e.code !== "EEXIST") throw e;
      }
    }
    const stat = lstatSync(p);
    if (
      stat.isSymbolicLink() ||
      (stat.isFile() && stat.nlink !== 1) ||
      realpathSync(p) !== p
    )
      throw Error("Unsafe link or path");
  }
  return p;
}
function read(parts: string[], limit = 1048576) {
  const p = safe(parts);
  const s = lstatSync(p);
  if (!s.isFile() || s.size > limit)
    throw Error("Expected a bounded regular file");
  return readFileSync(p);
}
const parts = (key: string) => [".afterburn", "runs", id.parse(key)];
export const loadJourney = (name: string) =>
  journey.parse(
    JSON.parse(read(file.parse(name).split("/"), 65536).toString()),
  );
export function get(key: string) {
  const r = recordSchema.parse(
    JSON.parse(read([...parts(key), "run.json"]).toString()),
  );
  if (r.id !== key) throw Error("Run identity mismatch");
  return r;
}
export function failureFingerprint(r: ReturnType<typeof get>) {
  const idx = r.results.findIndex((s) => s.status === "failed");
  if (idx === -1) return null;
  const failed = r.results[idx];
  const stepDef = r.journey.steps[idx];
  return createHash("sha256")
    .update(
      JSON.stringify([
        r.journey.name,
        idx + 1,
        stepDef?.action ?? "",
        failed.error ?? "",
      ]),
    )
    .digest("hex");
}
export function manifest(key: string) {
  const dir = safe(parts(key));
  const files: Record<string, string> = {};
  for (const name of readdirSync(dir).sort()) {
    if (name === "manifest.json") continue;
    const p = join(dir, name);
    if (lstatSync(p).isFile()) {
      files[name] = createHash("sha256").update(readFileSync(p)).digest("hex");
    }
  }
  return { id: key, algorithm: "sha256" as const, files };
}
export function handoffExport(key: string) {
  const r = get(key);
  const failedStep = r.results.find((s) => s.status === "failed") ?? null;
  return {
    version: 1 as const,
    id: r.id,
    journey: r.journey.name,
    status: r.status,
    expectedBuild: r.build ?? null,
    failedStep,
    fingerprint: failureFingerprint(r),
    manifest: manifest(key),
  };
}
export function picture(key: string, name: string) {
  if (!/^step-\d+\.png$/.test(name)) throw Error("Invalid screenshot");
  return read([...parts(key), name], 8000000).toString("base64");
}
export function save(key: string, name: string, data: string | Buffer) {
  if (
    !/^(journey\.webm|run\.json|journey\.json|step-\d+\.png|report(-[0-9a-f-]+)?\.(html|json))$/.test(
      name,
    )
  )
    throw Error("Invalid artifact name");
  const path = join(safe(parts(key), true), name);
  writeFileSync(path, data, { flag: "wx", mode: 0o600 });
  return relative(root, path);
}
function git(...args: string[]) {
  try {
    return execFileSync("git", args, {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      windowsHide: true,
      timeout: 5000,
    }).trim();
  } catch {
    return null;
  }
}
export function snapshot() {
  const hash = createHash("sha256");
  const buffer = Buffer.allocUnsafe(65536);
  function walk(dir: string) {
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort(
      (a, b) => (a.name < b.name ? -1 : 1),
    )) {
      if (
        [".git", ".afterburn", "node_modules", "dist", "coverage"].includes(
          entry.name,
        ) ||
        entry.name.startsWith(".env") ||
        entry.name.endsWith(".tgz")
      )
        continue;
      const p = join(dir, entry.name);
      if (entry.isDirectory()) walk(p);
      else if (entry.isFile()) {
        const content = createHash("sha256");
        const handle = openSync(p, "r");
        try {
          let count;
          while ((count = readSync(handle, buffer, 0, buffer.length, null)) > 0)
            content.update(buffer.subarray(0, count));
        } finally {
          closeSync(handle);
        }
        const digest = content.digest("hex");
        hash.update(JSON.stringify([relative(root, p), digest]));
      }
    }
  }
  walk(root);
  const repo = git("rev-parse", "--show-toplevel");
  const status = repo
    ? git("status", "--porcelain", "--untracked-files=normal")
    : null;
  return {
    workspace: basename(root),
    repo: repo && basename(repo),
    commit: repo ? git("rev-parse", "HEAD") : null,
    dirty: status === null ? null : !!status,
    digest: hash.digest("hex"),
  };
}
export const skillNames = (
  JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"))
    .files as string[]
)
  .filter((p) => p.startsWith("skills/"))
  .map((p) => p.split("/")[1]);
export function installSkills(client = "claude", check = false) {
  if (!["codex", "claude"].includes(client))
    throw Error("Choose codex or claude");
  const rootDir = client === "codex" ? ".agents" : ".claude";
  const missing: string[] = [],
    different: string[] = [];
  const installed: string[] = [],
    kept: string[] = [];
  for (const name of skillNames) {
    const folder = [rootDir, "skills", name];
    const body = readFileSync(
      new URL("../skills/" + name + "/SKILL.md", import.meta.url),
    );
    if (check) {
      try {
        if (!read([...folder, "SKILL.md"]).equals(body)) different.push(name);
        else kept.push(name);
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === "ENOENT") missing.push(name);
        else throw e;
      }
      continue;
    }
    const dest = join(safe(folder, true), "SKILL.md");
    try {
      writeFileSync(dest, body, { flag: "wx" });
      installed.push(name);
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
      kept.push(name);
    }
  }
  return { client, installed, kept, missing, different };
}
export function listRuns() {
  if (!existsSync(".afterburn/runs")) return [];
  return readdirSync(safe([".afterburn", "runs"]))
    .filter((k) => id.safeParse(k).success)
    .map((key) => {
      try {
        const r = get(key);
        return {
          id: key,
          name: r.journey.name,
          status: r.status,
          start: r.start,
        };
      } catch {
        return { id: key, status: "unreadable" };
      }
    });
}
export function prune(key: string, confirm: boolean) {
  const dir = safe(parts(key));
  const files = readdirSync(dir);
  for (const f of files) {
    if (
      !/^(journey\.webm|run\.json|journey\.json|step-\d+\.png|report(-[0-9a-f-]+)?\.(html|json))$/.test(
        f,
      ) ||
      !lstatSync(safe([...parts(key), f])).isFile()
    )
      throw Error("Unexpected artifact; refusing deletion");
  }
  const linked = listRuns().filter(
    (r) => r.status !== "unreadable" && get(r.id).previous === key,
  );
  if (confirm) {
    if (linked.length)
      throw Error(
        "Linked replays depend on this run. Inspect prune without --confirm.",
      );
    for (const f of files) unlinkSync(safe([...parts(key), f]));
    rmdirSync(dir);
  }
  return { id: key, files, linked, deleted: confirm };
}
export function imageArtifact(key: string, step: number) {
  const image = get(key).results[step - 1]?.image;
  if (!image) throw Error("No screenshot for this step");
  return { mimeType: "image/png", data: picture(key, image) };
}
export function videoData(key: string) {
  return read([...parts(key), "journey.webm"], 32 * 1024 * 1024).toString(
    "base64",
  );
}
