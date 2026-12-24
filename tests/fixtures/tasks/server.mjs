import { readFileSync } from "node:fs";
import { createServer } from "node:http";

// Load once, like a server holding a compiled bundle in memory.
export function tasks(file) {
  const html = readFileSync(file);
  return createServer((_, response) => {
    response.writeHead(200, {
      "Content-Type": "text/html",
      "Cache-Control": "no-store",
    });
    response.end(html);
  });
}
