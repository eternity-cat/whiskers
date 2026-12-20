#!/usr/bin/env node
import { parseArgs } from "node:util";
import {
  checkPath,
  figmaFindings,
  findTaste,
  loadTaste,
  renderFindings,
  toReport,
  type Finding,
  type Report,
} from "./index.js";

const USAGE = `Usage:
  whiskers detect [path] [--taste design/taste.json] [--json]
  whiskers render <url-or-html-file> [--taste design/taste.json] [--json]
  whiskers figma <figma-link-or-api-json> [--taste design/taste.json] [--json]

detect reads source files; render opens the page in Chromium (needs playwright)
and checks computed styles; figma reads frames through the Figma REST API
(needs FIGMA_TOKEN, a personal access token with file_content:read) or from a
saved API answer. All look for signs of templated AI design.
Without --taste, design/taste.json is looked up in the scanned folder (for
render and figma, the current folder) and the folders above it, up to the git root.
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
      if (!f.line && f.excerpt) console.log(`        ${f.excerpt}`);
    }
  }
  console.log(
    `\n${report.signs.length} sign${report.signs.length === 1 ? "" : "s"}: ${report.signs.join(", ") || "none"}`,
  );
}

async function main(): Promise<number> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      taste: { type: "string" },
      json: { type: "boolean" },
      help: { type: "boolean" },
    },
  });
  const [command, target = "."] = positionals;
  if (command === "figma" && positionals.length < 2) {
    console.log(USAGE);
    return 1;
  }
  if (
    values.help ||
    (command !== "detect" && command !== "render" && command !== "figma")
  ) {
    console.log(USAGE);
    return values.help ? 0 : 1;
  }
  const taste = await loadTaste(
    values.taste ?? (await findTaste(command === "detect" ? target : ".")),
  );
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
