import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readJsonFile, write, writeJson } from './files.mjs';
import { ROOT } from './rules.mjs';

/** What needs something in Google Cloud or a release from GitHub. */
export const SETUP_PLATFORMS = ['web', 'admin', 'api', 'mcp', 'ios', 'android', 'macos', 'windows'];
const CONFIG = '.codex/hooks.json';
const SCRIPT = '.codex/hooks/cloud-setup.mjs';
const command = `node "$(git rev-parse --show-toplevel)/${SCRIPT}"`;
const wanted = { PostToolUse: { matcher: 'Bash|mcp__.*(navigate|browser_batch|preview_start)' }, Stop: {} };
const script = () => readFileSync(join(ROOT, 'templates/agent-hooks/cloud-setup.mjs'), 'utf8');
const has = (config, event) => (config.hooks?.[event] ?? []).some((g) => g.hooks?.some((h) => h.command === command));

/** Claude Code gets this hook from the plugin. Codex has no plugin, so its copy is in the project. */
export function installCodexHooks(dir, log) {
  if (!existsSync(join(dir, SCRIPT)) || readFileSync(join(dir, SCRIPT), 'utf8') !== script()) {
    write(join(dir, SCRIPT), script());
    log(`updated ${SCRIPT}: in Codex, review and trust it once with /hooks`);
  }
  const file = join(dir, CONFIG);
  const config = existsSync(file) ? readJsonFile(file) : {};
  const missing = Object.keys(wanted).filter((e) => !has(config, e));
  if (missing.length) {
    config.hooks ??= {};
    for (const e of missing) config.hooks[e] = [...(config.hooks[e] ?? []), { ...wanted[e], hooks: [{ type: 'command', command, timeout: 90 }] }];
    writeJson(file, config);
    log(`updated ${CONFIG}`);
  }
  const ignore = join(dir, '.prettierignore');
  const text = existsSync(ignore) ? readFileSync(ignore, 'utf8') : null;
  if (text !== null && !/^\.codex\/?$/m.test(text)) write(ignore, `${text}${text && !text.endsWith('\n') ? '\n' : ''}.codex\n`);
}

export function checkCodexHooks(read, add) {
  let config = {};
  try {
    config = JSON.parse(read(CONFIG) ?? '{}');
  } catch {
    return add('api-keys', 'error', CONFIG, 'not valid JSON');
  }
  if (read(SCRIPT) !== script() || Object.keys(wanted).some((e) => !has(config, e)))
    add('api-keys', 'error', SCRIPT, 'the setup check for Codex is missing or out of date; run `whiskers sync`');
}
