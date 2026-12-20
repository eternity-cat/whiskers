import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { DEFAULT_TASTE, type Taste } from "../taste.js";
import type { Finding, Level } from "../types.js";
import { inspectPage } from "./page.js";

/** Rules checked by rendering the page; ids and levels match the catalog. */
export const renderRules: Readonly<Record<string, Level>> = {
  "WH-V02": "P1",
  "WH-V04": "P2",
  "WH-V05": "P1",
  "WH-V08": "P2",
  "WH-V15": "P1",
  "WH-V16": "P0",
};

export interface RenderOptions {
  width?: number;
  height?: number;
}

function toUrl(target: string): string {
  if (/^https?:\/\//.test(target) || target.startsWith("file:")) return target;
  if (!existsSync(target))
    throw new Error(`Not a URL and no such file: ${target}`);
  return pathToFileURL(resolve(target)).href;
}

/**
 * Opens the page in Chromium with a light color scheme and checks computed styles,
 * the way the Krebs audit did. Needs the optional `playwright` package.
 */
export async function renderFindings(
  target: string,
  taste: Taste = DEFAULT_TASTE,
  options: RenderOptions = {},
): Promise<Finding[]> {
  let playwright: typeof import("playwright");
  try {
    playwright = await import("playwright");
  } catch {
    throw new Error(
      "Render mode needs the playwright package: pnpm add -D playwright",
    );
  }
  const url = toUrl(target);
  const browser = await playwright.chromium.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: options.width ?? 1440, height: options.height ?? 900 },
      colorScheme: "light",
    });
    await page.goto(url, { waitUntil: "load" });
    const hits = await page.evaluate(inspectPage);
    const allowed = new Set(taste.allow.map((entry) => entry.rule));
    return hits
      .filter((hit) => !allowed.has(hit.rule))
      .map((hit) => ({
        ...hit,
        level: renderRules[hit.rule] ?? "P2",
        file: target,
        line: 0,
      }));
  } finally {
    await browser.close();
  }
}
