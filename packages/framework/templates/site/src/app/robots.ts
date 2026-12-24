import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/site';

/** Open to everyone, also to the crawlers of AI assistants. Pages that must not be found have `robots: { index: false }`, not a line here. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/' }, sitemap: `${SITE.url}/sitemap.xml` };
}
