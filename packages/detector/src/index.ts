import { readdir, readFile } from "node:fs/promises";
import { extname, join, relative, sep } from "node:path";
import { staticRules } from "./rules/index.js";
import { DEFAULT_TASTE, type Taste } from "./taste.js";
import type { Finding, SourceFile, StaticRule } from "./types.js";

export type { Finding, Level, SourceFile, StaticRule } from "./types.js";
export {
  findTaste,
  loadTaste,
  parseTaste,
  DEFAULT_TASTE,
  type Taste,
} from "./taste.js";
export { staticRules } from "./rules/index.js";
export { renderFindings, renderRules } from "./render/index.js";
export {
  fetchFigma,
  figmaFindings,
  figmaRules,
  inspectFigma,
  inspectFrame,
  parseFigmaUrl,
  rootOf,
  type FigmaHit,
  type FigmaNode,
  type FigmaTarget,
} from "./figma/index.js";

const SKIP_DIRS = new Set([
  "node_modules",
  "dist",
  "build",
  ".git",
  ".next",
  "out",
  "coverage",
  // Skills and agent settings quote the very signs the detector looks for.
  ".claude",
  ".agents",
]);

/** The project's taste file names forbidden patterns on purpose. */
const DEFAULT_IGNORE = ["design/taste.md", "design/taste.json"];

export interface Report {
  findings: Finding[];
  /** Distinct rules found, the number the Krebs audit counts. */
  signs: string[];
  failed: boolean;
}

/** Builds a report from findings: distinct signs and whether the check fails. */
export function toReport(
  findings: Finding[],
  taste: Taste = DEFAULT_TASTE,
): Report {
  const sorted = [...findings].sort(
    (a, b) => a.file.localeCompare(b.file) || a.line - b.line,
  );
  const signs = [...new Set(sorted.map((finding) => finding.rule))].sort();
  const failed = sorted.some((finding) => taste.failOn.includes(finding.level));
  return { findings: sorted, signs, failed };
}

/** Runs every static rule over in-memory files. */
export function checkFiles(
  files: SourceFile[],
  taste: Taste = DEFAULT_TASTE,
  rules: readonly StaticRule[] = staticRules,
): Report {
  const allowed = new Set(taste.allow.map((entry) => entry.rule));
  const findings: Finding[] = [];
  for (const file of files) {
    const ext = extname(file.path).slice(1).toLowerCase();
    for (const rule of rules) {
      if (allowed.has(rule.id) || !rule.extensions.includes(ext)) continue;
      for (const hit of rule.check(file)) {
        findings.push({
          rule: rule.id,
          level: rule.level,
          file: file.path,
          ...hit,
        });
      }
    }
  }
  findings.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
  const signs = [...new Set(findings.map((finding) => finding.rule))].sort();
  const failed = findings.some((finding) =>
    taste.failOn.includes(finding.level),
  );
  return { findings, signs, failed };
}

async function collect(
  root: string,
  dir: string,
  taste: Taste,
  out: SourceFile[],
): Promise<void> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    const rel = relative(root, full).split(sep).join("/");
    if (
      [...DEFAULT_IGNORE, ...taste.ignore].some(
        (prefix) =>
          rel === prefix || rel.startsWith(prefix.replace(/\/?$/, "/")),
      )
    ) {
      continue;
    }
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) await collect(root, full, taste, out);
    } else if (entry.isFile()) {
      out.push({ path: rel || entry.name, text: await readFile(full, "utf8") });
    }
  }
}

/** Reads a folder or a single file from disk and checks it. */
export async function checkPath(
  path: string,
  taste: Taste = DEFAULT_TASTE,
): Promise<Report> {
  const files: SourceFile[] = [];
  const { stat } = await import("node:fs/promises");
  if ((await stat(path)).isDirectory()) {
    await collect(path, path, taste, files);
  } else {
    files.push({ path, text: await readFile(path, "utf8") });
  }
  return checkFiles(files, taste);
}
