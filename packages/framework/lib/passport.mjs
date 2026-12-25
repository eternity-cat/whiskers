import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { REQUIRED, STACK, loadRules } from './rules.mjs';

export const PASSPORT = 'project.json';
export const PLATFORMS = ['web', 'app', 'admin', 'api', 'mcp', 'ios', 'android', 'macos', 'windows', 'cli'];
export const UI_PLATFORMS = ['web', 'app', 'admin', 'ios', 'android', 'macos', 'windows'];

/** Nearest folder with a whiskers passport, from `from` up. Other tools also use the name project.json, so look inside. */
export function findProject(from) {
  for (let dir = resolve(from); ; dir = dirname(dir)) {
    const file = join(dir, PASSPORT);
    if (existsSync(file)) {
      try {
        if ('whiskers' in JSON.parse(readFileSync(file, 'utf8'))) return dir;
      } catch {
        return dir; // broken JSON: let the caller report it
      }
    }
    if (existsSync(join(dir, '.git')) || dirname(dir) === dir) return null;
  }
}

export function readPassport(dir) {
  return JSON.parse(readFileSync(join(dir, PASSPORT), 'utf8'));
}

export function validatePassport(p) {
  const errors = [];
  const text = (key) => typeof p[key] === 'string' && p[key].trim() !== '';
  for (const key of ['whiskers', 'name', 'summary', 'check']) if (!text(key)) errors.push(`"${key}" must be a non-empty string`);
  if (!Array.isArray(p.platforms)) errors.push('"platforms" must be a list');
  else for (const x of p.platforms) if (!PLATFORMS.includes(x)) errors.push(`unknown platform "${x}" (known: ${PLATFORMS.join(', ')})`);
  if (p.adopted !== undefined && typeof p.adopted !== 'boolean') errors.push('"adopted" must be true or false');
  if (p.stack !== undefined && !Array.isArray(p.stack)) errors.push('"stack" must be a list');
  if (p.domain !== undefined && !/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(p.domain)) errors.push('"domain" must be a bare domain, for example "project.com"');
  // Goes to ssh as an argument, so nothing that could be read as an option.
  if (p.buildHost !== undefined && !/^\w[\w.-]*(@\w[\w.-]*)?$/.test(p.buildHost)) errors.push('"buildHost" must be like "user@computer"');
  if (p.sentryOrg !== undefined && !/^[a-z0-9][a-z0-9-]*$/.test(p.sentryOrg)) errors.push('"sentryOrg" must be the short name of the organization in Sentry');
  // 14 characters and "-service-account" make 30, the longest id Google allows
  if (
    p.serviceAccounts !== undefined &&
    !(Array.isArray(p.serviceAccounts) && p.serviceAccounts.every((x) => /^(?=.{1,14}$)[A-Z][A-Za-z0-9]*( [A-Za-z0-9]+)*$/.test(x)))
  )
    errors.push('"serviceAccounts" must be a list of names like "Image Resizer", up to 14 characters each');
  const commands = (x) => [x].flat().length > 0 && [x].flat().every((c) => typeof c === 'string' && c.trim() !== '');
  if (
    p.builds !== undefined &&
    !(
      p.builds &&
      typeof p.builds === 'object' &&
      !Array.isArray(p.builds) &&
      Object.entries(p.builds).every(([k, v]) => ['windows', 'android'].includes(k) && commands(v))
    )
  )
    errors.push('"builds" must be like {"android": "command"} or {"windows": ["command", "command"]}');
  if (p.exceptions !== undefined && !Array.isArray(p.exceptions)) errors.push('"exceptions" must be a list');
  const ids = loadRules().map((r) => r.id);
  for (const e of Array.isArray(p.exceptions) ? p.exceptions : []) {
    if (!ids.includes(e?.rule)) errors.push(`exception for an unknown rule "${e?.rule}"`);
    if (REQUIRED.includes(e?.rule)) errors.push(`rule "${e.rule}" is required in every project and cannot be an exception`);
    if (typeof e?.reason !== 'string' || e.reason.trim() === '') errors.push(`exception "${e?.rule}" has no reason`);
  }
  return errors;
}

/** The common stack for the project's platforms, then what project.json adds. With an exception for "stack", only project.json counts. */
export function stackOf(p) {
  const own = p.stack ?? [];
  if (hasException(p, 'stack')) return own;
  return [STACK.common, ...p.platforms.flatMap((x) => (STACK.platforms[x] ? [`${x}: ${STACK.platforms[x]}`] : [])), ...own];
}

/** Platforms that people or clients open by an address. `web` is the public site, `app` the web app behind the sign-in. */
export const HOSTED = ['web', 'app', 'admin', 'api', 'mcp'];

/** [['site', 'project.com'], ['api', 'api.project.com'], ...] */
export function addressesOf(p) {
  if (!p.domain || hasException(p, 'domains')) return [];
  const names = { web: ['site', p.domain], app: ['web app', `app.${p.domain}`] };
  return HOSTED.filter((x) => p.platforms.includes(x)).map((x) => names[x] ?? [x, `${x}.${p.domain}`]);
}

export const hasException = (p, rule) => (p.exceptions ?? []).some((e) => e.rule === rule && e.reason?.trim());
