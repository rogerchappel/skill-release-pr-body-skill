import { readFile } from "node:fs/promises";

export async function readOptional(filePath) {
  if (!filePath) return "";
  return readFile(filePath, "utf8");
}

export function parseDossier(markdown) {
  const lines = visibleLines(markdown.split(/\r?\n/));
  const visibleMarkdown = lines.join("\n");
  const classification = matchLine(visibleMarkdown, /^Classification:\s*(.+)$/m) ?? "unknown";
  const score = matchLine(visibleMarkdown, /^Readiness score:\s*(.+)$/m) ?? "unknown";
  const verification = collectBullets(lines, "Verification");
  const warnings = collectBullets(lines, "Risks And Warnings").filter((line) => !/no warnings/i.test(line));
  const docs = collectBullets(lines, "Documentation");

  return { classification, score, verification, warnings, docs };
}

export function parseCommits(text) {
  return text
    .split(/\r\n|\n|\r/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.replace(/^[a-f0-9]{7,}\s+/i, ""));
}

export function groupCommits(commits) {
  const groups = {
    "Implementation": [],
    "Tests And Fixtures": [],
    "Documentation": [],
    "Release Readiness": []
  };

  for (const commit of commits) {
    if (/test|fixture|coverage/i.test(commit)) groups["Tests And Fixtures"].push(commit);
    else if (/doc|readme|skill|prd|task|orchestration/i.test(commit)) groups["Documentation"].push(commit);
    else if (/release|verify|readiness|candidate/i.test(commit)) groups["Release Readiness"].push(commit);
    else groups["Implementation"].push(commit);
  }

  return Object.fromEntries(Object.entries(groups).filter(([, values]) => values.length));
}

function matchLine(text, pattern) {
  return text.match(pattern)?.[1]?.trim();
}

function collectBullets(lines, heading) {
  const headingPattern = new RegExp(`^ {0,3}##[ \\t]+${escapeRegExp(heading)}(?:[ \\t]+#+)?[ \\t]*$`);
  const start = lines.findIndex((line) => headingPattern.test(line));
  if (start === -1) return [];

  const end = lines.findIndex((line, index) => index > start && isSectionBoundary(lines, index));
  return lines.slice(start + 1, end === -1 ? undefined : end)
    .map((line) => line.match(/^ {0,3}[-*+][ \t]+(.+)$/)?.[1]?.trim())
    .filter((line) => line !== undefined);
}

function isSectionBoundary(lines, index) {
  if (/^ {0,3}##(?:[ \t]+|$)/.test(lines[index])) return true;
  return isSetextHeadingUnderline(lines, index);
}

function isSetextHeadingUnderline(lines, index) {
  if (!/^ {0,3}-+[ \t]*$/.test(lines[index])) return false;
  if (index === 0) return false;
  const previous = lines[index - 1];
  if (previous.trim() === "") return false;
  if (/^ {0,3}#{1,6}(?:[ \t]+|$)/.test(previous)) return false;
  if (/^ {0,3}[-*+][ \t]/.test(previous)) return false;
  return !/^ {0,3}-+[ \t]*$/.test(previous);
}

function visibleLines(lines) {
  let fence;
  let inComment = false;
  let htmlBlock;

  return lines.map((line) => {
    if (fence) {
      const closingFence = new RegExp(`^ {0,3}${escapeRegExp(fence.marker)}{${fence.length},}[ \\t]*$`);
      if (closingFence.test(line)) fence = undefined;
      return "";
    }

    if (htmlBlock) {
      if (htmlBlock.end === "blank") {
        if (line.trim() === "") htmlBlock = undefined;
      } else if (htmlBlock.end.test(line)) {
        htmlBlock = undefined;
      }
      return "";
    }

    let visible = "";
    let remainder = line;

    while (remainder) {
      if (inComment) {
        const commentEnd = remainder.indexOf("-->");
        if (commentEnd === -1) return "";
        inComment = false;
        remainder = remainder.slice(commentEnd + 3);
        continue;
      }

      const codeSpan = findCodeSpan(remainder);
      const commentStart = remainder.indexOf("<!--");

      if (codeSpan && (commentStart === -1 || codeSpan.start < commentStart)) {
        visible += remainder.slice(0, codeSpan.start);
        visible += remainder.slice(codeSpan.start, codeSpan.end);
        remainder = remainder.slice(codeSpan.end);
        continue;
      }

      if (commentStart === -1) {
        visible += remainder;
        break;
      }
      visible += remainder.slice(0, commentStart);
      inComment = true;
      remainder = remainder.slice(commentStart + 4);
    }

    const openingFence = visible.match(/^ {0,3}(`{3,}|~{3,})/);
    if (openingFence) {
      fence = { marker: openingFence[1][0], length: openingFence[1].length };
      return "";
    }

    const openingHtmlBlock = matchHtmlBlockStart(visible);
    if (openingHtmlBlock) {
      if (openingHtmlBlock.end === "blank" || !openingHtmlBlock.end.test(visible)) {
        htmlBlock = openingHtmlBlock;
      }
      return "";
    }

    return visible;
  });
}

function findCodeSpan(text) {
  const opening = text.match(/`+/);
  if (!opening) return undefined;
  const start = opening.index;
  const marker = opening[0];
  let searchFrom = start + marker.length;
  while (searchFrom < text.length) {
    const closing = text.indexOf(marker, searchFrom);
    if (closing === -1) return undefined;
    const before = text[closing - 1];
    const after = text[closing + marker.length];
    if (before !== "`" && after !== "`") {
      return { start, end: closing + marker.length };
    }
    searchFrom = closing + marker.length;
  }
  return undefined;
}

const BLOCK_TAGS = [
  "address", "article", "aside", "base", "basefont", "blockquote", "body", "caption", "center",
  "col", "colgroup", "dd", "details", "dialog", "dir", "div", "dl", "dt", "fieldset",
  "figcaption", "figure", "footer", "form", "frame", "frameset", "h1", "h2", "h3", "h4",
  "h5", "h6", "head", "header", "hr", "html", "iframe", "legend", "li", "link", "main",
  "menu", "menuitem", "nav", "noframes", "ol", "optgroup", "option", "p", "param", "search",
  "section", "summary", "table", "tbody", "td", "tfoot", "th", "thead", "title", "tr", "track",
  "ul"
];
const BLOCK_TAG_PATTERN = new RegExp(`^ {0,3}</?(?:${BLOCK_TAGS.join("|")})(?:[ \\t]+|/?>|$)`, "i");
const COMPLETE_TAG_PATTERN = /^ {0,3}<\/?[A-Za-z][A-Za-z0-9-]*(?:[ \t]+[^<>]*)?\/?>[ \t]*$/;

function matchHtmlBlockStart(line) {
  const rawTag = line.match(/^ {0,3}<(script|pre|style|textarea)(?:[ \t]+|>|$)/i);
  if (rawTag) return { end: new RegExp(`</${rawTag[1]}[ \\t]*>`, "i") };
  if (/^ {0,3}<\?/.test(line)) return { end: /\?>/ };
  if (/^ {0,3}<![A-Z]/.test(line)) return { end: />/ };
  if (/^ {0,3}<!\[CDATA\[/.test(line)) return { end: /\]\]>/ };
  if (BLOCK_TAG_PATTERN.test(line) || COMPLETE_TAG_PATTERN.test(line)) return { end: "blank" };
  return undefined;
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
