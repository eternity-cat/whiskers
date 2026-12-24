import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { checkFiles, findTaste, parseTaste } from "../src/index.js";

const fixture = async (name: string) => ({
  path: name,
  text: await readFile(
    fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url)),
    "utf8",
  ),
});

describe("static detector", () => {
  it("finds the signs in a templated page", async () => {
    const report = checkFiles([await fixture("slop.html")]);
    expect(report.signs).toEqual([
      "WH-T01",
      "WH-T04",
      "WH-T05",
      "WH-T09",
      "WH-V01",
      "WH-V06",
      "WH-V07",
      "WH-V09",
      "WH-V10",
      "WH-V11",
      "WH-V12",
      "WH-V13",
      "WH-V14",
      "WH-V17",
    ]);
    expect(report.failed).toBe(true);
  });

  it("finds nothing in a page built around the product", async () => {
    const report = checkFiles([await fixture("clean.html")]);
    expect(report.findings).toEqual([]);
    expect(report.failed).toBe(false);
  });

  it("skips rules the taste file allows", async () => {
    const taste = parseTaste({
      allow: [
        {
          rule: "WH-V09",
          reason: "Logo and headings use Space Grotesk by decision",
        },
      ],
    });
    const report = checkFiles([await fixture("slop.html")], taste);
    expect(report.signs).not.toContain("WH-V09");
  });

  it("passes when only levels outside failOn are found", () => {
    const report = checkFiles(
      [{ path: "a.html", text: "<p>10x faster</p>" }],
      parseTaste({ failOn: ["P0"] }),
    );
    expect(report.signs).toEqual(["WH-V11"]);
    expect(report.failed).toBe(false);
  });

  it("lets a page have a few blocks that move on scroll", () => {
    const page = (blocks: number) =>
      checkFiles([
        {
          path: "page.tsx",
          text: "<motion.div whileInView={{ opacity: 1 }} />\n".repeat(blocks),
        },
      ]);
    expect(page(3).signs).toEqual([]);
    expect(page(12).findings.map((f) => f.rule)).toEqual(["WH-V17"]);
  });

  it("refuses an allow entry without a reason", () => {
    expect(() =>
      parseTaste({ allow: [{ rule: "WH-V07", reason: "" }] }),
    ).toThrow(/reason/);
  });

  it("reads only the file types a rule declares", () => {
    const report = checkFiles([
      { path: "a.ts", text: "const label = 'not just a tool';" },
    ]);
    expect(report.signs).not.toContain("WH-T01");
  });
});

describe("scanning a folder", () => {
  it("skips agent skills and the taste file, which quote the signs on purpose", async () => {
    const { mkdtemp, mkdir, writeFile } = await import("node:fs/promises");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const { checkPath } = await import("../src/index.js");
    const root = await mkdtemp(join(tmpdir(), "whiskers-"));
    for (const dir of [
      ".claude/skills/design",
      ".agents/skills/design",
      "design",
    ]) {
      await mkdir(join(root, dir), { recursive: true });
    }
    const quote = "Never use Acme or #a855f7.";
    await writeFile(join(root, ".claude/skills/design/SKILL.md"), quote);
    await writeFile(join(root, ".agents/skills/design/SKILL.md"), quote);
    await writeFile(join(root, "design/taste.md"), quote);
    await writeFile(join(root, "index.html"), "<p>Bread sold today: 212</p>");
    const report = await checkPath(root);
    expect(report.findings).toEqual([]);
  });

  it("counts any unverifiable “N+ things” claim", () => {
    const report = checkFiles([
      { path: "a.html", text: "<p>Used by 1,400+ bakeries</p>" },
    ]);
    expect(report.signs).toEqual(["WH-V11"]);
  });
});

describe("cliché typefaces (WH-V09)", () => {
  const signs = (path: string, text: string) =>
    checkFiles([{ path, text }]).findings.filter((f) => f.rule === "WH-V09");

  it.each([
    'import { Inter, JetBrains_Mono } from "next/font/google";',
    'import { DM_Mono, Fraunces, Inter } from "next/font/google";',
    "const inter = Inter({ subsets: ['latin'] });",
    'import { GeistSans } from "geist/font/sans";',
    'fontFamily: { sans: ["Geist", "sans-serif"] },',
  ])("finds %s", (line) => {
    expect(signs("app/layout.tsx", line)).toHaveLength(1);
  });

  it("finds Inter in a CSS font stack", () => {
    expect(
      signs("a.css", "body { font-family: Inter, system-ui, sans-serif; }"),
    ).toHaveLength(1);
  });

  it.each([
    'fontFamily: "Geist Mono",',
    'import { GeistMono } from "geist/font/mono";',
    'import { Geist_Mono } from "next/font/google";',
    "font-family: 'Geist-Mono', monospace;",
    "interface Props { onInteract: () => void }",
    "const Interval = 5;",
  ])("does not count %s", (line) => {
    expect(signs("app/layout.tsx", line)).toEqual([]);
  });
});

describe("comments in jsx and tsx", () => {
  const page = [
    "export function Hero() {",
    "  // Robust layout: not just a grid",
    "  /** Seamless hand-off to the cart. */",
    "  return (",
    "    <section>",
    "      {/* Not only the hero, but the whole page */}",
    "      <h1>Bread sold today: 212</h1>",
    '      <a href="https://shop.test/">Order</a>',
    "    </section>",
    "  );",
    "}",
  ].join("\n");

  it("are not read as page text", () => {
    const report = checkFiles([{ path: "hero.tsx", text: page }]);
    expect(report.findings).toEqual([]);
  });

  it("keep the line numbers of the text after them; a URL is not a comment", () => {
    const report = checkFiles([
      {
        path: "hero.jsx",
        text: page
          .replace("Bread sold today: 212", "A seamless checkout")
          .replace(">Order<", ">Order, effortlessly<"),
      },
    ]);
    expect(report.findings.map((f) => [f.rule, f.line])).toEqual([
      ["WH-T04", 7],
      ["WH-T04", 8],
    ]);
  });

  it("are still read in markdown", () => {
    const report = checkFiles([
      { path: "a.md", text: "// A seamless checkout" },
    ]);
    expect(report.signs).toEqual(["WH-T04"]);
  });
});

describe("finding the taste file", () => {
  const tree = async (dirs: string[]) => {
    const { mkdtemp, mkdir } = await import("node:fs/promises");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const root = await mkdtemp(join(tmpdir(), "whiskers-"));
    for (const dir of dirs) await mkdir(join(root, dir), { recursive: true });
    return root;
  };

  it("uses the project root's design/taste.json when a subfolder is scanned", async () => {
    const { writeFile } = await import("node:fs/promises");
    const { join } = await import("node:path");
    const root = await tree([".git", "design", "apps/web/src"]);
    await writeFile(join(root, "design/taste.json"), "{}");
    expect(await findTaste(join(root, "apps/web/src"))).toBe(
      join(root, "design/taste.json"),
    );
  });

  it("prefers the nearest taste file", async () => {
    const { writeFile } = await import("node:fs/promises");
    const { join } = await import("node:path");
    const root = await tree([".git", "design", "apps/web/design"]);
    await writeFile(join(root, "design/taste.json"), "{}");
    await writeFile(join(root, "apps/web/design/taste.json"), "{}");
    await writeFile(join(root, "apps/web/page.html"), "");
    expect(await findTaste(join(root, "apps/web/page.html"))).toBe(
      join(root, "apps/web/design/taste.json"),
    );
  });

  it("does not look above the git root", async () => {
    const { writeFile } = await import("node:fs/promises");
    const { join } = await import("node:path");
    const root = await tree(["design", "repo/.git", "repo/src"]);
    await writeFile(join(root, "design/taste.json"), "{}");
    expect(await findTaste(join(root, "repo/src"))).toBeUndefined();
  });
});
