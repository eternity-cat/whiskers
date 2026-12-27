import { launch, toUrl } from "./browser.js";

/** What a page has for its visitor, for search engines and for tests. No values of fields. */
export interface PageContents {
  url: string;
  headings: string[];
  links: { href: string; text: string }[];
  buttons: string[];
  forms: string[];
  fields: string[];
  /** Title, description, canonical address, languages, types of structured data. */
  meta: string[];
  /** Names that links, styles and tests may point to: id and data-testid. */
  anchors: string[];
}

export interface ContentsChange {
  kind: string;
  gone: string[];
  added: string[];
}

/** Runs inside the page (via page.evaluate), so it must stay self-contained. */
function readContents(): PageContents {
  const all = <T extends Element>(selector: string) =>
    Array.from(document.querySelectorAll<T>(selector));
  const clean = (text: string | null | undefined) =>
    (text ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
  const unique = (list: string[]) => [...new Set(list.filter(Boolean))];
  const name = (el: Element) =>
    clean(el.getAttribute("aria-label")) ||
    clean(el.textContent) ||
    clean(el.querySelector("img[alt]")?.getAttribute("alt")) ||
    clean(el.getAttribute("title"));
  const local = (href: string, raw: string) => {
    if (location.protocol === "file:" && href.startsWith("file:")) return raw;
    return href.startsWith(`${location.origin}/`)
      ? href.slice(location.origin.length)
      : href;
  };

  const links = new Map<string, string>();
  for (const a of all<HTMLAnchorElement>("a[href]")) {
    const href = local(a.href, a.getAttribute("href") ?? "");
    if (!links.get(href)) links.set(href, name(a));
  }

  const types = all("script[type='application/ld+json']").flatMap((script) => {
    const found: string[] = [];
    const walk = (value: unknown) => {
      if (Array.isArray(value)) value.forEach(walk);
      else if (value && typeof value === "object")
        for (const [key, inner] of Object.entries(value))
          if (key === "@type") found.push(...[inner].flat().map(String));
          else walk(inner);
    };
    try {
      walk(JSON.parse(script.textContent ?? ""));
    } catch {
      return ["broken JSON-LD"];
    }
    return found.map((type) => `structured data: ${type}`);
  });
  const attribute = (label: string, selector: string, from: string) =>
    all(selector)
      .map((el) => clean(el.getAttribute(from)))
      .filter(Boolean)
      .map((value) => `${label}: ${value}`);

  return {
    url: location.href,
    headings: unique(all("h1, h2, h3, h4, h5, h6").map(name)),
    links: [...links].map(([href, text]) => ({ href, text })),
    buttons: unique(
      all(
        "button, [role='button'], input[type='submit'], input[type='button']",
      ).map((el) => (el instanceof HTMLInputElement ? el.value : name(el))),
    ),
    forms: unique(
      all<HTMLFormElement>("form").map(
        (form) =>
          `${form.method} ${form.getAttribute("action") || "(this page)"}`,
      ),
    ),
    fields: unique(
      all<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
        "input:not([type='submit'], [type='button'], [type='reset']), select, textarea",
      ).map((el) => {
        const label =
          el.name ||
          clean(el.getAttribute("aria-label")) ||
          clean(el.labels?.[0]?.textContent) ||
          el.id ||
          "no name";
        const facts = [el.type, el.required && "required", el.autocomplete];
        return `${label} (${facts.filter(Boolean).join(", ")})`;
      }),
    ),
    meta: unique([
      document.title && `title: ${clean(document.title)}`,
      ...attribute("description", "meta[name='description']", "content"),
      ...attribute("robots", "meta[name='robots']", "content"),
      ...attribute("canonical", "link[rel='canonical']", "href"),
      ...attribute("language", "link[rel='alternate'][hreflang]", "hreflang"),
      ...attribute("picture for links", "meta[property='og:image']", "content"),
      ...types,
    ]),
    // Libraries make ids like ":r1:" and "radix-3" anew every time.
    anchors: unique([
      ...all("[id]")
        .filter((el) => !el.closest("svg"))
        .map((el) => el.id)
        .filter((id) => /^[a-z][\w-]*$/i.test(id) && !/\d{2,}|-\d+$/.test(id))
        .map((id) => `#${id}`),
      ...all("[data-testid]").map(
        (el) => `data-testid=${el.getAttribute("data-testid") ?? ""}`,
      ),
    ]),
  };
}

/** Opens the page and writes down what is on it. */
export async function pageContents(target: string): Promise<PageContents> {
  const url = toUrl(target);
  const browser = await launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
    });
    await page.goto(url, { waitUntil: "load" });
    return await page.evaluate(readContents);
  } finally {
    await browser.close();
  }
}

/** Reads a saved answer of `whiskers contents --json`. */
export function parseContents(text: string): PageContents {
  const value = JSON.parse(text) as PageContents;
  const lists = [
    "headings",
    "links",
    "buttons",
    "forms",
    "fields",
    "meta",
    "anchors",
  ] as const;
  if (
    typeof value?.url !== "string" ||
    !lists.every((key) => Array.isArray(value[key]))
  )
    throw new Error("Not a saved answer of `whiskers contents --json`");
  return value;
}

/** What is gone from the page after a change, and what is new. Order and place do not count. */
export function compareContents(
  before: PageContents,
  after: PageContents,
): ContentsChange[] {
  // The old page is often the live site and the new one is on this computer.
  const origins = [before, after]
    .filter(({ url }) => /^https?:/.test(url))
    .map(({ url }) => new URL(url).origin);
  const path = (text: string) => {
    let result = text;
    for (const origin of origins) result = result.replaceAll(origin, "");
    return result.length > 1 ? result.replace(/\/$/, "") : result;
  };
  const same = (text: string) => path(text).toLowerCase() || "/";
  const compare = (
    kind: string,
    pick: (page: PageContents) => { key: string; show: string }[],
  ): ContentsChange => {
    const [old, now] = [pick(before), pick(after)];
    const missing = (from: typeof old, list: typeof old) => {
      const keys = new Set(list.map(({ key }) => key));
      return from.filter(({ key }) => !keys.has(key)).map(({ show }) => show);
    };
    return { kind, gone: missing(old, now), added: missing(now, old) };
  };
  const texts = (kind: Exclude<keyof PageContents, "url" | "links">) =>
    compare(kind, (page) =>
      page[kind].map((text) => ({ key: same(text), show: text })),
    );
  return [
    texts("headings"),
    compare("links", (page) =>
      page.links.map(({ href, text }) => ({
        key: path(href) || "/",
        show: text ? `${href} (${text})` : href,
      })),
    ),
    texts("buttons"),
    texts("forms"),
    texts("fields"),
    texts("meta"),
    texts("anchors"),
  ];
}
