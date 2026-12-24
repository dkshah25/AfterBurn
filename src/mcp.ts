import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { commands, invoke } from "./core.js";
import { file, id } from "./model.js";
import { message, version } from "./engine.js";
const descriptions = {
  validate: "Validate a workspace journey without execution",
  compare: "Compare two recorded UUIDs (id before, other after)",
  artifact: "Read a saved PNG by run UUID and 1-based step",
  doctor: "Launch Chromium and return versions",
  run: "Exercise journeys/name.json on loopback and save evidence",
  get: "Read recorded results by run UUID",
  replay: "Execute the stored criteria again and compare to this UUID",
  report: "Create fresh local HTML and JSON for a run UUID",
};
export async function serve() {
  const server = new McpServer({ name: "afterburn", version });
  const shutdown = new AbortController();
  for (const cmd of commands) {
    const inputSchema =
      cmd === "doctor"
        ? z.strictObject({})
        : cmd === "compare"
          ? z.strictObject({ id, other: id })
          : cmd === "artifact"
            ? z.strictObject({ id, step: z.int().min(1).max(30) })
            : cmd === "run" || cmd === "validate"
              ? z.strictObject({ file })
              : z.strictObject({ id });
    server.registerTool(
      cmd,
      { description: descriptions[cmd], inputSchema },
      async (args, extra) => {
        try {
          const result = await invoke(
            cmd,
            "file" in args
              ? String(args.file)
              : "id" in args
                ? String(args.id)
                : "",
            AbortSignal.any([extra.signal, shutdown.signal]),
            "other" in args
              ? String(args.other)
              : "step" in args
                ? String(args.step)
                : "",
          );
          if ("mimeType" in result)
            return {
              structuredContent: { mimeType: result.mimeType },
              content: [
                {
                  type: "image" as const,
                  mimeType: result.mimeType,
                  data: result.data,
                },
              ],
            };
          return {
            structuredContent: { ...result },
            content: [{ type: "text" as const, text: JSON.stringify(result) }],
          };
        } catch (e) {
          return {
            isError: true,
            content: [{ type: "text" as const, text: message(e) }],
          };
        }
      },
    );
  }
  server.server.onclose = () => shutdown.abort();
  await server.connect(new StdioServerTransport());
}
