import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { REPO } from './rules.mjs';

/** package.json of the root and of every workspace folder one or two levels down. */
export function packageFiles(dir) {
  const found = [];
  const look = (at, depth) => {
    if (existsSync(join(at, 'package.json'))) found.push(relative(dir, join(at, 'package.json')));
    if (depth === 0) return;
    for (const e of readdirSync(at, { withFileTypes: true }))
      if (e.isDirectory() && !e.name.startsWith('.') && e.name !== 'node_modules') look(join(at, e.name), depth - 1);
  };
  look(dir, 2);
  return found;
}

export function listFiles(dir, at = dir) {
  return readdirSync(at).flatMap((name) => {
    const path = join(at, name);
    return statSync(path).isDirectory() ? listFiles(dir, path) : [relative(dir, path)];
  });
}

export function write(file, text) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}

export const writeJson = (file, value) => write(file, `${JSON.stringify(value, null, 2)}\n`);
export const readJsonFile = (file) => JSON.parse(readFileSync(file, 'utf8'));

/**
 * True if the copy of a skill in the project is missing or older than the one in Whiskers.
 * Spaces and table lines do not count: the project may format its files in its own way.
 */
export function skillChanged(dir, skill) {
  const source = join(REPO, 'skills', skill);
  const text = (file) => (existsSync(file) ? readFileSync(file, 'utf8').replace(/[\s|-]+/g, '') : null);
  return listFiles(source).some((f) => text(join(source, f)) !== text(join(dir, '.agents/skills', skill, f)));
}
