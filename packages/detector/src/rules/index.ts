import { firstSigns, textRules } from "../text/rules.mjs";
import { TEXT_SOURCES, segments } from "../text/segments.mjs";
import type { SourceFile, StaticRule } from "../types.js";
import {
  ALL,
  MARKUP,
  TEXT,
  linesMatching,
  visibleText,
  type Hit,
} from "./helpers.js";

/** Files where the reader's text has to be taken out of the code first: translations, content files, plain text. */
const IN_STRINGS: string[] = TEXT_SOURCES.filter(
  (ext) => !(TEXT as readonly string[]).includes(ext),
);

const extension = (path: string) =>
  path.slice(path.lastIndexOf(".") + 1).toLowerCase();

/** The signs that came first read pages and Markdown line by line, and other files string by string. */
function firstSign(
  id: keyof typeof firstSigns,
  pattern: RegExp = firstSigns[id].pattern,
): StaticRule {
  const { level, message } = firstSigns[id];
  return {
    id,
    level,
    extensions: [...TEXT, ...IN_STRINGS],
    check: (file) =>
      IN_STRINGS.includes(extension(file.path))
        ? inStrings(id, file)
        : linesMatching(visibleText(file), pattern, message),
  };
}

function inStrings(id: string, { path, text }: SourceFile) {
  const found = segments(path, text);
  const rule = textRules.find((r) => r.id === id);
  return found && rule ? rule.find(found, path) : [];
}

export const staticRules: readonly StaticRule[] = [
  {
    id: "WH-V01",
    level: "P1",
    extensions: ALL,
    check: ({ text }) =>
      linesMatching(
        text,
        /background-clip:\s*text|\bbg-clip-text\b/,
        "Text filled with a gradient",
      ),
  },
  {
    id: "WH-V06",
    level: "P1",
    extensions: ALL,
    check: ({ text }) =>
      linesMatching(
        text,
        /backdrop-filter:\s*blur|\bbackdrop-blur(-\w+)?\b/,
        "Glass effect (backdrop blur)",
      ),
  },
  {
    id: "WH-V07",
    level: "P0",
    extensions: ALL,
    check: ({ text }) =>
      linesMatching(
        text,
        /#(8b5cf6|a855f7|7c3aed|9333ea|a78bfa|c084fc)\b|\b(bg|text|from|via|to|border|ring|fill|stroke)-(violet|purple)-\d{2,3}\b/i,
        "Lavender accent (VibeCode Purple)",
      ),
  },
  {
    id: "WH-V09",
    level: "P1",
    extensions: [...ALL, "ts", "js"],
    check: ({ text }) =>
      linesMatching(
        text,
        // Inter needs a delimiter on both sides (import lists, font stacks, calls)
        // so that Interface or Interval do not count; Geist Mono is not Geist.
        /\b(Space[ _]Grotesk|Instrument[ _]Serif)\b|\bGeist(?![-\w]*[-_\s]?Mono)|(^|["'\s{,(:])Inter(?=["',\s;})(]|$)/,
        "Cliché typeface (Space Grotesk, Instrument Serif, Geist, Inter)",
      ),
  },
  {
    id: "WH-V10",
    level: "P2",
    extensions: TEXT,
    check: ({ text }) => {
      const steps = /(^|[>\s"'])0([1-3])(?=\s*[·./:—–<-]|\s+[A-Za-zА-Яа-я])/g;
      const seen = new Set<string>();
      let first = 0;
      text.split("\n").forEach((content, index) => {
        for (const match of content.matchAll(steps)) {
          if (match[2]) seen.add(match[2]);
          if (!first) first = index + 1;
        }
      });
      return seen.size === 3
        ? [{ line: first, message: "Numbered steps 01 / 02 / 03", excerpt: "" }]
        : [];
    },
  },
  {
    id: "WH-V11",
    level: "P2",
    extensions: TEXT,
    check: ({ text }) =>
      linesMatching(
        text,
        /\b\d+(\.\d+)?%\s*uptime\b|\b\d+x\s+faster\b|\b\d[\d,.]*k?\+\s+[a-zа-я]+/i,
        "Strip of unverifiable numbers",
      ),
  },
  {
    id: "WH-V12",
    level: "P1",
    extensions: ALL,
    check: ({ text }) =>
      linesMatching(
        text,
        /border-(left|top)(-width)?:\s*([3-9]|\d{2,})px|\bborder-[lt]-(4|8|\[\d+px\])\b/,
        "Coloured edge on one side of a card",
      ),
  },
  {
    id: "WH-V13",
    level: "P2",
    extensions: MARKUP,
    check: ({ text }) =>
      linesMatching(
        text,
        /<(li|a|nav|button)\b[^>]*>[^<]*\p{Extended_Pictographic}/u,
        "Emoji used as an icon",
      ),
  },
  {
    id: "WH-V14",
    level: "P1",
    extensions: ALL,
    check: ({ text }) => {
      const tailwind = linesMatching(
        text,
        /class(Name)?=["'{`][^"'`]*\buppercase\b[^"'`]*\btracking-|class(Name)?=["'{`][^"'`]*\btracking-[^"'`]*\buppercase\b/,
        "Uppercase letter-spaced label",
      );
      const css: typeof tailwind = [];
      const blocks = /\{[^{}]*\}/g;
      for (const block of text.matchAll(blocks)) {
        const body = block[0];
        if (
          /text-transform:\s*uppercase/.test(body) &&
          /letter-spacing:\s*0?\.\d|letter-spacing:\s*[1-9]/.test(body)
        ) {
          const line = text.slice(0, block.index).split("\n").length;
          css.push({
            line,
            message: "Uppercase letter-spaced label",
            excerpt: body.replace(/\s+/g, " ").slice(0, 160),
          });
        }
      }
      return [...tailwind, ...css];
    },
  },
  {
    id: "WH-V17",
    level: "P2",
    extensions: ALL,
    check: ({ text }) => {
      const hits = linesMatching(
        text,
        /\bwhileInView=|\bdata-aos=|<(ScrollReveal|Reveal|FadeIn|FadeUp|FadeInUp|AnimateOnScroll)\b|\banimation-timeline:\s*view\(/,
        "Every block fades in on scroll",
      );
      return hits.length >= 4 ? hits.slice(0, 1) : [];
    },
  },
  {
    id: "WH-U01",
    level: "P2",
    extensions: ALL,
    check: ({ path, text }) => {
      const message = "Focus outline removed, nothing shown instead";
      const hits: Hit[] = [];
      const at = (index: number, excerpt: string) =>
        hits.push({
          line: text.slice(0, index).split("\n").length,
          message,
          excerpt: excerpt.replace(/\s+/g, " ").trim().slice(0, 160),
        });
      // CSS: another rule of the same file may draw the focus.
      if (!/:focus-visible|:focus-within/.test(text)) {
        for (const block of text.matchAll(/([^{};]*)\{([^{}]*)\}/g)) {
          const [whole, , body = ""] = block;
          if (
            /(^|[\s;])outline(-style|-width)?:\s*(none|0(px)?)\s*(!important\s*)?(;|$)/.test(
              body,
            ) &&
            !/box-shadow|border(-color)?:/.test(body)
          )
            at(block.index + whole.indexOf("{"), whole);
        }
      }
      // Tailwind: the replacement stands in the same list of classes.
      if ((MARKUP as readonly string[]).includes(extension(path))) {
        for (const list of text.matchAll(
          /(["'`])((?:(?!\1)[^\\])*?\boutline-(?:none|hidden)\b(?:(?!\1)[^\\])*)\1/g,
        )) {
          const classes = list[2] ?? "";
          const tag = text.slice(
            text.lastIndexOf("<", list.index),
            list.index + 400,
          );
          if (
            /\b(focus|focus-visible|focus-within|has-focus-visible|data-\[?(focus|highlighted)[\w-]*\]?|aria-selected):/.test(
              classes,
            ) ||
            // A place that only a script gives focus to, such as a dialog.
            /tabIndex=\{-1\}|tabindex="-1"/.test(tag.split(">")[0] ?? "")
          )
            continue;
          at(list.index, classes);
        }
      }
      return hits;
    },
  },
  {
    id: "WH-U02",
    level: "P2",
    extensions: [...MARKUP, "ts", "js"],
    check: ({ text }) =>
      linesMatching(
        text,
        /user-scalable\s*=\s*(no|0)\b|\bmaximum-scale\s*=\s*1(\.0*)?(?![\d.])|\buserScalable:\s*false\b|\bmaximumScale:\s*1(\.0*)?(?![\d.])/,
        "Zoom is blocked on phones",
      ),
  },
  firstSign("WH-T01"),
  firstSign("WH-T04"),
  firstSign("WH-T05"),
  firstSign(
    "WH-T09",
    new RegExp(
      `${firstSigns["WH-T09"].pattern.source}|\\bexample\\.com\\b`,
      "i",
    ),
  ),
  ...textRules
    .filter((rule) => !(rule.id in firstSigns))
    .map(({ id, level }): StaticRule => ({
      id,
      level,
      extensions: TEXT_SOURCES,
      check: (file) => inStrings(id, file),
    })),
];
