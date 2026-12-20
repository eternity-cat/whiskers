import { existsSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import type { Level } from "./types.js";

/** The machine-readable half of a project's taste file (design/taste.json). */
export interface Taste {
  /** Rules the project decided to allow, each with the reason a person gave. */
  allow: { rule: string; reason: string }[];
  /** Levels that fail the check. */
  failOn: Level[];
  /** Path prefixes, relative to the scanned root, that are not scanned. */
  ignore: string[];
}

export const DEFAULT_TASTE: Taste = {
  allow: [],
  failOn: ["P0", "P1"],
  ignore: [],
};

const LEVELS = new Set<string>(["P0", "P1", "P2"]);

export function parseTaste(json: unknown): Taste {
  if (typeof json !== "object" || json === null)
    throw new Error("taste.json must be an object");
  const raw = json as Record<string, unknown>;
  const allow = raw.allow ?? [];
  if (!Array.isArray(allow))
    throw new Error("taste.json: allow must be an array");
  for (const entry of allow) {
    const item = entry as Record<string, unknown>;
    if (
      typeof item.rule !== "string" ||
      typeof item.reason !== "string" ||
      !item.reason.trim()
    ) {
      throw new Error(
        "taste.json: every allow entry needs a rule id and a non-empty reason",
      );
    }
  }
  const failOn = raw.failOn ?? DEFAULT_TASTE.failOn;
  if (
    !Array.isArray(failOn) ||
    !failOn.every((level) => LEVELS.has(level as string))
  ) {
    throw new Error("taste.json: failOn must list levels P0, P1 or P2");
  }
  const ignore = raw.ignore ?? [];
  if (
    !Array.isArray(ignore) ||
    !ignore.every((path) => typeof path === "string")
  ) {
    throw new Error("taste.json: ignore must be an array of paths");
  }
  return {
    allow: allow as Taste["allow"],
    failOn: failOn as Level[],
    ignore: ignore as string[],
  };
}

export async function loadTaste(path: string | undefined): Promise<Taste> {
  if (!path) return DEFAULT_TASTE;
  return parseTaste(JSON.parse(await readFile(path, "utf8")));
}

/**
 * Finds the project's taste file for a scanned path: design/taste.json in the
 * path itself or the nearest folder above it, stopping at the git root (the
 * folder with .git) or the file system root.
 */
export async function findTaste(path: string): Promise<string | undefined> {
  let dir = resolve(path);
  if (!(await stat(dir)).isDirectory()) dir = dirname(dir);
  for (;;) {
    const candidate = join(dir, "design", "taste.json");
    if (existsSync(candidate)) return candidate;
    const parent = dirname(dir);
    if (existsSync(join(dir, ".git")) || parent === dir) return undefined;
    dir = parent;
  }
}
