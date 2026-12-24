import type { Metadata } from 'next';

/** The public site. Every address, title and description for people, search engines and AI agents comes from here. */
export const SITE = {
  name: '{{name}}',
  url: 'https://{{domain}}',
  /** 50-160 characters: what it is and for whom. */
  description: '{{summary}}',
  lang: 'en',
  /** Profiles of the product on other sites. */
  sameAs: [] as string[],
};

export interface SitePage {
  /** Without a slash at the end; the home page is "/". */
  path: string;
  /** Up to 60 characters together with the name of the site. */
  title: string;
  /** 50-160 characters, different on every page. */
  description: string;
  /** The heading in /llms.txt. "Optional" is what an agent may skip. */
  section: 'Product' | 'Documentation' | 'Optional';
  /** `<path>.md` gives the same words as Markdown. */
  markdown: boolean;
  /** The day the page last changed for a reader, not the day of the deploy. */
  updated: string;
}

/** Every public page, once. sitemap.xml, llms.txt and the metadata of the pages read this list. */
export const PAGES: SitePage[] = [
  { path: '/', title: SITE.name, description: SITE.description, section: 'Product', markdown: false, updated: '{{date}}' },
  {
    path: '/releases',
    title: 'Release notes',
    description: `What is new, improved and fixed in every version of ${SITE.name}, newest first.`,
    section: 'Optional',
    markdown: true,
    updated: '{{date}}',
  },
];

export const absolute = (path: string) => (path === '/' ? SITE.url : `${SITE.url}${path}`);

/** `export const metadata = pageMetadata('/releases');` in every public page. */
export function pageMetadata(path: string): Metadata {
  const page = PAGES.find((p) => p.path === path);
  if (!page) throw new Error(`${path} is not in PAGES of src/lib/site.ts`);
  const title = path === '/' ? page.title : `${page.title} - ${SITE.name}`;
  return {
    metadataBase: new URL(SITE.url),
    title: { absolute: title },
    description: page.description,
    alternates: { canonical: path, ...(page.markdown ? { types: { 'text/markdown': `${path}.md` } } : {}) },
    openGraph: { type: 'website', siteName: SITE.name, url: path, title, description: page.description, images: ['/opengraph-image'] },
    twitter: { card: 'summary_large_image', title, description: page.description, images: ['/opengraph-image'] },
  };
}
