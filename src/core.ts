import { compare, fingerprint } from "./model.js";
import { imageArtifact } from "./store.js";
import { doctor, execute } from "./engine.js";
import { get, loadJourney } from "./store.js";
import { report } from "./report.js";
export const commands = [
  "doctor",
  "run",
  "get",
  "replay",
  "report",
  "validate",
  "compare",
  "artifact",
] as const;
export type Command = (typeof commands)[number];
export async function invoke(
  cmd: Command,
  arg = "",
  signal?: AbortSignal,
  other = "",
  options: Parameters<typeof execute>[3] = {},
) {
  switch (cmd) {
    case "validate": {
      const j = loadJourney(arg);
      return {
        valid: true,
        name: j.name,
        steps: j.steps.length,
        digest: fingerprint(j),
      };
    }
    case "compare": {
      const a = get(arg),
        b = get(other);
      return {
        before: a.id,
        after: b.id,
        beforeStatus: a.status,
        afterStatus: b.status,
        ...compare(a, b),
      };
    }
    case "artifact":
      return imageArtifact(arg, Number(other));
    case "doctor":
      return doctor();
    case "get":
      return get(arg);
    case "report":
      return report(arg);
    case "run":
    case "replay": {
      const previous = cmd === "replay" ? get(arg) : undefined;
      const run = await execute(
        previous?.journey ?? loadJourney(arg),
        previous?.id,
        signal,
        options,
      );
      return { ...run, report: report(run.id, true) };
    }
  }
}
