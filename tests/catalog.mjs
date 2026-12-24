import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { skillNames, loadJourney } from "../dist/store.js";
import { commands } from "../dist/core.js";
const manifest = JSON.parse(readFileSync("package.json"));
test("catalog refers to packaged skills, parseable examples and actual commands", () => {
  assert.deepEqual([...skillNames].sort(), readdirSync("skills").sort());
  for (const name of skillNames) {
    const body = readFileSync(
      "skills/" + name + "/SKILL.md",
      "utf8",
    ).replaceAll("\r", "");
    assert(body.startsWith("---\nname: " + name + "\ndescription: "));
    assert.match(body, /Example/i);
    assert.match(body, /block/i);
    for (const [path] of body.matchAll(/journeys\/[a-z-]+\.json/g)) {
      if (path === "journeys/name.json") continue;
      assert(manifest.files.includes(path), path);
      assert(loadJourney(path).steps.length > 1);
    }
    for (const [, cmd] of body.matchAll(/node dist\/cli.js ([a-z-]+)/g))
      assert([...commands, "matrix", "visual"].includes(cmd), cmd);
    for (const [file] of body.matchAll(/(?:scripts|tests)\/[\w.-]+\.mjs/g))
      assert(existsSync(file), file);
  }
});
