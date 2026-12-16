import test from "node:test";
import assert from "node:assert/strict";
import { renderPrBody } from "../src/render.js";

function model(overrides = {}) {
  return {
    dossier: {
      classification: "candidate",
      score: "84/100",
      verification: ["PASS: npm test"],
      docs: ["PASS: README updated"],
      warnings: ["WARN: manual review remains"]
    },
    commitGroups: { Tests: ["Add renderer coverage"], Implementation: ["Fix output"] },
    risks: ["Review generated content"],
    ...overrides
  };
}

test("renders dossier evidence and commit groups as stable Markdown", () => {
  const output = renderPrBody(model());

  assert.match(output, /- Release readiness classification: candidate\./);
  assert.match(output, /- Readiness score: 84\/100\./);
  assert.match(output, /- Tests:\n  - Add renderer coverage\n- Implementation:\n  - Fix output/);
  assert.match(output, /- PASS: npm test/);
  assert.match(output, /- PASS: README updated/);
  assert.match(output, /- WARN: manual review remains\n- Review generated content/);
  assert.ok(output.endsWith("\n"));
});

test("renders explicit fallbacks when commit groups and dossier lists are empty", () => {
  const empty = {
    dossier: { classification: "incubate", score: "0/100", verification: [], docs: [], warnings: [] },
    commitGroups: {},
    risks: []
  };

  const output = renderPrBody(empty);

  assert.match(output, /- No commit log was supplied\./);
  assert.match(output, /- No verification evidence was supplied\./);
  assert.match(output, /- No documentation checklist was supplied\./);
  assert.match(output, /- No unresolved risks were supplied\./);
});

test("uses deterministic fallbacks for malformed optional collections", () => {
  const output = renderPrBody(model({
    dossier: { ...model().dossier, verification: null, docs: "not a list", warnings: null },
    commitGroups: null,
    risks: null
  }));

  assert.match(output, /- No commit log was supplied\./);
  assert.match(output, /- No verification evidence was supplied\./);
  assert.match(output, /- No documentation checklist was supplied\./);
  assert.match(output, /- No unresolved risks were supplied\./);
});

test("skips malformed commit-group values while retaining valid groups", () => {
  const output = renderPrBody(model({
    commitGroups: {
      Tests: ["Add regression coverage"],
      Empty: null,
      Scalar: "not a list",
      Object: { commit: "not a list" },
      Implementation: ["Fix renderer"]
    }
  }));

  assert.match(output, /- Tests:\n  - Add regression coverage/);
  assert.match(output, /- Implementation:\n  - Fix renderer/);
  assert.doesNotMatch(output, /- Empty:|- Scalar:|- Object:/);
});

test("uses the no-commit fallback when every commit-group value is malformed", () => {
  const output = renderPrBody(model({ commitGroups: { Empty: null, Scalar: 42 } }));

  assert.match(output, /- No commit log was supplied\./);
});

test("renders risks together with dossier warnings in input order", () => {
  const output = renderPrBody(model({
    dossier: { ...model().dossier, warnings: ["First warning", "Second warning"] },
    risks: ["Third risk"]
  }));

  assert.ok(output.indexOf("- First warning") < output.indexOf("- Second warning"));
  assert.ok(output.indexOf("- Second warning") < output.indexOf("- Third risk"));
});


test("renders configured commit-group labels while preserving defaults", () => {
  const output = renderPrBody(model({ commitGroupLabels: { Tests: "Quality checks" } }));

  assert.match(output, /- Quality checks:\n  - Add renderer coverage/);
  assert.match(output, /- Implementation:\n  - Fix output/);
});

test("escapes untrusted Markdown without changing generated section structure", () => {
  const output = renderPrBody(model({
    dossier: {
      classification: "ship\n## Injected",
      score: "84/100 *bold*",
      verification: ["PASS: npm test\n## Injected"],
      docs: ["[link](https://example.invalid)"],
      warnings: ["<details>open" ]
    },
    commitGroups: { "Tests\n## Injected": ["- fake list item"] },
    commitGroupLabels: { "Tests\n## Injected": "Tests\n## Injected" },
    risks: ["`code` | table"]
  }));

  assert.equal((output.match(/^## (Summary|Commit Groups|Verification|Documentation|Safety|Known Limits And Risks|Reviewer Checklist)$/gm) ?? []).length, 7);
  assert.match(output, /classification: ship ## Injected/);
  assert.match(output, /PASS: npm test ## Injected/);
  assert.match(output, /\\\[link\\\]/);
  assert.match(output, /\\`code\\` \\| table/);
  assert.match(output, /  - - fake list item/);
});
