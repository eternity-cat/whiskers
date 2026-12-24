// Takes the text a reader sees out of a file: pages, Markdown, translation files of the web, Apple, Android and Windows.
// Plain JavaScript on purpose: the agent hook runs it without a build.

/** @typedef {{ line: number, text: string }} Segment One string or one line for the reader, and where it starts. */

const LETTER = /\p{L}/u;
const PHRASE = /\p{L}[^\n]*\s[^\n]*\p{L}/u;
const LANGUAGE_FILE = /(?:^|\/)[a-z]{2}(?:[-_][A-Za-z]{2,4})?\.json$/;
const TEXT_FOLDER =
  /(?:^|\/)(?:i18n|l10n|locales?|langs?|languages?|messages|translations?)\//i;
const CONTENT_FILE =
  /(?:^|\/)(?:content|contents|copy|i18n|l10n|locales?|messages|translations?|strings|texts?|emails?|mail)(?:\/[^\n]*|[\w.-]*)\.(?:ts|js|mjs)$/i;
// Tests, prompts for models, instructions for agents and lists of bad phrases are not text for readers.
const NOT_FOR_READERS =
  /(?:^|\/)(?:node_modules|dist|build|\.git|\.next|\.claude|\.agents|\.codex|__tests__|tests?|fixtures|prompts?|skills?|licen[cs]es|evidence)\/|\.(?:test|spec|d)\.[a-z]+$|(?:^|\/)(?:AGENTS|CLAUDE|SKILL)\.md$|(?:^|\/)(?:[\w.-]*(?:LICEN[CS]E|OFL|NOTICE|logcat)[\w.-]*|robots|requirements|CMakeLists)\.(?:txt|md)$|(?:^|\/)design\/taste\.\w+$|(?:^|\/)(?:package|tsconfig)[\w.-]*\.json$/i;

/** File extensions that may hold text for readers, without the dot. */
export const TEXT_SOURCES = [
  ...["html", "htm", "jsx", "tsx", "vue", "svelte", "astro", "md", "mdx"],
  ...["txt", "json", "strings", "xcstrings", "xml", "resw", "resx"],
  ...["ts", "js", "mjs"],
];

/** @param {string} text */
const blank = (text) => text.replace(/[^\n]/g, " ");

/**
 * Every match of the pattern as a segment. The first group is the text.
 * @param {string} text
 * @param {RegExp} pattern
 * @param {(match: string) => string} [clean]
 * @returns {Segment[]}
 */
function matches(text, pattern, clean = (match) => match) {
  /** @type {Segment[]} */
  const found = [];
  let line = 1;
  let at = 0;
  for (const match of text.matchAll(pattern)) {
    const raw = match[1] ?? "";
    const from = match.index + match[0].indexOf(raw);
    const start = from + (raw.length - raw.trimStart().length);
    for (; at < start; at++) if (text[at] === "\n") line++;
    const value = clean(raw).replace(/\s+/g, " ").trim();
    if (LETTER.test(value)) found.push({ line, text: value });
  }
  return found;
}

/** @param {string} text */
const entities = (text) =>
  text
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;|\\'/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

/** @param {string} text */
function unescape(text) {
  try {
    return String(JSON.parse(`"${text}"`));
  } catch {
    return text;
  }
}

/** Keys are matched too, without a group: else the text between two keys looks like a string. @param {string} text */
const json = (text) =>
  matches(text, /"(?:[^"\\\n]|\\.)*"\s*:|"((?:[^"\\\n]|\\.)*)"/g, unescape);

/** The keys of a String Catalog are often the English text itself. @param {string} text */
const xcstrings = (text) => [
  ...matches(text, /"value"\s*:\s*"((?:[^"\\\n]|\\.)*)"/g, unescape),
  ...matches(
    text,
    /"((?:[^"\\\n]|\\.)*\s(?:[^"\\\n]|\\.)*)"\s*:\s*\{/g,
    unescape,
  ),
];

/** @param {string} text */
function html(text) {
  const visible = text
    .replace(/<!--[\s\S]*?-->/g, blank)
    .replace(/<(script|style|pre|code)\b[\s\S]*?<\/\1>/gi, blank)
    .replace(/<\/?(?:a|b|strong|i|em|span|small|mark|br)\b[^>]*>/gi, blank);
  return matches(visible, /(?:>|^)([^<>]+)(?=<|$)/g, entities);
}

/** @param {string} text */
function code(text) {
  let rest = text
    .replace(
      /(^|[\s;{}(),])(\/\/.*)$/gm,
      (_, before, comment) => before + blank(comment),
    )
    .replace(/\/\*[\s\S]*?\*\//g, blank);
  const between = /[>}]([^<>{}=;]+)(?=[<{])/g;
  const found = matches(rest, between, entities);
  rest = rest.replace(between, (all) => all[0] + blank(all.slice(1)));
  const quoted = [
    /"((?:[^"\\\n]|\\.)+)"/g,
    /'((?:[^'\\\n]|\\.)+)'/g,
    /`((?:[^`\\]|\\.)+)`/g,
  ];
  for (const pattern of quoted) {
    found.push(...matches(rest, pattern).filter((s) => PHRASE.test(s.text)));
    rest = rest.replace(pattern, blank);
  }
  return found;
}

/** Code, comments, addresses and quoted phrases are left out: a document may quote a bad example. @param {string} text */
function markdown(text) {
  return text
    .replace(/^(```|~~~)[\s\S]*?^\1/gm, blank)
    .replace(/<!--[\s\S]*?-->/g, blank)
    .replace(/`[^`\n]*`/g, blank)
    .replace(/“[^”\n]*”|«[^»\n]*»|(?<=[\s(]|^)"[^"\n]*"/gm, blank)
    .split("\n")
    .map((line, index) => ({ line: index + 1, text: line.trim() }))
    .filter((s) => LETTER.test(s.text) && !/^(?:import|export)\s/.test(s.text));
}

/** @param {string} text */
const lines = (text) =>
  text
    .split("\n")
    .map((line, index) => ({ line: index + 1, text: line.trim() }))
    .filter((s) => LETTER.test(s.text));

/**
 * Lines of a plain text, such as a draft that is not in a file of the project.
 * @param {string} text
 */
export const plain = (text) => markdown(text);

/**
 * The strings a reader sees in this file, or null if the file is not for readers.
 * @param {string} path
 * @param {string} text
 * @returns {Segment[] | null}
 */
export function segments(path, text) {
  const file = path.replaceAll("\\", "/");
  if (NOT_FOR_READERS.test(file)) return null;
  const ext = file.slice(file.lastIndexOf(".") + 1).toLowerCase();
  switch (ext) {
    case "json":
      return LANGUAGE_FILE.test(file) || TEXT_FOLDER.test(file)
        ? json(text)
        : null;
    case "xcstrings":
      return xcstrings(text);
    case "strings":
      return matches(text, /=\s*"((?:[^"\\]|\\.)*)"\s*;/g, unescape);
    case "xml":
      return /(?:^|\/)values[\w-]*\/[^/]+$/.test(file)
        ? matches(
            text,
            /<(?:string|item)\b[^>]*>([\s\S]*?)<\/(?:string|item)>/g,
            entities,
          )
        : null;
    case "resw":
    case "resx":
      return matches(text, /<value>([\s\S]*?)<\/value>/g, entities);
    case "html":
    case "htm":
      return html(text);
    case "md":
    case "mdx":
      return markdown(text);
    case "txt":
      return lines(text);
    case "ts":
    case "js":
    case "mjs":
      return CONTENT_FILE.test(file) ? code(text) : null;
    case "jsx":
    case "tsx":
    case "vue":
    case "svelte":
    case "astro":
      return code(text);
    default:
      return null;
  }
}
