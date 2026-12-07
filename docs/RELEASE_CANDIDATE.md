# Release Candidate Notes

## Classification

Ship after public repo setup, branch protection, and PR review.

## Verification Commands

```bash
npm test
npm run check
npm run smoke
npm run test:package
bash scripts/validate.sh
```

The packed artifact includes the example dossier and commit fixtures used by
`npm run smoke`. The package test installs the tarball into a clean disposable
consumer and executes both that smoke command and the published CLI.

## 2026-12-08 Verification

Validated against `origin/main` commit `d11058b9f9c5acd092aa99850911883fffc15eb8`.

- Runtime: Node.js v26.14.0; npm 11.21.3.
- `npm test` passed: 49 tests, 0 failures, including lone-CR-delimited commit parsing.
- `npm run check` passed.
- `npm run smoke` passed with the fixture dossier and commit list.
- `npm run test:package` passed: packed artifact installed and smoke-tested in a disposable consumer.
- `bash scripts/validate.sh` passed, repeating the complete validation suite including tests, check, smoke, and package smoke.

## Known Limits

- Markdown dossier parsing expects conventional headings.
- The generated PR body is a draft and requires maintainer review.
- The tool does not call GitHub or open PRs.
