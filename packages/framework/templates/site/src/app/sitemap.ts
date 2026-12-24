import type { MetadataRoute } from 'next';
import { listReleases } from '@/lib/releases';
import { PAGES, absolute } from '@/lib/site';

export default function sitemap(): MetadataRoute.Sitemap {
  const latest = listReleases()[0]?.date;
  return PAGES.map((p) => ({ url: absolute(p.path), lastModified: (p.path === '/releases' && latest) || p.updated }));
}
