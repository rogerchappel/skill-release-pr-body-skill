import test from "node:test";
import assert from "node:assert/strict";
import { buildPrBody } from "../src/build.js";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("rejects dossier content containing only whitespace", async () => {
  const directory = await mkdtemp(join(tmpdir(), "release-pr-dossier-"));
  const dossier = join(directory, "dossier.md");
  await writeFile(dossier, `   \n\t\n`);

  await assert.rejects(buildPrBody({ dossier }), {
    message: "--dossier is required and must not be empty."
  });
});

test("builds a release PR body from fixture evidence", async () => {
  const result = await buildPrBody({
    dossier: "fixtures/dossier.md",
    commits: "fixtures/commits.txt",
    risks: "fixtures/risks.txt"
  });

  assert.equal(result.model.dossier.classification, "ship");
  assert.ok(result.model.commitGroups.Implementation.length >= 1);
  assert.match(result.markdown, /## Verification/);
  assert.match(result.markdown, /PASS: npm test/);
  assert.match(result.markdown, /Reviewer Checklist/);
});
