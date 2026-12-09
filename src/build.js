import { parseCommits, parseDossier, groupCommits, readOptional } from "./read-inputs.js";
import { renderPrBody } from "./render.js";

export async function buildPrBody(options) {
  const dossierText = options.dossierJson ? "json dossier" : await readOptional(options.dossier);
  if (!dossierText?.trim()) throw new Error("--dossier is required and must not be empty.");

  const commitText = await readOptional(options.commits);
  const riskText = await readOptional(options.risks);
  const dossier = options.dossierJson ? normalizeDossier(options.dossierValue) : parseDossier(dossierText);
  const commits = parseCommits(commitText);
  const risks = riskText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const model = {
    dossier,
    commits,
    commitGroups: groupCommits(commits),
    risks
  };

  return {
    model,
    markdown: renderPrBody(model)
  };
}

function normalizeDossier(value) {
  const strings = (key) => {
    if (value[key] === undefined) return [];
    if (!Array.isArray(value[key]) || !value[key].every((item) => typeof item === "string")) {
      throw new Error(`--dossier-json field ${key} must be an array of strings.`);
    }
    return value[key];
  };
  for (const key of ["classification", "score"]) {
    if (value[key] !== undefined && typeof value[key] !== "string") {
      throw new Error(`--dossier-json field ${key} must be a string.`);
    }
  }
  return { classification: value.classification ?? "unknown", score: value.score ?? "unknown",
    verification: strings("verification"), docs: strings("docs"), warnings: strings("warnings") };
}
