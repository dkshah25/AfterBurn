import { PNG } from "pngjs";
import { get, imageArtifact } from "./store.js";
import { compare } from "./model.js";
export function visual(baseline: string, current: string, step: number) {
  if (!Number.isInteger(step) || step < 1)
    throw Error("Expected a positive screenshot step");
  const a = get(baseline),
    b = get(current);
  const comparison = compare(a, b);
  if (
    comparison.changed ||
    comparison.conditions.includes("environment") ||
    comparison.conditions.includes("settings")
  )
    throw Error("Incomparable criteria, settings or environment");
  if (a.status !== "passed" || b.status !== "passed")
    throw Error("Select two passing runs with deliberate screenshot steps");
  if (a.journey.steps[step - 1]?.action !== "screenshot")
    throw Error("Select a screenshot step");
  const load = (id: string) => {
    const bytes = Buffer.from(imageArtifact(id, step).data, "base64");
    if (
      bytes.length < 24 ||
      bytes.readUInt32BE(16) > 1920 ||
      bytes.readUInt32BE(20) > 1440
    )
      throw Error("Invalid PNG dimensions");
    return PNG.sync.read(bytes);
  };
  const left = load(baseline),
    right = load(current);
  if (left.width !== right.width || left.height !== right.height)
    throw Error("Different screenshot sizes");
  let different = 0;
  for (let i = 0; i < left.data.length; i += 4)
    if (left.data.readUInt32LE(i) !== right.data.readUInt32LE(i)) different++;
  return {
    baseline,
    current,
    step,
    different,
    total: left.width * left.height,
    width: left.width,
    height: left.height,
    changed: different > 0,
    conditions: comparison.conditions,
    environment: b.environment,
  };
}
