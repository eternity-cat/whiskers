import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { compareVersions } from './connect.mjs';
import { findBlock, renderBlock } from './block.mjs';
import { HOSTED, UI_PLATFORMS, hasException, readPassport, validatePassport } from './passport.mjs';
import { APPLE, DESIGN_SKILLS, DETECTOR, DOCS, STACK } from './rules.mjs';
import { checkCodexHooks } from './codex.mjs';
import { packageFiles, skillChanged } from './files.mjs';
import { checkGit, checkReleaseReady } from './git.mjs';
import { appleProblem, jobKey, jobs, testCommands, triggers } from './workflow.mjs';

const SECRET_FILE =
  /(^|\/)(\.env(\.(?!example$|sample$|template$)[\w.-]+)?|[^/]*\.(p8|p12|jks|keystore)|[^/]*service-account[^/]*\.json|client_secret[^/]*\.json)$/;

function trackedFiles(dir) {
  try {
    return execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
      cwd: dir,
      encoding: 'utf8',
      maxBuffer: 1 << 28,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .split('\0')
      .filter(Boolean);
  } catch {
    return null;
  }
}

const isRussian = (text) => {
  const cyrillic = (text.match(/[а-яё]/gi) ?? []).length;
  const latin = (text.match(/[a-z]/gi) ?? []).length;
  return cyrillic > 40 && cyrillic > (cyrillic + latin) * 0.2;
};

/** Returns [{ rule, level: 'error' | 'warning', file, message }]. Errors make the CLI exit with 2. */
export function checkProject(dir) {
  const findings = [];
  let p;
  try {
    p = readPassport(dir);
  } catch (e) {
    return [{ rule: 'passport', level: 'error', file: 'project.json', message: e.code === 'ENOENT' ? 'no project.json' : `not valid JSON: ${e.message}` }];
  }
  const invalid = validatePassport(p);
  if (invalid.length) return invalid.map((message) => ({ rule: 'passport', level: 'error', file: 'project.json', message }));

  const add = (rule, level, file, message) => {
    if (!hasException(p, rule)) findings.push({ rule, level, file, message });
  };
  const read = (file) => (existsSync(join(dir, file)) ? readFileSync(join(dir, file), 'utf8') : null);

  const agents = read('AGENTS.md');
  const block = agents && findBlock(agents);
  if (agents === null) add('agents-file', 'error', 'AGENTS.md', 'missing; run `whiskers sync`');
  else if (!block) add('agents-file', 'error', 'AGENTS.md', 'no whiskers block; run `whiskers sync`');
  else if (block !== renderBlock(p)) add('agents-file', 'error', 'AGENTS.md', 'the Whiskers block is out of date or edited by hand; run `whiskers sync`');
  const claude = read('CLAUDE.md');
  if (claude === null) add('agents-file', 'error', 'CLAUDE.md', 'missing; run `whiskers sync`');
  else if (claude.trim() !== '@AGENTS.md') add('agents-file', 'error', 'CLAUDE.md', 'must contain only `@AGENTS.md`; move the rest to AGENTS.md');

  const pkg = read('package.json');
  const script = p.check.match(/^(?:pnpm|npm run|yarn) ([\w:-]+)$/)?.[1];
  if (pkg && script && !JSON.parse(pkg).scripts?.[script])
    add('no-ci-tests', 'error', 'package.json', `no "${script}" script, but project.json says the check is \`${p.check}\``);

  const usesPnpm = Boolean(pkg) && /^pnpm@/.test(JSON.parse(pkg).packageManager ?? '');
  let usesReady = false;
  const wfDir = join(dir, '.github/workflows');
  for (const name of existsSync(wfDir)
    ? readdirSync(wfDir)
        .filter((f) => /\.ya?ml$/.test(f))
        .sort()
    : []) {
    const file = `.github/workflows/${name}`;
    const text = read(file);
    const on = triggers(text);
    if (on.pull_request || on.pull_request_target) add('no-ci-tests', 'error', file, 'runs on pull_request');
    for (const c of testCommands(text)) add('no-ci-tests', 'error', `${file}:${c.line}`, `runs a check in CI: ${c.text}`);
    if (on.push && !(on.push.tags && !on.push.branches)) add('release-by-tag', 'error', file, 'runs on a push to a branch; only a tag may start it');
    if (/^deploy-(web|app|site|website|admin)\.ya?ml$/.test(name) && /\bgcloud (beta )?run deploy\b/.test(text))
      add('stack', 'error', file, 'deploys the web to Cloud Run; the web is on Firebase App Hosting');
    if (/appdistribution:distribute|firebase-distribution/i.test(text))
      add('release-by-tag', 'error', file, 'uses Firebase App Distribution; Android goes only to Internal testing in Google Play');
    if (on.push?.tags && !text.includes('v[0-9]+.[0-9]+.[0-9]+'))
      add('release-by-tag', 'error', file, 'must start only on tags vX.Y.Z: `v[0-9]+.[0-9]+.[0-9]+`');
    const all = jobs(text);
    const ready = all.some((job) => job.text.includes('release-ready.sh'));
    usesReady ||= ready;
    if (on.push?.tags && !ready)
      add(
        'release-by-tag',
        'warning',
        file,
        'does not start with `.github/release-ready.sh`: a tag that is not ready ends in a failed run and an email to the owner',
      );
    for (const job of all) {
      const apple = p.platforms.some((x) => x === 'ios' || x === 'macos') && appleProblem(job, APPLE);
      if (apple) add('apple-sdk', apple.level, `${file}:${job.line}`, `the job "${job.name}" ${apple.message}`);
      const uses = job.text.match(/\bsecrets\.(?!GITHUB_TOKEN\b)\w+|\bvars\.\w+|id-token:\s*write/)?.[0];
      // GitHub does not allow `environment` in a job that calls another workflow: the jobs there have it, and this one only passes the permission on.
      if (jobKey(job, 'uses') !== undefined) {
        const passed = job.text.match(/\bsecrets\.(?!GITHUB_TOKEN\b)\w+|\bvars\.\w+/)?.[0];
        if (passed)
          add(
            'github',
            'error',
            `${file}:${job.line}`,
            `the job "${job.name}" passes ${passed} to another workflow, but it cannot read the environment \`production\`; read it in the jobs of that workflow`,
          );
      } else if (uses && jobKey(job, 'environment') === undefined)
        add('github', 'error', `${file}:${job.line}`, `the job "${job.name}" uses ${uses} without \`environment: production\``);
      if (/actions\/setup-node@v5\b/.test(job.text) && usesPnpm && !/package-manager-cache:\s*['"]?false|pnpm\/action-setup|corepack enable/.test(job.text))
        add(
          'release-by-tag',
          'error',
          `${file}:${job.line}`,
          `the job "${job.name}" fails in setup-node@v5: it looks for pnpm, which the runner does not have; set \`package-manager-cache: false\``,
        );
      if (/\bvars\./.test(jobKey(job, 'if') ?? ''))
        add(
          'github',
          'warning',
          `${file}:${job.line}`,
          `the job "${job.name}" reads vars in its \`if\`, where the variables of the environment may be missing; check them in a step`,
        );
    }
    if (!/^permissions:/m.test(text) && all.some((job) => jobKey(job, 'permissions') === undefined))
      add('github', 'error', file, 'no `permissions`; start with `contents: read`');
    if (on.workflow_dispatch && !/refs\/tags\/|ref_type/.test(text))
      add('release-by-tag', 'warning', file, 'can be started by hand from any branch; add a check that the ref is a tag');
  }

  checkReleaseReady(dir, usesReady, add);

  const files = trackedFiles(dir);
  if (files) {
    for (const f of files) if (SECRET_FILE.test(f)) add('secrets', 'error', f, 'looks like a secret and is not ignored by git');
    for (const f of files) {
      if (!/^(README\.md|AGENTS\.md|docs\/.*\.md|\.github\/.*\.ya?ml)$/.test(f)) continue;
      const text = read(f);
      if (text && isRussian(text)) add('english-repo', 'warning', f, 'is written in Russian');
    }
  }

  checkGit(dir, add);
  checkStack(dir, p, files, read, add);
  checkPictures(dir, files ?? [], read, add);
  checkFirebase(p, files, read, add);
  checkEmails(dir, files, read, add);
  checkSignIn(dir, files, read, add);
  checkAdminMcp(files, read, add);
  checkDomains(p, files, read, add);
  checkDocs(dir, files, read, add);
  if (p.platforms.includes('web')) checkSeoFiles(files ?? [], add);
  checkReleaseNotes(dir, files, read, add);
  checkPlugin(read, add);
  checkDesign(dir, p, read, add);
  checkMotion(dir, p, files, read, add);
  checkCodexHooks(p, read, add);
  if (!p.buildHost && p.platforms.some((x) => x === 'windows' || x === 'android'))
    add('native-builds', 'warning', 'project.json', 'no "buildHost": the computer that builds the Windows and Android apps');
  if (!p.sentryOrg && p.platforms.some((x) => x !== 'cli')) add('sentry', 'warning', 'project.json', 'no "sentryOrg": the organization in Sentry');
  if (p.platforms.some((x) => UI_PLATFORMS.includes(x)) && !p.figma) add('figma-first', 'warning', 'project.json', 'no "figma" link');
  return findings;
}

/** A command line tool may be in Go too, so its module does not count as a backend. */
const GO_MODULE = /^(?!(.*\/)?cli\/)(.*\/)?go\.mod$/;
const MCP_SDK = '@modelcontextprotocol/sdk';
/** A direct dependency in go.mod: the module itself, its major version (/v5) or a module below it. */
const goRequires = (mod, name) =>
  mod.split('\n').some((line) => {
    const [path, version] = line
      .trim()
      .replace(/^require\s+/, '')
      .split(/\s+/);
    return version?.startsWith('v') && !line.includes('// indirect') && (path === name || path.startsWith(`${name}/`));
  });

function checkStack(dir, p, files, read, add) {
  const packages = packageFiles(dir).map((f) => {
    const { dependencies = {}, devDependencies = {} } = JSON.parse(read(f));
    return { f, deps: { ...dependencies, ...devDependencies } };
  });
  const forbid = (names, message) => {
    for (const { f, deps } of packages) for (const n of names) if (n in deps) add('stack', 'error', f, `${n}: ${message}`);
  };
  forbid(STACK.otherWeb, `web is ${STACK.platforms.web}`);
  forbid(STACK.otherQuery, 'server data in the browser goes through TanStack Query');
  forbid(STACK.otherNative, 'apps are native: Swift, Kotlin, WinUI 3 with C#');
  forbid(STACK.otherDatabase, 'the database is Firestore');
  forbid(STACK.otherAnalytics, 'analytics is Google Analytics');
  forbid(STACK.otherMonitoring, 'errors and speed go to Sentry');
  forbid(STACK.otherInfra, `infrastructure is ${STACK.common}`);
  for (const f of files ?? [])
    if (STACK.otherHosting.includes(f.split('/').pop()))
      add('stack', 'error', f, 'the web is on Firebase App Hosting, the API and the MCP server are on Cloud Run');
  const site = packages.find((x) => 'next' in x.deps);
  if (site && p.platforms.includes('web') && !files?.some((f) => /(^|\/)apphosting\.yaml$/.test(f)))
    add('stack', 'error', site.f, 'no apphosting.yaml; the web is on Firebase App Hosting');
  const modules = (files ?? []).filter((f) => GO_MODULE.test(f));
  for (const f of modules) for (const n of STACK.otherGoDatabase) if (goRequires(read(f) ?? '', n)) add('stack', 'error', f, `${n}: the database is Firestore`);
  // A live service in TypeScript stays until the owner asks to rewrite it, so it is a warning.
  const old = packages.filter((x) => (p.platforms.includes('api') && '@nestjs/core' in x.deps) || (p.platforms.includes('mcp') && MCP_SDK in x.deps));
  for (const { f } of old) add('stack', 'warning', f, 'a backend in TypeScript; new services are in Go');
  if (p.platforms.includes('api') && !modules.length && !packages.some((x) => '@nestjs/core' in x.deps))
    add('stack', 'error', 'project.json', 'platform "api", but there is no go.mod');
  const routes = (files ?? []).filter((f) => /(^|\/)app\/api\/(.*\/)?route\.[jt]s$/.test(f) && existsSync(join(dir, f)));
  if (routes.length)
    add(
      'stack',
      'error',
      routes[0].replace(/app\/api\/.*$/, 'app/api/'),
      `API inside Next.js (${routes.length} route files); the API is ${STACK.platforms.api}`,
    );
  if (!p.platforms.includes('web')) return;
  const next = packages.filter((x) => 'next' in x.deps);
  if (!next.length) add('stack', 'error', 'package.json', 'platform "web", but no package uses next');
  for (const { f, deps } of next) if (!('typescript' in deps)) add('stack', 'error', f, 'Next.js without TypeScript');
  if (next.length && !packages.some((x) => '@tanstack/react-query' in x.deps))
    add('stack', 'warning', next[0].f, 'no @tanstack/react-query; needed as soon as the browser loads server data');
}

/** What the small server of App Hosting should not do on a visit, and what should not be downloaded during a release. */
function checkPictures(dir, files, read, add) {
  const apps = packageFiles(dir)
    .filter((f) => 'next' in (JSON.parse(read(f)).dependencies ?? {}))
    .map((f) => dirname(f))
    .sort((a, b) => b.length - a.length);
  const seen = { image: new Map(), font: new Map() };
  for (const f of files) {
    if (!/\.[jt]sx?$/.test(f)) continue;
    const app = apps.find((a) => a === '.' || f.startsWith(`${a}/`));
    const text = app !== undefined && read(f);
    if (!text) continue;
    if (/\bfrom\s+['"]next\/image['"]/.test(text) && !seen.image.has(app)) seen.image.set(app, f);
    if (/\bfrom\s+['"]next\/font\/google['"]/.test(text) && !seen.font.has(app)) seen.font.set(app, f);
  }
  for (const [app, f] of seen.image) {
    const config = files.find((x) => dirname(x) === app && /(^|\/)next\.config\.\w+$/.test(x));
    if (!/\bloaderFile\b/.test((config && read(config)) || ''))
      add('stack', 'warning', f, 'next/image without a `loaderFile`: make smaller copies during the build, see app-hosting.md in the skill `new`');
  }
  for (const f of seen.font.values())
    add('stack', 'warning', f, 'next/font/google downloads the font during the build, and a failed download stops the release; use next/font/local');
}

/** Signs of a client Firebase SDK other than Analytics (and Messaging on Android): [file name, text]. `firebase-admin` is the server one and is fine. */
const CLIENT_FIREBASE = [
  [/\.(m?[jt]sx?|vue|svelte|astro)$/, /(?:^\s*(?:import|export)\b[^'"]*|\b(?:import|require)\(\s*)['"](@?firebase\/(?:compat\/)?(?!app['"]|analytics)[\w-]+)/m],
  [/\.swift$/, /^\s*(?:@\w+ )?import (Firebase(?!Core|Analytics)[A-Z]\w*)/m],
  [
    /(^|\/)(project\.yml|Package\.swift|Podfile)$/,
    /\b(Firebase\/?(?:ABTesting|AILogic|AppCheck|Auth|Crashlytics|DataConnect|Database|Firestore|Functions|InAppMessaging|Messaging|Performance|RemoteConfig|Storage))\b/,
  ],
  [/\.kts?$/, /^\s*import (com\.google\.firebase\.(?!analytics|messaging|ktx)[a-z]+)\./m],
  [/\.(gradle|gradle\.kts|versions\.toml)$/, /\b(firebase-(?!bom|common|analytics|messaging)[a-z]+)/],
];
/** Where the two services are visible once they are connected: platform -> [file name, text]. */
const APPLE_FILES = /(\.swift|project\.yml|Package\.swift|Podfile)$/;
const GRADLE_FILES = /\.(gradle|gradle\.kts|versions\.toml)$/;
const DOTNET_FILES = /\.(csproj|props)$/;
const ANALYTICS = {
  web: [/\.(m?[jt]sx?)$/, /firebase\/analytics/],
  app: [/\.(m?[jt]sx?)$/, /firebase\/analytics/],
  ios: [APPLE_FILES, /Firebase\/?Analytics/],
  macos: [APPLE_FILES, /Firebase\/?Analytics/],
  android: [GRADLE_FILES, /firebase[-.]analytics/],
};
const SENTRY = {
  web: [/(^|\/)package\.json$/, /"@sentry\/nextjs"/],
  app: [/(^|\/)package\.json$/, /"@sentry\/nextjs"/],
  admin: [/(^|\/)package\.json$/, /"@sentry\/nextjs"/],
  api: [/(^|\/)(package\.json|go\.mod)$/, /"@sentry\/nestjs"|github\.com\/getsentry\/sentry-go\b/],
  mcp: [/(^|\/)(package\.json|go\.mod)$/, /"@sentry\/(node|nestjs)"|github\.com\/getsentry\/sentry-go\b/],
  ios: [APPLE_FILES, /sentry-cocoa|^\s*import Sentry\b/m],
  macos: [APPLE_FILES, /sentry-cocoa|^\s*import Sentry\b/m],
  android: [GRADLE_FILES, /\bio\.sentry\b/],
  windows: [DOTNET_FILES, /Include="Sentry(\.[\w.]+)?"/],
};
const without = (signs, p, files, read) =>
  p.platforms.filter((x) => signs[x] && !(files ?? []).some((f) => signs[x][0].test(f) && signs[x][1].test(read(f) ?? '')));

function checkFirebase(p, files, read, add) {
  for (const f of files ?? [])
    for (const [name, sign] of CLIENT_FIREBASE) {
      const found = name.test(f) && read(f)?.match(sign);
      if (found)
        add(
          'firebase',
          'error',
          f,
          `${found[1]}: the client SDK is only for Analytics; ${/crashlytics|perf/i.test(found[1]) ? 'errors and speed go to Sentry' : 'the rest goes through the API'}`,
        );
    }
  const quiet = without(ANALYTICS, p, files, read);
  if (quiet.length) add('firebase', 'warning', 'project.json', `no Google Analytics (Firebase SDK): ${quiet.join(', ')}`);
  const blind = without(SENTRY, p, files, read);
  if (blind.length) add('sentry', 'warning', 'project.json', `no Sentry: ${blind.join(', ')}`);
}

/** Sending through Gmail: the address of the call or the scope. Reading the support mailbox is allowed. */
const GMAIL_SENDS = /gmail\/v1\/users\/[^\s'"`]+\/messages\/send\b|auth\/gmail\.send\b/;

function checkEmails(dir, files, read, add) {
  for (const f of packageFiles(dir)) {
    const { dependencies = {}, devDependencies = {} } = JSON.parse(read(f));
    for (const n of STACK.otherMail) if (n in dependencies || n in devDependencies) add('emails', 'error', f, `${n}: email goes through Resend`);
  }
  for (const f of files ?? []) {
    const text = /\.(m?[jt]s|go)$/.test(f) ? read(f) : null;
    if (text && GMAIL_SENDS.test(text)) add('emails', 'error', f, 'sends through the Gmail API: email goes through Resend, Gmail may only be read');
    if (GO_MODULE.test(f)) for (const n of STACK.otherGoMail) if (goRequires(read(f) ?? '', n)) add('emails', 'error', f, `${n}: email goes through Resend`);
    if (text && /accounts:sendOobCode\b/.test(text) && !/\breturnOobLink\b/.test(text))
      add('emails', 'error', f, 'accounts:sendOobCode without returnOobLink: Firebase sends its own email');
  }
  const own = (files ?? []).filter((f) => /\.(m?[jt]sx?|go|html?|tmpl|gohtml|mjml)$/.test(f) && !NOT_PRODUCT.test(f));
  const sender = own.find((f) => /\.(m?[jt]s|go)$/.test(f) && /api\.resend\.com/.test(read(f) ?? ''));
  if (sender && !own.some((f) => EMAIL_LOOK.test(read(f) ?? '')))
    add('emails', 'warning', sender, 'no email layout found (a table with role="presentation"): emails go out as bare text, not in the look of the project');
}

/** Packages of Go that keep passwords. */
const GO_PASSWORD_HASH = /"(golang\.org\/x\/crypto\/(?:bcrypt|argon2|scrypt))"/;

/** Only warnings: a live product keeps its sign-in until its accounts are moved. */
function checkSignIn(dir, files, read, add) {
  const firebase = 'accounts and passwords are in Firebase Authentication, behind the API';
  for (const f of packageFiles(dir)) {
    const { dependencies = {} } = JSON.parse(read(f));
    for (const n of [...STACK.otherSignIn, ...STACK.passwordHash]) if (n in dependencies) add('sign-in', 'warning', f, `${n}: ${firebase}`);
  }
  for (const f of files ?? []) {
    const found = f.endsWith('.go') && !NOT_PRODUCT.test(f) && read(f)?.match(GO_PASSWORD_HASH);
    if (found) add('sign-in', 'warning', f, `${found[1]}: ${firebase}`);
  }
}

/** Tests and tools of agents are not the product. */
const NOT_PRODUCT = /(\.|_)(test|spec)\.|(^|\/)(tests?|docs|\.agents|\.claude)\//;

/** The layout of an email: a table for looks only, or a library that makes one. */
const EMAIL_LOOK = /<table[^>]*role=\\?["']presentation|<mjml\b|@react-email\//;

/** Tools of the admin MCP server, with the name of the project in front or without it. */
const SENDS_LETTERS = /['"`](?:\w+_)?send_email['"`]/;
const READS_LETTERS = /['"`](?:\w+_)?(?:list_inbox|read_email)['"`]/;

/** Only the names of the tools are seen, not who may call them or whether the server is on. */
function checkAdminMcp(files, read, add) {
  const code = (files ?? [])
    .filter((f) => /\.(m?[jt]s|go)$/.test(f) && !/(\.|_)(test|spec)\.|(^|\/)(tests?|\.agents|\.claude)\//.test(f))
    .map((f) => read(f) ?? '');
  const missing = [
    [SENDS_LETTERS, 'sends a letter (`send_email`)'],
    [READS_LETTERS, 'reads the support mailbox (`list_inbox`, `read_email`)'],
  ].filter(([tool]) => !code.some((text) => tool.test(text)));
  if (missing.length) add('admin-mcp', 'warning', 'project.json', `no tool of an admin MCP server that ${missing.map(([, what]) => what).join(' or ')}`);
}

/** The web app behind the sign-in, inside another Next.js app. `apps/app` and `apps/admin` have no such folder: they start at the root. */
const APP_PAGES = /^(.*\/)?app\/(?:\([^/]+\)\/)*(app|dashboard)\/(?:.+\/)?page\.[jt]sx?$/;

function checkDomains(p, files, read, add) {
  const inside = new Set((files ?? []).flatMap((f) => (APP_PAGES.test(f) ? [f.replace(APP_PAGES, (_, root = '', name) => `${root}app/${name}/`)] : [])));
  for (const at of inside)
    add(
      'domains',
      'error',
      at,
      `the web app is inside another one; it is a separate app on app.${p.domain ?? 'project.com'}, and the site is only public pages`,
    );
  if (p.platforms.some((x) => x !== 'cli') && !p.platforms.includes('web'))
    add('domains', 'warning', 'project.json', 'no "web" in platforms: every project has a site');
  if (!p.platforms.some((x) => HOSTED.includes(x))) return;
  if (!p.domain) return add('domains', 'warning', 'project.json', 'no "domain"');
  const path = new RegExp(`(?<![\\w.-])(?:(?:app|www)\\.)?${p.domain.replaceAll('.', '\\.')}/(api|mcp|admin|app)(?![\\w-])`);
  const mcpPath = new RegExp(`(?<![\\w.-])mcp\\.${p.domain.replaceAll('.', '\\.')}/mcp(?![\\w-])`);
  for (const f of files ?? []) {
    if (!/\.(m?[jt]sx?|json|ya?ml|swift|kts?|cs|plist|xml|xcconfig|env\.example)$/.test(f) || /(^|\/)(pnpm-lock\.yaml|package-lock\.json)$/.test(f)) continue;
    const text = read(f);
    if (text && mcpPath.test(text)) add('domains', 'error', f, `uses mcp.${p.domain}/mcp; the MCP address is mcp.${p.domain}, without a path`);
    const found = text?.match(path);
    if (found) add('domains', 'error', f, `uses ${found[0]}; the address is ${found[1]}.${p.domain}`);
  }
}

/** Only that the files exist. What is in them is checked on the running site: `whiskers seo`. */
function checkSeoFiles(files, add) {
  if (!files.some((f) => /(^|\/)app\/(.+\/)?page\.[jt]sx?$/.test(f))) return; // no site yet
  for (const [name, pattern] of [
    ['robots.txt', /(^|\/)(app\/robots\.[jt]s|(public|app)\/robots\.txt)$/],
    ['sitemap.xml', /(^|\/)(app\/(.+\/)?sitemap\.[jt]s|(public|app)\/sitemap\.xml|app\/sitemap\.xml\/route\.[jt]s)$/],
    ['llms.txt', /(^|\/)(public\/llms\.txt|app\/llms\.txt\/route\.[jt]s)$/],
  ])
    if (!files.some((f) => pattern.test(f))) add('seo', 'error', name, 'the site has none; `whiskers site <folder of the app>` adds it');
}

function checkReleaseNotes(dir, files, read, add) {
  const released = (files ?? []).some((f) => /^docs\/releases\/v[^/]+\.md$/.test(f));
  if (released && !files.some((f) => /(^|\/)app\/(.+\/)?releases\/page\.[jt]sx?$/.test(f) && existsSync(join(dir, f))))
    add('release-notes', 'error', 'docs/releases', 'the site has no page /releases that shows them');
  for (const f of (files ?? []).filter((x) => x.startsWith('docs/releases/') && existsSync(join(dir, x)))) {
    const name = f.slice('docs/releases/'.length);
    const version = name.match(/^(v\d+\.\d+\.\d+)\.md$/)?.[1];
    if (!version && name !== 'next.md') {
      if (name.endsWith('.md')) add('release-notes', 'error', f, 'a release note is named vX.Y.Z.md, and the one being collected is next.md');
      continue;
    }
    const text = read(f);
    if (!/^## (New|Improved|Fixed)$/m.test(text)) add('release-notes', 'error', f, 'no `## New`, `## Improved` or `## Fixed`');
    if (!version) continue;
    const head = text.match(/^---\n([\s\S]*?)\n---\n/)?.[1] ?? '';
    const value = (key) => head.match(new RegExp(`^${key}: *["']?(.+?)["']? *$`, 'm'))?.[1];
    const missing = ['version', 'date', 'title', 'platforms'].filter((key) => !value(key));
    if (missing.length) add('release-notes', 'error', f, `the header has no ${missing.join(', ')}`);
    else if (value('version') !== version) add('release-notes', 'error', f, `the header says ${value('version')}`);
  }
}

function checkDocs(dir, files, read, add) {
  for (const [file, what] of Object.entries(DOCS.files)) if (read(`docs/${file}`) === null) add('docs', 'error', `docs/${file}`, `missing: ${what}`);
  const all = (files ?? []).filter((f) => f.startsWith('docs/') && existsSync(join(dir, f)));
  const extra = new Set();
  for (const f of all) {
    const [, first, ...rest] = f.split('/');
    if (rest.length ? !(first in DOCS.folders) : !(first in DOCS.files) && !first.startsWith('.')) extra.add(rest.length ? `docs/${first}/` : f);
  }
  for (const f of extra) add('docs', 'error', f, `not in the common structure; move it to one of: ${Object.keys(DOCS.folders).join(', ')}`);
  const registry = read('docs/features/index.md');
  if (registry !== null)
    for (const f of all) {
      const name = f.match(/^docs\/features\/([^/]+\.md)$/)?.[1];
      if (name && name !== 'index.md' && !registry.includes(name)) add('docs', 'error', f, 'not listed in docs/features/index.md');
    }
}

/** The first version of Lenis with `smoothKeyboard`: before it the keys do nothing right after the wheel. */
const LENIS = '1.3.32';

/** The web app and the panels of the team are not the site: they keep the normal scroll. */
const WORK_SCREENS = /(^|\/)(app|admin|office)\/package\.json$/;

/** One animation library, Lenis on the site, and "reduce motion" is respected in every web package that animates something. */
const ANIMATES = /@keyframes\s|\banimation-timeline:|['"]motion\/react(-m)?['"]|<ViewTransition\b|['"]@react-three\/fiber['"]|<video\b[^>]*\bauto[pP]lay\b/;
const REDUCES = /prefers-reduced-motion|\bmotion-(reduce|safe):|\breducedMotion\b|\buseReducedMotion\b/;
function checkMotion(dir, p, files, read, add) {
  const packages = packageFiles(dir);
  const all = packages.map((f) => [f, JSON.parse(read(f)).dependencies ?? {}]);
  const site = p.platforms.includes('web') && all.find(([f, deps]) => 'next' in deps && !WORK_SCREENS.test(f));
  if (site && !all.some(([, deps]) => 'lenis' in deps)) add('motion', 'warning', site[0], 'no `lenis`: the pages of the site scroll smoothly with it');
  for (const [f, deps] of all) {
    for (const n of STACK.otherScroll) if (n in deps) add('motion', 'warning', f, `${n}: smooth scroll is made with \`lenis\``);
    const version = deps.lenis?.match(/\d+\.\d+\.\d+/)?.[0];
    if (version && compareVersions(version, LENIS) < 0)
      add('motion', 'warning', f, `lenis ${version} is too old for the settings in the skill \`motion\`: use ${LENIS} or newer`);
  }
  for (const f of files ?? []) {
    const text = /\.(m?[jt]sx?|astro|html)$/.test(f) && !/\.min\./.test(f) ? read(f) : null;
    if (!text || !/\bnew Lenis\(/.test(text)) continue;
    const missing = [
      [/\bsmoothKeyboard\b/, 'keys right after the wheel (`smoothKeyboard`)'],
      [/['"`](traverse|popstate)['"`]/, 'Back while the page glides (`reset()` on `navigate`)'],
    ].filter(([sign]) => !sign.test(text));
    if (/\banchors\s*:\s*(true|\{)/.test(text))
      add('motion', 'warning', f, 'Lenis with `anchors`: Back after a link inside the page loses the place, take the code from the skill `motion`');
    if (missing.length) add('motion', 'warning', f, `Lenis without ${missing.map(([, what]) => what).join(' and ')}: take the code from the skill \`motion\``);
  }
  for (const f of packages) {
    const { dependencies = {}, devDependencies = {} } = JSON.parse(read(f));
    for (const n of STACK.otherMotion) if (n in dependencies || n in devDependencies) add('motion', 'error', f, `${n}: the animation library is \`motion\``);
    if (!('next' in dependencies)) continue;
    const root = f.slice(0, -'package.json'.length);
    const sources = (files ?? []).filter((x) => x.startsWith(root) && /\.(css|scss|[jt]sx?)$/.test(x)).map((x) => [x, read(x) ?? '']);
    const animated = sources.find(([, text]) => ANIMATES.test(text));
    if (animated && !sources.some(([, text]) => REDUCES.test(text)))
      add('motion', 'warning', animated[0], 'animates, but nothing in this package looks at prefers-reduced-motion');
  }
}

function checkPlugin(read, add) {
  let settings;
  try {
    settings = JSON.parse(read('.claude/settings.json') ?? '{}');
  } catch {
    return add('agents-file', 'error', '.claude/settings.json', 'not valid JSON');
  }
  if (settings.enabledPlugins?.['whiskers@whiskers'] !== true)
    add('agents-file', 'error', '.claude/settings.json', 'the whiskers plugin is not enabled; run `whiskers sync`');
}

function checkDesign(dir, p, read, add) {
  for (const s of DESIGN_SKILLS)
    if (read(`.agents/skills/${s}/SKILL.md`) === null) add('design', 'error', `.agents/skills/${s}`, 'missing; run `whiskers sync`');
    else if (skillChanged(dir, s)) add('design', 'warning', `.agents/skills/${s}`, 'differs from the skill in Whiskers; run `whiskers sync`');
  const taste = read('design/taste.md');
  for (const f of ['design/taste.md', 'design/taste.json'])
    if (read(f) === null) add('design', 'error', f, 'missing; run `whiskers sync`, then the `taste-init` skill');
  if (taste && /Draft: waiting for taste-init/.test(taste))
    add('design', 'warning', 'design/taste.md', 'still a draft; run the `taste-init` skill with the owner');
  if (!p.platforms.includes('web')) return;
  const scripts = packageFiles(dir).flatMap((f) => {
    const script = JSON.parse(read(f)).scripts?.['design:check'];
    return script ? [{ f, script }] : [];
  });
  if (!scripts.length) add('design', 'error', 'package.json', 'no "design:check" script in any package; run `whiskers sync`');
  for (const { f, script } of scripts) {
    const version = script.match(/@eternity-cat\/whiskers@([\d.]+)/)?.[1];
    if (version && version !== DETECTOR.version) add('design', 'warning', f, `design:check uses the detector ${version}, now it is ${DETECTOR.version}`);
    const npmrc = join(dirname(f), '.npmrc');
    if (/^@eternity-cat:registry=.*npm\.pkg\.github\.com/m.test(read(npmrc) ?? ''))
      add('design', 'error', npmrc, 'sends @eternity-cat to GitHub Packages, which needs a token; Whiskers is on npmjs.com now, remove the line');
  }
}
