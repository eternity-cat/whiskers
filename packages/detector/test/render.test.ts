import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseTaste, renderFindings } from "../src/index.js";

const fixture = (name: string) =>
  fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));

describe("render detector", () => {
  it("finds layout and colour signs in a templated page", async () => {
    const rules = (await renderFindings(fixture("render-slop.html")))
      .map((f) => f.rule)
      .sort();
    expect(rules).toEqual([
      "WH-V02",
      "WH-V04",
      "WH-V05",
      "WH-V08",
      "WH-V15",
      "WH-V16",
    ]);
  });

  it("finds nothing in a light page built around the product", async () => {
    expect(await renderFindings(fixture("clean.html"))).toEqual([]);
  });

  it("skips rules the taste file allows", async () => {
    const taste = parseTaste({
      allow: [
        { rule: "WH-V04", reason: "Dark theme is the product decision" },
        { rule: "WH-V15", reason: "Lime is the brand accent" },
      ],
    });
    const rules = (
      await renderFindings(fixture("render-slop.html"), taste)
    ).map((f) => f.rule);
    expect(rules).not.toContain("WH-V04");
    expect(rules).not.toContain("WH-V15");
  });
});
