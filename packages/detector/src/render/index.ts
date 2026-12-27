import { DEFAULT_TASTE, type Taste } from "../taste.js";
import type { Finding, Level } from "../types.js";
import { launch, toUrl } from "./browser.js";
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
  "WH-U10": "P2",
  "WH-U11": "P2",
};

/** The width of a common phone. */
const PHONE = { width: 390, height: 844 };

export interface RenderOptions {
  width?: number;
  height?: number;
}

/** Other sizes at which the same page must hold: only cut, covered and too wide things. */
const SMALL = { width: 320, height: 640 };
const TABLET = { width: 768, height: 1024 };
const LAPTOP = { width: 1280, height: 800 };
const LARGE = { width: 1920, height: 1080 };

/** The largest text size in the settings of Chrome; the usual one is 16. */
const LARGE_TEXT = 24;

/** A shorter page says too little to compare it with itself without JavaScript. */
const MIN_LETTERS = 200;

/** How far to scroll a long page. */
const MAX_SCREENS = 15;

/** Runs inside the page: goes down like a reader and comes back. */
async function scrollThrough(screens: number): Promise<void> {
  const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
  for (let i = 1; i <= screens; i++) {
    scrollTo({ top: i * innerHeight, behavior: "instant" });
    await wait(100);
    if (scrollY + innerHeight >= document.documentElement.scrollHeight) break;
  }
  scrollTo({ top: 0, behavior: "instant" });
  // The last text is still fading in.
  await wait(500);
}

/** One finding for one problem, with every size at which it was seen. */
function mergeSizes(passes: { where: string; hits: PageHit[] }[]): PageHit[] {
  const merged = new Map<string, { hit: PageHit; also: string[] }>();
  for (const { where, hits } of passes) {
    for (const hit of hits) {
      const kind = `${hit.rule} ${hit.message.replace(where, "").replace(/\d+/g, "")}`;
      const known = merged.get(kind);
      if (known) known.also.push(where);
      else merged.set(kind, { hit, also: [] });
    }
  }
  return [...merged.values()].map(({ hit, also }) => {
    if (!also.length) return hit;
    const message =
      also.length === passes.length - 1
        ? hit.message.replace(passes[0]?.where ?? "", "at every width")
        : `${hit.message}, also ${also.join(", ")}`;
    return { ...hit, message };
  });
}

/**
 * Opens the page in Chromium and checks computed styles. The signs of a template are
 * read on a computer in the light theme, the way the Krebs audit did. What breaks the
 * page for its reader (WH-U) is also looked for on a phone, at other widths, with large
 * text, without JavaScript and in the dark theme.
 * Needs the optional `playwright` package.
 */
export async function renderFindings(
  target: string,
  taste: Taste = DEFAULT_TASTE,
  options: RenderOptions = {},
): Promise<Finding[]> {
  const url = toUrl(target);
  const browser = await launch();
  try {
    const size = {
      width: options.width ?? 1440,
      height: options.height ?? 900,
    };
    const open = async (
      viewport: { width: number; height: number },
      colorScheme: "light" | "dark",
      javaScriptEnabled = true,
    ) => {
      const page = await browser.newPage({
        viewport,
        colorScheme,
        javaScriptEnabled,
        // The dark pass also stands for a reader who asked for less motion.
        reducedMotion: colorScheme === "dark" ? "reduce" : "no-preference",
      });
      await page.goto(url, { waitUntil: "load" });
      return page;
    };
    type Page = Awaited<ReturnType<typeof open>>;
    const look = async (page: Page, use: UseOptions) =>
      page.evaluate(inspectUse, use);
    const passes: { where: string; hits: PageHit[] }[] = [];
    const resize = async (
      page: Page,
      viewport: { width: number; height: number },
      firstScreen = false,
      where = `at ${viewport.width} px`,
    ) => {
      await page.setViewportSize(viewport);
      // Scripts and transitions that answer to the new size.
      await page.waitForTimeout(300);
      const { hits } = await look(page, { where, layout: true, firstScreen });
      passes.push({ where, hits });
    };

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
    passes.push({
      where: `at ${size.width} px`,
      hits: light.hits.filter(
        (hit) => !(pale && hit.rule === "WH-U08" && /texts/.test(hit.message)),
      ),
    });

    const phone = await open(PHONE, "light");
    const { hits: onPhone } = await look(phone, {
      where: `at ${PHONE.width} px`,
      layout: true,
      touch: true,
    });
    passes.push({ where: `at ${PHONE.width} px`, hits: onPhone });

    await resize(phone, SMALL);
    const devtools = await phone.context().newCDPSession(phone);
    await devtools.send("Page.setFontSizes", {
      fontSizes: { standard: LARGE_TEXT, fixed: LARGE_TEXT },
    });
    await resize(phone, SMALL, false, `at ${SMALL.width} px with large text`);
    await resize(page, TABLET);
    await resize(page, LAPTOP, true);
    await resize(page, LARGE);
    hits.push(...mergeSizes(passes));

    // WH-U11 what a person or a robot gets when the scripts do not run. With scripts a
    // part of the text may appear only when it is scrolled to.
    await page.setViewportSize(size);
    await page.evaluate(scrollThrough, MAX_SCREENS);
    const { letters } = await look(page, { where: "" });
    const full = Math.max(light.letters, letters);
    const bare = await look(await open(size, "light", false), { where: "" });
    if (full >= MIN_LETTERS && bare.letters < full / 2) {
      hits.push({
        rule: "WH-U11",
        message: `Without JavaScript the page shows ${bare.letters} of ${full} characters`,
        excerpt: "",
      });
    }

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
