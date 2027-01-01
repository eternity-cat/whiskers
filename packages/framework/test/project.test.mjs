import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { checkProject } from '../lib/check.mjs';
import { init } from '../lib/init.mjs';
import { validatePassport } from '../lib/passport.mjs';
import { filesToSend, stepsOf } from '../lib/build.mjs';
import { APPLE, DETECTOR, DOCS, loadRules } from '../lib/rules.mjs';
import { blockedCrawlers, checkSite } from '../lib/seo.mjs';
import { addSite, sync } from '../lib/sync.mjs';
import { accountProblems, githubProblems, problems } from '../templates/agent-hooks/cloud-setup.mjs';
import { jobKey, jobs, testCommands, triggers } from '../lib/workflow.mjs';

const BIN = fileURLToPath(new URL('../../../bin/whiskers', import.meta.url));

function put(dir, file, text) {
  mkdirSync(dirname(join(dir, file)), { recursive: true });
  writeFileSync(join(dir, file), typeof text === 'string' ? text : JSON.stringify(text));
}
const get = (dir, file) => readFileSync(join(dir, file), 'utf8');
const folder = () => {
  const dir = mkdtempSync(join(tmpdir(), 'pb-'));
  execFileSync('git', ['init', '-q'], { cwd: dir });
  return dir;
};
const web = { dependencies: { next: '16', '@tanstack/react-query': '5' }, devDependencies: { typescript: '6' }, scripts: { check: 'x' } };
function project(options = {}, pkg = web) {
  const dir = folder();
  put(dir, 'package.json', pkg);
  put(dir, 'apphosting.yaml', 'runConfig:\n');
  init(dir, { name: 'demo', summary: 'A demo.', platforms: 'web', ...options });
  return dir;
}
const errors = (dir, rule) => checkProject(dir).filter((f) => f.level === 'error' && (!rule || f.rule === rule));
const edit = (dir, change) => {
  const p = JSON.parse(get(dir, 'project.json'));
  change(p);
  put(dir, 'project.json', p);
};

test('a connected project has no errors', () => assert.deepEqual(errors(project()), []));

test('the product preset has no errors once the apps exist', () => {
  const dir = folder();
  init(dir, { name: 'demo', summary: 'A demo.', preset: 'product' });
  put(dir, 'apps/web/package.json', web);
  put(dir, 'apps/web/apphosting.yaml', 'runConfig:\n');
  put(dir, 'apps/api/package.json', { dependencies: { '@nestjs/core': '12' }, devDependencies: { vite: '8' } });
  put(dir, 'apps/api/go.mod', 'module demo/api\n');
  sync(dir);
  assert.deepEqual(errors(dir), []);
  assert.match(get(dir, 'apps/web/package.json'), /@eternity-cat\/whiskers@/);
  assert.doesNotMatch(get(dir, 'apps/api/package.json'), /design:check/);
  assert.match(get(dir, '.github/workflows/deploy-api.yml'), /SERVICE: demo-api/);
  assert.match(get(dir, '.gitignore'), /\*\.p8/);
});

test('init and sync keep existing files', () => {
  const dir = folder();
  put(dir, 'AGENTS.md', '# Mine\n\nOwn rule.\n');
  put(dir, 'CLAUDE.md', 'Own text\n');
  put(dir, 'docs/handoff.md', 'mine');
  put(dir, '.claude/settings.json', { hooks: { Stop: [] }, enabledPlugins: { 'other@x': true } });
  init(dir, { name: 'demo', summary: 'A demo.', platforms: 'cli' });
  assert.match(get(dir, 'AGENTS.md'), /^# Mine\n\nOwn rule\.\n\n<!-- BEGIN:whiskers/);
  assert.equal(get(dir, 'CLAUDE.md'), 'Own text\n');
  assert.equal(get(dir, 'docs/handoff.md'), 'mine');
  const settings = JSON.parse(get(dir, '.claude/settings.json'));
  assert.deepEqual(settings.hooks, { Stop: [] });
  assert.equal(settings.enabledPlugins['other@x'], true);
  assert.equal(settings.enabledPlugins['whiskers@whiskers'], true);
  assert.deepEqual(
    errors(dir, 'agents-file').map((f) => f.file),
    ['CLAUDE.md'],
  );
});

test('sync is stable and repairs an edited block without touching the text around it', () => {
  const dir = project();
  const agents = get(dir, 'AGENTS.md');
  sync(dir);
  assert.equal(get(dir, 'AGENTS.md'), agents);
  put(dir, 'AGENTS.md', `${agents.replace('No pull requests', 'Pull requests')}\n## Own\n`);
  assert.equal(errors(dir, 'agents-file').length, 1);
  sync(dir);
  assert.equal(get(dir, 'AGENTS.md'), `${agents}\n## Own\n`);
});

test('an exception removes the rule, shows the reason and silences the check', () => {
  const dir = project();
  put(dir, '.github/workflows/deploy.yml', 'on:\n  push:\n    branches: [main]\n');
  assert.equal(errors(dir, 'release-by-tag').length, 1);
  edit(dir, (p) => p.exceptions.push({ rule: 'release-by-tag', reason: 'Needs a dev branch.' }));
  sync(dir);
  assert.deepEqual(errors(dir), []);
  assert.match(get(dir, 'AGENTS.md'), /does not apply\. Needs a dev branch\./);
  assert.doesNotMatch(get(dir, 'AGENTS.md'), /tag the next version/);
});

test('Firebase App Distribution is an error', () => {
  const dir = project();
  put(
    dir,
    '.github/workflows/android.yml',
    "on:\n  push:\n    tags: ['v[0-9]+.[0-9]+.[0-9]+']\njobs:\n  a:\n    steps:\n      - run: npx firebase-tools appdistribution:distribute a.apk\n",
  );
  assert.equal(errors(dir, 'release-by-tag').length, 1);
});

test('exceptions need a reason, and some rules cannot be one', () => {
  const p = (e) => validatePassport({ whiskers: '1', name: 'a', summary: 'b', check: 'c', platforms: [], exceptions: [e] });
  assert.equal(p({ rule: 'docs', reason: 'ok' }).length, 0);
  assert.match(p({ rule: 'docs', reason: ' ' })[0], /no reason/);
  assert.match(p({ rule: 'design', reason: 'no UI' })[0], /required in every project/);
  assert.match(p({ rule: 'nope', reason: 'x' })[0], /unknown rule/);
});

test('the plugin and the taste file are required, also without an interface', () => {
  const dir = project({ platforms: 'cli' }, { scripts: { check: 'x' } });
  assert.deepEqual(errors(dir), []);
  put(dir, '.claude/settings.json', {});
  execFileSync('rm', ['-r', join(dir, 'design'), join(dir, '.agents/skills/copy')]);
  assert.equal(errors(dir, 'design').length, 3);
  assert.equal(errors(dir, 'agents-file').length, 1);
});

test('docs: missing files, unknown places and unlisted features', () => {
  const dir = project();
  execFileSync('rm', [join(dir, 'docs/release.md')]);
  put(dir, 'docs/seo.md', 'x');
  put(dir, 'docs/dev/a.md', 'x');
  put(dir, 'docs/dev/b.md', 'x');
  put(dir, 'docs/guides/analytics.md', 'x');
  put(dir, 'docs/features/sign-in.md', 'x');
  assert.deepEqual(
    errors(dir, 'docs')
      .map((f) => f.file)
      .sort(),
    ['docs/dev/', 'docs/features/sign-in.md', 'docs/release.md', 'docs/seo.md'],
  );
});

test('docs templates match the standard', () => {
  for (const f of Object.keys(DOCS.files)) assert.ok(get(new URL('../templates/docs', import.meta.url).pathname, f));
  const rule = loadRules().find((r) => r.id === 'docs').body;
  for (const name of [...Object.keys(DOCS.files), ...Object.keys(DOCS.folders)]) assert.ok(rule.includes(name), `${name} is not in the rule`);
});

test('stack: other frameworks and hosting are errors', () => {
  const dir = project({}, { ...web, dependencies: { ...web.dependencies, expo: '57', swr: '2' } });
  put(dir, 'vercel.json', '{}');
  assert.equal(errors(dir, 'stack').length, 3);
  const api = project({ platforms: 'api' }, { dependencies: { fastify: '5' }, scripts: { check: 'x' } });
  assert.match(errors(api, 'stack')[0].message, /no go\.mod/);
});

test('stack: the backend is in Go, a live one in TypeScript is a warning', () => {
  const dir = project({ platforms: 'api,mcp' }, { scripts: { check: 'x' } });
  const found = () => checkProject(dir).filter((f) => f.rule === 'stack');
  put(dir, 'clients/cli/go.mod', 'module demo/cli\n');
  assert.match(errors(dir, 'stack')[0].message, /no go\.mod/); // the command line tool is not the API
  put(dir, 'apps/api/go.mod', 'module demo/api\n\nrequire (\n\tcloud.google.com/go/firestore v1.30.0\n\tgithub.com/jackc/pgx/v5 v5.12.0 // indirect\n)\n');
  assert.deepEqual(found(), []);
  put(dir, 'apps/api/go.mod', 'module demo/api\n\nrequire github.com/jackc/pgx/v5 v5.12.0\n');
  assert.match(errors(dir, 'stack')[0].message, /pgx: the database is Firestore/);
  put(dir, 'apps/api/go.mod', 'module demo/api\n\nrequire github.com/sendgrid/sendgrid-go v3.16.1+incompatible\n');
  assert.match(errors(dir, 'emails')[0].message, /Resend/);

  const old = project({ platforms: 'api,mcp' }, { dependencies: { '@nestjs/core': '12' }, scripts: { check: 'x' } });
  put(old, 'apps/mcp/package.json', { dependencies: { '@modelcontextprotocol/sdk': '1' } });
  assert.deepEqual(errors(old, 'stack'), []);
  assert.equal(checkProject(old).filter((f) => f.rule === 'stack' && /new services are in Go/.test(f.message)).length, 2);
});

test('sentry: a Go service has it in go.mod', () => {
  const dir = project({ platforms: 'api,mcp', 'sentry-org': 'my-org' }, { scripts: { check: 'x' } });
  const blind = () => checkProject(dir).some((f) => f.rule === 'sentry' && /no Sentry: api, mcp/.test(f.message));
  put(dir, 'apps/api/go.mod', 'module demo/api\n');
  assert.ok(blind());
  put(dir, 'apps/api/go.mod', 'module demo/api\n\nrequire github.com/getsentry/sentry-go v0.50.1\n');
  assert.ok(!blind());
});

test('stack: an API inside Next.js is an error', () => {
  const dir = project();
  put(dir, 'apps/web/src/app/feed.xml/route.ts', 'x');
  assert.deepEqual(errors(dir, 'stack'), []);
  put(dir, 'apps/web/src/app/api/v1/items/route.ts', 'x');
  put(dir, 'apps/web/src/app/api/health/route.ts', 'x');
  assert.match(errors(dir, 'stack')[0].message, /2 route files/);
});

test('domains: addresses in the rules, and a path instead of a subdomain is an error', () => {
  const dir = project({ platforms: 'web,app,api,mcp,admin', domain: 'demo.com' }, { ...web, dependencies: { ...web.dependencies, '@nestjs/core': '12' } });
  assert.match(get(dir, 'AGENTS.md'), /site `demo\.com`, web app `app\.demo\.com`, admin `admin\.demo\.com`, api `api\.demo\.com`, mcp `mcp\.demo\.com`/);
  put(dir, 'apps/ios/Good.swift', 'let a = "https://api.demo.com/v1"; let b = "https://demo.com/apiary"; let c = "https://notdemo.com/api"');
  assert.deepEqual(errors(dir), []);
  put(dir, 'apps/mcp/src/ok.ts', 'const url = "https://mcp.demo.com/"; const health = "https://mcp.demo.com/health"');
  assert.deepEqual(errors(dir), []);
  put(dir, 'apps/mcp/src/ok.ts', 'const url = "https://mcp.demo.com/mcp"');
  assert.match(errors(dir, 'domains')[0].message, /without a path/);
  put(dir, 'apps/mcp/src/ok.ts', '');
  put(dir, 'apps/ios/project.yml', 'API: https://app.demo.com/api/v1');
  put(dir, 'apps/web/src/mcp.ts', 'const url = "https://demo.com/mcp"');
  assert.deepEqual(
    errors(dir, 'domains').map((f) => f.message),
    ['uses app.demo.com/api; the address is api.demo.com', 'uses demo.com/mcp; the address is mcp.demo.com'],
  );
  assert.match(validatePassport({ whiskers: '1', name: 'a', summary: 'b', check: 'c', platforms: [], domain: 'https://demo.com' })[0], /bare domain/);
});

test('domains: the site and the web app are two apps', () => {
  const dir = project({ domain: 'demo.com' });
  assert.match(get(dir, 'AGENTS.md'), /^- Addresses: site `demo\.com`\.$/m, 'no web app in the project, no address for it');
  put(dir, 'apps/app/src/app/page.tsx', 'export default () => null;\n');
  put(dir, 'apps/web/src/app/docs/app/page.tsx', 'export default () => null;\n');
  put(dir, 'apps/web/src/app/apps/page.tsx', 'const a = "https://demo.com/apps"; const b = "https://app.demo.com/settings";\n');
  assert.deepEqual(errors(dir, 'domains'), []);
  put(dir, 'apps/web/src/app/(main)/dashboard/billing/page.tsx', 'export default () => null;\n');
  put(dir, 'apps/web/src/app/app/(shell)/page.tsx', 'export default () => null;\n');
  put(dir, 'apps/web/src/app/app/team/page.tsx', 'export default () => null;\n');
  put(dir, 'apps/api/src/mail.ts', 'const link = "https://demo.com/app/billing";\n');
  assert.deepEqual(
    errors(dir, 'domains')
      .map((f) => `${f.file} ${f.message.split(';')[0]}`)
      .sort(),
    [
      'apps/api/src/mail.ts uses demo.com/app',
      'apps/web/src/app/app/ the web app is inside another one',
      'apps/web/src/app/dashboard/ the web app is inside another one',
    ],
  );
});

const git = (dir, ...args) =>
  execFileSync('git', ['-c', 'user.name=a', '-c', 'user.email=a@b.c', ...args], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

test('the git hook refuses a force-push to main and nothing else', () => {
  const remote = folder();
  git(remote, 'config', 'core.bare', 'true');
  const dir = project({ platforms: 'api' }, { dependencies: { '@nestjs/core': '12' }, scripts: { check: 'x' } });
  git(dir, 'checkout', '-q', '-b', 'main');
  git(dir, 'add', '.');
  git(dir, 'commit', '-qm', 'one');
  git(dir, 'remote', 'add', 'origin', remote);
  git(dir, 'push', '-q', 'origin', 'HEAD:main');
  git(dir, 'commit', '-q', '--allow-empty', '-m', 'two');
  git(dir, 'push', '-q', 'origin', 'HEAD:main');
  git(dir, 'tag', '-a', 'some-tag', '-m', 'x');
  git(dir, 'push', '-q', 'origin', 'some-tag');
  git(dir, 'commit', '-q', '--amend', '--allow-empty', '-m', 'changed');
  for (const args of [
    ['--force', 'origin', 'HEAD:main'],
    ['origin', '+HEAD:main'],
    ['--force-with-lease', 'origin', 'main'],
  ])
    assert.throws(() => git(dir, 'push', ...args), /no force-push to main/);
  assert.throws(() => git(dir, 'push', 'origin', ':main'), /cannot be deleted/);
  git(dir, 'push', '-q', '--force', 'origin', 'HEAD:feature');
  git(dir, 'worktree', 'add', '-q', '.claude/worktrees/task', '-b', 'task');
  assert.throws(() => git(join(dir, '.claude/worktrees/task'), 'push', '--force', 'origin', 'HEAD:main'), /no force-push to main/);
});

test('the git hook refuses a release tag without its note', () => {
  const remote = folder();
  git(remote, 'config', 'core.bare', 'true');
  const dir = project({ platforms: 'api' }, { dependencies: { '@nestjs/core': '12' }, scripts: { check: 'x' } });
  git(dir, 'remote', 'add', 'origin', remote);
  const commit = () => (git(dir, 'add', '-A'), git(dir, 'commit', '-q', '--allow-empty', '-m', 'x'));
  const release = (tag) => (git(dir, 'tag', '-f', '-a', tag, '-m', tag), git(dir, 'push', '-q', 'origin', tag));
  put(dir, 'docs/releases/next.md', '## New\n\n- One.\n');
  commit();
  assert.throws(() => release('v0.1.0'), /v0\.1\.0 has no docs\/releases\/v0\.1\.0\.md/);
  put(dir, 'docs/releases/v0.1.0.md', '## New\n\n- One.\n');
  assert.throws(() => release('v0.1.0'), /has no docs/); // written, but not in the commit
  commit();
  assert.throws(() => release('v0.1.0'), /next\.md is still in v0\.1\.0/);
  rmSync(join(dir, 'docs/releases/next.md'));
  commit();
  release('v0.1.0');
  git(dir, 'push', '-q', 'origin', ':v0.1.0');
  const passport = JSON.parse(get(dir, 'project.json'));
  put(dir, 'project.json', { ...passport, exceptions: [{ rule: 'release-notes', reason: 'x' }] });
  commit();
  release('v0.2.0');
});

test('the git hook refuses a release tag that is not on main', () => {
  const remote = folder();
  git(remote, 'config', 'core.bare', 'true');
  const dir = project({ platforms: 'api' }, { dependencies: { '@nestjs/core': '12' }, scripts: { check: 'x' } });
  git(dir, 'remote', 'add', 'origin', remote);
  const commit = (version) => {
    put(dir, `docs/releases/${version}.md`, '## New\n\n- One.\n');
    git(dir, 'add', '-A');
    git(dir, 'commit', '-qm', version);
    git(dir, 'tag', '-a', version, '-m', version);
  };
  commit('v0.1.0');
  git(dir, 'push', '-q', 'origin', 'HEAD:main');
  git(dir, 'push', '-q', 'origin', 'v0.1.0');
  commit('v0.2.0');
  assert.throws(() => git(dir, 'push', 'origin', 'v0.2.0'), /v0\.2\.0 is not on main/);
  git(dir, 'push', '-q', 'origin', 'HEAD:main', 'v0.2.0'); // together
});

test('release-by-tag: a tag that is not ready is skipped, a broken one fails', () => {
  const dir = project({ preset: 'product', platforms: 'web,api', domain: 'demo.com' });
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'one');
  git(dir, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
  const run = (settings, ref = 'HEAD') => {
    const out = join(dir, 'out');
    writeFileSync(out, '');
    const env = { PATH: process.env.PATH, GITHUB_OUTPUT: out, GITHUB_STEP_SUMMARY: join(dir, 'summary'), GITHUB_REF_NAME: 'v0.1.0' };
    env.GITHUB_SHA = execFileSync('git', ['rev-parse', ref], { cwd: dir, encoding: 'utf8' }).trim();
    const r = spawnSync('bash', ['.github/release-ready.sh', 'ONE', 'TWO'], { cwd: dir, encoding: 'utf8', env: { ...env, ...settings } });
    return `${r.status} ${readFileSync(out, 'utf8').trim()} ${r.stdout}${r.stderr}`;
  };
  const all = { ONE: '1', TWO: '2' };
  assert.match(run({ ONE: '', TWO: '' }), /^0 ready=false ::warning::.*not set up yet/);
  assert.match(run({ ONE: '1' }), /^1 {2}::error::.*: TWO\n$/);
  assert.match(run(all), /^0 ready=false ::warning::.*docs\/releases\/v0\.1\.0\.md is missing/);
  edit(dir, (p) => p.exceptions.push({ rule: 'release-notes', reason: 'x' }));
  assert.equal(run(all), '0 ready=true ');
  edit(dir, (p) => p.exceptions.pop());
  put(dir, 'docs/releases/v0.1.0.md', '## New\n\n- One.\n');
  assert.equal(run(all), '0 ready=true ');
  git(dir, 'commit', '-q', '--allow-empty', '-m', 'two');
  assert.match(run(all), /^1 {2}::error::v0\.1\.0 is not on main/);

  for (const name of ['deploy-web.yml', 'deploy-api.yml']) {
    const [check, deploy, ...others] = jobs(get(dir, `.github/workflows/${name}`));
    assert.ok(check.text.includes('release-ready.sh') && !others.length, name);
    assert.deepEqual([jobKey(deploy, 'needs'), jobKey(deploy, 'if')], ['check', "needs.check.outputs.ready == 'true'"]);
  }
  const found = () =>
    checkProject(dir)
      .filter((f) => f.rule === 'release-by-tag')
      .map((f) => `${f.level} ${f.file}`);
  assert.deepEqual(found(), []);
  put(dir, '.github/release-ready.sh', 'exit 0\n');
  assert.deepEqual(found(), ['error .github/release-ready.sh']);
  sync(dir);
  put(
    dir,
    '.github/workflows/own.yml',
    'on:\n  push:\n    tags: ["v[0-9]+.[0-9]+.[0-9]+"]\npermissions:\n  contents: read\njobs:\n  a:\n    steps:\n      - run: x\n',
  );
  assert.deepEqual(found(), ['warning .github/workflows/own.yml']);
});

test('release-notes: the name, the header and the sections', () => {
  const dir = project({ platforms: 'api' });
  const found = (name, text) => {
    put(dir, `docs/releases/${name}`, text);
    const all = errors(dir).filter((f) => f.file === `docs/releases/${name}`);
    rmSync(join(dir, 'docs/releases', name));
    return all.map((f) => f.message).join('; ');
  };
  const note = (version) => `---\nversion: ${version}\ndate: 2026-12-20\ntitle: "One: two"\nplatforms: Web\n---\n\n## New\n\n- One.\n`;
  assert.equal(found('v1.2.0.md', note('v1.2.0')), '');
  assert.equal(found('next.md', '## Fixed\n\n- One.\n'), '');
  assert.match(found('v1.2.0.md', note('v1.1.0')), /says v1\.1\.0/);
  assert.match(found('v1.2.0.md', '## New\n\n- One.\n'), /no version, date, title, platforms/);
  assert.match(found('next.md', '- One.\n'), /no `## New`/);
  assert.match(found('1.2.0.md', note('v1.2.0')), /is named vX\.Y\.Z\.md/);
});

test('the site: every project has one, and it shows the release notes', () => {
  const dir = project({ platforms: 'ios' });
  const about = (text) => checkProject(dir).filter((f) => f.message.includes(text)).length;
  assert.equal(about('every project has a site'), 1);
  put(dir, 'project.json', { ...JSON.parse(get(dir, 'project.json')), platforms: ['web', 'ios'] });
  assert.equal(about('every project has a site'), 0);
  put(dir, 'docs/releases/next.md', '## New\n\n- One.\n');
  assert.equal(about('no page /releases'), 0);
  put(dir, 'docs/releases/v0.1.0.md', '## New\n\n- One.\n');
  assert.equal(about('no page /releases'), 1);
  put(dir, 'apps/web/src/app/(site)/releases/page.tsx', 'export default () => null;\n');
  assert.equal(about('no page /releases'), 0);
});

test('seo: the files of the site', () => {
  const dir = project({ platforms: 'web', domain: 'demo.com', summary: "Anna's demo." });
  assert.throws(() => addSite(dir, join(dir, 'apps/web'), () => {}), /no src\/app/);
  put(dir, 'apps/web/src/app/page.tsx', 'export default () => null;\n');
  assert.deepEqual(
    errors(dir, 'seo').map((f) => f.file),
    ['robots.txt', 'sitemap.xml', 'llms.txt'],
  );
  put(dir, 'apps/web/src/app/robots.ts', '// own\n');
  addSite(dir, join(dir, 'apps/web'), () => {});
  assert.deepEqual(errors(dir, 'seo'), []);
  assert.equal(get(dir, 'apps/web/src/app/robots.ts'), '// own\n');
  assert.match(get(dir, 'apps/web/src/lib/site.ts'), /url: 'https:\/\/demo\.com'[\s\S]*description: 'Anna\\'s demo\.'/);
});

test('build: what goes to the build computer', () => {
  const dir = project({ platforms: 'web,android,windows' });
  execFileSync('git', ['init', '-q'], { cwd: dir });
  put(dir, '.gitignore', '.env\ngoogle-services.json\n*.jks\n');
  for (const f of ['.env', 'apps/android/app/google-services.json', 'apps/android/app/release.jks', 'apps/ios/a.swift', 'apps/windows/new файл.cs', 'src/.env'])
    put(dir, f, 'x');
  const files = filesToSend(dir);
  assert.ok(files.includes('apps/android/app/google-services.json') && files.includes('apps/windows/new файл.cs'));
  assert.deepEqual(
    files.filter((f) => /env|jks|ios/.test(f)),
    [],
  );
});

test('build: the usual commands and the own ones', () => {
  const runs = (p, platform, files) => stepsOf(p, platform, files).map((s) => `${s.at ?? '.'}: ${s.run}`);
  assert.match(runs({}, 'android', ['apps/android/gradlew.bat'])[0], /^apps\/android: \.\\gradlew\.bat .*testDebugUnitTest assembleDebug$/);
  assert.throws(() => runs({}, 'android', ['apps/android/gradlew']), /gradlew\.bat is missing/);
  assert.deepEqual(runs({}, 'windows', ['apps/windows/A.sln', 'apps/windows/A/A.csproj']), [
    ".: dotnet build 'apps/windows/A.sln' -c Debug",
    ".: dotnet test 'apps/windows/A.sln' -c Debug --no-build",
  ]);
  assert.deepEqual(runs({}, 'windows', ['apps/windows/A/A.csproj', 'apps/windows/A.Tests/A.Tests.csproj']), [
    ".: dotnet build 'apps/windows/A/A.csproj' -c Debug",
    ".: dotnet test 'apps/windows/A.Tests/A.Tests.csproj' -c Debug",
  ]);
  assert.throws(() => runs({}, 'windows', ['a.txt']), /no \.sln/);
  assert.deepEqual(runs({ builds: { windows: ['one', 'two'] } }, 'windows', []), ['.: one', '.: two']);
  const dir = project();
  edit(dir, (p) => (p.builds = { ios: 'x' }));
  assert.match(errors(dir)[0].message, /"builds" must be/);
});

test('design: the detector comes from npmjs.com in the version of this repository', () => {
  const dir = project();
  assert.ok(JSON.parse(get(dir, 'package.json')).scripts['design:check'].includes(`${DETECTOR.package}@${DETECTOR.version} detect`));
  put(dir, '.npmrc', '@eternity-cat:registry=https://npm.pkg.github.com\n');
  assert.match(errors(dir, 'design')[0].message, /remove the line/);
});

test('build computer and Sentry organization are in project.json', () => {
  const dir = project({ platforms: 'web,android' });
  put(dir, 'apps/android/gradlew.bat', 'x');
  const build = spawnSync(process.execPath, [BIN, 'build', 'android'], { cwd: dir, encoding: 'utf8' });
  assert.match(build.stderr, /no build computer: put "buildHost"/);
  assert.equal(checkProject(dir).filter((f) => /buildHost|sentryOrg/.test(f.message)).length, 2);

  const full = project({ platforms: 'web,android', 'build-host': 'me@builder', 'sentry-org': 'my-org' });
  assert.match(get(full, 'AGENTS.md'), /- Build computer: `me@builder`\.\n- Sentry organization: `my-org`\./);
  assert.equal(checkProject(full).filter((f) => /buildHost|sentryOrg/.test(f.message)).length, 0);
  edit(full, (p) => (p.buildHost = '-oProxyCommand=x'));
  assert.match(errors(full)[0].message, /"buildHost" must be/);
});

test('design: `whiskers detect` runs the detector', () => {
  const dir = folder();
  put(dir, 'a.html', '<h1>Hello</h1>');
  const run = spawnSync(process.execPath, [BIN, 'detect', '.', '--json'], { cwd: dir, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(JSON.parse(run.stdout).signs, []);
});

/** Runs every command of the plugin's hooks as Claude Code does. Returns what they print. */
const ROOT = fileURLToPath(new URL('../../..', import.meta.url));
function runHooks(dir, only, command = 'ls', env = {}) {
  const { hooks } = JSON.parse(readFileSync(join(ROOT, 'hooks/hooks.json'), 'utf8'));
  return Object.entries(hooks)
    .filter(([event]) => !only || event === only)
    .flatMap(([event, groups]) => groups.flatMap((g) => g.hooks).map((h) => [event, h.command]))
    .map(([event, hook]) => {
      const input = JSON.stringify({ hook_event_name: event, session_id: 's', cwd: dir, tool_input: { command } });
      const run = spawnSync('sh', ['-c', hook], { cwd: dir, input, encoding: 'utf8', env: { ...process.env, ...env, CLAUDE_PLUGIN_ROOT: ROOT } });
      assert.deepEqual([event, run.status, run.stderr], [event, 0, '']);
      return run.stdout;
    })
    .join('');
}
const ON = { enabledPlugins: { 'whiskers@whiskers': true } };
const commit = (dir) => {
  execFileSync('git', ['add', '-A'], { cwd: dir });
  execFileSync('git', ['-c', 'user.name=a', '-c', 'user.email=a@a.a', '-c', 'core.hooksPath=/dev/null', 'commit', '-qm', 'x'], { cwd: dir });
};
/** A project from before the rules: it has the plugin and its own instructions. */
function oldProject() {
  const dir = folder();
  put(dir, '.claude/settings.json', ON);
  put(dir, 'CLAUDE.md', '# Shop\n\nPull requests only.\n');
  put(dir, 'README.md', '# Shop\n\nA shop for bakers.\n');
  put(dir, 'apps/ios/a.swift', '');
  put(dir, 'package.json', { ...web, name: '@me/shop' });
  put(dir, 'docs/plan.md', 'x');
  commit(dir);
  return dir;
}

test('auto: the hooks are silent where the rules are not wanted', () => {
  const other = folder();
  put(other, '.claude/settings.json', ON);
  put(other, 'project.json', { name: 'other tool' });
  const design = folder();
  put(design, '.claude/settings.json', ON);
  put(design, 'project.json', { whiskers: 'design' });
  for (const dir of [folder(), other, design, mkdtempSync(join(tmpdir(), 'pb-'))]) assert.equal(runHooks(dir, null, 'gcloud services api-keys create'), '');
  assert.match(spawnSync(process.execPath, [BIN, 'sync'], { cwd: design, encoding: 'utf8' }).stderr, /only the design part/);
});

test('auto: an update turns the rules on in a worktree and leaves the main checkout alone', () => {
  const dir = oldProject();
  assert.match(runHooks(dir, 'SessionStart'), /turned on its common rules[\s\S]*run `whiskers sync`/);
  assert.equal(execFileSync('git', ['status', '--porcelain'], { cwd: dir, encoding: 'utf8' }), '');

  const task = join(dir, '.claude/worktrees/task');
  execFileSync('git', ['worktree', 'add', '-q', task, '-b', 'task'], { cwd: dir });
  assert.match(runHooks(task, 'SessionStart'), /written to this worktree/);
  const p = JSON.parse(get(task, 'project.json'));
  assert.deepEqual([p.name, p.summary, p.platforms, p.check, p.adopted], ['shop', 'A shop for bakers.', ['web', 'ios'], 'npm run check', false]);
  assert.match(get(task, 'AGENTS.md'), /### These rules are new here[\s\S]*### One stack for every project/);
  assert.equal(get(task, 'CLAUDE.md'), '@AGENTS.md\n\n# Shop\n\nPull requests only.\n');
  assert.ok(get(task, '.githooks/pre-push') && get(task, '.codex/hooks.json'));
  assert.ok(get(task, '.agents/skills/whiskers-plan/SKILL.md'));
  assert.throws(() => get(task, 'docs/index.md'), /ENOENT/);
  assert.equal(runHooks(task, 'SessionStart'), '', 'the second session has nothing to say');

  p.whiskers = '0.9.0';
  put(task, 'project.json', p);
  assert.match(runHooks(task, 'SessionStart'), /newer common rules/);
  assert.equal(JSON.parse(get(task, 'project.json')).adopted, false);
  p.whiskers = '99.0.0';
  put(task, 'project.json', p);
  assert.match(spawnSync(process.execPath, [BIN, 'sync'], { cwd: task, encoding: 'utf8' }).stderr, /update the plugin first/);
});

test('auto: what an old project already uses is not changed', () => {
  const dir = oldProject();
  const bin = mkdtempSync(join(tmpdir(), 'pb-bin-'));
  put(bin, 'gcloud', `#!/bin/sh\necho '[{"displayName":"Old key","name":"k"}]'\n`);
  chmodSync(join(bin, 'gcloud'), 0o755);
  const said = runHooks(dir, 'PostToolUse', 'gcloud services api-keys create --project demo-app', { PATH: `${bin}:${process.env.PATH}` });
  assert.match(JSON.parse(said).reason, /Fix only what you have just made/);

  put(dir, '.git/hooks/pre-commit', 'x');
  const synced = spawnSync(process.execPath, [BIN, 'sync'], { cwd: dir, encoding: 'utf8' });
  assert.match(synced.stdout, /\.git\/hooks has its own pre-commit/);
  assert.equal(spawnSync('git', ['config', 'core.hooksPath'], { cwd: dir, encoding: 'utf8' }).stdout, '');
  commit(dir);
  const sha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: dir, encoding: 'utf8' }).trim();
  const push = () =>
    spawnSync('sh', ['.githooks/pre-push', 'origin'], { cwd: dir, encoding: 'utf8', input: `x ${sha} refs/tags/v1.0.0 ${'0'.repeat(40)}\n` }).status;
  assert.equal(push(), 0, 'a tag without a note goes through until the project is adopted');
});

test('the web is on Firebase App Hosting', () => {
  for (const [preset, app, rootDir] of [
    ['product', 'apps/web', 'apps/web'],
    ['site', '.', '/'],
  ]) {
    const dir = project({ preset, platforms: 'web', domain: 'demo.com' });
    rmSync(join(dir, 'apphosting.yaml'));
    put(dir, join(app, 'package.json'), { ...web, name: 'web' });
    put(dir, join(app, 'src/app/page.tsx'), 'export default () => null;\n');
    assert.match(JSON.stringify(errors(dir, 'stack')), /no apphosting\.yaml/);
    put(dir, 'firebase.json', { firestore: { rules: 'firestore.rules' } });
    addSite(dir, join(dir, app), () => {});
    addSite(dir, join(dir, app), () => {});
    const config = JSON.parse(get(dir, 'firebase.json'));
    assert.deepEqual([config.firestore.rules, config.apphosting.length], ['firestore.rules', 1]);
    assert.deepEqual([config.apphosting[0].backendId, config.apphosting[0].rootDir], ['web', rootDir]);
    const workflow = get(dir, '.github/workflows/deploy-web.yml');
    assert.match(workflow, /deploy --only "apphosting:\$BACKEND"/);
    assert.ok(workflow.includes(`>>${app}/apphosting.yaml`), preset);
    assert.match(get(dir, join(app, 'apphosting.yaml')), /\nenv:\n( {2}.*\n)+$/, 'the workflow adds a variable to the end of the file');
    assert.doesNotMatch(workflow + get(dir, join(app, 'apphosting.yaml')), /\{\{\w+\}\}/);
    assert.deepEqual(errors(dir, 'stack'), []);
    put(dir, 'vercel.json', '{}\n');
    put(
      dir,
      '.github/workflows/deploy-web.yml',
      "on:\n  push:\n    tags: ['v[0-9]+.[0-9]+.[0-9]+']\njobs:\n  a:\n    steps:\n      - run: gcloud run deploy demo-web\n",
    );
    assert.equal(errors(dir, 'stack').length, 2);
  }
});

test('seo: crawlers that robots.txt keeps out', () => {
  assert.deepEqual(blockedCrawlers('User-agent: *\nAllow: /\nDisallow: /dashboard\n'), []);
  assert.deepEqual(blockedCrawlers('User-agent: *\nAllow: /\n\nUser-agent: GPTBot\nUser-agent: ClaudeBot # no AI\nDisallow: /\n'), ['GPTBot', 'ClaudeBot']);
  assert.ok(blockedCrawlers('User-agent: *\nDisallow: /\n').includes('Googlebot'));
  assert.deepEqual(blockedCrawlers('User-agent: *\nDisallow:\n'), []);
});

test('seo: a running site', async (t) => {
  const page = (path, { title = `Demo ${path}`, head = '', body = '<h1>Demo</h1>' } = {}) =>
    `<html lang="en"><head><title>${title}</title><meta name="description" content="What the page ${path} of the demo is about, in one full sentence."/>` +
    `<link rel="canonical" href="https://demo.com${path}"/><meta property="og:title" content="a"/><meta property="og:description" content="b"/>` +
    `<meta property="og:image" content="https://demo.com/og.png"/><script type="application/ld+json">{"@type":"WebSite"}</script>${head}</head><body>${body}</body></html>`;
  const map = (...paths) => ['application/xml', paths.map((x) => `<loc>https://demo.com${x}</loc>`).join('')];
  const good = {
    '/robots.txt': ['text/plain', 'User-agent: *\nAllow: /\nSitemap: https://demo.com/sitemap.xml\n'],
    '/sitemap.xml': map('/', '/docs'),
    '/llms.txt': ['text/plain', '# Demo\n\n- [Docs](https://demo.com/docs.md): how it works\n'],
    '/': ['text/html', page('/')],
    '/docs': ['text/html', page('/docs')],
    '/docs.md': ['text/markdown', '# Docs\n'],
    '/og.png': ['image/png', 'x'],
  };
  let site = good;
  const server = createServer((req, res) => {
    const [type, text] = site[req.url] ?? site['*'] ?? [];
    res.writeHead(type ? 200 : 404, { 'content-type': type ?? 'text/html' }).end(text);
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  t.after(() => server.close());
  const run = async (changes, domain = 'demo.com') => {
    site = { ...good, ...changes };
    const { findings } = await checkSite(`http://127.0.0.1:${server.address().port}`, { domain });
    return findings.map((f) => `${f.level} ${f.file}: ${f.message}`).join('\n');
  };
  assert.equal(await run({}), '');
  assert.match(await run({}, 'other.com'), /the site is https:\/\/other\.com/);
  assert.match(await run({ '/robots.txt': undefined }), /\/robots\.txt: answers 404/);
  assert.match(await run({ '/docs.md': undefined }), /llms\.txt: links to \/docs\.md, which answers 404/);
  assert.match(await run({ '/docs.md': ['text/html', ''] }), /docs\.md: is HTML/);
  assert.match(await run({ '/og.png': undefined }), /og\.png: the picture for links answers 404/);
  assert.match(await run({ '/sitemap.xml': map('/', '/gone') }), /\/gone: is in the sitemap but answers 404/);
  assert.match(await run({ '*': ['text/html', 'home'] }), /does not exist answers 200/);
  assert.match(await run({ '/docs': ['text/html', page('/docs', { title: 'Demo /' })] }), /\/: the same title as \/docs/);
  assert.match(await run({ '/docs': ['text/html', page('/')] }), /\/docs: the canonical address is https:\/\/demo\.com\//);
  assert.match(await run({ '/docs': ['text/html', page('/docs', { head: '<meta name="robots" content="noindex"/>' })] }), /has noindex/);
  assert.match(await run({ '/docs': ['text/html', page('/docs', { body: '<div id="root"></div>' })] }), /0 <h1> in the HTML from the server/);
});

const services = (...names) => names.map((n) => ({ service: `${n}.googleapis.com` }));
const goodKeys = [
  {
    displayName: 'Web API Key',
    restrictions: { apiTargets: services('firebase', 'firebaseinstallations'), browserKeyRestrictions: { allowedReferrers: ['https://demo.com/*'] } },
  },
  { displayName: 'iOS API Key', restrictions: { apiTargets: services('firebase'), iosKeyRestrictions: { allowedBundleIds: ['com.demo'] } } },
  {
    displayName: 'Android API Key',
    restrictions: {
      apiTargets: services('firebase', 'fcmregistrations'),
      androidKeyRestrictions: { allowedApplications: [{ packageName: 'com.demo', sha1Fingerprint: 'AA' }] },
    },
  },
  { displayName: 'Server API Key', restrictions: { apiTargets: services('identitytoolkit', 'securetoken') } },
];

test('api-keys: what is wrong with a key', () => {
  assert.deepEqual(problems(goodKeys), []);
  const web = (restrictions, displayName = 'Web API Key') => problems([{ displayName, restrictions }]).join('; ');
  assert.match(web(undefined, 'Browser key (auto created by Firebase)'), /every API.*must be named/);
  assert.match(web({ apiTargets: services('firebaseinstallations') }, 'Browser key'), /must be named/);
  assert.equal(web({ apiTargets: services('maps-backend') }, 'Maps'), '');
  assert.match(
    web({ apiTargets: services('firebase', 'identitytoolkit') }),
    /extra services: identitytoolkit; .*no application restriction of the kind "Websites"/,
  );
  assert.match(web({ apiTargets: services('firebase'), iosKeyRestrictions: { allowedBundleIds: ['a'] } }), /"Websites"/);
  for (const all of ['*', '*/*', 'https://*/*'])
    assert.match(web({ apiTargets: services('firebase'), browserKeyRestrictions: { allowedReferrers: [all] } }), /every website/);
  assert.match(web({ apiTargets: services('firebase'), browserKeyRestrictions: { allowedReferrers: ['http://localhost:3000/*'] } }), /allows localhost/);
  assert.equal(web({ apiTargets: services('firebase'), browserKeyRestrictions: { allowedReferrers: ['https://*.demo.com/*'] } }), '');
});

test('api-keys: the hook looks at the keys only at setup and holds the agent until they are limited', () => {
  const dir = project();
  const bin = mkdtempSync(join(tmpdir(), 'pb-bin-'));
  put(bin, 'gcloud', `#!/bin/sh\necho "$*" >> "${bin}/calls"\ncat "${bin}/keys.json"\n`);
  chmodSync(join(bin, 'gcloud'), 0o755);
  put(bin, 'calls', '');
  const calls = () => get(bin, 'calls').split('\n').filter(Boolean);
  const run = (input, session = 's1') => {
    const out = execFileSync(process.execPath, [join(dir, '.codex/hooks/cloud-setup.mjs')], {
      input: JSON.stringify({ session_id: session, cwd: dir, ...input }),
      encoding: 'utf8',
      env: { ...process.env, PATH: `${bin}:${process.env.PATH}` },
    });
    return out && JSON.parse(out);
  };
  const after = (command) => run({ hook_event_name: 'PostToolUse', tool_name: 'Bash', tool_input: { command } });
  const stop = (extra = {}, session) => run({ hook_event_name: 'Stop', stop_hook_active: false, ...extra }, session);

  put(bin, 'keys.json', [{ displayName: 'Browser key (auto created by Firebase)' }]);
  for (const c of ['git push origin v1.0.0', 'pnpm check', 'firebase deploy', 'gcloud services api-keys list', 'firebase apps:list'])
    assert.equal(after(c), '');
  assert.equal(stop(), '');
  assert.deepEqual(calls(), []);

  const first = after('npx firebase-tools@16 apps:create WEB demo --project demo-prod');
  assert.equal(first.decision, 'block');
  assert.match(first.reason, /api-keys, demo-prod: "Browser key \(auto created by Firebase\)" works with every API/);
  assert.match(calls()[0], /--project demo-prod /);
  assert.equal(stop().decision, 'block');
  assert.equal(stop({}, 'another'), '');
  assert.equal(stop({ stop_hook_active: true }), '');
  put(bin, 'keys.json', goodKeys);
  assert.equal(after('gcloud services api-keys update "$KEY" --project=demo-prod --display-name="Web API Key"'), '');
  assert.equal(stop(), '');
  const before = calls().length;
  assert.equal(stop(), '');
  assert.equal(calls().length, before);

  put(bin, 'keys.json', [{ email: 'bot@demo-prod.iam.gserviceaccount.com', displayName: 'Bot' }]);
  assert.match(after('gcloud iam service-accounts create bot --project demo-prod').reason, /service-accounts, demo-prod: bot@/);
  assert.match(calls().at(-1), /^iam service-accounts list --project demo-prod /);
  assert.equal(after('gcloud iam service-accounts list'), '');
  put(bin, 'keys.json', []);
  assert.equal(stop(), '');

  put(
    bin,
    'gh',
    `#!/bin/sh\necho "gh $*" >> "${bin}/calls"\ncase "$1" in api) echo '{"branch_policies":[{"type":"tag","name":"v[0-9]*.[0-9]*.[0-9]*"}]}' ;; secret) cat "${bin}/keys.json" ;; *) echo '[]' ;; esac\n`,
  );
  chmodSync(join(bin, 'gh'), 0o755);
  put(bin, 'keys.json', [{ name: 'KEY' }]);
  assert.equal(after('gh secret list'), '');
  assert.match(after('gh secret set KEY').reason, /github, this repository: secrets in the repository settings: KEY/);
  assert.match(calls().at(-1), /^gh api repos\/\{owner\}\/\{repo\}\/environments\/production\//);
  put(bin, 'keys.json', []);
  assert.equal(after('gh secret set KEY --env production --repo a/b'), '');
  assert.match(calls().at(-1), /^gh api repos\/a\/b\//);
  assert.equal(stop(), '');

  put(bin, 'keys.json', [{ displayName: 'x' }]);
  edit(dir, (p) => p.exceptions.push({ rule: 'api-keys', reason: 'Old app versions.' }));
  assert.equal(after('firebase apps:create IOS demo'), '');
});

test('service-accounts: names and ids', () => {
  const one = (id, displayName, passport) => accountProblems([{ email: `${id}@demo-prod.iam.gserviceaccount.com`, displayName }], passport).join();
  assert.equal(one('api-service-account', 'API Service Account'), '');
  assert.equal(one('play-console-service-account', 'Play Console Service Account'), '');
  assert.match(one('play-submit', 'Play Submit Service Account'), /one of: API, .*Play Console/);
  assert.match(one('image-resizer-service-account', 'Image Resizer Service Account'), /one of/);
  assert.equal(one('image-resizer-service-account', 'Image Resizer Service Account', { serviceAccounts: ['Image Resizer'] }), '');
  const base = { whiskers: '1', name: 'a', summary: 'b', check: 'c', platforms: [] };
  assert.deepEqual(validatePassport({ ...base, serviceAccounts: ['Image Resizer'] }), []);
  assert.equal(validatePassport({ ...base, serviceAccounts: ['Play Notifications'] }).length, 1);
  assert.equal(one('firebase-adminsdk-x1', 'firebase-adminsdk'), '');
  assert.equal(accountProblems([{ email: '1-compute@developer.gserviceaccount.com', displayName: 'Default compute service account' }]).length, 0);
  assert.match(one('github-deploy', 'GitHub deploy'), /must be "X Service Account"/);
  assert.match(one('api-service-account', undefined), /must be "X Service Account"/);
  assert.match(one('github-deploy', 'Deploy Service Account'), /id must be "deploy-service-account"/);
});

test('github: the environment and the repository settings', () => {
  const tags = [{ type: 'tag', name: 'v[0-9]*.[0-9]*.[0-9]*' }];
  assert.deepEqual(githubProblems({ secrets: [], variables: [], policies: tags }), []);
  assert.match(githubProblems({ secrets: [{ name: 'KEY' }], variables: [], policies: tags }).join(), /secrets in the repository settings: KEY/);
  assert.match(githubProblems({ secrets: [], variables: [{ name: 'ID' }], policies: tags }).join(), /variables in the repository settings: ID/);
  assert.match(githubProblems({ secrets: [], variables: [], policies: null }).join(), /no environment "production"/);
  assert.match(githubProblems({ secrets: [], variables: [], policies: [...tags, { type: 'branch', name: 'main' }] }).join(), /only the tags/);
  assert.match(githubProblems({ secrets: [], variables: [], policies: [{ type: 'tag', name: 'v[0-9]*' }] }).join(), /now: tag v\[0-9\]\*/);
});

test('github: jobs of a workflow', () => {
  const text =
    "on:\n  push:\n    tags: ['v*']\njobs:\n  one: # first\n    if: vars.A != ''\n    environment:\n      name: production\n    steps:\n      - if: failure()\n  two:\n    steps:\n      - run: x\n        env:\n          environment: no\n";
  const [one, two] = jobs(text);
  assert.deepEqual([one.name, one.line, two.name, two.line], ['one', 5, 'two', 11]);
  assert.equal(jobKey(one, 'if'), "vars.A != ''");
  assert.equal(jobKey(one, 'environment'), '');
  assert.equal(jobKey(two, 'environment'), undefined);
  assert.equal(jobKey(two, 'if'), undefined);

  const dir = project({ platforms: 'api' });
  const deploy = (body) => put(dir, '.github/workflows/x.yml', `on:\n  push:\n    tags: ['v[0-9]+.[0-9]+.[0-9]+']\n${body}`);
  const found = () =>
    errors(dir, 'github')
      .map((f) => f.message)
      .join('\n');
  deploy('permissions:\n  contents: read\njobs:\n  a:\n    environment: production\n    steps:\n      - run: x ${{ secrets.KEY }}\n');
  assert.equal(found(), '');
  deploy('permissions:\n  contents: read\njobs:\n  a:\n    steps:\n      - run: x ${{ secrets.GITHUB_TOKEN }}\n');
  assert.equal(found(), '');
  deploy('permissions:\n  contents: read\njobs:\n  a:\n    steps:\n      - run: x ${{ secrets.KEY }}\n');
  assert.match(found(), /"a" uses secrets\.KEY without/);
  deploy('jobs:\n  a:\n    environment: production\n    steps:\n      - run: x\n');
  assert.match(found(), /no `permissions`/);
});

test('release-by-tag: workflows start only on vX.Y.Z', () => {
  const dir = project({ platforms: 'api' });
  const found = (tags) => {
    put(dir, '.github/workflows/x.yml', `on:\n  push:\n    tags: ["${tags}"]\npermissions:\n  contents: read\njobs:\n  a:\n    steps:\n      - run: x\n`);
    return errors(dir, 'release-by-tag').length;
  };
  assert.equal(found('v[0-9]+.[0-9]+.[0-9]+'), 0);
  for (const tags of ['v*', 'v[0-9]*', 'v[0-9]*.[0-9]*.[0-9]*']) assert.equal(found(tags), 1, tags);
});

test('apple-sdk: the image and the Xcode of Apple builds', () => {
  const rule = loadRules().find((r) => r.id === 'apple-sdk');
  for (const text of [`Xcode ${APPLE.sdk}`, `runs-on: ${APPLE.runner}`, `Xcode_${APPLE.xcode}.app`])
    assert.ok(`${rule.title}\n${rule.body}`.includes(text), text);

  const dir = project({ platforms: 'web,ios' });
  const found = (job) => {
    put(
      dir,
      '.github/workflows/ios.yml',
      `on:\n  push:\n    tags: ["v[0-9]+.[0-9]+.[0-9]+"]\npermissions:\n  contents: read\njobs:\n  testflight:\n${job}    steps:\n      - run: xcodebuild archive\n`,
    );
    return checkProject(dir)
      .filter((f) => f.rule === 'apple-sdk')
      .map((f) => `${f.level} ${f.file} ${f.message}`)
      .join();
  };
  const env = (xcode) => `    env:\n      DEVELOPER_DIR: /Applications/Xcode_${xcode}.app/Contents/Developer\n`;
  assert.equal(found(`    runs-on: ${APPLE.runner}\n${env(APPLE.xcode)}`), '');
  assert.equal(found(`    runs-on: ubuntu-latest\n`), '');
  assert.equal(found(`    runs-on: macos-${APPLE.sdk}\n${env(APPLE.xcode)}`), '');
  assert.equal(found(`    runs-on: ${APPLE.runner} # macos-latest is too old\n${env(APPLE.xcode)}`), '');
  assert.match(found('    runs-on: macos-latest\n'), /^error \.github\/workflows\/ios\.yml:7 .*macos-latest/);
  assert.match(found('    runs-on: macos-15-xlarge\n'), /^error .*macos-15-xlarge/);
  assert.match(found('    strategy:\n      matrix:\n        os: [macos-26]\n    runs-on: ${{ matrix.os }}\n'), /^error .*macos-26/);
  assert.match(found(`    runs-on: ${APPLE.runner}\n${env('26.6')}`), /^error .*Xcode_26\.6/);
  assert.match(found(`    runs-on: ${APPLE.runner}\n`), /^warning .*DEVELOPER_DIR/);
});

test('oauth-clients: the rule is repeated when their page is opened', () => {
  const dir = project();
  const open = (tool_input) =>
    execFileSync(process.execPath, [join(dir, '.codex/hooks/cloud-setup.mjs')], {
      input: JSON.stringify({ session_id: 's', cwd: dir, hook_event_name: 'PostToolUse', tool_name: 'mcp__browser__navigate', tool_input }),
      encoding: 'utf8',
    });
  const page = { url: 'https://console.cloud.google.com/auth/clients?project=demo' };
  assert.match(JSON.parse(open(page)).hookSpecificOutput.additionalContext, /"Web OAuth Client".*No localhost/);
  assert.match(open({ actions: [{ name: 'navigate', input: page }] }), /OAuth Client/);
  assert.equal(open({ url: 'https://example.com' }), '');
  edit(dir, (p) => p.exceptions.push({ rule: 'oauth-clients', reason: 'Why.' }));
  assert.equal(open(page), '');
});

test('api-keys: the hooks of Codex are added next to the own ones of the project', () => {
  const dir = folder();
  put(dir, 'package.json', web);
  put(dir, '.codex/hooks.json', { hooks: { Stop: [{ hooks: [{ type: 'command', command: 'mine' }] }] } });
  init(dir, { name: 'demo', summary: 'A demo.', platforms: 'web' });
  const config = JSON.parse(get(dir, '.codex/hooks.json'));
  assert.deepEqual([config.hooks.Stop.length, config.hooks.PostToolUse.length], [2, 2]);
  assert.equal(config.hooks.Stop[0].hooks[0].command, 'mine');
  sync(dir);
  assert.deepEqual(JSON.parse(get(dir, '.codex/hooks.json')), config);
  put(dir, '.codex/hooks.json', {});
  assert.equal(errors(dir, 'api-keys').length, 1);
});

/** Runs the text hook of the plugin, or its copy for Codex, after a tool call. */
function wrote(dir, tool_name, tool_input, script = join(ROOT, 'packages/framework/templates/agent-hooks/text-check.mjs')) {
  const input = JSON.stringify({ hook_event_name: 'PostToolUse', session_id: 's', cwd: dir, tool_name, tool_input });
  const run = spawnSync(process.execPath, [script], { cwd: dir, input, encoding: 'utf8' });
  assert.deepEqual([run.status, run.stderr], [0, '']);
  return run.stdout && JSON.parse(run.stdout).hookSpecificOutput.additionalContext;
}
const TEMPLATE = 'In conclusion, it saves time, ensuring your team stays aligned.';

test('writing: the hook shows template places right after the agent writes', () => {
  const dir = folder();
  init(dir, { name: 'demo', summary: 'A demo.', platforms: 'web' });
  const file_path = join(dir, 'content/home.md');
  assert.match(wrote(dir, 'Write', { file_path, content: TEMPLATE }), /content\/home\.md: WH-T12[\s\S]*WH-T14/);
  assert.match(wrote(dir, 'Edit', { file_path, old_string: 'x', new_string: 'Certainly! Here is your text' }), /WH-T10/);
  assert.match(wrote(dir, 'mcp__abc__use_figma', { code: `t.characters = "${TEMPLATE}"` }), /WH-T14/);

  assert.equal(wrote(dir, 'Write', { file_path, content: 'This matters.' }), '', 'one weak sign');
  assert.equal(wrote(dir, 'Edit', { file_path, old_string: TEMPLATE, new_string: `${TEMPLATE}\nNew.` }), '', 'the old text');
  assert.equal(wrote(dir, 'Write', { file_path: join(dir, 'AGENTS.md'), content: TEMPLATE }), '', 'not for readers');
  assert.equal(wrote(dir, 'Write', { file_path: join(tmpdir(), 'a.md'), content: TEMPLATE }), '', 'outside the project');
  assert.equal(wrote(dir, 'Bash', { command: 'ls' }), '');
});

test('writing: the hook follows the settings of the project', () => {
  const dir = folder();
  init(dir, { name: 'demo', summary: 'A demo.', platforms: 'web' });
  const call = { file_path: join(dir, 'a.md'), content: TEMPLATE };
  put(dir, 'design/taste.json', {
    allow: [
      { rule: 'WH-T12', reason: 'x' },
      { rule: 'WH-T14', reason: 'x' },
    ],
  });
  assert.equal(wrote(dir, 'Write', call), '');
  put(dir, 'design/taste.json', { allow: [] });
  assert.notEqual(wrote(dir, 'Write', call), '');
  edit(dir, (p) => p.exceptions.push({ rule: 'writing', reason: 'Why.' }));
  assert.equal(wrote(dir, 'Write', call), '');
  assert.equal(wrote(folder(), 'Write', call), '', 'no Whiskers here');
});

test('writing: Codex gets its own copy, and it reads patches', () => {
  const dir = folder();
  init(dir, { name: 'demo', summary: 'A demo.', platforms: 'web' });
  const script = join(dir, '.codex/hooks/text-check.mjs');
  const patch = `*** Begin Patch\n*** Update File: content/a.md\n@@\n-Old line\n+${TEMPLATE}\n*** Add File: src/api.ts\n+const a = 1;\n*** End Patch`;
  assert.match(wrote(dir, 'apply_patch', { command: patch }, script), /content\/a\.md: WH-T12/);
  assert.equal(errors(dir, 'writing').length, 0);
  put(dir, '.codex/hooks/text/rules.mjs', 'x');
  assert.equal(errors(dir, 'writing').length, 1);
});

test('the git hook must be on, and the hooks of a project are kept', () => {
  const dir = project();
  assert.match(get(dir, 'package.json'), /"prepare": "git config core\.hooksPath \.githooks/);
  git(dir, 'config', '--unset', 'core.hooksPath');
  assert.match(errors(dir, 'push-main')[0].message, /does not run it/);
  git(dir, 'config', 'core.hooksPath', '.husky/_');
  sync(dir);
  assert.equal(git(dir, 'config', 'core.hooksPath').trim(), '.husky/_');
  assert.deepEqual(errors(dir), []);
});

test('worktrees are ignored by git and live inside the project', () => {
  const dir = project();
  assert.match(get(dir, '.gitignore'), /^\.claude\/worktrees\/$/m);
  git(dir, 'add', '.');
  git(dir, 'commit', '-qm', 'one');
  git(dir, 'worktree', 'add', '-q', '.claude/worktrees/in', '-b', 'in');
  const found = () => checkProject(dir).filter((f) => f.rule === 'worktree');
  assert.deepEqual(found(), []);
  const outside = join(realpathSync(mkdtempSync(join(tmpdir(), 'pb-out-'))), 'w');
  git(dir, 'worktree', 'add', '-q', outside, '-b', 'out');
  assert.deepEqual(
    found().map((f) => f.file),
    [outside],
  );
});

test('motion: the site scrolls with a new enough Lenis', () => {
  const found = (deps, platforms = 'web') =>
    checkProject(project({ platforms }, { ...web, dependencies: { ...web.dependencies, ...deps } }))
      .filter((f) => f.rule === 'motion')
      .map((f) => `${f.level} ${f.message}`);
  assert.match(found({}).join(), /^warning no `lenis`/);
  assert.deepEqual(found({ lenis: '^1.3.32' }), []);
  assert.match(found({ lenis: '1.3.31' }).join(), /^warning lenis 1\.3\.31 is too old/);
  assert.match(found({ lenis: '1.3.32', 'locomotive-scroll': '5' }).join(), /^warning locomotive-scroll/);
  assert.deepEqual(found({}, 'app'), []); // behind the sign-in the scroll is the normal one
  const dir = project({}, { scripts: { check: 'x' } });
  put(dir, 'office/package.json', web);
  assert.deepEqual(
    checkProject(dir).filter((f) => f.rule === 'motion'),
    [],
  );
});

test('motion: Lenis with the settings and with Back', () => {
  const dir = project({}, { ...web, dependencies: { ...web.dependencies, lenis: '1.3.32' } });
  const found = () => checkProject(dir).filter((f) => f.rule === 'motion');
  put(dir, 'src/smooth.tsx', 'const lenis = new Lenis({ autoRaf: true });');
  assert.deepEqual(
    found().map((f) => [f.level, f.file, /smoothKeyboard.* and Back/.test(f.message)]),
    [['warning', 'src/smooth.tsx', true]],
  );
  const back = "if (event.navigationType === 'traverse') lenis.reset();";
  put(dir, 'src/smooth.tsx', `const lenis = new Lenis({ anchors: true, smoothKeyboard: true });\n${back}`);
  assert.match(found()[0].message, /`anchors`/);
  put(dir, 'src/smooth.tsx', `const lenis = new Lenis({ smoothKeyboard: true });\n${back}`);
  assert.deepEqual(found(), []);
});

test('motion: one animation library, and "reduce motion" is respected', () => {
  const dir = project({}, { ...web, dependencies: { ...web.dependencies, gsap: '3', motion: '15', lenis: '1.3.32' } });
  assert.deepEqual(
    errors(dir, 'motion').map((f) => f.message),
    ['gsap: the animation library is `motion`'],
  );
  const warnings = () => checkProject(dir).filter((f) => f.rule === 'motion' && f.level === 'warning');
  assert.equal(warnings().length, 0);
  put(dir, 'src/app/globals.css', '@keyframes grow { to { opacity: 1 } }');
  assert.deepEqual(
    warnings().map((f) => f.file),
    ['src/app/globals.css'],
  );
  put(dir, 'src/app/layout.tsx', '<MotionConfig reducedMotion="user">');
  assert.equal(warnings().length, 0);
});

test('sync brings a changed skill to Codex, and formatting is not a change', () => {
  const dir = project();
  const file = '.agents/skills/motion/SKILL.md';
  const text = get(dir, file);
  const warnings = () => checkProject(dir).filter((f) => /differs from the skill/.test(f.message));
  put(dir, file, text.replaceAll('\n\n', '\n\n\n'));
  assert.equal(warnings().length, 0);
  put(dir, file, '# An old version');
  assert.equal(warnings().length, 1);
  sync(dir);
  assert.equal(get(dir, file), text);
});

test('sync adds planning to Codex without rewriting an existing feature plan', () => {
  const dir = project();
  const skill = 'skills/whiskers-plan/SKILL.md';
  const feature = 'docs/features/export.md';
  const registry = '| [Export](export.md) | planned |\n';
  const plan = '# Export\n\n- [ ] Check the exported file.\n';
  put(dir, 'docs/features/index.md', registry);
  put(dir, feature, plan);
  rmSync(join(dir, '.agents', skill));

  sync(dir);

  assert.equal(get(dir, `.agents/${skill}`), readFileSync(new URL(`../../../${skill}`, import.meta.url), 'utf8'));
  assert.equal(get(dir, feature), plan);
  assert.equal(get(dir, 'docs/features/index.md'), registry);
  assert.deepEqual(errors(dir, 'docs'), []);
});

test('stack: an SQL database or an ORM is an error', () => {
  const dir = project({ platforms: 'api' }, { dependencies: { '@nestjs/core': '12', 'drizzle-orm': '1' }, scripts: { check: 'x' } });
  assert.match(errors(dir, 'stack')[0].message, /the database is Firestore/);
});

test('firebase and sentry: the client SDK is only for Analytics, errors go to Sentry', () => {
  const dir = project({ platforms: 'web,api,ios,android,macos,windows', 'sentry-org': 'my-org' });
  const missing = () =>
    checkProject(dir)
      .filter((f) => ['firebase', 'sentry'].includes(f.rule) && f.level === 'warning')
      .map((f) => f.message);
  assert.deepEqual(missing(), ['no Google Analytics (Firebase SDK): web, ios, android, macos', 'no Sentry: web, api, ios, android, macos, windows']);
  put(dir, 'apps/api/src/auth.ts', "import { getAuth } from 'firebase-admin/auth';\nimport { x } from './firebase/auth';");
  put(dir, 'apps/api/package.json', { dependencies: { '@nestjs/core': '12', '@sentry/nestjs': '11' } });
  put(dir, 'apps/web/package.json', { dependencies: { '@sentry/nextjs': '11' } });
  put(dir, 'apps/web/src/firebase.ts', "import { initializeApp } from 'firebase/app';\nimport { getAnalytics } from 'firebase/analytics';");
  put(dir, 'apps/ios/App.swift', 'import FirebaseCore\nimport FirebaseAnalytics\nimport Sentry\n');
  put(dir, 'apps/ios/project.yml', 'FirebaseAppDelegateProxyEnabled: false');
  put(dir, 'apps/windows/App.csproj', '<PackageReference Include="Sentry" Version="7.1.0" />');
  put(
    dir,
    'apps/android/App.kt',
    'import com.google.firebase.FirebaseApp\nimport com.google.firebase.analytics.analytics\nimport com.google.firebase.messaging.FirebaseMessagingService\n',
  );
  put(dir, 'apps/android/app/build.gradle.kts', 'id("io.sentry.android.gradle") firebase-bom firebase-analytics firebase-messaging');
  assert.deepEqual(errors(dir, 'firebase'), []);
  assert.deepEqual(missing(), []);
  const bad = {
    'apps/web/src/login.ts': "import {\n  getAuth,\n} from 'firebase/auth';",
    'apps/web/src/lazy.ts': `const db = await import('${'firebase'}/firestore/lite');`, // in two parts, or the check finds this file too
    'apps/web/src/old.ts': "import 'firebase/compat/storage';",
    'apps/web/src/push.ts': "import { getToken } from 'firebase/messaging';",
    'apps/web/src/speed.ts': "import { getPerformance } from 'firebase/performance';",
    'apps/ios/Push.swift': 'import FirebaseMessaging\n',
    'apps/ios/Login.swift': 'import SwiftUI\nimport FirebaseAuth\n',
    'apps/ios/Crash.swift': 'import FirebaseCrashlytics\n',
    'apps/mac/project.yml': '- product: FirebaseFirestore',
    'apps/android/Login.kt': 'import com.google.firebase.storage.FirebaseStorage\n',
    'apps/android/gradle/libs.versions.toml': 'x = { name = "firebase-perf" }',
  };
  for (const [f, text] of Object.entries(bad)) put(dir, f, text);
  const found = errors(dir, 'firebase');
  assert.deepEqual(found.map((f) => f.file).sort(), Object.keys(bad).sort());
  assert.deepEqual(
    found
      .filter((f) => /errors and speed go to Sentry/.test(f.message))
      .map((f) => f.file)
      .sort(),
    ['apps/android/gradle/libs.versions.toml', 'apps/ios/Crash.swift', 'apps/web/src/speed.ts'],
  );
  put(dir, 'apps/web/package.json', { dependencies: { '@sentry/nextjs': '11', 'posthog-js': '1', '@bugsnag/js': '9' } });
  assert.equal(errors(dir, 'stack').filter((f) => /posthog|bugsnag/.test(f.message)).length, 2);
});

test('emails: sending through Gmail is an error, Resend and reading Gmail are fine', () => {
  const found = (dir) => checkProject(dir).filter((f) => f.rule === 'emails');
  const node = project({ platforms: 'api' }, { dependencies: { '@nestjs/core': '12', resend: '6' }, scripts: { check: 'x' } });
  assert.deepEqual(found(node), []);
  const go = project({ platforms: 'api' });
  put(go, 'apps/api/go.mod', 'module x\n\nrequire github.com/resend/resend-go/v3 v3.1.0\n');
  put(go, 'apps/api/mail.go', 'const endpoint = "https://api.resend.com/emails"');
  put(go, 'apps/api/shell.go', 'const shell = `<table role="presentation">`');
  put(
    go,
    'apps/api/inbox.go',
    'const scope = "https://www.googleapis.com/auth/gmail.readonly"\nconst list = "https://gmail.googleapis.com/gmail/v1/users/me/messages"',
  );
  assert.deepEqual(found(go), []);
  // In two parts, or the check finds this file too.
  for (const text of [`"https://gmail.googleapis.com/gmail/v1/users/me/messages${'/send'}"`, `"https://www.googleapis.com/auth/gmail${'.send'}"`]) {
    put(go, 'apps/api/mail.go', `const old = ${text}`);
    assert.deepEqual(
      found(go).map((f) => [f.level, f.file]),
      [['error', 'apps/api/mail.go']],
    );
  }
});

test('emails: a sender without a layout is a warning', () => {
  const dir = project({ platforms: 'api' });
  const found = () => checkProject(dir).filter((f) => f.rule === 'emails');
  put(dir, 'apps/api/mail.go', 'const endpoint = "https://api.resend.com/emails"');
  put(dir, 'apps/api/mail_test.go', 'const want = `<table role="presentation">`'); // a test is not a layout
  assert.deepEqual(
    found().map((f) => [f.level, f.file, /bare text/.test(f.message)]),
    [['warning', 'apps/api/mail.go', true]],
  );
  put(dir, 'apps/api/email.html', '<table width="100%" role="presentation"><tr><td>{{.Body}}</td></tr></table>');
  assert.deepEqual(found(), []);
});

test('emails: only Resend, and Firebase sends nothing itself', () => {
  const dir = project({ platforms: 'api' }, { dependencies: { '@nestjs/core': '12', resend: '6' }, scripts: { check: 'x' } });
  const url = `https://identitytoolkit.googleapis.com/v1/accounts${':sendOob'}Code`; // in two parts, or the check finds this file too
  put(dir, 'src/ok.ts', `post('${url}', { requestType: 'PASSWORD_RESET', returnOobLink: true })`);
  assert.deepEqual(errors(dir), []);
  put(dir, 'src/bad.ts', `post('${url}', { requestType: 'PASSWORD_RESET' })`);
  put(dir, 'apps/api/package.json', { dependencies: { nodemailer: '7' } });
  assert.deepEqual(
    errors(dir, 'emails').map((f) => f.file),
    ['apps/api/package.json', 'src/bad.ts'],
  );
});

test('sign-in: another sign-in service and own passwords are a warning', () => {
  const dir = project({ platforms: 'api,app' });
  const found = () =>
    checkProject(dir)
      .filter((f) => f.rule === 'sign-in')
      .map((f) => [f.level, f.file, f.message.split(':')[0]]);
  put(dir, 'apps/api/auth.go', 'package api\n\nimport "firebase.google.com/go/v4/auth"\n');
  put(dir, 'apps/api/auth_test.go', 'package api\n\nimport "golang.org/x/crypto/bcrypt"\n');
  assert.deepEqual(found(), []);
  put(dir, 'apps/app/package.json', { dependencies: { next: '16', 'better-auth': '1' } });
  put(dir, 'apps/api/password.go', 'package api\n\nimport (\n\t"golang.org/x/crypto/argon2"\n)\n');
  assert.deepEqual(found(), [
    ['warning', 'apps/app/package.json', 'better-auth'],
    ['warning', 'apps/api/password.go', 'golang.org/x/crypto/argon2'],
  ]);
});

test('admin-mcp: the owner can send letters and read the mailbox', () => {
  const dir = project({ platforms: 'api,mcp' });
  const found = () => checkProject(dir).filter((f) => f.rule === 'admin-mcp');
  assert.match(found()[0].message, /send_email.* or .*list_inbox/);
  put(dir, 'apps/mcp/tools_test.go', 'package mcp\n\nvar names = []string{"demo_send_email", "demo_list_inbox"}\n');
  assert.equal(found().length, 1); // a test is not a tool
  put(dir, 'apps/mcp/tools.go', 'package mcp\n\nvar send = Tool{Name: "demo_send_email"}\n');
  assert.deepEqual(
    found().map((f) => [f.level, /send_email/.test(f.message), /list_inbox/.test(f.message)]),
    [['warning', false, true]],
  );
  put(dir, 'apps/mcp/inbox.ts', "server.registerTool('demo_list_inbox', {})");
  assert.deepEqual(found(), []);
});

test('secrets are found, examples are not', () => {
  const dir = project();
  for (const f of ['client_secret_1.json', '.env', 'apps/a/.env.production', 'AuthKey.p8', '.env.example']) put(dir, f, 'x');
  assert.deepEqual(
    errors(dir, 'secrets')
      .map((f) => f.file)
      .sort(),
    ['.env', 'AuthKey.p8', 'apps/a/.env.production', 'client_secret_1.json'],
  );
});

test('Russian docs are a warning', () => {
  const dir = project();
  put(dir, 'docs/guides/a.md', 'Это документ на русском языке, в котором достаточно много букв для проверки.');
  assert.ok(checkProject(dir).some((f) => f.rule === 'english-repo' && f.level === 'warning'));
});

test('workflow triggers', () => {
  assert.deepEqual(triggers('on: push'), { push: {} });
  assert.deepEqual(triggers('on: [push, pull_request]'), { push: {}, pull_request: {} });
  assert.deepEqual(triggers("on:\n  push:\n    # branches: [main]\n    tags: ['v*']\n  workflow_dispatch: # by hand\njobs:\n  pull_request: 1\n"), {
    push: { tags: true },
    workflow_dispatch: {},
  });
  assert.deepEqual(triggers('"on":\n    push:\n        branches:\n            - main\n'), { push: { branches: true } });
});

test('checks in CI are found, builds are not', () => {
  const found = (line) => testCommands(`jobs:\n  a:\n    steps:\n      ${line}`).length;
  for (const l of [
    '- run: pnpm typecheck',
    '- run: pnpm --filter @a/web test',
    '- run: ./gradlew assembleDebug testDebugUnitTest',
    '- run: npx turbo run lint',
    '- run: swift test',
    '- run: pnpm run format:check',
  ])
    assert.equal(found(l), 1, l);
  for (const l of [
    '- run: pnpm build',
    '- name: pnpm test',
    '- run: ./gradlew bundleRelease',
    '- run: pnpm install --frozen-lockfile',
    '# - run: pnpm test',
    '- run: curl -fsS $url/health',
  ])
    assert.equal(found(l), 0, l);
});

test('one version in the plugin, the framework and the detector', () => {
  const root = new URL('../../../', import.meta.url);
  const versions = ['.claude-plugin/plugin.json', 'package.json', 'packages/framework/package.json', 'packages/detector/package.json'].map(
    (f) => JSON.parse(readFileSync(new URL(f, root), 'utf8')).version,
  );
  assert.equal(new Set(versions).size, 1, versions.join(', '));
});

test('the git hook may be called from the hooks of the project', () => {
  const dir = project();
  const call = '#!/bin/sh\n.githooks/pre-push "$@" || exit 1\n';
  const found = () => checkProject(dir).filter((f) => f.rule === 'push-main');
  git(dir, 'config', '--unset', 'core.hooksPath');
  put(dir, '.git/hooks/pre-push', '#!/bin/sh\n# .githooks/pre-push is not called\ngit lfs pre-push "$@"\n');
  assert.equal(found().length, 1);
  put(dir, '.git/hooks/pre-push', call);
  assert.deepEqual(found(), []);
  const lines = [];
  sync(dir, (line) => lines.push(line));
  assert.deepEqual(lines, []);
  assert.throws(() => git(dir, 'config', 'core.hooksPath'));

  git(dir, 'config', 'core.hooksPath', '.husky/_');
  assert.equal(found().length, 1);
  put(dir, '.husky/pre-push', call);
  assert.deepEqual(found(), []);
});

test('sync moves only the version of the detector in "design:check"', () => {
  const dir = project();
  const command = (version) => `npx --yes @eternity-cat/whiskers@${version} detect src --taste own.json`;
  const text = (version) => `{ "name": "x",\n    "scripts": { "check": "x", "prepare": "x", "design:check": "${command(version)}" } }\n`;
  put(dir, 'package.json', text('1.0.1'));
  sync(dir);
  assert.equal(get(dir, 'package.json'), text(DETECTOR.version));
  put(dir, 'package.json', text('99.0.0'));
  sync(dir);
  assert.equal(get(dir, 'package.json'), text('99.0.0'));
});

test('github: a job that calls another workflow has no environment', () => {
  const dir = project({ platforms: 'api' });
  const found = (job) => {
    put(dir, '.github/workflows/x.yml', `on:\n  push:\n    tags: ['v[0-9]+.[0-9]+.[0-9]+']\npermissions:\n  contents: read\njobs:\n  a:\n${job}`);
    return errors(dir, 'github').map((f) => f.message);
  };
  const call = '    permissions:\n      id-token: write\n    uses: ./.github/workflows/y.yml\n';
  assert.deepEqual(found(call), []);
  assert.match(found(`${call}    with:\n      region: \${{ vars.REGION }}\n`).join(), /passes vars\.REGION/);
  assert.match(found('    permissions:\n      id-token: write\n    steps:\n      - uses: actions/checkout@v5\n').join(), /without `environment/);
});

test('setup-node@v5 does not look for pnpm on the runner', () => {
  const dir = project({}, { ...web, packageManager: 'pnpm@12.0.0' });
  const found = (steps) => {
    put(dir, '.github/workflows/x.yml', `on:\n  push:\n    tags: ['v[0-9]+.[0-9]+.[0-9]+']\npermissions:\n  contents: read\njobs:\n  a:\n    steps:\n${steps}`);
    return errors(dir, 'release-by-tag').length;
  };
  const node = '      - uses: actions/setup-node@v5\n        with:\n          node-version: 24\n';
  assert.equal(found(node), 1);
  assert.equal(found(`${node}          package-manager-cache: false\n`), 0);
  assert.equal(found(`      - uses: pnpm/action-setup@v4\n${node}`), 0);
  assert.equal(found(node.replace('@v5', '@v6')), 0);
  edit(dir, () => {});
  put(dir, 'package.json', { ...JSON.parse(get(dir, 'package.json')), packageManager: 'npm@11.0.0' });
  assert.equal(found(node), 0);
});

test('stack: pictures and fonts are ready before the release', async () => {
  const dir = project({ domain: 'demo.com' });
  const found = () =>
    checkProject(dir)
      .filter((f) => /next\/image|next\/font/.test(f.message))
      .map((f) => [f.level, f.file]);
  put(dir, 'src/app/page.tsx', "import Image from 'next/image';\nimport { Inter } from 'next/font/google';\n");
  put(dir, 'next.config.ts', 'export default { images: { unoptimized: false } };\n');
  assert.deepEqual(found(), [
    ['warning', 'src/app/page.tsx'],
    ['warning', 'src/app/page.tsx'],
  ]);
  put(dir, 'src/app/page.tsx', "import Image from 'next/image';\nimport localFont from 'next/font/local';\n");
  put(dir, 'next.config.ts', "export default { images: { loader: 'custom', loaderFile: './src/lib/image-loader.ts' } };\n");
  assert.deepEqual(found(), []);

  addSite(dir, dir, () => {});
  assert.match(get(dir, 'scripts/images.mjs'), /src\/lib\/image-widths\.json/);
  const load = get(dir, 'src/lib/image-loader.ts').match(/return (.*);/)[1];
  const loader = new Function('src', 'width', `return ${load}`);
  assert.equal(loader('/images/a/b.png', 640), '/resized/images/a/b.png-640.webp');
  for (const src of ['/images/logo.svg', '/_next/static/media/a.png', 'https://demo.com/images/a.png']) assert.equal(loader(src, 640), src);
});

test('the workflow of the site checks its own domain', () => {
  const step = (options) => get(project({ preset: 'site', ...options }), '.github/workflows/deploy-web.yml');
  assert.match(step({ domain: 'demo.com' }), /domain="demo\.com"/);
  assert.match(step({}), /domain="" /);
  assert.match(step({}), /package-manager-cache: false/);
});

test('stack: a command line tool is native', () => {
  assert.match(get(project({ platforms: 'web,cli' }), 'AGENTS.md'), /cli: native for each system: Swift on macOS, C# on Windows/);
});
