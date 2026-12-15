#!/usr/bin/env node
import { writeFile } from "node:fs/promises";
import { buildPrBody } from "../src/build.js";

class UsageError extends Error {}

const VALUE_OPTIONS = new Set(["--dossier", "--dossier-json", "--commits", "--risks", "--out"]);

function parseArgs(argv) {
  const args = { json: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") args.help = true;
    else if (VALUE_OPTIONS.has(arg)) {
      const value = argv[i + 1];
      if (value === undefined || (arg !== "--dossier-json" && value.startsWith("-"))) {
        throw new UsageError(`${arg} requires a value`);
      }
      args[arg.slice(2)] = value;
      i += 1;
    } else if (arg === "--json") args.json = true;
    else throw new UsageError(`Unknown argument: ${arg}`);
  }
  return args;
}

function usage() {
  return `Usage: skill-release-pr-body (--dossier <file> | --dossier-json <json>) [--commits <file>] [--risks <file>] [--out <file>] [--json]\n\nProvide exactly one dossier source: --dossier <file> or --dossier-json <json> (mutually exclusive).`;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) { console.log(usage()); return; }
  if (Boolean(args.dossier) === Boolean(args["dossier-json"])) {
    throw new UsageError(args.dossier ? "--dossier and --dossier-json are mutually exclusive" : "--dossier is required (or use --dossier-json)");
  }
  let dossier;
  if (args["dossier-json"]) {
    try { dossier = JSON.parse(args["dossier-json"]); }
    catch { throw new UsageError("--dossier-json must contain valid JSON"); }
    if (!dossier || typeof dossier !== "object" || Array.isArray(dossier)) throw new UsageError("--dossier-json must be a JSON object");
  }
  const result = await buildPrBody({ ...args, dossierJson: Boolean(args["dossier-json"]), dossierValue: dossier });
  const output = args.json ? `${JSON.stringify(result, null, 2)}\n` : result.markdown;
  if (args.out) await writeFile(args.out, output, "utf8");
  else process.stdout.write(output);
}

main().catch((error) => {
  console.error(error.message);
  if (error instanceof UsageError) console.error(usage());
  process.exitCode = 1;
});
