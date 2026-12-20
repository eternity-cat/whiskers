import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { DEFAULT_TASTE, type Taste } from "../taste.js";
import type { Finding } from "../types.js";
import { figmaRules, inspectFigma } from "./inspect.js";
import type { FigmaNode } from "./types.js";

export { figmaRules, inspectFigma, inspectFrame } from "./inspect.js";
export type { FigmaHit } from "./inspect.js";
export type { FigmaNode } from "./types.js";

export interface FigmaTarget {
  fileKey: string;
  /** Node id in API form, `12:34`; absent for the whole file. */
  nodeId?: string;
}

/**
 * Reads a Figma link: figma.com/design/<key>/…, /file/<key>/…, or a branch
 * (/design/<key>/branch/<branchKey>/…, checked as the branch). The node-id
 * parameter `12-34` becomes `12:34`.
 */
export function parseFigmaUrl(link: string): FigmaTarget {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    throw new Error(`Not a Figma link: ${link}`);
  }
  if (!/(^|\.)figma\.com$/.test(url.hostname))
    throw new Error(`Not a Figma link: ${link}`);
  const parts = url.pathname.split("/").filter(Boolean);
  const kind = parts[0];
  if (!kind || !["design", "file", "proto"].includes(kind) || !parts[1])
    throw new Error(`Not a Figma design link: ${link}`);
  const fileKey = parts[2] === "branch" && parts[3] ? parts[3] : parts[1];
  const node = url.searchParams.get("node-id");
  return node ? { fileKey, nodeId: node.replace(/-/g, ":") } : { fileKey };
}

/**
 * Pulls the node to check out of a Figma REST API answer: GET /v1/files/:key
 * (`document`), GET /v1/files/:key/nodes (`nodes[id].document`), or a bare node.
 */
export function rootOf(json: unknown, nodeId?: string): FigmaNode {
  const raw = json as Record<string, unknown> | null;
  if (raw && typeof raw === "object") {
    if (raw.nodes && typeof raw.nodes === "object") {
      const nodes = raw.nodes as Record<
        string,
        { document?: FigmaNode } | null
      >;
      const id = nodeId ?? Object.keys(nodes)[0];
      const doc = id ? nodes[id]?.document : undefined;
      if (!doc) throw new Error(`No node ${id ?? ""} in the Figma file`);
      return doc;
    }
    if (raw.document && typeof raw.document === "object")
      return raw.document as FigmaNode;
    if (typeof raw.type === "string" && typeof raw.id === "string")
      return raw as unknown as FigmaNode;
  }
  throw new Error("Not a Figma API answer: no document or nodes");
}

const API = "https://api.figma.com/v1";

/** Fetches the file or the node from the Figma REST API with a personal access token. */
export async function fetchFigma(
  target: FigmaTarget,
  token: string,
  fetchImpl: typeof fetch = fetch,
): Promise<FigmaNode> {
  const key = encodeURIComponent(target.fileKey);
  const url = target.nodeId
    ? `${API}/files/${key}/nodes?ids=${encodeURIComponent(target.nodeId)}`
    : `${API}/files/${key}`;
  const response = await fetchImpl(url, {
    headers: { "X-Figma-Token": token },
  });
  if (response.status === 403)
    throw new Error(
      "Figma refused the token (403). FIGMA_TOKEN needs a personal access token with file_content:read and access to the file.",
    );
  if (response.status === 404)
    throw new Error(`Figma file not found: ${target.fileKey}`);
  if (!response.ok)
    throw new Error(`Figma API answered ${response.status} for ${url}`);
  return rootOf(await response.json(), target.nodeId);
}

/**
 * Checks a Figma link (fetched with `token`) or a saved API answer (.json file).
 * Findings carry the frame as `file` and line 0.
 */
export async function figmaFindings(
  target: string,
  taste: Taste = DEFAULT_TASTE,
  options: { token?: string; fetchImpl?: typeof fetch } = {},
): Promise<Finding[]> {
  let root: FigmaNode;
  if (!/^https?:\/\//.test(target) && existsSync(target)) {
    root = rootOf(JSON.parse(await readFile(target, "utf8")));
  } else {
    const parsed = parseFigmaUrl(target);
    if (!options.token)
      throw new Error(
        "Set FIGMA_TOKEN to a Figma personal access token with file_content:read",
      );
    root = await fetchFigma(parsed, options.token, options.fetchImpl);
  }
  const allowed = new Set(taste.allow.map((entry) => entry.rule));
  return inspectFigma(root)
    .filter((hit) => !allowed.has(hit.rule))
    .map((hit) => ({
      rule: hit.rule,
      level: figmaRules[hit.rule] ?? "P2",
      file: hit.frame,
      line: 0,
      message: hit.message,
      excerpt: hit.excerpt,
    }));
}
