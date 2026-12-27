#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import {
  checkPath,
  checkText,
  checkTextPath,
  checkVideo,
  compareContents,
  figmaFindings,
  findTaste,
  loadTaste,
  pageContents,
  parseContents,
  renderFindings,
  toReport,
  type Finding,
  type PageContents,
  type Taste,
  type Report,
  type TextReport,
} from "./index.js";

const USAGE = `Usage:
  whiskers detect [path] [--taste design/taste.json] [--json]
  whiskers render <url-or-html-file> [--taste design/taste.json] [--json]
  whiskers contents <url-or-html-file> [--before <saved-json-url-or-html-file>] [--json]
  whiskers figma <figma-link-or-api-json> [--taste design/taste.json] [--json]
  whiskers video <file> [--loop] [--json]
  whiskers text <file-or-folder-or-> [--before <old-text>] [--taste design/taste.json] [--json]

detect reads source files; render opens the page in Chromium (needs playwright)
and checks computed styles, also on a phone, at other widths, without JavaScript
and in the dark theme; figma reads frames through the Figma REST API (needs
FIGMA_TOKEN, a personal access token with file_content:read) or from a saved API answer. All look for signs of templated AI design. detect and render also
show what breaks a page for its reader (WH-U).
contents lists what a page has: headings, links, buttons, forms, fields, meta tags,
names for tests. With --before it shows what is gone after a redesign and what is new.
It never fails: a person decides what may go.
video checks a finished video (needs FFmpeg): format, size, empty and frozen places,
loudness. --loop is for a silent loop in a page. Only a format that does not play
everywhere and sound in a loop fail; the rest is a place to look at.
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

/** What a page has, or what changed on it since `before`. */
async function showContents(
  target: string,
  before: string | undefined,
  json: boolean,
): Promise<void> {
  const old = !before
    ? undefined
    : before.endsWith(".json")
      ? parseContents(readFileSync(before, "utf8"))
      : await pageContents(before);
  const page = await pageContents(target);
  if (!old) {
    if (json) return console.log(JSON.stringify(page, null, 2));
    for (const [kind, list] of Object.entries(page) as [
      keyof PageContents,
      PageContents[keyof PageContents],
    ][]) {
      if (typeof list === "string") continue;
      console.log(`${kind}: ${list.length}`);
      for (const item of list)
        console.log(
          `  ${typeof item === "string" ? item : `${item.href} (${item.text})`}`,
        );
    }
    return;
  }
  const changes = compareContents(old, page);
  if (json) return console.log(JSON.stringify(changes, null, 2));
  for (const { kind, gone, added } of changes) {
    if (!gone.length && !added.length) continue;
    console.log(kind);
    for (const item of gone) console.log(`  gone  ${item}`);
    for (const item of added) console.log(`  new   ${item}`);
  }
  const count = changes.reduce((sum, { gone }) => sum + gone.length, 0);
  console.log(`\nGone from the page: ${count}`);
}

/** What is wrong in a finished video. */
async function showVideo(
  target: string,
  loop: boolean,
  json: boolean,
): Promise<number> {
  const report = await checkVideo(target, { loop });
  if (json) console.log(JSON.stringify(report, null, 2));
  else {
    const { seconds, width, height, bytes, codec, sound, findings } = report;
    console.log(
      `${report.file}: ${seconds.toFixed(1)} s, ${width}×${height}, ${codec}, ${(bytes / 1e6).toFixed(1)} MB, ${sound ? `${sound.loudness} LUFS, peak ${sound.peak} dBTP` : "no sound measured"}`,
    );
    for (const { level, at, message } of findings)
      console.log(
        `  ${at === undefined ? "-" : `${at.toFixed(1)} s`}  ${level}  ${message}`,
      );
    if (!findings.length) console.log("clean");
  }
  return report.failed ? 2 : 0;
}

const COMMANDS = ["detect", "render", "contents", "video", "figma", "text"];
const NEEDS_TARGET = ["contents", "video", "figma", "text"];

async function main(): Promise<number> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      taste: { type: "string" },
      before: { type: "string" },
      json: { type: "boolean" },
      loop: { type: "boolean" },
      help: { type: "boolean" },
    },
  });
  const [command, target = "."] = positionals;
  if (command && NEEDS_TARGET.includes(command) && positionals.length < 2) {
    console.log(USAGE);
    return 1;
  }
  if (values.help || !command || !COMMANDS.includes(command)) {
    console.log(USAGE);
    return values.help ? 0 : 1;
  }
  if (command === "contents") {
    await showContents(target, values.before, values.json ?? false);
    return 0;
  }
  if (command === "video")
    return showVideo(target, values.loop ?? false, values.json ?? false);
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
