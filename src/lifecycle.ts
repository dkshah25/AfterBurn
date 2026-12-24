import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { directory, portFree, type Config } from "./config.js";
export async function startApp(
  app: Config["app"],
  origin: string,
  log: (s: string) => void,
  signal?: AbortSignal,
) {
  if (!app || app.origin !== origin)
    throw Error(
      "Configure afterburn.json app.origin to match the journey before --managed",
    );
  if (!(await portFree(origin)))
    throw Error("Port unavailable. Stop the app yourself or omit --managed.");
  signal?.throwIfAborted();
  const child = spawn(
    app.command === "node" ? process.execPath : app.command,
    app.args,
    {
      cwd: directory(app.cwd),
      shell: false,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  let error: Error | undefined;
  child.on("error", (e) => {
    error = e;
  });
  for (const stream of [child.stdout, child.stderr])
    stream.on("data", (data) => log("app: " + data.toString().slice(0, 480)));
  const alive = () =>
    child.pid !== undefined &&
    child.exitCode === null &&
    child.signalCode === null;
  async function close() {
    if (!alive()) return;
    const exited = once(child, "exit").catch(() => {});
    child.kill("SIGTERM");
    await Promise.race([exited, delay(1500, undefined, { ref: false })]);
    if (alive()) {
      child.kill("SIGKILL");
      await exited;
    }
  }
  try {
    const deadline = Date.now() + app.startupMs;
    while (Date.now() < deadline) {
      signal?.throwIfAborted();
      if (error) throw error;
      if (!alive())
        throw Error(
          "App exited before readiness. Check command, cwd and app logs.",
        );
      try {
        const response = await fetch(origin + app.readyPath, {
          redirect: "manual",
          signal: AbortSignal.timeout(
            Math.max(1, Math.min(500, deadline - Date.now())),
          ),
        });
        await response.body?.cancel();
        if (response.ok && alive()) return { close, alive };
      } catch {}
      await delay(100, undefined, { signal });
    }
    throw Error("Readiness timed out at " + origin + app.readyPath);
  } catch (e) {
    await close();
    throw e;
  }
}
