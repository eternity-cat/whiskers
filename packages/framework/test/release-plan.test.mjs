import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const SCRIPT = fileURLToPath(new URL('../../../.github/release-plan.sh', import.meta.url));

/** A repository with these notes, tags on an older commit (`tags`) or on the last one (`here`), and versions on npm. */
function plan({ notes = [], version = '1.2.0', tags = [], here = [], npm = [], status }) {
  const dir = mkdtempSync(join(tmpdir(), 'release-'));
  const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...args], { cwd: dir });
  git('init', '-q');
  git('commit', '-q', '--allow-empty', '-m', 'one');
  for (const tag of tags) git('update-ref', `refs/tags/${tag}`, 'HEAD');
  git('commit', '-q', '--allow-empty', '-m', 'two');
  for (const tag of here) git('update-ref', `refs/tags/${tag}`, 'HEAD');
  for (const folder of ['docs/releases', 'packages/detector', 'bin']) mkdirSync(join(dir, folder), { recursive: true });
  for (const note of notes) writeFileSync(join(dir, 'docs/releases', note), '');
  writeFileSync(join(dir, 'packages/detector/package.json'), JSON.stringify({ version }));
  // Instead of npm: answers 200 for the versions in `npm`, 404 for the others, or always `status`.
  const answers = npm.map((v) => `*/${v}) printf 200 ;;`).join('\n');
  writeFileSync(
    join(dir, 'bin/curl'),
    `#!/bin/sh\nfor url; do :; done\ncase "$url" in\n${status ? `*) printf ${status} ;;` : `${answers}\n*) printf 404 ;;`}\nesac\n`,
    { mode: 0o755 },
  );
  const output = join(dir, 'output');
  writeFileSync(output, '');
  const run = spawnSync('bash', [SCRIPT], {
    cwd: dir,
    encoding: 'utf8',
    env: { ...process.env, PATH: `${join(dir, 'bin')}:${process.env.PATH}`, GITHUB_OUTPUT: output, GITHUB_STEP_SUMMARY: join(dir, 'summary') },
  });
  const result = { ok: run.status === 0, version: readFileSync(output, 'utf8').match(/^version=(.*)$/m)?.[1], text: run.stdout + run.stderr };
  rmSync(dir, { recursive: true, force: true });
  return result;
}

const nothing = (options) => {
  const result = plan(options);
  assert.ok(result.ok, result.text);
  assert.equal(result.version, '');
};
const releases = (version, options) => {
  const result = plan(options);
  assert.ok(result.ok, result.text);
  assert.equal(result.version, version);
};
const stops = (reason, options) => {
  const result = plan(options);
  assert.equal(result.ok, false, result.text);
  assert.equal(result.version, undefined);
  assert.match(result.text, reason);
};

test('a new note is a release', () => {
  releases('1.2.0', { notes: ['v1.2.0.md'], tags: ['v1.1.0'], npm: ['1.1.0'] });
  releases('1.10.0', { notes: ['v1.9.0.md', 'v1.10.0.md'], version: '1.10.0', tags: ['v1.9.0'], npm: ['1.9.0'] });
});

test('no new note is not a release', () => {
  nothing({});
  nothing({ notes: ['next.md'], tags: ['v1.1.0'] });
  nothing({ notes: ['v1.2.0.md'], tags: ['v1.2.0'], npm: ['1.2.0'] });
  nothing({ notes: ['v1.2.0.md'], here: ['v1.2.0'], npm: ['1.2.0'] });
});

test('a release that stopped after the tag is finished on the same commit only', () => {
  releases('1.2.0', { notes: ['v1.2.0.md'], here: ['v1.2.0'] });
  nothing({ notes: ['v1.2.0.md'], tags: ['v1.2.0'] });
});

test('a wrong release stops', () => {
  stops(/already on npm/, { notes: ['v1.2.0.md'], npm: ['1.2.0'] });
  stops(/the package is 1\.2\.0/, { notes: ['v1.3.0.md'] });
  stops(/older than 1\.10\.0/, { notes: ['v1.2.0.md'], tags: ['v1.10.0'] });
  stops(/more than one/, { notes: ['v1.2.0.md', 'v1.3.0.md'] });
  stops(/must be vX\.Y\.Z\.md/, { notes: ['v1.2.md'] });
  stops(/must be vX\.Y\.Z\.md/, { notes: ['v1.2.0-beta.md'] });
});

test('npm that does not answer stops the release', () => {
  stops(/npm answered 503/, { notes: ['v1.2.0.md'], status: 503 });
});
