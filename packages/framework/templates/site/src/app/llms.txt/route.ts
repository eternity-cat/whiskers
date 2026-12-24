import { PAGES, SITE, absolute } from '@/lib/site';

/** A map of the site for AI agents, in the format of llmstxt.org. */
export function GET() {
  const lines = [`# ${SITE.name}`, '', `> ${SITE.description}`, ''];
  for (const section of ['Product', 'Documentation', 'Optional'] as const) {
    const pages = PAGES.filter((p) => p.section === section);
    if (!pages.length) continue;
    lines.push(`## ${section}`, '');
    for (const p of pages) lines.push(`- [${p.title}](${absolute(p.path)}${p.markdown ? '.md' : ''}): ${p.description}`);
    lines.push('');
  }
  return new Response(lines.join('\n'), { headers: { 'content-type': 'text/plain; charset=utf-8' } });
}
