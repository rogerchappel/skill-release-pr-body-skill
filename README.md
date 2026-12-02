# Skill Release PR Body Skill

Generate a release-candidate PR body from local evidence. The CLI reads a
release dossier, optional commits, and optional risk notes, then produces a
reviewable markdown body with verification and safety sections.

## Quickstart

From a source checkout:

```bash
npm install
npm run smoke
node bin/skill-release-pr-body.js --dossier fixtures/dossier.md --commits fixtures/commits.txt
```

The package is not currently published to the npm registry. To validate or use
the installable artifact, pack the source checkout and install that tarball in
a clean consumer project:

```bash
PACKAGE_TARBALL=$(npm pack --silent)
PACKAGE_PATH="$(pwd)/${PACKAGE_TARBALL}"
CONSUMER_DIR=$(mktemp -d)
cd "${CONSUMER_DIR}"
npm init --yes
npm install "${PACKAGE_PATH}"
npx skill-release-pr-body \
  --dossier node_modules/skill-release-pr-body-skill/fixtures/dossier.md \
  --commits node_modules/skill-release-pr-body-skill/fixtures/commits.txt \
  --out pr-body.md
```

For real use, replace the example fixture paths with paths to your own release
evidence. The packed artifact includes the example fixtures, so its
self-contained smoke command can also be run from
`node_modules/skill-release-pr-body-skill`. Packing and installing this local
artifact validates the package contents; it does not publish the package or
establish npm registry availability.

## CLI

```bash
skill-release-pr-body (--dossier <file> | --dossier-json <json>) [--commits <file>] [--risks <file>] [--out <file>] [--json]
```

Provide exactly one dossier source. `--dossier` reads a Markdown dossier file;
`--dossier-json` accepts a JSON object directly on the command line, with
optional string fields `classification` and `score`, and optional string-array
fields `verification`, `docs`, and `warnings`. Omitted fields default to
`unknown` or empty arrays. Malformed JSON, a non-object value, or fields of the
wrong type are rejected with a concise error. For example:

```bash
skill-release-pr-body --dossier-json '{"classification":"ship","score":"90/100","verification":["PASS: npm test"]}'
```

The existing Markdown file input remains supported. `--json` controls the
output format and is independent of the `--dossier-json` input option.

Each file option must be followed by a path; missing values, flag-like values,
and unknown arguments print a usage diagnostic and exit nonzero. `--help` and
`-h` print usage and exit successfully.

## Output Sections

- Summary
- Commit groups
- Verification
- Documentation
- Safety
- Known limits and risks
- Reviewer checklist

The dossier reader recognizes `Verification`, `Documentation`, and
`Risks And Warnings` as exact CommonMark ATX H2 headings. An optional closing
hash sequence is accepted, and a blank line after the heading is not required.
Headings may use zero to three leading spaces. Heading names and level remain
exact; the section ends at the next H2 heading, whether CommonMark ATX (`##`)
or setext (a paragraph line underlined with `---`), while
H3-H6 content, setext H1 underlines (`===`), and setext-style underline
patterns after bullets or blank lines (thematic breaks) remain inside its
enclosing section.
Only visible metadata and unordered bullet lines using `-`, `*`, or `+` are
collected as evidence. Bullets may use zero to three leading spaces and one or
more spaces or a tab after the marker.
`Classification` and `Readiness score` lines, headings, and bullets are ignored
inside CommonMark backtick or tilde fenced code blocks, HTML comments, and raw
HTML blocks. Raw containers such as `<div>` may therefore contain illustrative
`Classification: ship` or `## Verification` text without turning it into
release evidence; parsing resumes after the block's CommonMark boundary. Once
a fence opens, its contents are treated literally until the matching closing
fence, so HTML comment markers in code examples do not affect later evidence.
HTML comment markers inside CommonMark inline code spans (one or more
backticks) are also treated as literal text: they are preserved verbatim in
collected bullet and metadata evidence and never open a comment.

## Safety

This tool is local-first and read-only unless `--out` is supplied. It does not
open PRs, push branches, tag releases, publish packages, or call external
services.

## Validation

```bash
npm run release:check
```

`npm run release:check` runs the static check, full test suite, source smoke
test, and clean-consumer package smoke in sequence. It is the single
deterministic pre-release validation command; it does not publish anything.
The individual commands remain available when diagnosing a failure.

CI validates Node.js 20, 22, and 24. To reproduce the matrix locally, install each
supported Node.js version with your preferred version manager, then run the
following from a clean checkout under **each** version:

```sh
npm ci
npm run check
npm test
npm run smoke
npm run test:package
```

`npm run release:check` is a convenient equivalent for the four validation
commands after `npm ci`:

```sh
npm ci
npm run release:check
```

`npm run test:package` packs the module, installs the tarball in a disposable
consumer project, runs the installed package's smoke command, and invokes its
published executable.
