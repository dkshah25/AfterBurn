import { createHash } from "node:crypto";
import { local, token, viewport } from "./config.js";
export const fingerprint = (value: unknown) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
import { z } from "zod";
const text = z.string().trim().min(1).max(300);
const control = {
  role: z.enum([
    "button",
    "link",
    "textbox",
    "combobox",
    "checkbox",
    "listitem",
    "heading",
    "status",
    "list",
  ]),
  name: text.optional(),
};
const path = text.refine(
  (p) => /^\/(?!\/)/.test(p) && !/[\\\s]/.test(p),
  "Use a same-origin absolute path",
);
export const journey = z
  .strictObject({
    name: text,
    origin: local,
    steps: z
      .array(
        z.discriminatedUnion("action", [
          z.strictObject({ action: z.literal("navigate"), path }),
          z.strictObject({
            action: z.literal("fill"),
            label: text,
            value: z.string().max(500),
          }),
          z.strictObject({
            action: z.literal("click"),
            role: z.enum(["button", "link"]),
            name: text,
          }),
          z.strictObject({ action: z.literal("visible"), text }),
          z.strictObject({ action: z.literal("url"), path }),
          z.strictObject({
            action: z.literal("select"),
            label: text,
            option: text,
          }),
          z.strictObject({ action: z.literal("check"), label: text }),
          z.strictObject({ action: z.literal("uncheck"), label: text }),
          z.strictObject({
            action: z.literal("key"),
            key: z.enum([
              "Tab",
              "Shift+Tab",
              "Enter",
              "Space",
              "Escape",
              "ArrowUp",
              "ArrowDown",
              "ArrowLeft",
              "ArrowRight",
              "Home",
              "End",
              "Backspace",
            ]),
          }),
          z.strictObject({ action: z.literal("hidden"), text }),
          z.strictObject({ action: z.literal("text"), ...control, text }),
          z.strictObject({
            action: z.literal("value"),
            label: text,
            value: z.string().max(500),
          }),
          z.strictObject({
            action: z.literal("count"),
            ...control,
            count: z.int().min(0).max(10000),
          }),
          z.strictObject({ action: z.literal("focused"), ...control }),
          z.strictObject({
            action: z.literal("disabled"),
            ...control,
            disabled: z.boolean(),
          }),
          z.strictObject({ action: z.literal("viewport"), ...viewport.shape }),
          z.strictObject({
            action: z.literal("upload"),
            label: text,
            filename: z.string().regex(/^[a-zA-Z0-9_-]{1,48}\.txt$/),
            content: z.string().max(2048),
          }),
          z.strictObject({ action: z.literal("layout") }),
          z.strictObject({ action: z.literal("accessibility") }),
          z.strictObject({
            action: z.literal("clean"),
            ignore: z.array(text).max(10).optional(),
          }),
          z.strictObject({ action: z.literal("screenshot") }),
        ]),
      )
      .min(2)
      .max(30),
  })
  .refine(
    (j) =>
      j.steps[0].action === "navigate" &&
      j.steps.some((s) =>
        [
          "url",
          "visible",
          "hidden",
          "value",
          "text",
          "count",
          "disabled",
          "focused",
          "layout",
          "accessibility",
          "clean",
        ].includes(s.action),
      ),
    "Start with navigate and include at least one assertion",
  );
export type Journey = z.infer<typeof journey>;
export const id = z.uuidv4();
export const file = z
  .string()
  .max(150)
  .regex(
    /^journeys\/[a-zA-Z0-9][a-zA-Z0-9 _-]*\.json$/,
    "Use journeys/name.json relative to workspace",
  );
const state = z.enum(["passed", "failed", "blocked", "skipped", "not run"]);
export type State = z.infer<typeof state>;
export function outcome(states: State[]): State {
  return (
    (["failed", "blocked", "not run", "skipped"] as const).find((s) =>
      states.includes(s),
    ) ?? (states.length ? "passed" : "not run")
  );
}
const source = z.object({
  workspace: z.string(),
  repo: z.string().nullable(),
  commit: z.string().nullable(),
  dirty: z.boolean().nullable(),
  digest: z.string(),
});
export const recordSchema = z
  .object({
    id,
    schemaVersion: z.literal(1).optional(),
    journeyDigest: z.string().optional(),
    settings: z
      .object({
        viewport,
        timeoutMs: z.number(),
        mode: z.enum(["managed", "external"]),
        video: z.boolean(),
      })
      .optional(),
    build: z
      .object({
        expected: token.optional(),
        reported: token.optional(),
        status: z.enum(["unknown", "reported", "match", "mismatch", "missing"]),
      })
      .optional(),
    video: z.literal("journey.webm").optional(),
    previous: id.optional(),
    start: z.string(),
    finish: z.string(),
    source,
    endSource: source,
    environment: z.record(z.string(), z.string()),
    journey,
    status: state,
    logs: z.array(z.string()),
    limitations: z.array(z.string()),
    results: z.array(
      z.object({
        status: state,
        error: z.string().optional(),
        observed: z.string().optional(),
        image: z
          .string()
          .regex(/^step-\d+\.png$/)
          .optional(),
      }),
    ),
  })
  .refine(
    (r) =>
      (!r.journeyDigest || fingerprint(r.journey) === r.journeyDigest) &&
      r.results.length === r.journey.steps.length &&
      r.status === outcome(r.results.map((s) => s.status)),
    "Inconsistent recorded results",
  );
export type Run = z.infer<typeof recordSchema>;
export function compare(a: Run, b: Run) {
  const changed = JSON.stringify(a.journey) !== JSON.stringify(b.journey);
  const rows = b.results.map((s, i) => {
    const was = a.results[i]?.status;
    if (changed) return "Not comparable";
    if (s.status === "failed")
      return was === "failed"
        ? "Still failing"
        : was === "passed"
          ? "New failure"
          : "First observed failure";
    if (was === "failed")
      return s.status === "passed" ? "Passed on replay" : "Unverified failure";
    return s.status === "passed"
      ? was === "passed"
        ? "Reran"
        : "First pass"
      : "Unverified";
  });
  const conditions = Object.entries({
    source: [a.source?.digest, b.source?.digest],
    environment: [a.environment, b.environment],
    settings: [a.settings, b.settings],
    build: [a.build, b.build],
  })
    .filter(([, v]) => JSON.stringify(v[0]) !== JSON.stringify(v[1]))
    .map(([name]) => name);
  return { changed, rows, conditions };
}
