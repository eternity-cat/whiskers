// From Whiskers: after an agent creates a Firebase app, an API key, a service account or a GitHub secret, it cannot finish until they follow the rules.
// Claude Code and Codex run this after a shell command (PostToolUse) and when the agent is about to stop (Stop). It only reads.
// When the agent opens the page of OAuth clients in a browser, it repeats their rule: Google has no command that could check them.
// By hand: node cloud-setup.mjs <project id>. Do not edit the copy in a project: `whiskers sync` writes it.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const OAUTH_PAGE = /console\.cloud\.google\.com\/(?:auth\/clients|apis\/credentials)/;
const OAUTH_RULE =
  'whiskers, rule "oauth-clients": name the clients exactly "Web OAuth Client", "iOS OAuth Client", "Android OAuth Client", "Desktop OAuth Client". Fill in the limits: exact redirect URIs and JavaScript origins for the web, bundle ID and Team ID for iOS, package name and SHA-1 for Android. No localhost or 127.0.0.1 in any field. After saving, open the client again and compare every field. The secret goes to Secret Manager.';

const OLD_PROJECT =
  'Fix only what you have just made. Do not rename, limit, move or delete a key, account, secret or setting that was here before: installed apps and workflows may use it. Tell the owner about those.';

const COMMON = ['firebase', 'logging', 'firebaseinstallations'];
const KEYS = {
  'Web API Key': { services: COMMON, client: (r) => r.browserKeyRestrictions?.allowedReferrers, kind: 'Websites' },
  'iOS API Key': { services: COMMON, client: (r) => r.iosKeyRestrictions?.allowedBundleIds, kind: 'iOS apps' },
  'Android API Key': {
    services: [...COMMON, 'fcmregistrations'],
    client: (r) => r.androidKeyRestrictions?.allowedApplications,
    kind: 'Android apps',
  },
  'Server API Key': { services: ['identitytoolkit', 'securetoken'] },
};

/** What is wrong with the keys, as a list of sentences. `keys` is the JSON of `gcloud services api-keys list`. */
export function problems(keys) {
  const found = [];
  for (const key of keys) {
    const name = key.displayName || key.name;
    const r = key.restrictions ?? {};
    const services = (r.apiTargets ?? []).map((t) => t.service.replace('.googleapis.com', ''));
    if (!services.length) found.push(`"${name}" works with every API: no API restrictions`);
    const rule = KEYS[name];
    if (!rule) {
      if (/auto created by Firebase/i.test(name) || services.includes('firebaseinstallations'))
        found.push(
          `"${name}" must be named "Web API Key", "iOS API Key" or "Android API Key" and get both limits: API restrictions and application restrictions`,
        );
      continue;
    }
    const extra = services.filter((s) => !rule.services.includes(s));
    if (extra.length) found.push(`"${name}" has extra services: ${extra.join(', ')}`);
    if (!rule.client) continue;
    const clients = rule.client(r) ?? [];
    if (!clients.length) found.push(`"${name}" has no application restriction of the kind "${rule.kind}"`);
    if (clients.some((c) => typeof c === 'string' && /^(https?:\/\/)?\*(\/|$)/.test(c))) found.push(`"${name}" is open to every website`);
    if (clients.some((c) => typeof c === 'string' && /localhost|127\.0\.0\.1|\[::1\]/i.test(c))) found.push(`"${name}" allows localhost`);
  }
  return found;
}

/** Accounts that Google and Firebase create by themselves: their names stay. */
const GOOGLE_ACCOUNT = /^(?:firebase-|ext-)|@(?:developer|appspot)\.gserviceaccount\.com$/;

/** Who may have a service account. The owner adds more in `serviceAccounts` of project.json. */
const ACCOUNTS = ['API', 'MCP', 'Web', 'Admin', 'Deploy', 'Play Console'];

const accountId = (name) => `${name.toLowerCase().replaceAll(' ', '-')}-service-account`;

/** The same for `gcloud iam service-accounts list`. */
export function accountProblems(accounts, passport) {
  const names = [...ACCOUNTS, ...(passport?.serviceAccounts ?? [])];
  const found = [];
  for (const { email, displayName = '' } of accounts) {
    if (GOOGLE_ACCOUNT.test(email)) continue;
    const name = names.find((x) => displayName === `${x} Service Account`);
    if (!name) found.push(`${email}: the name is "${displayName}", it must be "X Service Account", where X is one of: ${names.join(', ')}`);
    else if (email.split('@')[0] !== accountId(name))
      found.push(`${email}: the id must be "${accountId(name)}"; an id cannot be changed, so make a new account and move its user to it`);
  }
  return found;
}

/** vX.Y.Z as GitHub can write it here. It also lets in v1.2.3-beta, but the workflows start only on digits. */
const RELEASE_TAGS = 'v[0-9]*.[0-9]*.[0-9]*';

/** The GitHub repository: its settings hold no secrets or variables, and only release tags get into `production`. */
export function githubProblems({ secrets, variables, policies }) {
  const found = [];
  const names = (list) => list.map((x) => x.name).join(', ');
  if (secrets.length) found.push(`secrets in the repository settings: ${names(secrets)}; set them again with \`--env production\` and delete these`);
  if (variables.length) found.push(`variables in the repository settings: ${names(variables)}; set them again with \`--env production\` and delete these`);
  if (!policies) found.push('no environment "production" that lets in only chosen tags');
  else if (!policies.length || policies.some((x) => x.type !== 'tag' || x.name !== RELEASE_TAGS))
    found.push(
      `the environment "production" must let in only the tags "${RELEASE_TAGS}", now: ${policies.map((x) => `${x.type} ${x.name}`).join(', ') || 'nothing'}`,
    );
  return found;
}

function readGithub(repo, dir) {
  const gh = (...args) => JSON.parse(execFileSync('gh', args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 20_000 }));
  const at = repo ? ['--repo', repo] : [];
  const policies = () => {
    try {
      return gh('api', `repos/${repo || '{owner}/{repo}'}/environments/production/deployment-branch-policies`).branch_policies;
    } catch (e) {
      if (/HTTP 404/.test(e.stderr)) return null; // no environment, or it lets in every branch and tag
      throw e;
    }
  };
  return { secrets: gh('secret', 'list', ...at, '--json', 'name'), variables: gh('variable', 'list', ...at, '--json', 'name'), policies: policies() };
}

/** What is checked, after which commands, and how to read it. */
const CHECKS = {
  'api-keys': {
    setup:
      /\b(?:firebase|firebase-tools(?:@[\w.-]+)?)\s+(?:-\S+\s+)*(?:apps:create|projects:create|projects:addfirebase)\b|\bservices\s+api-keys\s+(?:create|update|undelete)\b/,
    list: ['services', 'api-keys', 'list'],
    problems,
  },
  'service-accounts': {
    setup: /\biam\s+service-accounts\s+(?:create|update|undelete)\b/,
    list: ['iam', 'service-accounts', 'list'],
    problems: accountProblems,
  },
  github: { setup: /\bgh\s+(?:secret|variable)\s+set\b/, read: readGithub, problems: githubProblems },
};

function check(rule, project, passport, dir) {
  const where = `${rule}, ${project || (CHECKS[rule].read ? 'this repository' : 'the current gcloud project')}`;
  try {
    if (CHECKS[rule].read) return CHECKS[rule].problems(CHECKS[rule].read(project, dir)).map((x) => `${where}: ${x}`);
    const args = [...CHECKS[rule].list, ...(project ? ['--project', project] : []), '--format=json', '--quiet'];
    const items = JSON.parse(execFileSync('gcloud', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 40_000 }));
    return CHECKS[rule].problems(items, passport).map((x) => `${where}: ${x}`);
  } catch (e) {
    return [`${where}: could not read it: ${(e.stderr?.toString() || e.message).trim().split('\n')[0]}`];
  }
}

const readJson = (file) => {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
};

/** The project from the command, else the default one of Firebase in this repository, else '' for the current one of gcloud. */
function projectOf(command, dir) {
  const named =
    command.match(/(?:--project|\s-P)[=\s]+["']?([a-z][a-z0-9-]{4,28}[a-z0-9])\b/)?.[1] ??
    command.match(/projects:(?:create|addfirebase)\s+([a-z][a-z0-9-]{4,28}[a-z0-9])\b/)?.[1];
  return named ?? readJson(join(dir, '.firebaserc'))?.projects?.default ?? '';
}

/** The repository from the command, else '' for the one in this folder. */
const repoOf = (command) => command.match(/\s(?:--repo|-R)[=\s]+["']?([\w.-]+\/[\w.-]+)/)?.[1] ?? '';

function hook(input) {
  const command = input.tool_input?.command ?? '';
  const stopping = input.hook_event_name === 'Stop';
  const oauth = !stopping && !command && OAUTH_PAGE.test(JSON.stringify(input.tool_input ?? ''));
  const done = stopping ? [] : Object.keys(CHECKS).filter((rule) => CHECKS[rule].setup.test(command));
  if (!stopping && !oauth && !done.length) return null;
  const git = (...args) => execFileSync('git', args, { cwd: input.cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  const dir = git('rev-parse', '--show-toplevel');
  const passport = readJson(join(dir, 'project.json'));
  // Without project.json the rules are on if the project turned the plugin on. "design": only the design skills.
  const on = passport
    ? passport.whiskers && passport.whiskers !== 'design'
    : readJson(join(dir, '.claude/settings.json'))?.enabledPlugins?.['whiskers@whiskers'];
  const fresh = !passport || passport.adopted === false;
  const applies = (rule) => on && !passport?.exceptions?.some((e) => e.rule === rule && e.reason?.trim());
  if (oauth) return applies('oauth-clients') ? { hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: OAUTH_RULE } } : null;
  // One note per session: another session in the same repository is not stopped by it.
  const note = join(resolve(input.cwd, git('rev-parse', '--git-common-dir')), `whiskers-cloud-setup-${String(input.session_id).replace(/[^\w-]/g, '')}.json`);
  if (stopping && !existsSync(note)) return null;

  const rules = done.filter(applies);
  const look = stopping ? (readJson(note) ?? []) : rules.map((rule) => [rule, CHECKS[rule].read ? repoOf(command) : projectOf(command, dir)]);
  if (!look.length) return null;
  if (!stopping) {
    // A new key can appear a moment after the app, so the note stays even if all is well now. Stop looks again.
    const all = [...(readJson(note) ?? []), ...look].map((x) => JSON.stringify(x));
    writeFileSync(note, `[${[...new Set(all)].join(',')}]`);
  }
  const found = look.filter(([rule]) => applies(rule)).flatMap(([rule, project]) => check(rule, project, passport, dir));
  if (stopping && !found.length) rmSync(note);
  if (!found.length || input.stop_hook_active) return null; // stopped once already: let the agent report what it could not do
  return {
    decision: 'block',
    reason: `whiskers: the setup does not follow the rules yet.\n${found.map((x) => `- ${x}`).join('\n')}\n${fresh ? OLD_PROJECT : 'Fix it now, as the rules in AGENTS.md say. If you cannot, tell the owner what is left.'}`,
  };
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv[2]) {
    const found = Object.keys(CHECKS).flatMap((rule) => check(rule, CHECKS[rule].read ? '' : process.argv[2], readJson('project.json'), process.cwd()));
    console.log(found.join('\n') || 'API keys, service accounts and the GitHub environment follow the rules.');
    process.exit(found.length ? 1 : 0);
  }
  try {
    const answer = hook(JSON.parse(readFileSync(0, 'utf8')));
    if (answer) console.log(JSON.stringify(answer));
  } catch {
    // not a git repository, or not a hook call we understand: stay out of the way
  }
}
