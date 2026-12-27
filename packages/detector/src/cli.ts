#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import {
  checkPath,
  checkText,
  checkTextPath,
  figmaFindings,
  findTaste,
  loadTaste,
  renderFindings,
  toReport,
  type Finding,
  type Taste,
  type Report,
  type TextReport,
} from "./index.js";

const USAGE = `Usage:
  whiskers detect [path] [--taste design/taste.json] [--json]
  whiskers render <url-or-html-file> [--taste design/taste.json] [--json]
  whiskers figma <figma-link-or-api-json> [--taste design/taste.json] [--json]
  whiskers text <file-or-folder-or-> [--before <old-text>] [--taste design/taste.json] [--json]

detect reads source files; render opens the page in Chromium (needs playwright)
and checks computed styles, also on a phone and in the dark theme; figma reads frames through the Figma REST API
(needs FIGMA_TOKEN, a personal access token with file_content:read) or from a
saved API answer. All look for signs of templated AI design. detect and render also
show what breaks a page for its reader (WH-U).
text reads any text, "-" is standard input, and shows places to rewrite. It does
not say who wrote the text. With --before it also compares numbers, names, links
and limits ("may", "from 5") with the text before the edit.
Without --taste, design/taste.json is looked up in the scanned folder (for
render, figma and "-", the current folder) and the folders above it, up to the git root.
Exit codes: 0 clean, 2 findings at a level listed in failOn, 1 error.`;

function printText(report: Report): void {
  const byFile = new Map<string, Finding[]>();
  for (const finding of report.findings) {
    byFile.set(finding.file, [...(byFile.get(finding.file) ?? []), finding]);
  }
  for (const [file, findings] of byFile) {
    console.log(file);
    for (const f of findings) {
      console.log(`  ${f.line || "-"}  ${f.level}  ${f.rule}  ${f.message}`);
      if ((!f.line || f.rule.startsWith("WH-T")) && f.excerpt)
        console.log(`        ${f.excerpt}`);
    }
  }
  console.log(
    `\n${report.signs.length} sign${report.signs.length === 1 ? "" : "s"}: ${report.signs.join(", ") || "none"}`,
  );
  if (report.defects.length)
    console.log(`Problems of use: ${report.defects.join(", ")}`);
}

function printExtras({ notes, facts }: TextReport): void {
  for (const note of notes)
    console.log(`  ${note.line || "-"}  note  ${note.message}`);
  if (!facts) return;
  const list = (changes: typeof facts.lost) =>
    changes.map((c) => `${c.fact} (${c.kind})`).join(", ") || "none";
  console.log(
    `\nLost in the edit (numbers, links, names, limits only): ${list(facts.lost)}`,
  );
  console.log(`Added by the edit: ${list(facts.added)}`);
}

async function checkAnyText(
  target: string,
  taste: Taste,
  before: string | undefined,
): Promise<TextReport> {
  const old = before === undefined ? undefined : readFileSync(before, "utf8");
  return target === "-"
    ? checkText({ path: "text.md", text: readFileSync(0, "utf8") }, taste, old)
    : checkTextPath(target, taste, old);
}

const COMMANDS = ["detect", "render", "figma", "text"];

async function main(): Promise<number> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      taste: { type: "string" },
      before: { type: "string" },
      json: { type: "boolean" },
      help: { type: "boolean" },
    },
  });
  const [command, target = "."] = positionals;
  if ((command === "figma" || command === "text") && positionals.length < 2) {
    console.log(USAGE);
    return 1;
  }
  if (values.help || !command || !COMMANDS.includes(command)) {
    console.log(USAGE);
    return values.help ? 0 : 1;
  }
  const taste = await loadTaste(
    values.taste ??
      (await findTaste(
        command === "detect" || (command === "text" && target !== "-")
          ? target
          : ".",
      )),
  );
  if (command === "text") {
    const report = await checkAnyText(target, taste, values.before);
    if (values.json) console.log(JSON.stringify(report, null, 2));
    else {
      printText(report);
      printExtras(report);
    }
    return report.failed ? 2 : 0;
  }
  const report =
    command === "detect"
      ? await checkPath(target, taste)
      : command === "render"
        ? toReport(await renderFindings(target, taste), taste)
        : toReport(
            await figmaFindings(target, taste, {
              token: process.env.FIGMA_TOKEN,
            }),
            taste,
          );
  if (values.json) console.log(JSON.stringify(report, null, 2));
  else printText(report);
  return report.failed ? 2 : 0;
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  },
);
