import type { SourceFile } from "../types.js";

export interface Hit {
  line: number;
  message: string;
  excerpt: string;
}

/** Reports every line of the text that matches the pattern. */
export function linesMatching(
  text: string,
  pattern: RegExp,
  message: string,
): Hit[] {
  const hits: Hit[] = [];
  const flags = pattern.flags.includes("g")
    ? pattern.flags
    : pattern.flags + "g";
  text.split("\n").forEach((content, index) => {
    const re = new RegExp(pattern.source, flags);
    if (re.test(content)) {
      hits.push({
        line: index + 1,
        message,
        excerpt: content.trim().slice(0, 160),
      });
    }
  });
  return hits;
}

export const STYLE = ["css", "scss", "sass", "less"] as const;
export const MARKUP = [
  "html",
  "htm",
  "jsx",
  "tsx",
  "vue",
  "svelte",
  "astro",
] as const;
export const TEXT = [...MARKUP, "md", "mdx"] as const;
export const ALL = [...STYLE, ...MARKUP] as const;

const SCRIPT_MARKUP = new Set(["jsx", "tsx"]);

/**
 * The text a reader can see: in jsx and tsx, comments (`//`, `/* *\/`,
 * `{/* *\/}`) are blanked out, keeping line numbers. Other files are unchanged.
 */
export function visibleText({ path, text }: SourceFile): string {
  const ext = path.slice(path.lastIndexOf(".") + 1).toLowerCase();
  if (!SCRIPT_MARKUP.has(ext)) return text;
  const blank = (s: string) => s.replace(/[^\n]/g, " ");
  return text
    .replace(
      /(^|[\s;{}(),])\/\/.*$/gm,
      (match, before: string) => before + blank(match.slice(before.length)),
    )
    .replace(/\/\*[\s\S]*?\*\//g, blank);
}
