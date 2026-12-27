// Checks that the catalog and the detector agree: every rule file is well formed,
// every rule marked `detect: static` has an implementation with the same level,
// every rule marked `detect: render` has a check in the browser with the same level,
// and the rules marked `figma: yes` are exactly the ones the Figma check implements, at the same level.
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../catalog/rules/", import.meta.url));
const { staticRules, renderRules, figmaRules } =
  await import("../dist/index.js");
const byId = new Map(staticRules.map((rule) => [rule.id, rule]));
const rendered = new Map(Object.entries(renderRules));
const figma = new Map(Object.entries(figmaRules));
const errors = [];
const seen = new Set();

for (const name of (await readdir(root))
  .filter((n) => n.endsWith(".md"))
  .sort()) {
  const text = await readFile(root + name, "utf8");
  const front = /^---\n([\s\S]*?)\n---/.exec(text)?.[1];
  if (!front) {
    errors.push(`${name}: no front matter`);
    continue;
  }
  const meta = Object.fromEntries(
    front.split("\n").map((line) => line.split(/:\s(.*)/s).slice(0, 2)),
  );
  for (const key of [
    "id",
    "kind",
    "level",
    "detect",
    "figma",
    "source",
    "reviewed",
  ]) {
    if (!meta[key]) errors.push(`${name}: missing ${key}`);
  }
  if (!name.startsWith(`${meta.id}-`))
    errors.push(`${name}: file name must start with ${meta.id}`);
  const kind = { V: "visual", T: "text", U: "use" }[meta.id?.[3]];
  if (meta.kind !== kind) errors.push(`${name}: kind must be ${kind}`);
  if (!["P0", "P1", "P2"].includes(meta.level))
    errors.push(`${name}: bad level ${meta.level}`);
  if (!["static", "render", "manual"].includes(meta.detect))
    errors.push(`${name}: bad detect ${meta.detect}`);
  if (!["yes", "no"].includes(meta.figma))
    errors.push(`${name}: bad figma ${meta.figma}`);
  if (meta.figma === "yes" && !figma.has(meta.id))
    errors.push(`${name}: marked figma: yes, no Figma check`);
  if (meta.figma === "no" && figma.has(meta.id))
    errors.push(`${name}: marked figma: no, but the Figma check has it`);
  if (figma.has(meta.id) && figma.get(meta.id) !== meta.level)
    errors.push(
      `${name}: level ${meta.level}, Figma check says ${figma.get(meta.id)}`,
    );
  seen.add(meta.id);
  const rule = byId.get(meta.id);
  if (meta.detect === "static" && !rule)
    errors.push(`${name}: marked static, no implementation`);
  if (meta.detect === "render" && !rendered.has(meta.id))
    errors.push(`${name}: marked render, no implementation`);
  if (rendered.has(meta.id) && rendered.get(meta.id) !== meta.level)
    errors.push(
      `${name}: level ${meta.level}, render check says ${rendered.get(meta.id)}`,
    );
  if (rule && rule.level !== meta.level)
    errors.push(`${name}: level ${meta.level}, code says ${rule.level}`);
}
for (const id of figma.keys())
  if (!seen.has(id)) errors.push(`${id}: Figma check has it, catalog does not`);
for (const id of rendered.keys())
  if (!seen.has(id))
    errors.push(`${id}: render check has it, catalog does not`);
for (const id of byId.keys())
  if (!seen.has(id)) errors.push(`${id}: implemented but not in the catalog`);

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(
  `catalog: ${seen.size} rules, ${byId.size} static, ${rendered.size} render, ${figma.size} figma`,
);
