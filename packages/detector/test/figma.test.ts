import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  fetchFigma,
  figmaFindings,
  figmaRules,
  inspectFigma,
  parseFigmaUrl,
  parseTaste,
  rootOf,
  type FigmaNode,
} from "../src/index.js";

const fixture = (name: string) =>
  fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));
const load = (name: string) =>
  JSON.parse(readFileSync(fixture(name), "utf8")) as unknown;

const solid = (v: number) => ({
  type: "SOLID",
  color: { r: v, g: v, b: v, a: 1 },
});
const page = (children: FigmaNode[], background = 1): FigmaNode => ({
  id: "1:1",
  name: "Frame",
  type: "FRAME",
  absoluteBoundingBox: { x: 0, y: 0, width: 390, height: 800 },
  fills: [solid(background)],
  children,
});

describe("figma detector", () => {
  it("finds every Figma-checked sign in a templated frame", async () => {
    const findings = await figmaFindings(fixture("figma-slop.json"));
    const rules = [...new Set(findings.map((f) => f.rule))].sort();
    expect(rules).toEqual(Object.keys(figmaRules).sort());
    for (const finding of findings) {
      expect(finding.file).toBe("Landing (1:40)");
      expect(finding.level).toBe(figmaRules[finding.rule]);
    }
  });

  it("names the layers it found", async () => {
    const findings = await figmaFindings(fixture("figma-slop.json"));
    const byRule = (rule: string) => findings.find((f) => f.rule === rule);
    expect(byRule("WH-V07")?.excerpt).toBe("Demo (1:8)");
    expect(byRule("WH-T09")?.excerpt).toContain("Acme Corp");
    const contrast = findings.filter((f) => f.rule === "WH-V16");
    expect(contrast.map((f) => f.message)).toContain(
      "Text #444444 on #0a0a0a below WCAG AA (2.03:1)",
    );
    expect(contrast[0]?.excerpt ?? "").toMatch(
      /Not just another tool|Book a demo/,
    );
  });

  it("lets the system bars of Apple be glass, and nothing else", () => {
    const glass = (id: string, name: string): FigmaNode => ({
      id,
      name,
      type: "FRAME",
      absoluteBoundingBox: { x: 0, y: 0, width: 390, height: 60 },
      effects: [{ type: "BACKGROUND_BLUR", radius: 20 }],
    });
    const found = (name: string) =>
      inspectFigma(page([glass("1:2", name)])).map((hit) => hit.rule);
    expect(found("Tab Bar - iPhone")).toEqual([]);
    expect(found("macOS / Toolbar")).toEqual([]);
    expect(found("Tab bar")).toEqual(["WH-V06"]);
    expect(found("Card - iPhone")).toEqual(["WH-V06"]);
  });

  it("reports one colour pair once for the whole selection", () => {
    const grey = (id: string): FigmaNode => ({
      id,
      name: "Caption",
      type: "TEXT",
      characters: "Caption",
      absoluteBoundingBox: { x: 10, y: 10, width: 100, height: 20 },
      fills: [solid(0.54)],
      style: { fontSize: 14 },
    });
    const canvas: FigmaNode = {
      id: "0:1",
      name: "Page",
      type: "CANVAS",
      children: [
        { ...page([grey("1:2")]), id: "1:1", name: "A" },
        { ...page([grey("2:2")]), id: "2:1", name: "B" },
      ],
    };
    const contrast = inspectFigma(canvas).filter((h) => h.rule === "WH-V16");
    expect(contrast).toHaveLength(1);
    expect(contrast[0]?.frame).toBe("A (1:1) and 1 more frame");
    expect(contrast[0]?.excerpt).toBe('"Caption" (1:2); "Caption" (2:2)');
  });

  it("does not take table column headers for eyebrows", () => {
    const header = (id: string, x: number, chars: string): FigmaNode => ({
      id,
      name: "Header",
      type: "TEXT",
      characters: chars,
      absoluteBoundingBox: { x, y: 100, width: 120, height: 16 },
      fills: [solid(0.2)],
      style: { fontSize: 12, letterSpacing: 1, textCase: "UPPER" },
    });
    const cell = (id: string, x: number): FigmaNode => ({
      id,
      name: "Cell",
      type: "TEXT",
      characters: "Hammer drill",
      absoluteBoundingBox: { x, y: 130, width: 120, height: 20 },
      fills: [solid(0.2)],
      style: { fontSize: 14 },
    });
    const table = page([
      header("1:2", 0, "NAME"),
      header("1:3", 200, "STATUS"),
      cell("1:4", 0),
      cell("1:5", 200),
    ]);
    expect(inspectFigma(table).map((h) => h.rule)).not.toContain("WH-V14");
  });

  it("does not call an acid button on a light panel a dark-page accent", () => {
    const frame = page(
      [
        {
          id: "1:2",
          name: "Panel",
          type: "FRAME",
          absoluteBoundingBox: { x: 0, y: 400, width: 390, height: 300 },
          fills: [solid(1)],
          children: [
            {
              id: "1:3",
              name: "Button",
              type: "INSTANCE",
              absoluteBoundingBox: { x: 20, y: 600, width: 350, height: 48 },
              fills: [
                {
                  type: "SOLID",
                  color: { r: 1, g: 0.384, b: 0.078, a: 1 },
                },
              ],
              children: [
                {
                  id: "1:4",
                  name: "Label",
                  type: "TEXT",
                  characters: "Check out",
                  absoluteBoundingBox: {
                    x: 40,
                    y: 612,
                    width: 100,
                    height: 24,
                  },
                  fills: [solid(0)],
                  style: { fontSize: 16 },
                },
              ],
            },
          ],
        },
      ],
      0.08,
    );
    expect(inspectFigma(frame).map((h) => h.rule)).not.toContain("WH-V15");
  });

  it("finds nothing in a light frame built around the product", async () => {
    expect(await figmaFindings(fixture("figma-clean.json"))).toEqual([]);
  });

  it("does not call a file dark when it has a light frame too", () => {
    const slop = rootOf(load("figma-slop.json"));
    const clean = rootOf(load("figma-clean.json"));
    const page = (doc: FigmaNode) => (doc.children ?? [])[0]?.children ?? [];
    const both: FigmaNode = {
      id: "0:1",
      name: "Page",
      type: "CANVAS",
      children: [...page(slop), ...page(clean)],
    };
    expect(inspectFigma(both).map((h) => h.rule)).not.toContain("WH-V04");
  });

  it("skips rules the taste file allows", async () => {
    const taste = parseTaste({
      allow: [
        { rule: "WH-V04", reason: "Dark theme is the product decision" },
        { rule: "WH-V09", reason: "Inter is the brand typeface" },
      ],
    });
    const rules = (await figmaFindings(fixture("figma-slop.json"), taste)).map(
      (f) => f.rule,
    );
    expect(rules).not.toContain("WH-V04");
    expect(rules).not.toContain("WH-V09");
    expect(rules).toContain("WH-V07");
  });

  it("skips hidden layers", () => {
    const frame: FigmaNode = {
      id: "1:1",
      name: "Frame",
      type: "FRAME",
      fills: [{ type: "SOLID", color: { r: 1, g: 1, b: 1, a: 1 } }],
      children: [
        {
          id: "1:2",
          name: "Hidden",
          type: "TEXT",
          visible: false,
          characters: "Lorem ipsum",
        },
      ],
    };
    expect(inspectFigma(frame)).toEqual([]);
  });
});

describe("figma links", () => {
  it("reads the file key and the node id", () => {
    expect(
      parseFigmaUrl("https://www.figma.com/design/AbC123/Site?node-id=12-34"),
    ).toEqual({ fileKey: "AbC123", nodeId: "12:34" });
    expect(parseFigmaUrl("https://figma.com/file/AbC123/Site")).toEqual({
      fileKey: "AbC123",
    });
    expect(
      parseFigmaUrl(
        "https://www.figma.com/design/AbC123/branch/Br456/Site?node-id=1-2",
      ),
    ).toEqual({ fileKey: "Br456", nodeId: "1:2" });
  });

  it("refuses links that are not Figma designs", () => {
    expect(() => parseFigmaUrl("https://example.org/design/x")).toThrow();
    expect(() => parseFigmaUrl("https://www.figma.com/board/x/y")).toThrow();
    expect(() => parseFigmaUrl("not a link")).toThrow();
  });

  it("asks the API for the node with the token", async () => {
    const calls: { url: string; token: string | undefined }[] = [];
    const fake = (async (url: string, init?: RequestInit) => {
      calls.push({
        url,
        token: (init?.headers as Record<string, string>)["X-Figma-Token"],
      });
      return new Response(
        JSON.stringify({
          nodes: {
            "12:34": { document: { id: "12:34", name: "F", type: "FRAME" } },
          },
        }),
      );
    }) as typeof fetch;
    const node = await fetchFigma(
      { fileKey: "AbC123", nodeId: "12:34" },
      "secret",
      fake,
    );
    expect(node.id).toBe("12:34");
    expect(calls).toEqual([
      {
        url: "https://api.figma.com/v1/files/AbC123/nodes?ids=12%3A34",
        token: "secret",
      },
    ]);
  });

  it("explains a refused token", async () => {
    const fake = (async () =>
      new Response("{}", { status: 403 })) as unknown as typeof fetch;
    await expect(fetchFigma({ fileKey: "x" }, "bad", fake)).rejects.toThrow(
      /FIGMA_TOKEN/,
    );
  });

  it("needs a token for a link", async () => {
    await expect(
      figmaFindings("https://www.figma.com/design/AbC123/Site"),
    ).rejects.toThrow(/FIGMA_TOKEN/);
  });
});
