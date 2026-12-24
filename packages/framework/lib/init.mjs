import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { readJsonFile, writeJson } from './files.mjs';
import { PASSPORT, validatePassport } from './passport.mjs';
import { ROOT, VERSION } from './rules.mjs';
import { addMissing, sync } from './sync.mjs';

export const PRESETS = readdirSync(join(ROOT, 'presets'), { withFileTypes: true })
  .filter((e) => e.isDirectory() && existsSync(join(ROOT, 'presets', e.name, 'preset.json')))
  .map((e) => e.name);

const list = (value) =>
  value
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);

export function init(dir, options, log = () => {}) {
  if (existsSync(join(dir, PASSPORT))) throw new Error('project.json already exists; use `whiskers sync`');
  const presetName = options.preset ?? 'none';
  if (presetName !== 'none' && !PRESETS.includes(presetName)) throw new Error(`unknown preset "${presetName}" (known: none, ${PRESETS.join(', ')})`);
  const preset = presetName === 'none' ? {} : readJsonFile(join(ROOT, 'presets', presetName, 'preset.json'));
  const platforms = options.platforms !== undefined ? list(options.platforms) : (preset.platforms ?? []);
  const p = {
    whiskers: VERSION,
    name: options.name ?? '',
    summary: options.summary ?? '',
    platforms,
    stack: options.stack ? list(options.stack) : [],
    check: options.check ?? 'pnpm check',
    ...(options.domain ? { domain: options.domain } : {}),
    ...(options.figma ? { figma: options.figma } : {}),
    ...(options['build-host'] ? { buildHost: options['build-host'] } : {}),
    ...(options['sentry-org'] ? { sentryOrg: options['sentry-org'] } : {}),
    exceptions: [],
  };
  const invalid = validatePassport(p);
  if (invalid.length) throw new Error(invalid.join('; '));
  if (!/^[a-z0-9][a-z0-9-]*$/.test(p.name) && presetName !== 'none')
    throw new Error('"name" must be lowercase letters, digits and dashes: it becomes the package name');
  writeJson(join(dir, PASSPORT), p);
  log('added project.json');

  if (presetName !== 'none') {
    addMissing(join(ROOT, 'presets', presetName, 'files'), dir, p, log);
    mergeScripts(dir, preset.scripts ?? {}, log);
    const workflows = platforms.map((x) => preset.workflows?.[x]).filter(Boolean);
    addMissing(
      join(ROOT, 'presets/workflows'),
      join(dir, '.github/workflows'),
      { ...p, app: presetName === 'site' ? '.' : 'apps/web' },
      (m) => log(m.replace('added ', 'added .github/workflows/')),
      (f) => workflows.includes(f),
    );
  }
  sync(dir, log);
}

/** A generator such as create-next-app may have made package.json already: add only what is missing. */
function mergeScripts(dir, scripts, log) {
  const file = join(dir, 'package.json');
  if (!existsSync(file)) return;
  const pkg = readJsonFile(file);
  const missing = Object.entries(scripts).filter(([k]) => !pkg.scripts?.[k]);
  if (!missing.length) return;
  pkg.scripts = { ...pkg.scripts, ...Object.fromEntries(missing) };
  writeJson(file, pkg);
  log(`added scripts to package.json: ${missing.map(([k]) => k).join(', ')}`);
}
