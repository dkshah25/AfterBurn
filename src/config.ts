import { z } from "zod";
import { existsSync, readFileSync, writeFileSync, realpathSync } from "node:fs";
import { isAbsolute, relative } from "node:path";
import { createServer } from "node:net";
export const viewport = z.strictObject({
  width: z.int().min(240).max(1920),
  height: z.int().min(240).max(1440),
});
export const local = z.string().refine((v) => {
  try {
    const u = new URL(v);
    return (
      u.origin === v &&
      ["http:", "https:"].includes(u.protocol) &&
      ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname)
    );
  } catch {
    return false;
  }
}, "Use an HTTP loopback origin without trailing slash");
export const token = z.string().regex(/^[A-Za-z0-9._-]{1,128}$/);
export const configSchema = z.strictObject({
  version: z.literal(1),
  timeoutMs: z.int().min(250).max(15000).default(3000),
  viewport: viewport.default({ width: 1080, height: 720 }),
  video: z.boolean().default(false),
  expectedBuild: token.optional(),
  app: z
    .strictObject({
      origin: local,
      command: z.string().min(1).max(512),
      args: z.array(z.string().max(1024)).max(32),
      cwd: z.string().default("."),
      readyPath: z
        .string()
        .regex(/^\/(?!\/)[^\\\s]*$/)
        .default("/"),
      startupMs: z.int().min(500).max(60000).default(10000),
    })
    .optional(),
});
export type Config = z.infer<typeof configSchema>;
const file = "afterburn.json";
export function init() {
  writeFileSync(
    file,
    JSON.stringify({ version: 1, timeoutMs: 3000 }, null, 2) + "\n",
    { flag: "wx" },
  );
  return { created: file };
}
export function config() {
  try {
    return configSchema.parse(
      existsSync(file)
        ? JSON.parse(readFileSync(file, "utf8"))
        : { version: 1 },
    );
  } catch (e) {
    throw Error(
      file + " (schema v1): " + (e instanceof SyntaxError ? "invalid JSON" : e),
    );
  }
}
export function directory(cwd: string) {
  const dir = realpathSync(cwd),
    rel = relative(realpathSync("."), dir);
  if (isAbsolute(cwd) || isAbsolute(rel) || rel.startsWith(".."))
    throw Error("App cwd must remain inside workspace");
  return dir;
}
export async function portFree(origin: string) {
  const u = new URL(origin),
    server = createServer();
  return new Promise<boolean>((done) => {
    server.once("error", () => done(false));
    server.listen(
      Number(u.port || (u.protocol === "http:" ? 80 : 443)),
      u.hostname.replace(/[\[\]]/g, ""),
      () => server.close(() => done(true)),
    );
  });
}
export async function discover() {
  const c = config();
  const locks = Object.entries({
    "package-lock.json": "npm",
    "pnpm-lock.yaml": "pnpm",
    "yarn.lock": "yarn",
    "bun.lock": "bun",
    "bun.lockb": "bun",
  }).filter(([f]) => existsSync(f));
  const pkg = existsSync("package.json")
    ? JSON.parse(readFileSync("package.json", "utf8"))
    : {};
  if (c.app) directory(c.app.cwd);
  return {
    nodeSupported: Number(process.versions.node.split(".")[0]) >= 24,
    lockfiles: locks.map(([file, manager]) => ({ file, manager })),
    packageManager:
      pkg.packageManager ?? (locks.length === 1 ? locks[0][1] : "unknown"),
    scripts: Object.keys(pkg.scripts ?? {}).filter((k) =>
      ["start", "dev", "demo", "build"].includes(k),
    ),
    configVersion: c.version,
    required: ["Node >=24", "Chromium", "running app or CLI --managed"],
    optional: ["Git", "Playwright FFmpeg for video"],
    startup: c.app
      ? {
          mode: "external unless --managed",
          origin: c.app.origin,
          portAvailable: await portFree(c.app.origin),
          readyPath: c.app.readyPath,
        }
      : { mode: "external", portAvailable: null },
  };
}
