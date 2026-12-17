import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";

const root = new URL("../", import.meta.url);
const manifest = JSON.parse(await readFile(new URL("package.json", root), "utf8"));

test("package smoke script is wired and its required packed files match the allowlist", async () => {
  assert.equal(manifest.scripts["test:package"], "node scripts/package-smoke.js");
  const result = spawnSync("npm", ["pack", "--json", "--dry-run"], {
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
  const [packed] = JSON.parse(result.stdout);
  const files = new Set(packed.files.map(({ path }) => path));
  const allowlist = new Set([
    "package.json", // npm always includes the package manifest.
    ...manifest.files.flatMap((entry) => {
      // npm's files entries may be files or directories; expand directory entries from the pack list.
      return files.has(entry) ? [entry] : [...files].filter((path) => path.startsWith(`${entry}/`));
    }),
  ]);
  assert.deepEqual([...files].sort(), [...allowlist].sort());
  for (const required of [
    "bin/skill-release-pr-body.js",
    "fixtures/commits.txt",
    "fixtures/dossier.md",
    "package.json",
    "README.md",
    "SKILL.md",
  ]) assert(files.has(required), `Packed artifact is missing ${required}`);
});
