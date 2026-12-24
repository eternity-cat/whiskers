import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

export interface Release {
  version: string;
  date: string;
  title: string;
  platforms: string;
  sections: { name: string; items: string[] }[];
  /** The text of the note without its header. */
  body: string;
}

/** `docs/releases` of the repository. It is read only during the build, so the pages that use it must be static: `next build` marks them with ○. */
function folder(): string | null {
  for (let dir = process.cwd(); ; dir = dirname(dir)) {
    if (existsSync(join(dir, 'docs/releases'))) return join(dir, 'docs/releases');
    if (existsSync(join(dir, '.git')) || dirname(dir) === dir) return null;
  }
}

function parse(text: string): Release {
  const [, head = '', body = ''] = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/) ?? [];
  const value = (key: string) => head.match(new RegExp(`^${key}: *["']?(.+?)["']? *$`, 'm'))?.[1] ?? '';
  const sections = body
    .split(/^## /m)
    .slice(1)
    .map((part) => {
      const [name, ...lines] = part.split('\n');
      const items = lines
        .join('\n')
        .split(/^- /m)
        .slice(1)
        .map((item) => item.replace(/\s+/g, ' ').trim());
      return { name: name.trim(), items };
    });
  return { version: value('version'), date: value('date'), title: value('title'), platforms: value('platforms'), sections, body: body.trim() };
}

/** Newest first. `next.md`, the changes that are not out yet, is never here. */
export function listReleases(): Release[] {
  const dir = folder();
  if (!dir) return [];
  return readdirSync(dir)
    .filter((f) => /^v\d+\.\d+\.\d+\.md$/.test(f))
    .sort((a, b) => b.localeCompare(a, 'en', { numeric: true }))
    .map((f) => parse(readFileSync(/*turbopackIgnore: true*/ join(/*turbopackIgnore: true*/ dir, f), 'utf8')));
}
