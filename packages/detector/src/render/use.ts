import type { PageHit } from "./page.js";

/** What to look for in this pass: the page is opened on a computer, on a phone and in the dark theme. */
export interface UseOptions {
  /** How the pass is called in a message: "at 390 px", "in the dark theme". */
  where: string;
  /** Names of fields and buttons, the declared theme. They do not depend on the width. */
  once?: boolean;
  /** Overflow, cut and covered text. */
  layout?: boolean;
  /** Size of what a finger presses. */
  touch?: boolean;
  /** Contrast of text and of the edges of fields. */
  contrast?: boolean;
  /** Movement that stays although the reader asked the system for less motion. */
  motion?: boolean;
  /** The background of the same page in the light theme, to see whether the dark one is real. */
  lightBackground?: string;
}

export interface UseResult {
  hits: PageHit[];
  /** The background of the page in this pass. */
  background: string;
  /** What the page says about its theme: "normal", "light", "light dark", "only light". */
  scheme: string;
}

/**
 * Looks for what breaks a page for the person who uses it: cut text, small buttons,
 * fields without a name. Runs inside the page (via page.evaluate), so it must stay
 * self-contained: no imports, no references to anything outside the function body.
 */
export function inspectUse(options: UseOptions): UseResult {
  type RGBA = [number, number, number, number];
  const hits: PageHit[] = [];
  const add = (
    rule: string,
    found: string[],
    message: string,
    where = options.where,
  ) => {
    if (!found.length) return;
    hits.push({
      rule,
      message: `${found.length} ${message} ${where}`.trim(),
      excerpt: found.slice(0, 3).join("; "),
    });
  };

  // The canvas reads every colour format, also oklch() and color-mix().
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const known = new Map<string, RGBA>();
  const color = (value: string): RGBA => {
    const seen = known.get(value);
    if (seen) return seen;
    let result: RGBA = [0, 0, 0, 0];
    if (context) {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = value;
      context.fillRect(0, 0, 1, 1);
      const [r = 0, g = 0, b = 0, a = 0] = context.getImageData(
        0,
        0,
        1,
        1,
      ).data;
      result = [r, g, b, a / 255];
    }
    known.set(value, result);
    return result;
  };
  const over = (top: RGBA, under: RGBA): RGBA => [
    top[0] * top[3] + under[0] * (1 - top[3]),
    top[1] * top[3] + under[1] * (1 - top[3]),
    top[2] * top[3] + under[2] * (1 - top[3]),
    1,
  ];
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const luminance = ([r, g, b]: RGBA) =>
    0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  const ratio = (a: RGBA, b: RGBA) => {
    const [x, y] = [luminance(a), luminance(b)];
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };

  // What the browser itself paints under the page depends on the theme.
  const probe = document.createElement("div");
  probe.style.cssText = "position:absolute;background-color:Canvas";
  document.documentElement.append(probe);
  const paper = color(getComputedStyle(probe).backgroundColor);
  probe.remove();

  /** The colour under an element, or null over a picture or a gradient. */
  const behind = (el: Element | null): RGBA | null => {
    const layers: RGBA[] = [];
    for (let node = el; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.backgroundImage !== "none") return null;
      const c = color(style.backgroundColor);
      if (c[3] > 0) layers.push(c);
      if (c[3] === 1) break;
    }
    return layers.reduceRight((under, top) => over(top, under), paper);
  };
  const opacity = (el: Element) => {
    let result = 1;
    for (let node: Element | null = el; node; node = node.parentElement)
      result *= Number(getComputedStyle(node).opacity);
    return result;
  };

  const shown = (el: Element) => {
    const rect = el.getBoundingClientRect();
    return (
      // Text for screen readers only is one pixel large or cut away.
      rect.width > 1 &&
      rect.height > 1 &&
      el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
      !el.closest("[aria-hidden='true'], [inert]")
    );
  };
  const clipped = (el: Element) => {
    for (let node: Element | null = el; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.clipPath !== "none" || style.clip !== "auto") return true;
    }
    return false;
  };
  const words = (el: Element) =>
    (el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
  const name = (el: Element) => {
    const id = el.id ? `#${el.id}` : "";
    const cls =
      !id && el.classList.length ? `.${Array.from(el.classList)[0]}` : "";
    const text = words(el).slice(0, 40);
    return `<${el.tagName.toLowerCase()}${id}${cls}>${text ? ` ${text}` : ""}`;
  };
  const texts = Array.from(document.body.querySelectorAll<HTMLElement>("*"))
    .filter((el) =>
      Array.from(el.childNodes).some(
        (n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim(),
      ),
    )
    .filter((el) => !["SCRIPT", "STYLE", "NOSCRIPT"].includes(el.tagName))
    .filter((el) => shown(el) && !clipped(el));

  const scheme = (() => {
    const css = getComputedStyle(document.documentElement).colorScheme;
    if (css && css !== "normal") return css;
    const meta = document.querySelector<HTMLMetaElement>(
      "meta[name='color-scheme']",
    );
    return meta?.content.trim() || "normal";
  })();
  const pageColor = behind(document.body) ?? paper;
  const background = pageColor.map((c) => Math.round(c)).join(",");

  if (options.once) {
    // WH-U03 a field or a button without a name.
    const controls = Array.from(
      document.querySelectorAll<HTMLElement>(
        "input, select, textarea, button, a[href], [role='button']",
      ),
    ).filter(shown);
    const nameless = controls.filter((el) => {
      if (el instanceof HTMLInputElement) {
        // A browser names these itself, and a picture button has alt.
        if (["hidden", "submit", "reset"].includes(el.type)) return false;
        if (el.type === "button" && el.value) return false;
        if (el.type === "image" && el.alt) return false;
      }
      const labelledby = (el.getAttribute("aria-labelledby") ?? "")
        .split(/\s+/)
        .some((id) => id && document.getElementById(id));
      if (el.getAttribute("aria-label")?.trim() || labelledby || el.title)
        return false;
      if (
        el instanceof HTMLInputElement ||
        el instanceof HTMLSelectElement ||
        el instanceof HTMLTextAreaElement
      )
        return !Array.from(el.labels ?? []).some((l) => words(l));
      if (words(el)) return false;
      return !Array.from(
        el.querySelectorAll("img[alt], svg title, [aria-label], [title]"),
      ).some((inner) =>
        (
          inner.getAttribute("alt") ??
          inner.getAttribute("aria-label") ??
          inner.getAttribute("title") ??
          inner.textContent ??
          ""
        ).trim(),
      );
    });
    add("WH-U03", nameless.map(name), "fields or buttons without a name");

    // WH-U04 the page does not say which themes it has.
    if (scheme === "normal") {
      hits.push({
        rule: "WH-U04",
        message: "The page does not declare its theme (color-scheme)",
        excerpt: "",
      });
    }
  }

  // WH-U04 the page promises a dark theme that does not exist.
  if (
    options.lightBackground !== undefined &&
    /\bdark\b/.test(scheme) &&
    /\blight\b/.test(scheme) &&
    options.lightBackground === background &&
    luminance(pageColor) > 0.5
  ) {
    hits.push({
      rule: "WH-U04",
      message: "color-scheme promises a dark theme, but the page stays light",
      excerpt: scheme,
    });
  }

  if (options.layout) {
    // WH-U05 the page scrolls sideways.
    const root = document.documentElement;
    const wide = Math.max(root.scrollWidth, document.body.scrollWidth);
    if (wide > root.clientWidth + 1) {
      const scrolls = (el: Element) => {
        for (let n = el.parentElement; n && n !== document.body;)
          if (getComputedStyle(n).overflowX !== "visible") return true;
          else n = n.parentElement;
        return false;
      };
      const culprits = Array.from(document.body.querySelectorAll("*")).filter(
        (el) =>
          el.getBoundingClientRect().right > root.clientWidth + 1 &&
          shown(el) &&
          !scrolls(el),
      );
      const deepest = culprits.filter(
        (el) => !culprits.some((other) => other !== el && el.contains(other)),
      );
      hits.push({
        rule: "WH-U05",
        message:
          `The page is ${wide - root.clientWidth} px wider than the screen ${options.where}`.trim(),
        excerpt: deepest.slice(0, 3).map(name).join("; "),
      });
    }

    const hides = (value: string) => value === "hidden" || value === "clip";
    const lineBoxes = (el: Element) => {
      const range = document.createRange();
      return Array.from(el.childNodes)
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .flatMap((n) => {
          range.selectNodeContents(n);
          return Array.from(range.getClientRects());
        })
        .filter((rect) => rect.width > 4 && rect.height > 4);
    };

    // WH-U06 cut text. An ellipsis, a limit of lines and a fade are a decision, not an
    // accident. So are words moved out of sight, and a cut between two lines.
    const cut = texts.filter((el) => {
      const style = getComputedStyle(el);
      if (
        style.textOverflow === "ellipsis" ||
        style.maskImage !== "none" ||
        (style.getPropertyValue("-webkit-line-clamp") || "none") !== "none"
      )
        return false;
      const box = el.getBoundingClientRect();
      return lineBoxes(el).some((line) => {
        const right = Math.min(line.right, box.right);
        const bottom = Math.min(line.bottom, box.bottom);
        const seen =
          right - Math.max(line.left, box.left) > 8 &&
          bottom - Math.max(line.top, box.top) > line.height * 0.2;
        return (
          seen &&
          ((hides(style.overflowX) && line.right > box.right + 2) ||
            (hides(style.overflowY) &&
              line.bottom > box.bottom + line.height * 0.3))
        );
      });
    });
    add("WH-U06", cut.map(name), "texts are cut off");

    // WH-U06 text over text. Layers that float above the page are not an accident.
    const floats = (el: Element) => {
      for (let n: Element | null = el; n; n = n.parentElement)
        if (
          ["fixed", "sticky"].includes(getComputedStyle(n).position) ||
          n.matches("dialog, [popover], [role='dialog']")
        )
          return true;
      return false;
    };
    const lines = texts
      .slice(0, 1500)
      .filter((el) => !floats(el))
      .flatMap((el) => {
        // Only what is seen: not the part that a parent hides or that is off the page.
        let [left, top, right, bottom] = [
          -scrollX,
          -scrollY,
          Infinity,
          Infinity,
        ];
        for (let n: Element | null = el; n; n = n.parentElement) {
          const style = getComputedStyle(n);
          const box = n.getBoundingClientRect();
          if (style.overflowX !== "visible") {
            left = Math.max(left, box.left);
            right = Math.min(right, box.right);
          }
          if (style.overflowY !== "visible" && n !== document.body) {
            top = Math.max(top, box.top);
            bottom = Math.min(bottom, box.bottom);
          }
          if (n === document.body) break;
        }
        return lineBoxes(el)
          .map((line) => ({
            left: Math.max(line.left, left),
            top: Math.max(line.top, top),
            right: Math.min(line.right, right),
            bottom: Math.min(line.bottom, bottom),
          }))
          .filter((r) => r.right - r.left > 4 && r.bottom - r.top > 4)
          .map((rect) => ({ el, rect }));
      })
      .sort((a, b) => a.rect.top - b.rect.top);
    const covered = new Set<string>();
    lines.forEach((a, index) => {
      for (let i = index + 1; i < lines.length; i++) {
        const b = lines[i];
        if (!b || b.rect.top >= a.rect.bottom) break;
        if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el))
          continue;
        const width =
          Math.min(a.rect.right, b.rect.right) -
          Math.max(a.rect.left, b.rect.left);
        const height =
          Math.min(a.rect.bottom, b.rect.bottom) -
          Math.max(a.rect.top, b.rect.top);
        // The box of a line is taller than its letters, so tight lines touch.
        const low = Math.min(
          a.rect.bottom - a.rect.top,
          b.rect.bottom - b.rect.top,
        );
        if (width > 4 && height > low * 0.5)
          covered.add(`${words(a.el)} / ${words(b.el)}`);
      }
    });
    add("WH-U06", [...covered], "texts lie on other text");
  }

  if (options.touch) {
    // WH-U07 small targets (WCAG 2.2, 2.5.8): 24 by 24, or enough free space around.
    const targets = Array.from(
      document.querySelectorAll<HTMLElement>(
        "a[href], button, input:not([type='hidden']), select, textarea, summary, [role='button'], [role='link'], [role='checkbox'], [role='switch'], [role='tab']",
      ),
    )
      .filter((el) => shown(el) && !clipped(el))
      .map((el) => {
        const label =
          el instanceof HTMLInputElement &&
          ["checkbox", "radio"].includes(el.type)
            ? el.labels?.[0]
            : undefined;
        const own = el.getBoundingClientRect();
        const more = label?.getBoundingClientRect();
        const left = Math.min(own.left, more?.left ?? own.left);
        const top = Math.min(own.top, more?.top ?? own.top);
        const right = Math.max(own.right, more?.right ?? own.right);
        const bottom = Math.max(own.bottom, more?.bottom ?? own.bottom);
        return { el, left, top, right, bottom };
      });
    const small = targets.filter(
      (t) => t.right - t.left < 23.5 || t.bottom - t.top < 23.5,
    );
    const inText = (el: Element) => {
      const parent = el.parentElement;
      return (
        getComputedStyle(el).display === "inline" &&
        !!parent &&
        Array.from(parent.childNodes).some(
          (n) =>
            n.nodeType === Node.TEXT_NODE &&
            /[\p{L}\d]/u.test(n.textContent ?? ""),
        )
      );
    };
    const crowded = small.filter((t) => {
      if (inText(t.el)) return false;
      const x = (t.left + t.right) / 2;
      const y = (t.top + t.bottom) / 2;
      return targets.some((o) => {
        if (o === t || o.el.contains(t.el) || t.el.contains(o.el)) return false;
        const dx = Math.max(o.left - x, 0, x - o.right);
        const dy = Math.max(o.top - y, 0, y - o.bottom);
        if (Math.hypot(dx, dy) < 12) return true;
        return (
          small.includes(o) &&
          Math.hypot((o.left + o.right) / 2 - x, (o.top + o.bottom) / 2 - y) <
            24
        );
      });
    });
    add(
      "WH-U07",
      crowded.map((t) => name(t.el)),
      "buttons or links are smaller than 24 px and too close to others",
    );
  }

  if (options.contrast) {
    const disabled = (el: Element) =>
      !!el.closest(":disabled, [aria-disabled='true']");
    // WH-U08 pale text: the dark theme, and colours that WH-V16 cannot read.
    const pale: string[] = [];
    for (const el of texts) {
      if (disabled(el)) continue;
      const style = getComputedStyle(el);
      const under = behind(el);
      if (!under) continue;
      // Gradient text and text over a picture: measure by eye.
      const own = color(style.webkitTextFillColor || style.color);
      if (own[3] === 0) continue;
      const seen: RGBA = [own[0], own[1], own[2], own[3] * opacity(el)];
      const size = parseFloat(style.fontSize);
      const large =
        size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
      const value = ratio(over(seen, under), under);
      if (value < (large ? 3 : 4.5))
        pale.push(`${words(el)} (${value.toFixed(2)}:1)`);
    }
    add("WH-U08", pale, "texts are below WCAG AA contrast");

    // WH-U08 a field whose edge cannot be seen.
    const faint = Array.from(
      document.querySelectorAll<HTMLElement>(
        "input:not([type='hidden'], [type='checkbox'], [type='radio'], [type='range'], [type='file'], [type='color'], [type='image'], [type='submit'], [type='button'], [type='reset']), select, textarea",
      ),
    ).filter((el) => {
      if (!shown(el) || disabled(el)) return false;
      // The edge often belongs to a wrapper, together with an icon or a button.
      const box = el.getBoundingClientRect();
      for (
        let node: Element | null = el, step = 0;
        node && step < 4;
        node = node.parentElement, step++
      ) {
        const around = node.parentElement ? behind(node.parentElement) : null;
        const inside = behind(node);
        if (!around || !inside) return false;
        const rect = node.getBoundingClientRect();
        if (rect.height > box.height + 40) break;
        const style = getComputedStyle(node);
        if (style.boxShadow !== "none") return false;
        if (ratio(inside, around) >= 3) return false;
        for (const side of ["Top", "Right", "Bottom", "Left"] as const) {
          if (
            parseFloat(style[`border${side}Width`]) > 0 &&
            ratio(over(color(style[`border${side}Color`]), around), around) >= 3
          )
            return false;
        }
      }
      return true;
    });
    add(
      "WH-U08",
      faint.map(name),
      "fields have an edge below 3:1, so they are hard to see",
    );
  }

  if (options.motion) {
    // WH-U09 large movement with "reduce motion" on. A small spinner may stay.
    const moving = document.getAnimations().filter((animation) => {
      const effect = animation.effect;
      if (animation.playState !== "running") return false;
      if (!(effect instanceof KeyframeEffect) || !effect.target) return false;
      const { width, height } = effect.target.getBoundingClientRect();
      const { endTime } = effect.getComputedTiming();
      return (
        Math.max(width, height) > 64 &&
        Number(endTime) > 500 &&
        shown(effect.target) &&
        effect
          .getKeyframes()
          .some((frame) =>
            ["transform", "translate", "scale", "rotate", "left", "top"].some(
              (property) => (frame[property] ?? "none") !== "none",
            ),
          )
      );
    });
    add(
      "WH-U09",
      moving.map((a) => name((a.effect as KeyframeEffect).target as Element)),
      'elements still move with "reduce motion" on',
      "",
    );
  }

  return { hits, background, scheme };
}
