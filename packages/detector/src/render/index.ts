import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { DEFAULT_TASTE, type Taste } from "../taste.js";
import type { Finding, Level } from "../types.js";
import { inspectPage, type PageHit } from "./page.js";
import { inspectUse, type UseOptions } from "./use.js";

/** Rules checked by rendering the page; ids and levels match the catalog. */
export const renderRules: Readonly<Record<string, Level>> = {
  "WH-V02": "P1",
  "WH-V04": "P2",
  "WH-V05": "P1",
  "WH-V08": "P2",
  "WH-V15": "P1",
  "WH-V16": "P0",
  "WH-U03": "P2",
  "WH-U04": "P2",
  "WH-U05": "P2",
  "WH-U06": "P2",
  "WH-U07": "P2",
  "WH-U08": "P2",
  "WH-U09": "P2",
};

/** The width of a common phone. */
const PHONE = { width: 390, height: 844 };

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
 * Opens the page in Chromium and checks computed styles. The signs of a template are
 * read on a computer in the light theme, the way the Krebs audit did. What breaks the
 * page for its reader (WH-U) is also looked for on a phone and in the dark theme.
 * Needs the optional `playwright` package.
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
    const size = {
      width: options.width ?? 1440,
      height: options.height ?? 900,
    };
    const open = async (
      viewport: { width: number; height: number },
      colorScheme: "light" | "dark",
    ) => {
      const page = await browser.newPage({
        viewport,
        colorScheme,
        // The dark pass also stands for a reader who asked for less motion.
        reducedMotion: colorScheme === "dark" ? "reduce" : "no-preference",
      });
      await page.goto(url, { waitUntil: "load" });
      return page;
    };
    const look = async (
      page: Awaited<ReturnType<typeof open>>,
      use: UseOptions,
    ) => page.evaluate(inspectUse, use);

    const page = await open(size, "light");
    const hits: PageHit[] = await page.evaluate(inspectPage);
    const light = await look(page, {
      where: `at ${size.width} px`,
      once: true,
      layout: true,
      contrast: true,
    });
    // WH-V16 has already reported pale text of this pass.
    const pale = hits.some((hit) => hit.rule === "WH-V16");
    hits.push(
      ...light.hits.filter(
        (hit) => !(pale && hit.rule === "WH-U08" && /texts/.test(hit.message)),
      ),
    );

    const phone = await open(PHONE, "light");
    hits.push(
      ...(
        await look(phone, {
          where: `at ${PHONE.width} px`,
          layout: true,
          touch: true,
        })
      ).hits,
    );

    const night = await open(size, "dark");
    const dark = await look(night, {
      where: "in the dark theme",
      contrast: true,
      motion: true,
      lightBackground: light.background,
    });
    // A page without a dark theme looks the same, and its findings are above.
    hits.push(
      ...dark.hits.filter(
        (hit) => hit.rule !== "WH-U08" || dark.background !== light.background,
      ),
    );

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
