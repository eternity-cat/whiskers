import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { Browser } from "playwright";

/** An address or a path to an HTML file, as the browser opens it. */
export function toUrl(target: string): string {
  if (/^https?:\/\//.test(target) || target.startsWith("file:")) return target;
  if (!existsSync(target))
    throw new Error(`Not a URL and no such file: ${target}`);
  return pathToFileURL(resolve(target)).href;
}

/** Starts Chromium. The `playwright` package is optional, so it is loaded only here. */
export async function launch(): Promise<Browser> {
  let playwright: typeof import("playwright");
  try {
    playwright = await import("playwright");
  } catch {
    throw new Error(
      "Opening a page needs the playwright package: pnpm add -D playwright",
    );
  }
  return playwright.chromium.launch();
}
