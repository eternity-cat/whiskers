import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  compareContents,
  pageContents,
  parseContents,
  type ContentsChange,
} from "../src/index.js";

const page = (name: string) =>
  fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));

const gone = (changes: ContentsChange[]) =>
  Object.fromEntries(
    changes.filter((c) => c.gone.length).map((c) => [c.kind, c.gone]),
  );

describe("what a page has before and after a redesign", () => {
  const servers = ["contents-before.html", "contents-after.html"].map((name) =>
    createServer((_, response) => {
      response.setHeader("content-type", "text/html");
      response.end(readFileSync(page(name)));
    }),
  );
  const address = (index: number) =>
    `http://127.0.0.1:${(servers[index]?.address() as AddressInfo).port}/`;
  beforeAll(() =>
    Promise.all(
      servers.map(
        (server) =>
          new Promise<void>((done) => server.listen(0, "127.0.0.1", done)),
      ),
    ),
  );
  afterAll(() => servers.forEach((server) => server.close()));

  it("shows what is gone, also when the two pages have different addresses", async () => {
    const changes = compareContents(
      await pageContents(address(0)),
      await pageContents(address(1)),
    );
    expect(gone(changes)).toEqual({
      headings: ["Questions about delivery"],
      links: ["/terms (Terms)"],
      fields: ["phone (tel, required, tel)"],
      meta: ["description: Bread to your door", "structured data: Bakery"],
      anchors: ["#delivery", "data-testid=order"],
    });
    const added = changes.find((c) => c.kind === "headings")?.added;
    expect(added).toEqual(["How it gets to you"]);
  });

  it("never writes down what is typed in a field", async () => {
    const text = JSON.stringify(await pageContents(address(0)));
    expect(text).toContain("token (hidden)");
    expect(text).not.toContain("secret-value");
  });

  it("reads its own saved answer and refuses another file", async () => {
    const saved = await pageContents(page("contents-before.html"));
    const again = parseContents(JSON.stringify(saved));
    expect(gone(compareContents(again, saved))).toEqual({});
    expect(() => parseContents('{"a":1}')).toThrow(/Not a saved answer/);
  });
});
