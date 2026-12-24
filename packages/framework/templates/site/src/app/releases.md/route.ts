import { listReleases } from '@/lib/releases';
import { SITE } from '@/lib/site';

export function GET() {
  const notes = listReleases().map((r) => `## ${r.version}: ${r.title}\n\n${r.date}, ${r.platforms}\n\n${r.body.replace(/^## /gm, '### ')}`);
  const text = [`# Release notes of ${SITE.name}`, ...(notes.length ? notes : ['Nothing is released yet.'])].join('\n\n');
  return new Response(`${text}\n`, { headers: { 'content-type': 'text/markdown; charset=utf-8' } });
}
