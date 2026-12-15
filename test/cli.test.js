import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const cli = resolve("bin/skill-release-pr-body.js");
const dossier = resolve("fixtures/dossier.md");
const commits = resolve("fixtures/commits.txt");

function run(args, cwd = process.cwd()) {
  return spawnSync(process.execPath, [cli, ...args], { cwd, encoding: "utf8" });
}

test("no arguments reports the required dossier and exits nonzero", () => {
  const result = run([]);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /--dossier is required/);
  assert.match(result.stderr, /Usage:/);
});

test("help flags print usage and exit successfully", () => {
  for (const flag of ["--help", "-h"]) {
    const result = run([flag]);
    assert.equal(result.status, 0);
    assert.match(result.stdout, /Usage:/);
    assert.match(result.stdout, /--dossier-json <json>/);
    assert.match(result.stdout, /mutually exclusive/);
    assert.equal(result.stderr, "");
  }
});

test("every value-taking option rejects an omitted value", () => {
  for (const option of ["--dossier", "--commits", "--risks", "--out"]) {
    const prefix = option === "--dossier" ? [] : ["--dossier", dossier];
    const result = run([...prefix, option]);
    assert.notEqual(result.status, 0, option);
    assert.match(result.stderr, new RegExp(`${option} requires a value`));
    assert.match(result.stderr, /Usage:/);
  }
});

test("value-taking options reject another flag as their value", async () => {
  const cwd = await mkdtemp(join(tmpdir(), "skill-release-cli-"));
  for (const option of ["--dossier", "--commits", "--risks", "--out"]) {
    const prefix = option === "--dossier" ? [] : ["--dossier", dossier];
    const result = run([...prefix, option, "--json"], cwd);
    assert.notEqual(result.status, 0, option);
    assert.match(result.stderr, new RegExp(`${option} requires a value`));
    assert.doesNotMatch(result.stderr, /ENOENT/);
  }
  await assert.rejects(readFile(join(cwd, "--json")), { code: "ENOENT" });
});

test("unknown arguments report an error", () => {
  const result = run(["--dossier", dossier, "--unknown"]);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Unknown argument: --unknown/);
  assert.match(result.stderr, /Usage:/);
});

test("missing dossier, commits, and risks inputs report useful errors without stacks", async () => {
  const cwd = await mkdtemp(join(tmpdir(), "skill-release-cli-missing-"));
  for (const [option, file] of [["--dossier", "missing-dossier.md"], ["--commits", "missing-commits.txt"], ["--risks", "missing-risks.md"]]) {
    const args = ["--dossier", dossier];
    if (option !== "--dossier") args.push(option, join(cwd, file));
    else args.splice(1, 1, join(cwd, file));
    const result = run(args, cwd);
    assert.notEqual(result.status, 0, option);
    assert.match(result.stderr, /ENOENT/);
    assert.doesNotMatch(result.stderr, /\\n\\s+at\\s/);
  }
});

test("valid JSON output is written to stdout", () => {
  const result = run(["--dossier", dossier, "--commits", commits, "--json"]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).model.dossier.classification, "ship");
});

test("valid file output is written without stdout", async () => {
  const cwd = await mkdtemp(join(tmpdir(), "skill-release-cli-"));
  const output = join(cwd, "pr-body.md");
  const result = run(["--dossier", dossier, "--out", output], cwd);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, "");
  assert.match(await readFile(output, "utf8"), /## Verification/);
});

test("whitespace-only Markdown dossier files fail with the concise validation error", async () => {
  const cwd = await mkdtemp(join(tmpdir(), "skill-release-cli-empty-dossier-"));
  const input = join(cwd, "dossier.md");
  const { writeFile } = await import("node:fs/promises");
  await writeFile(input, " \t\r\n  \n", "utf8");

  const result = run(["--dossier", input, "--json"], cwd);
  assert.notEqual(result.status, 0);
  assert.equal(result.stderr, "--dossier is required and must not be empty.\n");
  assert.equal(result.stdout, "");
});

test("nonempty Markdown dossier files continue to build successfully", () => {
  const result = run(["--dossier", dossier, "--json"]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).model.dossier.classification, "ship");
});

test("direct JSON dossier input renders structured evidence", () => {
  const dossier = { classification: "ship", score: "91/100", verification: ["PASS: tests"], docs: ["README updated"], warnings: ["review" ] };
  const result = run(["--dossier-json", JSON.stringify(dossier), "--json"]);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout).model.dossier, dossier);
});

test("malformed and invalid JSON dossiers fail clearly", () => {
  for (const [input, message] of [["{bad", /valid JSON/], ["[]", /JSON object/], [JSON.stringify({ verification: "tests" }), /verification must be an array/]]) {
    const result = run(["--dossier-json", input]);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, message);
    assert.doesNotMatch(result.stderr, /\n\s+at\s/);
  }
});

test("JSON and file dossier inputs are mutually exclusive", () => {
  const result = run(["--dossier", dossier, "--dossier-json", "{}"]);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /mutually exclusive/);
});
