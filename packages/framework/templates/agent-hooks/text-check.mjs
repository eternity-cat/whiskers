// From Whiskers: right after an agent writes text for people, it shows the places that read like a template.
// Claude Code and Codex run this after a file edit or a change in Figma (PostToolUse). It only reads and never stops the work.
// It looks only at the text of this one edit. Do not edit the copy in a project: `whiskers sync` writes it.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
// In a project the signs are next to this file; in the plugin they are in the detector.
const signs = [join(here, 'text/rules.mjs'), join(here, '../../../detector/src/text/rules.mjs')].find(existsSync);
const { checkText } = await import(pathToFileURL(signs).href);

const SHOWN = 6;

const readJson = (file) => {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
};

/** The file may be new, so links are followed in the nearest folder that exists. */
const realPath = (path) => (existsSync(path) || dirname(path) === path ? realpathSync(path) : join(realPath(dirname(path)), basename(path)));

/** The new text of each file in a patch of Codex. */
function patched(patch) {
  return patch
    .split(/^\*\*\* (?=(?:Add|Update) File: )/m)
    .slice(1)
    .map((part) => ({
      path: part.match(/File: (.+)/)[1].trim(),
      text:
        part
          .match(/^\+.*$/gm)
          ?.map((line) => line.slice(1))
          .join('\n') ?? '',
      old: part.match(/^-.*$/gm)?.join('\n') ?? '',
    }));
}

/** What the agent has just written: [{ path, text, old }]. */
export function written({ tool_name: tool = '', tool_input: input = {} }) {
  if (/use_figma$/.test(tool)) return [{ path: 'figma/content.js', text: input.code ?? '', old: '' }];
  if (typeof input.command === 'string') return /^\*\*\* Begin Patch/m.test(input.command) ? patched(input.command) : [];
  const path = input.file_path ?? '';
  const edits = input.edits ?? [{ new_string: input.content ?? input.new_string, old_string: input.old_string }];
  return edits.map((e) => ({ path, text: e.new_string ?? '', old: e.old_string ?? '' }));
}

/** One sign means nothing. Several together are worth a look, and so is what must never stay in a text (P0). */
export function places(edits, allowed = []) {
  const found = edits.flatMap(({ path, text, old }) => {
    const before = new Set(old ? checkText(path, old).map((h) => `${h.rule} ${h.excerpt}`) : []);
    return checkText(path, text)
      .filter((h) => !allowed.includes(h.rule) && !before.has(`${h.rule} ${h.excerpt}`))
      .map((h) => ({ path, ...h }));
  });
  return found.length > 1 || found.some((h) => h.level === 'P0') ? found : [];
}

function hook(input) {
  const edits = written(input).filter((e) => e.text);
  if (!edits.length) return null;
  const dir = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: input.cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  const passport = readJson(join(dir, 'project.json'));
  const on = passport
    ? passport.whiskers && passport.whiskers !== 'design'
    : readJson(join(dir, '.claude/settings.json'))?.enabledPlugins?.['whiskers@whiskers'];
  if (!on || passport?.exceptions?.some((e) => e.rule === 'writing' && e.reason?.trim())) return null;
  const root = realPath(dir);
  const inside = edits.map((e) => ({ ...e, path: relative(root, realPath(resolve(root, e.path))) })).filter((e) => !e.path.startsWith('..'));
  const allowed = (readJson(join(dir, 'design/taste.json'))?.allow ?? []).map((a) => a.rule);
  const found = places(inside, allowed);
  if (!found.length) return null;
  const list = found.slice(0, SHOWN).map((h) => `- ${h.path}: ${h.rule}, ${h.message}: "${h.excerpt}"`);
  if (found.length > SHOWN) list.push(`- and ${found.length - SHOWN} more: \`whiskers text <file>\``);
  return {
    hookSpecificOutput: {
      hookEventName: 'PostToolUse',
      additionalContext: `whiskers, rule "writing": the text you have just written has places that read like a template.\n${list.join('\n')}\nRewrite these places once, from facts, as the skill "copy" says. Do not swap one cliché for another, and do not add or lose facts. If a place is right as it is, leave it.`,
    },
  };
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const answer = hook(JSON.parse(readFileSync(0, 'utf8')));
    if (answer) console.log(JSON.stringify(answer));
  } catch {
    // not a git repository, or not a hook call we understand: stay out of the way
  }
}
