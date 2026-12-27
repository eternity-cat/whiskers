import { readdir, readFile } from "node:fs/promises";
import { extname, join, relative, sep } from "node:path";
import { staticRules } from "./rules/index.js";
import { DEFAULT_TASTE, type Taste } from "./taste.js";
import type { Finding, SourceFile, StaticRule } from "./types.js";
import { checkText as textHits } from "./text/rules.mjs";
import { compareFacts, type FactDiff } from "./text/facts.js";
import { textNotes, type Note } from "./text/notes.js";
import { plain, segments } from "./text/segments.mjs";

export type { Finding, Level, SourceFile, StaticRule } from "./types.js";
export {
  findTaste,
  loadTaste,
  parseTaste,
  DEFAULT_TASTE,
  type Taste,
} from "./taste.js";
export { staticRules } from "./rules/index.js";
export { compareFacts, type FactDiff } from "./text/facts.js";
export { renderFindings, renderRules } from "./render/index.js";
export {
  compareContents,
  pageContents,
  parseContents,
  type ContentsChange,
  type PageContents,
} from "./render/contents.js";
export { checkVideo, type VideoFinding, type VideoReport } from "./video.js";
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
  ".codex",
]);

/** The project's taste file names forbidden patterns on purpose. */
const DEFAULT_IGNORE = ["design/taste.md", "design/taste.json"];

export interface Report {
  findings: Finding[];
  /** Distinct signs of a template, the number the Krebs audit counts. */
  signs: string[];
  /** Distinct rules about use (WH-U): what breaks a page for its reader. They say nothing about a template. */
  defects: string[];
  failed: boolean;
}

const isDefect = (rule: string) => rule.startsWith("WH-U");

/** Builds a report from findings: distinct signs and whether the check fails. */
export function toReport(
  findings: Finding[],
  taste: Taste = DEFAULT_TASTE,
): Report {
  const sorted = [...findings].sort(
    (a, b) => a.file.localeCompare(b.file) || a.line - b.line,
  );
  const rules = [...new Set(sorted.map((finding) => finding.rule))].sort();
  return {
    findings: sorted,
    signs: rules.filter((rule) => !isDefect(rule)),
    defects: rules.filter(isDefect),
    failed: sorted.some((finding) => taste.failOn.includes(finding.level)),
  };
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
  return toReport(findings, taste);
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
  rules: readonly StaticRule[] = staticRules,
): Promise<Report> {
  const files: SourceFile[] = [];
  const { stat } = await import("node:fs/promises");
  if ((await stat(path)).isDirectory()) {
    await collect(path, path, taste, files);
  } else {
    files.push({ path, text: await readFile(path, "utf8") });
  }
  return checkFiles(files, taste, rules);
}

export interface TextReport extends Report {
  /** Places worth a look: long sentences, even rhythm. They never fail the check. */
  notes: Note[];
  /** Only when there is a text to compare with. */
  facts?: FactDiff;
}

const textSigns = staticRules.filter((rule) => rule.id.startsWith("WH-T"));

/** Checks one text: a draft, an email, a file of any kind. The path only tells how to read it. */
export function checkText(
  file: SourceFile,
  taste: Taste = DEFAULT_TASTE,
  before?: string,
): TextReport {
  const allowed = new Set(taste.allow.map((entry) => entry.rule));
  const found = segments(file.path, file.text);
  // The person named this file, so it is read even if it does not look like a text for readers.
  const readable = found ? file : { path: "text.md", text: file.text };
  const findings = textHits(readable.path, readable.text)
    .filter((hit) => !allowed.has(hit.rule))
    .map((hit) => ({ ...hit, file: file.path }));
  return {
    ...toReport(findings, taste),
    notes: textNotes(found ?? plain(file.text)),
    ...(before === undefined ? {} : { facts: compareFacts(before, file.text) }),
  };
}

/** The signs of template writing in a folder, or everything about one file. */
export async function checkTextPath(
  path: string,
  taste: Taste = DEFAULT_TASTE,
  before?: string,
): Promise<TextReport> {
  const { stat } = await import("node:fs/promises");
  if ((await stat(path)).isDirectory())
    return { ...(await checkPath(path, taste, textSigns)), notes: [] };
  return checkText({ path, text: await readFile(path, "utf8") }, taste, before);
}
