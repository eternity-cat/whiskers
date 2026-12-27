import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { checkFiles, renderFindings, toReport } from "../src/index.js";

const fixture = (name: string) =>
  fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));

describe("problems of use on a rendered page", () => {
  it("finds what breaks a page, as warnings and not as signs of a template", async () => {
    const findings = await renderFindings(fixture("use-broken.html"));
    const report = toReport(findings);
    expect(report.defects).toEqual([
      "WH-U03",
      "WH-U04",
      "WH-U05",
      "WH-U06",
      "WH-U07",
      "WH-U08",
      "WH-U09",
    ]);
    expect(report.signs).toEqual([]);
    expect(report.failed).toBe(false);
    const text = findings.map((f) => `${f.rule} ${f.message} ${f.excerpt}`);
    expect(text).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/WH-U05 .* at 390 px.*table/),
        expect.stringMatching(/WH-U06 .*cut off.*badge/),
        expect.stringMatching(/WH-U06 .*Total 1,240 kg \/ Changed/),
        expect.stringMatching(/WH-U08 .*Weights are rounded/),
        expect.stringMatching(/WH-U08 .*edge below 3:1/),
        expect.stringMatching(/WH-U04 .*stays light/),
      ]),
    );
    // At 1440 px the table fits. The other small widths are in the same finding.
    expect(text.filter((t) => t.startsWith("WH-U05"))).toHaveLength(1);
  });

  it("finds a bad first screen, covered text, large text that does not fit and a page that needs scripts", async () => {
    const report = toReport(
      await renderFindings(fixture("screen-broken.html")),
    );
    expect(report.signs).toEqual([]);
    expect(report.failed).toBe(false);
    const text = report.findings.map(
      (f) => `${f.rule} ${f.message} ${f.excerpt}`,
    );
    expect(text).toHaveLength(4);
    expect(text).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/WH-U05 .* at 320 px with large text .*Rye/),
        expect.stringMatching(
          /WH-U06 .*under a picture.* at every width .*oven/,
        ),
        expect.stringMatching(/WH-U10 2 .* at 1280 px .*Bread.*Order/),
        // One hidden part has opacity 0, the other 0.001.
        expect.stringMatching(/WH-U11 .*shows 147 of \d+ characters/),
      ]),
    );
  });

  it("finds nothing in a page that works on a phone and in the dark theme", async () => {
    expect(await renderFindings(fixture("use-clean.html"))).toEqual([]);
  });
});

describe("problems of use in the source", () => {
  const rules = (path: string, text: string) =>
    checkFiles([{ path, text }]).defects;

  it("finds them in a page", () => {
    const page = (name: string) => ({
      path: name,
      text: readFileSync(fixture(name), "utf8"),
    });
    expect(checkFiles([page("use-broken.html")]).defects).toEqual([
      "WH-U01",
      "WH-U02",
    ]);
    expect(checkFiles([page("use-clean.html")]).findings).toEqual([]);
  });

  it("accepts a removed outline when something replaces it", () => {
    const bare = '<button className="rounded outline-none">Save</button>';
    const ring =
      '<button className="outline-none focus-visible:ring-2">Save</button>';
    const panel = '<div tabIndex={-1} className="outline-none">…</div>';
    expect(rules("a.tsx", bare)).toEqual(["WH-U01"]);
    expect(rules("a.tsx", ring)).toEqual([]);
    expect(rules("a.tsx", panel)).toEqual([]);
    expect(rules("a.css", "a:focus{outline:0}")).toEqual(["WH-U01"]);
    expect(
      rules("a.css", "a:focus{outline:0} a:focus-visible{outline:2px solid}"),
    ).toEqual([]);
  });

  it("finds blocked zoom, also in the viewport of Next.js", () => {
    const next = (value: string) =>
      rules("app/layout.tsx", `export const viewport = { ${value} };`);
    expect(next("maximumScale: 1")).toEqual(["WH-U02"]);
    expect(next("userScalable: false")).toEqual(["WH-U02"]);
    expect(next("maximumScale: 5")).toEqual([]);
    expect(next("maximumScale: 1.5")).toEqual([]);
  });
});
