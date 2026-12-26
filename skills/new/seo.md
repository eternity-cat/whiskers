# A site that search engines and AI agents can read

`whiskers site <folder of the app>` adds the files below and does not overwrite anything. `project.json` must have `domain`.

| File                           | What it does                                                             |
| ------------------------------ | ------------------------------------------------------------------------ |
| `src/lib/site.ts`              | The name, the address and the list of all public pages. Edit this one    |
| `src/lib/json-ld.tsx`          | Structured data, and the description of the organization for every page  |
| `src/app/sitemap.ts`           | `/sitemap.xml` from the list                                             |
| `src/app/llms.txt/route.ts`    | `/llms.txt` from the list                                                |
| `src/app/robots.ts`            | `/robots.txt`, open to everyone                                          |
| `src/app/opengraph-image.tsx`  | The picture for links, a plain card until there is a mockup              |
| `src/lib/releases.ts`          | Reads `docs/releases/v*.md` during the build                             |
| `src/app/releases`             | The page `/releases`, only its structure                                 |
| `src/app/releases.md/route.ts` | The same as Markdown                                                     |
| `scripts/images.mjs`           | Makes smaller copies of the pictures in `public/images` before the build |
| `src/lib/image-*`              | Give these copies to `next/image`                                        |

How to connect the pictures: [app-hosting.md](app-hosting.md#4-pictures-and-fonts).

The folder also gets `apphosting.yaml`, and the site is added to `firebase.json` in the root. Do not put `docs` into `ignore` of `firebase.json`: without `docs/releases` the page `/releases` would be empty. How to create the backend: [app-hosting.md](app-hosting.md).

## Finish it

1. In `src/lib/site.ts` write the name as people see it, a description of 50-160 characters and the profiles of the product.
2. In the root layout replace the metadata of the generator with `export const metadata = { metadataBase: new URL(SITE.url) }`, set `lang={SITE.lang}`, and put `<JsonLd graph={siteGraph} />` first in `<body>`.
3. In every public page: `export const metadata = pageMetadata('<path>')`. A page that is not in the list fails the build, so add it there first.
4. Add structured data to the page when it fits: `SoftwareApplication` with real prices on the home page of an app, `BlogPosting` for an article, `BreadcrumbList` for nested pages, `FAQPage` when the questions are visible on the page. The text and the data come from the same variable.
5. For documentation, articles and legal pages make `<path>.md` from the same source as the page, and set `markdown: true`.
6. If there is an MCP server, add to `llms.txt` how to connect to it.
7. If the web app is in the same Next.js app, give its layout `robots: { index: false, follow: false }`. Do not close it in `robots.txt`: then a crawler cannot see the `noindex`.
8. Link to `/releases` from the footer.

In the list of routes that `next build` prints, all these files must be static (`○`): the notes in `docs/releases` are there only during the build. With `cacheComponents`, which the generator turns on, it is so by itself. An older app without it needs `export const dynamic = 'force-static'` in the page and in the three `route.ts` and `sitemap.ts` files.

## Check it

```sh
pnpm build && pnpm start
whiskers seo http://localhost:3000
```

After the first release run `whiskers seo https://<domain>`. Then ask the owner to let you add the site to Google Search Console and Bing Webmaster Tools and submit `sitemap.xml`: Copilot searches with Bing.
