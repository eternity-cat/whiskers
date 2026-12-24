import { Fragment } from 'react';
import { listReleases } from '@/lib/releases';
import { pageMetadata } from '@/lib/site';

export const metadata = pageMetadata('/releases');

/** **bold** and `code` of a note. */
const inline = (text: string) =>
  text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((part, i) => {
    if (part.startsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('`')) return <code key={i}>{part.slice(1, -1)}</code>;
    return <Fragment key={i}>{part}</Fragment>;
  });

// Only the structure. The look comes from the mockup of this page.
export default function ReleasesPage() {
  const releases = listReleases();
  return (
    <main>
      <h1>Release notes</h1>
      {releases.length === 0 && <p>Nothing is released yet.</p>}
      {releases.map((release) => (
        <article key={release.version} id={release.version}>
          <h2>
            <a href={`#${release.version}`}>{release.title}</a>
          </h2>
          <p>
            {release.version}, <time dateTime={release.date}>{release.date}</time>, {release.platforms}
          </p>
          {release.sections.map((section) => (
            <section key={section.name}>
              <h3>{section.name}</h3>
              <ul>
                {section.items.map((item) => (
                  <li key={item}>{inline(item)}</li>
                ))}
              </ul>
            </section>
          ))}
        </article>
      ))}
    </main>
  );
}
