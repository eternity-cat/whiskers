import { staticRules } from "../rules/index.js";
import type { Level } from "../types.js";
import type { FigmaColor, FigmaNode, FigmaPaint } from "./types.js";

/** Rules checked on Figma frames; ids and levels match the catalog (`figma: yes`). */
export const figmaRules: Readonly<Record<string, Level>> = {
  "WH-V01": "P1",
  "WH-V02": "P1",
  "WH-V04": "P2",
  "WH-V05": "P1",
  "WH-V06": "P1",
  "WH-V07": "P0",
  "WH-V08": "P2",
  "WH-V09": "P1",
  "WH-V10": "P2",
  "WH-V11": "P2",
  "WH-V12": "P1",
  "WH-V13": "P2",
  "WH-V14": "P1",
  "WH-V15": "P1",
  "WH-V16": "P0",
  "WH-T01": "P1",
  "WH-T04": "P1",
  "WH-T05": "P2",
  "WH-T09": "P0",
  "WH-T10": "P0",
  "WH-T11": "P2",
  "WH-T12": "P2",
  "WH-T13": "P2",
  "WH-T14": "P2",
  "WH-T15": "P2",
  "WH-T16": "P2",
  "WH-T18": "P2",
  "WH-T19": "P2",
  "WH-T20": "P2",
  "WH-T21": "P2",
};

/** Text rules shared with the static detector: they read the frame's text layers. */
const TEXT_RULES = [
  "WH-V10",
  "WH-V11",
  ...Object.keys(figmaRules).filter((id) => id.startsWith("WH-T")),
];

export interface FigmaHit {
  rule: string;
  message: string;
  excerpt: string;
  /** The top-level frame the hit is in: "name (id)". */
  frame: string;
}

type RGB = [number, number, number];

const FRAMES = new Set([
  "FRAME",
  "COMPONENT",
  "COMPONENT_SET",
  "INSTANCE",
  "GROUP",
]);
const CONTAINERS = new Set(["DOCUMENT", "CANVAS", "SECTION"]);
const ICONS = new Set([
  "VECTOR",
  "BOOLEAN_OPERATION",
  "ELLIPSE",
  "STAR",
  "POLYGON",
  "LINE",
]);
/** The same lavender hexes the static rule WH-V07 looks for. */
const PURPLE = new Set([
  "8b5cf6",
  "a855f7",
  "7c3aed",
  "9333ea",
  "a78bfa",
  "c084fc",
]);
const CLICHE_FONT =
  /^(Space Grotesk|Instrument Serif|Inter|Inter (Tight|Display)|Geist)$/i;

const visible = (node: FigmaNode) => node.visible !== false;
const kids = (node: FigmaNode) => (node.children ?? []).filter(visible);

function* walk(node: FigmaNode): Generator<FigmaNode> {
  if (!visible(node)) return;
  yield node;
  for (const child of node.children ?? []) yield* walk(child);
}

const paints = (list: FigmaPaint[] | undefined) =>
  (list ?? []).filter((p) => p.visible !== false && (p.opacity ?? 1) > 0);

const rgb = (c: FigmaColor): RGB => [
  Math.round(c.r * 255),
  Math.round(c.g * 255),
  Math.round(c.b * 255),
];
const toHex = (c: RGB) =>
  c.map((v) => v.toString(16).padStart(2, "0")).join("");
const hex = (c: FigmaColor) => toHex(rgb(c));

const channel = (c: number) => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const luminance = ([r, g, b]: RGB) =>
  0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
const contrast = (a: RGB, b: RGB) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p) as [
    number,
    number,
  ];
  return (x + 0.05) / (y + 0.05);
};
const hsl = ([r, g, b]: RGB) => {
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
const acid = (c: RGB) => {
  const { h, s, l } = hsl(c);
  return (
    s >= 0.6 &&
    l >= 0.4 &&
    l <= 0.8 &&
    ((h >= 55 && h <= 160) || h <= 20 || h >= 345)
  );
};

/**
 * What the topmost visible fill paints: a solid colour, `"other"` for an image
 * or gradient (the colour underneath is unknown), or null when it shows through.
 */
function surface(node: FigmaNode): RGB | "other" | null {
  for (const paint of paints(node.fills).reverse()) {
    if (paint.type !== "SOLID" || !paint.color) return "other";
    if (paint.color.a * (paint.opacity ?? 1) > 0.5) return rgb(paint.color);
  }
  return null;
}

/** The colour of a text layer, when it is one solid colour. */
function textColor(node: FigmaNode): RGB | null {
  const top = paints(node.fills).at(-1);
  return top?.type === "SOLID" && top.color ? rgb(top.color) : null;
}

const box = (node: FigmaNode) => node.absoluteBoundingBox ?? undefined;

const radius = (node: FigmaNode) =>
  node.rectangleCornerRadii?.length
    ? Math.min(...node.rectangleCornerRadii)
    : (node.cornerRadius ?? 0);

const texts = (node: FigmaNode) =>
  [...walk(node)].filter((n) => n.type === "TEXT" && n.characters?.trim());

const label = (node: FigmaNode) => {
  const text = node.characters?.replace(/\s+/g, " ").trim().slice(0, 60);
  return `${text ? `"${text}"` : node.name} (${node.id})`;
};

/** A button or link: a small filled or outlined box with a short label. */
function isAction(node: FigmaNode): boolean {
  const b = box(node);
  if (!FRAMES.has(node.type) || !b) return false;
  if (b.height < 24 || b.height > 72 || b.width > 400) return false;
  const filled = surface(node) !== null || paints(node.strokes).length > 0;
  const words = texts(node);
  return (
    filled &&
    words.length >= 1 &&
    words.length <= 2 &&
    words.every((t) => (t.characters ?? "").trim().length <= 30)
  );
}

function isDark(frame: FigmaNode): boolean {
  const s = surface(frame);
  return Array.isArray(s) && luminance(s) < 0.05;
}

/** The top-level frames under a document, page or section. */
export function framesOf(root: FigmaNode): FigmaNode[] {
  if (!visible(root)) return [];
  if (CONTAINERS.has(root.type)) return kids(root).flatMap(framesOf);
  return FRAMES.has(root.type) ? [root] : [];
}

/** Checks one top-level frame, a screen or a page of a site. */
export function inspectFrame(frame: FigmaNode): FigmaHit[] {
  return collectFrame(frame).map(format);
}

interface Group {
  rule: string;
  message: string;
  nodes: FigmaNode[];
  frames: FigmaNode[];
}

function format({ rule, message, nodes, frames }: Group): FigmaHit {
  const shown = nodes.slice(0, 3).map(label).join("; ");
  const more = nodes.length > 3 ? `; and ${nodes.length - 3} more` : "";
  const first = frames[0] as FigmaNode;
  const others =
    frames.length > 1
      ? ` and ${frames.length - 1} more frame${frames.length > 2 ? "s" : ""}`
      : "";
  return {
    rule,
    message,
    excerpt: shown + more,
    frame: `${first.name} (${first.id})${others}`,
  };
}

function collectFrame(frame: FigmaNode): Group[] {
  const found = new Map<string, { rule: string; nodes: FigmaNode[] }>();
  const add = (rule: string, message: string, node: FigmaNode) => {
    const key = `${rule}\u0000${message}`;
    const entry = found.get(key) ?? { rule, nodes: [] };
    if (!entry.nodes.includes(node)) entry.nodes.push(node);
    found.set(key, entry);
  };

  const nodes = [...walk(frame)];
  const parent = new Map<FigmaNode, FigmaNode>();
  for (const node of nodes)
    for (const child of node.children ?? []) parent.set(child, node);
  /** Whether `inner` is `outer` or lies inside it. */
  const within = (inner: FigmaNode, outer: FigmaNode) => {
    for (let n: FigmaNode | undefined = inner; n; n = parent.get(n))
      if (n === outer) return true;
    return false;
  };
  /**
   * What is painted under the centre of a layer: the topmost filled layer drawn
   * before it (an ancestor or an earlier sibling), white when none is.
   */
  const underneath = (node: FigmaNode): RGB | "other" => {
    const b = box(node);
    if (!b) return "other";
    const cx = b.x + b.width / 2;
    const cy = b.y + b.height / 2;
    for (let i = nodes.indexOf(node) - 1; i >= 0; i--) {
      const candidate = nodes[i] as FigmaNode;
      const cb = box(candidate);
      if (candidate.type === "TEXT" || !cb) continue;
      if (
        cx < cb.x ||
        cx > cb.x + cb.width ||
        cy < cb.y ||
        cy > cb.y + cb.height
      )
        continue;
      const s = surface(candidate);
      if (s) return s;
    }
    return [255, 255, 255];
  };
  /**
   * A bar of the system from a design kit for Apple platforms: "Tab Bar - iPhone",
   * "macOS / Toolbar", "Liquid Glass". The system draws these bars in glass itself.
   */
  const systemGlass = (node: FigmaNode) => {
    for (let n: FigmaNode | undefined = node; n; n = parent.get(n)) {
      if (/\bliquid glass\b/i.test(n.name)) return true;
      if (
        /\b(iphone|ipad|ios|ipados|mac|macos)\b/i.test(n.name) &&
        /\b(tab ?bar|tool ?bar|nav(igation)? ?bar|side ?bar|status ?bar|menu ?bar|search (bar|field))\b/i.test(
          n.name,
        )
      )
        return true;
    }
    return false;
  };
  const fb = box(frame);
  const width = fb?.width ?? 1440;
  const originX = fb?.x ?? 0;
  const originY = fb?.y ?? 0;
  const frameCenter = originX + width / 2;
  const allTexts = nodes.filter(
    (n) => n.type === "TEXT" && n.characters?.trim(),
  );
  /**
   * An eyebrow sits right above a larger heading. A table column header sits
   * above rows of the same size, so it does not count.
   */
  const headsSection = (label: FigmaNode) => {
    const lb = box(label);
    const size = label.style?.fontSize ?? 12;
    if (!lb) return false;
    // Table column headers: two or more uppercase labels in the same row.
    const row = allTexts.filter((t) => {
      const tb = box(t);
      const chars = (t.characters ?? "").trim();
      return (
        t !== label &&
        tb &&
        Math.abs(tb.y - lb.y) <= 4 &&
        (t.style?.textCase === "UPPER" ||
          (chars === chars.toUpperCase() && chars !== chars.toLowerCase()))
      );
    });
    if (row.length >= 2) return false;
    return allTexts.some((t) => {
      const tb = box(t);
      if (!tb || t === label) return false;
      const gap = tb.y - (lb.y + lb.height);
      return (
        gap >= 0 &&
        gap <= 64 &&
        (t.style?.fontSize ?? 0) >= Math.max(size * 1.25, 20) &&
        tb.x < lb.x + lb.width &&
        lb.x < tb.x + tb.width
      );
    });
  };

  for (const node of nodes) {
    const fills = paints(node.fills);
    const strokes = paints(node.strokes);

    // WH-V01 gradient text.
    if (
      node.type === "TEXT" &&
      fills.some((p) => p.type.startsWith("GRADIENT"))
    )
      add("WH-V01", "Text filled with a gradient", node);

    // WH-V06 glass and glow.
    for (const effect of node.effects ?? []) {
      if (effect.visible === false) continue;
      if (effect.type === "BACKGROUND_BLUR" && !systemGlass(node))
        add("WH-V06", "Glass effect (background blur)", node);
      if (
        (effect.type === "DROP_SHADOW" || effect.type === "INNER_SHADOW") &&
        effect.color &&
        effect.color.a >= 0.2 &&
        (effect.radius ?? 0) >= 16 &&
        hsl(rgb(effect.color)).s >= 0.5
      )
        add("WH-V06", "Coloured glow shadow", node);
      if (effect.type === "LAYER_BLUR" && (effect.radius ?? 0) >= 40)
        add("WH-V06", "Blurred colour blob", node);
    }

    // WH-V07 lavender accent in fills, strokes and gradient stops.
    for (const paint of [...fills, ...strokes]) {
      const colors = paint.color
        ? [paint.color]
        : (paint.gradientStops ?? []).map((stop) => stop.color);
      if (colors.some((c) => PURPLE.has(hex(c)))) {
        add("WH-V07", "Lavender accent (VibeCode Purple)", node);
        break;
      }
    }

    // WH-V12 coloured edge on one side.
    const w = node.individualStrokeWeights;
    if (
      w &&
      strokes.length &&
      ((w.left >= 3 && !w.right && !w.top && !w.bottom) ||
        (w.top >= 3 && !w.right && !w.left && !w.bottom))
    )
      add("WH-V12", "Coloured edge on one side of a card", node);

    if (node.type !== "TEXT") continue;
    const text = (node.characters ?? "").trim();
    const style = node.style ?? {};

    // WH-V09 cliché typefaces, including mixed styles inside one layer.
    for (const s of [style, ...Object.values(node.styleOverrideTable ?? {})]) {
      if (s.fontFamily && CLICHE_FONT.test(s.fontFamily))
        add("WH-V09", `Cliché typeface ${s.fontFamily}`, node);
    }

    // WH-V13 emoji as an icon.
    if (text.length <= 40 && /^\p{Extended_Pictographic}/u.test(text))
      add("WH-V13", "Emoji used as an icon", node);

    // WH-V14 uppercase letter-spaced label.
    const upper =
      style.textCase === "UPPER" ||
      (text === text.toUpperCase() && text !== text.toLowerCase());
    if (
      upper &&
      text.length >= 2 &&
      text.length <= 40 &&
      (style.letterSpacing ?? 0) > 0 &&
      headsSection(node)
    )
      add("WH-V14", "Uppercase letter-spaced label", node);
  }

  // WH-V16 low contrast: the text against the topmost filled layer painted
  // under it, grouped by colour pair so one grey shows up as one line.
  for (const node of allTexts) {
    const color = textColor(node);
    const under = underneath(node);
    if (!color || under === "other") continue;
    const size = node.style?.fontSize ?? 16;
    const large =
      size >= 24 || (size >= 18.66 && (node.style?.fontWeight ?? 400) >= 700);
    const ratio = contrast(color, under);
    if (ratio < (large ? 3 : 4.5))
      add(
        "WH-V16",
        `Text #${toHex(color)} on #${toHex(under)} below WCAG AA (${ratio.toFixed(2)}:1)`,
        node,
      );
  }

  // The headline: the largest text on the first screen.
  const firstScreen = allTexts.filter((t) => {
    const b = box(t);
    return b && b.y - originY < 900 && (t.style?.fontSize ?? 0) >= 32;
  });
  const headline = firstScreen.sort(
    (a, b) => (b.style?.fontSize ?? 0) - (a.style?.fontSize ?? 0),
  )[0];
  const hb = headline && box(headline);
  if (headline && hb) {
    // WH-V02 centered first screen with two or more centered actions under it.
    const centered =
      Math.abs(hb.x + hb.width / 2 - frameCenter) < width * 0.03 &&
      (hb.width < width * 0.9 ||
        headline.style?.textAlignHorizontal === "CENTER");
    if (centered) {
      const candidates = nodes.filter((n) => {
        const b = box(n);
        return (
          b &&
          isAction(n) &&
          b.y > hb.y + hb.height &&
          b.y - (hb.y + hb.height) < 360 &&
          Math.abs(b.x + b.width / 2 - frameCenter) < width * 0.2
        );
      });
      // A button instance and its inner frame count once.
      const actions = candidates.filter(
        (n) => !candidates.some((other) => other !== n && within(n, other)),
      );
      if (actions.length >= 2)
        add(
          "WH-V02",
          "Centered first screen with stacked calls to action",
          headline,
        );
    }
    // WH-V08 pill badge above the headline.
    const pill = nodes.find((n) => {
      const b = box(n);
      if (!b || !FRAMES.has(n.type) || n === frame) return false;
      if (within(headline, n)) return false;
      const gap = hb.y - (b.y + b.height);
      const words = texts(n)
        .map((t) => (t.characters ?? "").trim())
        .join(" ");
      return (
        gap >= 0 &&
        gap <= 160 &&
        b.height <= 48 &&
        words.length >= 3 &&
        words.length <= 60 &&
        (surface(n) !== null || paints(n.strokes).length > 0) &&
        radius(n) >= b.height / 2 - 1
      );
    });
    if (pill) add("WH-V08", "Pill badge above the headline", pill);
  }

  // WH-V05 grids of identical icon cards: more than one per frame.
  const grids = nodes.filter((parent) => {
    const row = kids(parent);
    const first = row[0];
    const fw = first && box(first)?.width;
    if (row.length < 3 || !first || !fw) return false;
    const same = (n: FigmaNode) =>
      n.type === first.type &&
      (first.type === "INSTANCE"
        ? n.componentId === first.componentId
        : n.name === first.name);
    const icon = (n: FigmaNode) =>
      [...walk(n)].some(
        (d) =>
          d !== n &&
          (ICONS.has(d.type) ||
            (d.type === "INSTANCE" && /icon/i.test(d.name)) ||
            paints(d.fills).some((p) => p.type === "IMAGE")),
      );
    return row.every(
      (n) =>
        same(n) &&
        Math.abs((box(n)?.width ?? 0) - fw) <= fw * 0.1 &&
        texts(n).length > 0 &&
        icon(n),
    );
  });
  if (grids.length >= 2)
    for (const grid of grids)
      add("WH-V05", "More than one grid of identical icon cards", grid);

  // WH-V15 near-black frame with an acid accent on actions that sit on the dark.
  if (isDark(frame)) {
    const accent = nodes.find((n) => {
      if (!isAction(n)) return false;
      const ground = underneath(n);
      if (!Array.isArray(ground) || luminance(ground) >= 0.05) return false;
      const s = surface(n);
      if (Array.isArray(s) && acid(s)) return true;
      return texts(n).some((t) => {
        const c = textColor(t);
        return c !== null && acid(c);
      });
    });
    if (accent) add("WH-V15", "Near-black frame with an acid accent", accent);
  }

  // Text rules shared with the static detector, one text layer per line.
  const file = {
    path: "figma.md",
    text: allTexts
      .map((t) => (t.characters ?? "").replace(/\s+/g, " "))
      .join("\n"),
  };
  for (const rule of staticRules) {
    if (!TEXT_RULES.includes(rule.id)) continue;
    for (const hit of rule.check(file)) {
      const node = allTexts[hit.line - 1];
      if (node) add(rule.id, hit.message, node);
    }
  }

  return [...found.entries()].map(([key, { rule, nodes: hits }]) => ({
    rule,
    message: key.split("\u0000")[1] as string,
    nodes: hits,
    frames: [frame],
  }));
}

/**
 * Checks every top-level frame under a node: a document, a page, a section or
 * one frame. WH-V04 fires when every frame checked is dark.
 */
export function inspectFigma(root: FigmaNode): FigmaHit[] {
  const frames = framesOf(root);
  // One colour pair is one decision in the design system: report it once
  // for the whole selection, not once per frame.
  const groups: Group[] = [];
  const contrast = new Map<string, Group>();
  for (const group of frames.flatMap(collectFrame)) {
    if (group.rule !== "WH-V16") {
      groups.push(group);
      continue;
    }
    const seen = contrast.get(group.message);
    if (!seen) {
      contrast.set(group.message, group);
      groups.push(group);
    } else {
      seen.nodes.push(...group.nodes);
      seen.frames.push(...group.frames);
    }
  }
  const hits = groups.map(format);
  if (frames.length && frames.every(isDark)) {
    const first = frames[0] as FigmaNode;
    hits.unshift({
      rule: "WH-V04",
      message: "Only dark frames, no light variant",
      excerpt: frames
        .map((f) => f.name)
        .slice(0, 3)
        .join("; "),
      frame: `${first.name} (${first.id})`,
    });
  }
  return hits;
}
