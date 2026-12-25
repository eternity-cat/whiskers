import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readJsonFile, write, writeJson } from './files.mjs';
import { REPO, ROOT } from './rules.mjs';

/** What needs something in Google Cloud or a release from GitHub. */
const SETUP_PLATFORMS = ['web', 'app', 'admin', 'api', 'mcp', 'ios', 'android', 'macos', 'windows'];
const CONFIG = '.codex/hooks.json';
const HOOKS = [
  {
    rule: 'api-keys',
    applies: (p) => p.platforms.some((x) => SETUP_PLATFORMS.includes(x)),
    script: 'cloud-setup.mjs',
    files: { 'cloud-setup.mjs': join(ROOT, 'templates/agent-hooks/cloud-setup.mjs') },
    events: { PostToolUse: { matcher: 'Bash|mcp__.*(navigate|browser_batch|preview_start)' }, Stop: {} },
    timeout: 90,
  },
  {
    rule: 'writing',
    applies: () => true,
    script: 'text-check.mjs',
    files: {
      'text-check.mjs': join(ROOT, 'templates/agent-hooks/text-check.mjs'),
      'text/rules.mjs': join(REPO, 'packages/detector/src/text/rules.mjs'),
      'text/segments.mjs': join(REPO, 'packages/detector/src/text/segments.mjs'),
    },
    events: { PostToolUse: { matcher: 'apply_patch|Write|Edit|mcp__.*use_figma' } },
    timeout: 20,
  },
];

const at = (file) => `.codex/hooks/${file}`;
const command = (hook) => `node "$(git rev-parse --show-toplevel)/${at(hook.script)}"`;
const has = (config, event, hook) => (config.hooks?.[event] ?? []).some((g) => g.hooks?.some((h) => h.command === command(hook)));
const changedFiles = (hook, read) => Object.entries(hook.files).filter(([name, source]) => read(at(name)) !== readFileSync(source, 'utf8'));
const missingEvents = (hook, config) => Object.keys(hook.events).filter((e) => !has(config, e, hook));

/** Claude Code gets these hooks from the plugin. Codex has no plugin, so their copies are in the project. */
export function installCodexHooks(dir, p, log) {
  const read = (name) => (existsSync(join(dir, name)) ? readFileSync(join(dir, name), 'utf8') : null);
  const file = join(dir, CONFIG);
  const config = existsSync(file) ? readJsonFile(file) : {};
  let added = false;
  for (const hook of HOOKS.filter((h) => h.applies(p))) {
    const changed = changedFiles(hook, read);
    for (const [name, source] of changed) write(join(dir, at(name)), readFileSync(source, 'utf8'));
    if (changed.length) log(`updated ${at(hook.script)}: in Codex, review and trust it once with /hooks`);
    for (const e of missingEvents(hook, config)) {
      config.hooks ??= {};
      config.hooks[e] = [...(config.hooks[e] ?? []), { ...hook.events[e], hooks: [{ type: 'command', command: command(hook), timeout: hook.timeout }] }];
      added = true;
    }
  }
  if (added) {
    writeJson(file, config);
    log(`updated ${CONFIG}`);
  }
  const ignore = join(dir, '.prettierignore');
  const text = read('.prettierignore');
  if (text !== null && !/^\.codex\/?$/m.test(text)) write(ignore, `${text}${text && !text.endsWith('\n') ? '\n' : ''}.codex\n`);
}

export function checkCodexHooks(p, read, add) {
  let config;
  try {
    config = JSON.parse(read(CONFIG) ?? '{}');
  } catch {
    return add('api-keys', 'error', CONFIG, 'not valid JSON');
  }
  for (const hook of HOOKS.filter((h) => h.applies(p)))
    if (changedFiles(hook, read).length || missingEvents(hook, config).length)
      add(hook.rule, 'error', at(hook.script), 'the hook for Codex is missing or out of date; run `whiskers sync`');
}
