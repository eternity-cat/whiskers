import { cpSync, existsSync, readFileSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { putBlock, renderBlock } from './block.mjs';
import { installCodexHooks } from './codex.mjs';
import { listFiles, packageFiles, readJsonFile, skillChanged, write, writeJson } from './files.mjs';
import { addReleaseReady, ignoreWorktrees, protectMain } from './git.mjs';
import { PASSPORT, hasException, readPassport, validatePassport } from './passport.mjs';
import { compareVersions } from './connect.mjs';
import { DESIGN_SKILLS, DETECTOR, REPO, ROOT, VERSION } from './rules.mjs';

const fill = (text, p) =>
  text
    .replaceAll('{{name}}', p.name)
    .replaceAll('{{summary}}', p.summary)
    .replaceAll('{{check}}', p.check)
    .replaceAll('{{domain}}', p.domain ?? '')
    .replaceAll('{{app}}', p.app ?? 'apps/web')
    .replaceAll('{{date}}', new Date().toISOString().slice(0, 10));

/** Copies templates that the project does not have yet. Never overwrites. */
export function addMissing(from, dir, p, log, accept = () => true) {
  for (const f of listFiles(from)) {
    const name = f.replace(/(^|\/)_/g, '$1.'); // "_gitignore" in Whiskers is ".gitignore" in the project
    if (!accept(name) || existsSync(join(dir, name))) continue;
    write(join(dir, name), fill(readFileSync(join(from, f), 'utf8'), p));
    log(`added ${name}`);
  }
}

/** The ready files of a site: metadata, sitemap, robots.txt, llms.txt and the release notes. */
export function addSite(dir, app, log) {
  const p = readPassport(dir);
  if (!p.domain) throw new Error('project.json has no "domain"; the addresses of the site need it');
  if (!existsSync(join(app, 'src/app'))) throw new Error(`${app} has no src/app; give the folder of the Next.js app`);
  const inQuotes = (text) => text.replace(/['\\]/g, '\\$&');
  addMissing(join(ROOT, 'templates/site'), app, { ...p, name: inQuotes(p.name), summary: inQuotes(p.summary), app: relative(dir, app) || '.' }, log);
  addBackend(dir, relative(dir, app), log);
}

/** Tells the Firebase CLI which folder is the site. The rest of firebase.json, for example Firestore, stays as it is. */
function addBackend(dir, rootDir, log) {
  const file = join(dir, 'firebase.json');
  const config = existsSync(file) ? readJsonFile(file) : {};
  const backends = [config.apphosting ?? []].flat();
  const same = (path) => (path ?? '').replace(/^\.?\/|\/$/g, '') === rootDir;
  if (backends.some((b) => same(b.rootDir))) return;
  const ignore = ['node_modules', '.git', '.github', '.claude', '.next', '.turbo', 'firebase-debug.log', 'firebase-debug.*.log'];
  config.apphosting = [...backends, { backendId: basename(rootDir) || 'web', rootDir: rootDir || '/', alwaysDeployFromSource: true, ignore }];
  writeJson(file, config);
  log('added the site to firebase.json');
}

export function sync(dir, log = () => {}) {
  const p = readPassport(dir);
  const invalid = validatePassport(p);
  if (invalid.length) throw new Error(`project.json: ${invalid.join('; ')}`);
  if (/^\d+\.\d+\.\d+$/.test(p.whiskers) && compareVersions(p.whiskers, VERSION) > 0)
    throw new Error(`this project has the rules of Whiskers ${p.whiskers}, and this is ${VERSION}: update the plugin first`);
  if (p.whiskers !== VERSION) {
    log(`whiskers ${p.whiskers} -> ${VERSION}`);
    p.whiskers = VERSION;
    writeJson(join(dir, PASSPORT), p);
  }

  // Until someone compares the project with the rules, it gets only the rules and the hooks: no new docs, design files or scripts.
  const adopted = p.adopted !== false;
  const agentsFile = join(dir, 'AGENTS.md');
  const claudeFile = join(dir, 'CLAUDE.md');
  const before = existsSync(agentsFile) ? readFileSync(agentsFile, 'utf8') : `# ${p.name}\n\n${p.summary}\n`;
  const after = putBlock(before, renderBlock(p));
  if (after !== before || !existsSync(agentsFile)) {
    write(agentsFile, after);
    log('updated AGENTS.md');
  }
  if (!existsSync(claudeFile)) {
    write(claudeFile, '@AGENTS.md\n');
    log('added CLAUDE.md');
  } else if (!adopted && !/^@AGENTS\.md\s*$/m.test(readFileSync(claudeFile, 'utf8'))) {
    write(claudeFile, `@AGENTS.md\n\n${readFileSync(claudeFile, 'utf8')}`);
    log('CLAUDE.md now starts with "@AGENTS.md"; its own text is kept');
  } else if (adopted && readFileSync(claudeFile, 'utf8').trim() !== '@AGENTS.md') {
    log('CLAUDE.md has its own text: move it to AGENTS.md and leave only "@AGENTS.md" (not changed)');
  }

  connectPlugin(dir, log);
  if (!hasException(p, 'push-main')) protectMain(dir, log);
  if (adopted && !hasException(p, 'release-by-tag')) addReleaseReady(dir, log);
  installCodexHooks(dir, p, log);
  if (!hasException(p, 'worktree')) ignoreWorktrees(dir, log);
  copySkills(dir, log);
  if (!adopted) return;
  addMissing(join(ROOT, 'templates/design'), join(dir, 'design'), p, (m) => log(m.replace('added ', 'added design/')));
  if (!hasException(p, 'docs')) addMissing(join(ROOT, 'templates/docs'), join(dir, 'docs'), p, (m) => log(m.replace('added ', 'added docs/')));
  if (p.platforms.includes('web')) addDesignCheck(dir, log);
}

function connectPlugin(dir, log) {
  const file = join(dir, '.claude/settings.json');
  const settings = existsSync(file) ? readJsonFile(file) : {};
  const before = JSON.stringify(settings);
  settings.enabledPlugins = { ...settings.enabledPlugins, 'whiskers@whiskers': true };
  settings.extraKnownMarketplaces = { whiskers: { source: { source: 'github', repo: 'eternity-cat/whiskers' } }, ...settings.extraKnownMarketplaces };
  if (JSON.stringify(settings) === before) return;
  writeJson(file, settings);
  log('updated .claude/settings.json: whiskers is enabled');
}

/** Only the version changes: the rest of the command and the formatting of the file belong to the project. */
function updateDetector(file, name, log) {
  const text = readFileSync(file, 'utf8');
  const next = text.replace(/("design:check"\s*:\s*"[^"\n]*@eternity-cat\/whiskers@)(\d+\.\d+\.\d+)(?=[\s"])/g, (all, before, version) =>
    compareVersions(version, DETECTOR.version) < 0 ? before + DETECTOR.version : all,
  );
  if (next === text) return;
  write(file, next);
  log(`"design:check" in ${name} uses the detector ${DETECTOR.version}`);
}

/** "design:check" goes to the first package with a web framework. */
function addDesignCheck(dir, log) {
  const files = packageFiles(dir);
  const ready = files.filter((f) => readJsonFile(join(dir, f)).scripts?.['design:check']);
  for (const f of ready) updateDetector(join(dir, f), f, log);
  if (ready.length) return;
  // Only real dependencies count: an API may have vite among its test tools.
  const web = ['next', 'astro'].map((d) => files.find((f) => d in (readJsonFile(join(dir, f)).dependencies ?? {}))).find(Boolean);
  if (!web) return log('no web package yet: run `whiskers sync` again after you create it, to get "design:check"');
  const at = join(dir, dirname(web));
  const pkg = readJsonFile(join(dir, web));
  const source = ['src', 'app'].find((d) => existsSync(join(at, d))) ?? '.';
  pkg.scripts = { ...pkg.scripts, 'design:check': `npx --yes ${DETECTOR.package}@${DETECTOR.version} detect ${source}` };
  writeJson(join(dir, web), pkg);
  log(`added "design:check" to ${web}`);
}

/** Claude Code gets the skills from the plugin. Codex reads them from .agents/skills. */
function copySkills(dir, log) {
  const old = [...DESIGN_SKILLS, 'whiskers-plan'].filter((s) => skillChanged(dir, s));
  if (!old.length) return;
  for (const s of old) cpSync(join(REPO, 'skills', s), join(dir, '.agents/skills', s), { recursive: true });
  log(`updated .agents/skills: ${old.join(', ')}`);
}
