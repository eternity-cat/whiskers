/**
 * Runs inside the page (via page.evaluate). It must stay self-contained:
 * no imports, no references to anything outside the function body.
 */
export interface PageHit {
  rule: string;
  message: string;
  excerpt: string;
}

export function inspectPage(): PageHit[] {
  type RGBA = [number, number, number, number];
  const hits: PageHit[] = [];
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  const parse = (value: string): RGBA | null => {
    const m = /rgba?\(([^)]+)\)/.exec(value);
    if (!m || !m[1]) return null;
    const parts = m[1]
      .split(/[\s,/]+/)
      .filter(Boolean)
      .map(Number);
    const [r = 0, g = 0, b = 0, a = 1] = parts;
    return [r, g, b, a];
  };
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const luminance = ([r, g, b]: RGBA) =>
    0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  const contrast = (a: RGBA, b: RGBA) => {
    const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p) as [
      number,
      number,
    ];
    return (x + 0.05) / (y + 0.05);
  };
  const hsl = ([r, g, b]: RGBA) => {
    const [rr, gg, bb] = [r / 255, g / 255, b / 255];
    const max = Math.max(rr, gg, bb);
    const min = Math.min(rr, gg, bb);
    const l = (max + min) / 2;
    if (max === min) return { h: 0, s: 0, l };
    const d = max - min;
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    let h =
      max === rr
        ? (gg - bb) / d + (gg < bb ? 6 : 0)
        : max === gg
          ? (bb - rr) / d + 2
          : (rr - gg) / d + 4;
    h *= 60;
    return { h, s, l };
  };
  const background = (el: Element | null): RGBA => {
    for (let node = el; node; node = node.parentElement) {
      const c = parse(getComputedStyle(node).backgroundColor);
      if (c && c[3] > 0.5) return c;
    }
    return [255, 255, 255, 1];
  };
  const visible = (el: Element) => {
    const style = getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    return (
      style.visibility !== "hidden" &&
      style.display !== "none" &&
      rect.width > 0 &&
      rect.height > 0
    );
  };
  const label = (el: Element) =>
    (el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
  const center = (rect: DOMRect) => rect.left + rect.width / 2;

  const pageBg = background(document.body);
  const dark = luminance(pageBg) < 0.05;

  // WH-V04 dark only: the page is dark although the browser asks for a light scheme.
  if (dark && matchMedia("(prefers-color-scheme: light)").matches) {
    hits.push({
      rule: "WH-V04",
      message: "Dark theme with no light variant",
      excerpt: getComputedStyle(document.body).backgroundColor,
    });
  }

  // WH-V15 dark page with a single acid accent on actions.
  if (dark) {
    for (const el of Array.from(document.querySelectorAll("a, button"))) {
      if (!visible(el)) continue;
      const style = getComputedStyle(el);
      for (const value of [style.backgroundColor, style.color]) {
        const c = parse(value);
        if (!c || c[3] < 0.5) continue;
        const { h, s, l } = hsl(c);
        const acid =
          s >= 0.6 &&
          l >= 0.4 &&
          l <= 0.8 &&
          ((h >= 55 && h <= 160) || h <= 20 || h >= 345);
        if (acid) {
          hits.push({
            rule: "WH-V15",
            message: "Near-black page with an acid accent",
            excerpt: `${label(el)} ${value}`,
          });
          break;
        }
      }
      if (hits.some((hit) => hit.rule === "WH-V15")) break;
    }
  }

  // WH-V16 low contrast text.
  const lowContrast: string[] = [];
  for (const el of Array.from(document.body.querySelectorAll("*"))) {
    const ownText = Array.from(el.childNodes).some(
      (n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim(),
    );
    if (!ownText || !visible(el)) continue;
    const style = getComputedStyle(el);
    const color = parse(style.color);
    if (!color) continue;
    const size = parseFloat(style.fontSize);
    const large =
      size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
    const ratio = contrast(color, background(el));
    if (ratio < (large ? 3 : 4.5))
      lowContrast.push(`${label(el)} (${ratio.toFixed(2)}:1)`);
  }
  if (lowContrast.length) {
    hits.push({
      rule: "WH-V16",
      message: `${lowContrast.length} text elements below WCAG AA contrast`,
      excerpt: lowContrast.slice(0, 3).join("; "),
    });
  }

  const h1 = Array.from(document.querySelectorAll("h1")).find(visible);
  if (h1) {
    const r = h1.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(h1);
    const text = range.getBoundingClientRect();
    // WH-V02 centered hero: first-screen H1 centered with two or more centered actions under it.
    const centered =
      text.width < vw * 0.9 && Math.abs(center(text) - vw / 2) < vw * 0.03;
    if (r.top < vh && centered) {
      const actions = Array.from(document.querySelectorAll("a, button")).filter(
        (el) => {
          if (!visible(el)) return false;
          const a = el.getBoundingClientRect();
          return (
            a.top > r.bottom &&
            a.top - r.bottom < 360 &&
            Math.abs(center(a) - vw / 2) < vw * 0.2
          );
        },
      );
      if (actions.length >= 2) {
        hits.push({
          rule: "WH-V02",
          message: "Centered first screen with stacked calls to action",
          excerpt: label(h1),
        });
      }
    }
    // WH-V08 pill above the headline.
    for (const el of Array.from(document.querySelectorAll("body *"))) {
      if (el === h1 || el.contains(h1) || !visible(el)) continue;
      const p = el.getBoundingClientRect();
      const text = label(el);
      if (
        p.bottom > r.top ||
        r.top - p.bottom > 160 ||
        p.height > 48 ||
        text.length < 3 ||
        text.length > 60
      )
        continue;
      const style = getComputedStyle(el);
      const radius = parseFloat(style.borderTopLeftRadius);
      const filled =
        (parse(style.backgroundColor)?.[3] ?? 0) > 0 ||
        parseFloat(style.borderTopWidth) > 0;
      if (filled && radius >= p.height / 2 - 1) {
        hits.push({
          rule: "WH-V08",
          message: "Pill badge above the headline",
          excerpt: text,
        });
        break;
      }
    }
  }

  // WH-V05 grids of identical icon cards: more than one per page.
  const grids: string[] = [];
  for (const parent of Array.from(document.querySelectorAll("body *"))) {
    const kids = Array.from(parent.children).filter(visible);
    if (kids.length < 3) continue;
    const first = kids[0];
    if (!first) continue;
    const width = first.getBoundingClientRect().width;
    const same = kids.every(
      (k) =>
        k.tagName === first.tagName &&
        k.className === first.className &&
        Math.abs(k.getBoundingClientRect().width - width) <= width * 0.1 &&
        k.querySelector("h2, h3, h4, strong") &&
        k.querySelector("svg, img, i, [class*='icon']"),
    );
    if (same)
      grids.push(`${kids.length} × ${label(kids[0] as Element).slice(0, 40)}`);
  }
  if (grids.length >= 2) {
    hits.push({
      rule: "WH-V05",
      message: `${grids.length} grids of identical icon cards`,
      excerpt: grids.join("; "),
    });
  }

  return hits;
}
