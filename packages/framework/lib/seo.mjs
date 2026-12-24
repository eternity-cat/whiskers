// What a search engine and an AI agent get from a running site. Only reads, and runs no JavaScript of the page.

/** Crawlers that bring people from search and from AI assistants. */
const CRAWLERS = [
  'Googlebot',
  'Bingbot',
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'Claude-User',
  'Claude-SearchBot',
  'PerplexityBot',
  'Perplexity-User',
  'Google-Extended',
  'Applebot-Extended',
];
const LIMIT = 300;

const decode = (text) =>
  text
    .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .trim();

/** Crawlers that robots.txt keeps out of the whole site. */
export function blockedCrawlers(text) {
  const groups = [];
  let open = false; // several User-agent lines in a row share the rules below them
  for (const line of text.split('\n')) {
    const [, key, value] = line.replace(/#.*/, '').match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/) ?? [];
    if (!key) continue;
    if (/^user-agent$/i.test(key)) {
      if (!open) groups.push({ agents: [], rules: [] });
      groups.at(-1).agents.push(value.toLowerCase());
      open = true;
    } else if (/^(dis)?allow$/i.test(key)) {
      open = false;
      groups.at(-1)?.rules.push([key.toLowerCase(), value]);
    }
  }
  const closed = (rules) => rules.some(([k, v]) => k === 'disallow' && /^\/\*?$/.test(v)) && !rules.some(([k, v]) => k === 'allow' && /^\/\*?$/.test(v));
  return CRAWLERS.filter((name) => {
    const own = groups.filter((g) => g.agents.includes(name.toLowerCase()));
    return closed((own.length ? own : groups.filter((g) => g.agents.includes('*'))).flatMap((g) => g.rules));
  });
}

/** Problems of one page: [level, message]. `url` is its public address. */
export function pageProblems(html, url) {
  const found = [];
  const error = (message) => found.push(['error', message]);
  const warn = (message) => found.push(['warning', message]);
  const tags = [...html.matchAll(/<(?:meta|link)\b[^>]*>/gi)].map(([tag]) =>
    Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(([, k, a, b]) => [k.toLowerCase(), decode(a ?? b)])),
  );
  const meta = (name) => tags.find((t) => t.name === name || t.property === name)?.content ?? '';
  const title = decode(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '');
  const description = meta('description');
  const canonical = tags.find((t) => t.rel === 'canonical')?.href ?? '';
  const same = (a) => a.replace(/\/$/, '') === url.replace(/\/$/, '');

  if (!title) error('no title');
  else if (title.length > 60) warn(`the title has ${title.length} characters, search shows about 60`);
  if (!description) error('no description');
  else if (description.length > 160 || description.length < 50) warn(`the description has ${description.length} characters, keep it between 50 and 160`);
  if (!canonical) error('no canonical address');
  else if (!same(canonical)) error(`the canonical address is ${canonical}`);
  if (/\bnoindex\b/i.test(meta('robots'))) error('is in the sitemap but has noindex');
  if (!/<html[^>]*\slang=/i.test(html)) error('no lang on <html>');
  const h1 = (html.match(/<h1[\s>]/gi) ?? []).length;
  if (h1 !== 1) error(`${h1} <h1> in the HTML from the server, must be 1`);
  for (const name of ['og:title', 'og:description', 'og:image']) if (!meta(name)) error(`no ${name}`);
  const data = [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  if (!data.length) error('no structured data (JSON-LD)');
  for (const text of data)
    try {
      JSON.parse(text);
    } catch {
      error('the structured data (JSON-LD) is not valid JSON');
    }
  return { found, title, description, image: meta('og:image') };
}

/** Checks the site at `address`. A local copy may name its public address in the links: they are read from the local copy. */
export async function checkSite(address, { domain } = {}) {
  const base = new URL(address).origin;
  const findings = [];
  const add = (level, file, message) => findings.push({ level, rule: 'seo', file, message });
  const get = async (path) => {
    try {
      const r = await fetch(base + path, { redirect: 'manual', signal: AbortSignal.timeout(20_000), headers: { 'user-agent': 'whiskers-seo-check' } });
      const type = r.headers.get('content-type') ?? '';
      return { status: r.status, type, robots: r.headers.get('x-robots-tag') ?? '', text: /^image\//.test(type) ? '' : await r.text() };
    } catch (e) {
      return { status: 0, type: '', robots: '', text: '', error: e.cause?.code ?? e.message };
    }
  };
  const bad = (r) => r.error ?? `answers ${r.status}`;

  const [robots, map, llms, missing] = await Promise.all(['/robots.txt', '/sitemap.xml', '/llms.txt', '/whiskers-no-such-page'].map(get));
  if (missing.error) throw new Error(`${base}: ${missing.error}`);
  if (robots.status !== 200) add('error', '/robots.txt', bad(robots));
  else {
    if (!/^\s*sitemap:\s*https:\/\//im.test(robots.text)) add('error', '/robots.txt', 'does not name the sitemap');
    const blocked = blockedCrawlers(robots.text);
    if (blocked.length) add('error', '/robots.txt', `keeps out ${blocked.join(', ')}`);
  }
  if (missing.status !== 404) add('error', '/whiskers-no-such-page', `a page that does not exist answers ${missing.status}, must be 404`);

  const urls = map.status === 200 ? [...map.text.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map((m) => decode(m[1])) : [];
  if (map.status !== 200) add('error', '/sitemap.xml', bad(map));
  else if (!urls.length) add('error', '/sitemap.xml', 'lists no pages');
  const site = urls.length && URL.canParse(urls[0]) ? new URL(urls[0]).origin : base;
  if (domain && urls.length && site !== `https://${domain}`) add('error', '/sitemap.xml', `lists pages of ${site}, the site is https://${domain}`);
  const own = (url) => URL.canParse(url) && new URL(url).origin === site;
  for (const url of urls) if (!own(url)) add('error', '/sitemap.xml', `lists a page of another address: ${url}`);
  const pages = [...new Set(urls.filter(own))];
  if (pages.length > LIMIT) add('warning', '/sitemap.xml', `only the first ${LIMIT} of ${pages.length} pages were checked`);

  const titles = new Map();
  const descriptions = new Map();
  const images = new Set();
  const pathOf = (url) => new URL(url).pathname + new URL(url).search;
  await each(pages.slice(0, LIMIT), async (url) => {
    const path = pathOf(url);
    const r = await get(path);
    if (r.status !== 200) return add('error', path, `is in the sitemap but ${bad(r)}`);
    if (/noindex/i.test(r.robots)) add('error', path, 'is in the sitemap but has noindex in a header');
    const page = pageProblems(r.text, url);
    for (const [level, message] of page.found) add(level, path, message);
    if (page.title) titles.set(page.title, [...(titles.get(page.title) ?? []), path]);
    if (page.description) descriptions.set(page.description, [...(descriptions.get(page.description) ?? []), path]);
    if (own(page.image)) images.add(pathOf(page.image));
  });
  for (const [what, all] of [
    ['title', titles],
    ['description', descriptions],
  ])
    for (const paths of all.values()) if (paths.length > 1) add('error', paths.sort()[0], `the same ${what} as ${paths.slice(1).join(', ')}`);
  await each([...images], async (path) => {
    const r = await get(path);
    if (r.status !== 200 || !r.type.startsWith('image/')) add('error', path, `the picture for links ${r.status === 200 ? `is ${r.type}` : bad(r)}`);
  });

  if (llms.status !== 200) add('error', '/llms.txt', bad(llms));
  else {
    if (!/^# \S/.test(llms.text) || /html/.test(llms.type)) add('error', '/llms.txt', 'must be plain text that starts with "# Name"');
    const links = [...new Set([...llms.text.matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)].map((m) => m[1]))].filter(own);
    if (!links.length) add('error', '/llms.txt', 'has no links to pages of the site');
    await each(links.slice(0, LIMIT), async (url) => {
      const path = pathOf(url);
      const r = await get(path);
      if (r.status !== 200) add('error', '/llms.txt', `links to ${path}, which ${bad(r)}`);
      else if (path.endsWith('.md') && /html/.test(r.type)) add('error', path, 'is HTML, must be Markdown');
    });
  }
  return { pages: pages.length, findings: findings.sort((a, b) => a.file.localeCompare(b.file) || a.message.localeCompare(b.message)) };
}

/** A few at a time, so that the check does not look like an attack. */
async function each(list, work) {
  const queue = [...list];
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (queue.length) await work(queue.shift());
    }),
  );
}
