import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { packageFiles, readJsonFile, writeJson } from './files.mjs';
import { PASSPORT, PLATFORMS, findProject, readPassport } from './passport.mjs';
import { VERSION } from './rules.mjs';

/** The value of "whiskers" in project.json for a project that wants only the design skills. */
export const DESIGN_ONLY = 'design';

const git = (dir, ...args) => {
  try {
    return execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
};
const json = (file) => {
  try {
    return readJsonFile(file);
  } catch {
    return null;
  }
};

/** Negative if version `a` is older than `b`. */
export function compareVersions(a, b) {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number));
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
}

/** A linked worktree belongs to one task, so files can be changed there without getting in the way of other sessions. */
export const isWorktree = (dir) => resolve(dir, git(dir, 'rev-parse', '--git-dir') ?? '') !== resolve(dir, git(dir, 'rev-parse', '--git-common-dir') ?? '');

/**
 * What Whiskers has to do in the project of this folder:
 * null: nothing, the project did not turn the plugin on or wants only the design part;
 * 'connect': the plugin is on, but the project has no rules yet; 'update': its rules are older than the plugin; 'current'.
 */
export function projectState(from) {
  const known = findProject(from);
  if (known) {
    const version = json(join(known, PASSPORT))?.whiskers;
    if (version === DESIGN_ONLY) return null;
    const older = /^\d+\.\d+\.\d+$/.test(version) && compareVersions(version, VERSION) < 0;
    return { dir: known, state: older ? 'update' : 'current' };
  }
  const dir = git(from, 'rev-parse', '--show-toplevel');
  // A project.json without "whiskers" belongs to another tool.
  if (!dir || existsSync(join(dir, PASSPORT))) return null;
  const on = ['.claude/settings.json', '.claude/settings.local.json'].some((f) => json(join(dir, f))?.enabledPlugins?.['whiskers@whiskers'] === true);
  return on ? { dir, state: 'connect' } : null;
}

/** Writes project.json from what the files show. `adopted: false` means that nobody has compared the project with the rules yet. */
export function connect(dir, log = () => {}) {
  const p = { whiskers: VERSION, adopted: false, ...guess(dir), stack: [], exceptions: [] };
  writeJson(join(dir, PASSPORT), p);
  log('added project.json: name, summary, platforms and check are a guess, correct them');
}

const FOLDERS = { site: 'web', website: 'web', app: 'web', landing: 'web', server: 'api', backend: 'api', apple: 'ios' };

export function guess(dir) {
  const pkg = json(join(dir, 'package.json'));
  const common = git(dir, 'rev-parse', '--git-common-dir');
  const folder = basename(common ? dirname(resolve(dir, common)) : dir); // in a worktree the folder is named after the task
  const name = pkg?.name?.replace(/^@[^/]+\//, '') || folder;

  const readme = existsSync(join(dir, 'README.md')) ? readFileSync(join(dir, 'README.md'), 'utf8') : '';
  const paragraph = readme.split(/\n\s*\n/).find((x) => /^[\p{L}\p{N}*_]/u.test(x.trim()));
  const summary = pkg?.description || paragraph?.trim().replace(/\s+/g, ' ').slice(0, 300) || name;

  const found = new Set();
  const apps = existsSync(join(dir, 'apps')) ? readdirSync(join(dir, 'apps'), { withFileTypes: true }).filter((e) => e.isDirectory()) : [];
  for (const { name: app } of apps) found.add(PLATFORMS.includes(app) ? app : FOLDERS[app]);
  for (const f of packageFiles(dir)) {
    const deps = json(join(dir, f))?.dependencies ?? {};
    if (['next', 'astro', 'react-dom', 'vue', 'svelte'].some((d) => d in deps)) found.add('web');
    if ('@nestjs/core' in deps) found.add('api');
  }
  if (['apps/api', 'api', 'server', 'backend'].some((x) => existsSync(join(dir, x, 'go.mod')))) found.add('api');
  const platforms = PLATFORMS.filter((x) => found.has(x));

  const runner = existsSync(join(dir, 'pnpm-lock.yaml')) ? 'pnpm' : existsSync(join(dir, 'yarn.lock')) ? 'yarn' : 'npm run';
  const script = ['check', 'test', 'build'].find((x) => pkg?.scripts?.[x]);
  return { name, summary, platforms, check: script ? `${runner} ${script}` : 'see README.md' };
}

export const isAdopted = (dir) => readPassport(dir).adopted !== false;
