import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { readJsonFile, write, writeJson } from './files.mjs';
import { ROOT } from './rules.mjs';

export const HOOKS = '.githooks';
export const WORKTREES = '.claude/worktrees';
const HOOK = `${HOOKS}/pre-push`;
const PREPARE = `git config core.hooksPath ${HOOKS} || true`; // no git in a Docker build: the install must not fail
const template = (file) => readFileSync(join(ROOT, 'templates/githooks', file.slice(HOOKS.length + 1)), 'utf8');

/** Output of git, or null if it failed. */
function git(dir, ...args) {
  try {
    return execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}
const isRepo = (dir) => git(dir, 'rev-parse', '--git-dir') !== null;
const ignored = (dir) => git(dir, 'check-ignore', `${WORKTREES}/x`) !== null;
const textOf = (dir, file) => (existsSync(join(dir, file)) ? readFileSync(join(dir, file), 'utf8') : null);

/** Hooks that someone put into .git/hooks by hand. */
function ownHooks(dir) {
  const at = join(resolve(dir, git(dir, 'rev-parse', '--git-common-dir')), 'hooks');
  return existsSync(at) ? readdirSync(at).filter((f) => !f.endsWith('.sample') && !f.startsWith('.')) : [];
}

/** The project keeps its hooks in another place, for example for Git LFS or husky, and its own pre-push calls ours. */
function callsOurs(dir, path) {
  const folders = path
    ? [resolve(dir, path), dirname(resolve(dir, path))] // husky: the setting is .husky/_, the files of the project are in .husky
    : [join(resolve(dir, git(dir, 'rev-parse', '--git-common-dir')), 'hooks')];
  return folders.some((at) => {
    const file = join(at, 'pre-push');
    if (!existsSync(file)) return false;
    return readFileSync(file, 'utf8')
      .split('\n')
      .some((line) => !line.trim().startsWith('#') && line.includes(HOOK));
  });
}

/** A git hook, not an agent hook: it works the same in Claude Code, Codex, other agents and a plain terminal. */
export function protectMain(dir, log) {
  const own = textOf(dir, HOOK);
  if (own !== null && !own.includes('From Whiskers:')) return log(`${HOOK} is the project's own file: add the check from Whiskers to it (not changed)`);
  if (own !== template(HOOK)) {
    write(join(dir, HOOK), template(HOOK));
    log(`updated ${HOOK}: no force-push to main, no release without its note`);
  }
  chmodSync(join(dir, HOOK), 0o755);
  if (!isRepo(dir)) return;
  const path = git(dir, 'config', 'core.hooksPath');
  if (path !== HOOKS && callsOurs(dir, path)) return;
  if (path && path !== HOOKS) return log(`git hooks of this project are in ${path}: call ${HOOK} from its pre-push (not changed)`);
  const old = path ? [] : ownHooks(dir);
  if (old.length)
    return log(
      `.git/hooks has its own ${old.join(', ')}: git would stop running them, so ${HOOK} is not turned on: call it from .git/hooks/pre-push (not changed)`,
    );
  if (!path) git(dir, 'config', 'core.hooksPath', HOOKS);
  const file = join(dir, 'package.json');
  if (!existsSync(file)) return;
  const pkg = readJsonFile(file);
  if (pkg.scripts?.prepare) return;
  pkg.scripts = { ...pkg.scripts, prepare: PREPARE };
  writeJson(file, pkg);
  log('added "prepare" to package.json: a new clone gets the git hook with the install');
}

const READY = '.github/release-ready.sh';
const readyTemplate = () => readFileSync(join(ROOT, 'templates/github/release-ready.sh'), 'utf8');

/** The check that every release workflow starts with. */
export function addReleaseReady(dir, log) {
  if (!existsSync(join(dir, '.github/workflows')) || textOf(dir, READY) === readyTemplate()) return;
  write(join(dir, READY), readyTemplate());
  chmodSync(join(dir, READY), 0o755);
  log(`updated ${READY}`);
}

/** `used`: some workflow runs it. */
export function checkReleaseReady(dir, used, add) {
  if (used && textOf(dir, READY) !== readyTemplate()) add('release-by-tag', 'error', READY, 'missing, out of date or edited by hand; run `whiskers sync`');
}

export function ignoreWorktrees(dir, log) {
  if (!isRepo(dir) || ignored(dir)) return;
  const file = join(dir, '.gitignore');
  const text = existsSync(file) ? readFileSync(file, 'utf8') : '';
  write(file, `${text}${text && !text.endsWith('\n') ? '\n' : ''}${text ? '\n' : ''}# Agents' worktrees\n${WORKTREES}/\n`);
  log(`added ${WORKTREES}/ to .gitignore`);
}

export function checkGit(dir, add) {
  if (!isRepo(dir)) return;
  const text = textOf(dir, HOOK);
  const path = git(dir, 'config', 'core.hooksPath');
  if (text === null) add('push-main', 'error', HOOK, 'missing; run `whiskers sync`');
  else if (text.includes('From Whiskers:') && text !== template(HOOK)) add('push-main', 'error', HOOK, 'out of date or edited by hand; run `whiskers sync`');
  const called = path === HOOKS || callsOurs(dir, path);
  if (!called && !path) add('push-main', 'error', HOOK, 'git does not run it in this clone; run `whiskers sync`');
  else if (!called) add('push-main', 'warning', HOOK, `git hooks of this project are in ${path}; call it from the pre-push there`);

  if (!ignored(dir)) add('worktree', 'error', '.gitignore', `${WORKTREES}/ is not ignored; run \`whiskers sync\``);
  const [main, ...others] = (git(dir, 'worktree', 'list', '--porcelain') ?? '')
    .split('\n')
    .filter((l) => l.startsWith('worktree '))
    .map((l) => l.slice(9));
  for (const w of others) if (!w.startsWith(main + sep)) add('worktree', 'warning', w, `outside the project folder; worktrees go to ${WORKTREES}/`);
}
