import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (file) => JSON.parse(readFileSync(join(ROOT, file), 'utf8'));
/** The root of the Whiskers repository, which is also the root of the plugin. */
export const REPO = join(ROOT, '../..');
export const VERSION = readJson('../../.claude-plugin/plugin.json').version;
/** The design detector: projects run it from npm, in the version of this repository. */
const detector = readJson('../detector/package.json');
export const DETECTOR = { package: detector.name, version: detector.version };
/** Skills that Codex needs in the project itself. */
export const DESIGN_SKILLS = ['taste-init', 'design', 'critique', 'copy', 'motion'];
export const STACK = readJson('rules/stack.json');
export const APPLE = readJson('rules/apple.json');
export const DOCS = readJson('rules/docs.json');

/** Rules that project.json cannot switch off. */
export const REQUIRED = ['design', 'secrets', 'agents-file'];

export function loadRules() {
  const text = readFileSync(join(ROOT, 'rules/core.md'), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  return text
    .split(/^## /m)
    .slice(1)
    .map((part) => {
      const [head, ...body] = part.split('\n');
      const [, id, title] = head.match(/^([a-z-]+): (.+)$/) ?? [];
      if (!id) throw new Error(`rules/core.md: bad heading "${head}"`);
      return { id, title, body: body.join('\n').trim() };
    });
}
