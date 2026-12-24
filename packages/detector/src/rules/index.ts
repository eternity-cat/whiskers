import type { StaticRule } from "../types.js";
import { ALL, MARKUP, TEXT, linesMatching, visibleText } from "./helpers.js";

const MARKER_WORDS = [
  "seamless",
  "seamlessly",
  "unlock",
  "elevate",
  "robust",
  "pivotal",
  "delve",
  "showcase",
  "effortless",
  "effortlessly",
  "supercharge",
  "game-changer",
  "cutting-edge",
];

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
    id: "WH-T01",
    level: "P1",
    extensions: TEXT,
    check: (file) =>
      linesMatching(
        visibleText(file),
        /\b(not just|isn['’]t just|not only)\b|,\s*not\s+[a-z]+[^,<]{0,30}[.!]|не просто\b/i,
        "Negative parallelism (“X, not Y”, “not just”)",
      ),
  },
  {
    id: "WH-T04",
    level: "P1",
    extensions: TEXT,
    check: (file) =>
      linesMatching(
        visibleText(file),
        new RegExp(`\\b(${MARKER_WORDS.join("|")})\\b`, "i"),
        "AI marker word",
      ),
  },
  {
    id: "WH-T05",
    level: "P2",
    extensions: TEXT,
    check: (file) =>
      linesMatching(
        visibleText(file),
        /(^|[>\s"'])[A-ZА-Я][a-zа-я]+\.\s+[A-ZА-Я][a-zа-я]+\.\s+[A-ZА-Я][a-zа-я]+\./,
        "Staccato one-word sentences",
      ),
  },
  {
    id: "WH-T09",
    level: "P0",
    extensions: TEXT,
    check: (file) =>
      linesMatching(
        visibleText(file),
        /\bAcme\b|\b(Jane|John) Doe\b|lorem ipsum|\bexample\.com\b/i,
        "Placeholder content",
      ),
  },
];
