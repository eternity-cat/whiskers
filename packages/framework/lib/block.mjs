import { addressesOf, hasException, stackOf } from './passport.mjs';
import { VERSION, loadRules } from './rules.mjs';

const END = '<!-- END:whiskers -->';
const BLOCK = /<!-- BEGIN:whiskers[^\n]*-->[\s\S]*?<!-- END:whiskers -->/;

export function renderBlock(p) {
  const rules = loadRules();
  const out = [
    `<!-- BEGIN:whiskers v${VERSION}. Generated from project.json by \`whiskers sync\`; do not edit. -->`,
    '## Common rules',
    [
      `- Stack: ${stackOf(p).join('; ') || 'see docs/architecture.md'}.`,
      ...(addressesOf(p).length
        ? [
            `- Addresses: ${addressesOf(p)
              .map(([what, host]) => `${what} \`${host}\``)
              .join(', ')}.`,
          ]
        : []),
      `- Project check: \`${p.check}\`.`,
      ...(p.buildHost ? [`- Build computer: \`${p.buildHost}\`.`] : []),
      ...(p.sentryOrg ? [`- Sentry organization: \`${p.sentryOrg}\`.`] : []),
      ...(p.figma ? [`- Figma: ${p.figma}`] : []),
    ].join('\n'),
  ];
  if (p.adopted === false)
    out.push(
      '### These rules are new here',
      'Whiskers turned them on with an update, and nobody has compared them with this project yet. Use them for everything new. Where the code or the own instructions of this project differ, follow the project: do not rewrite it, move files, rename or limit keys and accounts that are in use, or change how it is released. Tell the owner about the difference in one line. Before a push to `main` look at what it starts: if it deploys to production and the own instructions do not tell you to push, ask the owner first. The `adopt` skill ends this stage.',
    );
  for (const r of rules) if (!hasException(p, r.id)) out.push(`### ${r.title}`, r.body);
  const exceptions = (p.exceptions ?? []).filter((e) => hasException(p, e.rule));
  if (exceptions.length) {
    out.push(
      '### This project differs',
      'Only a person adds an exception to `project.json`.',
      exceptions.map((e) => `- ${rules.find((r) => r.id === e.rule).title}: does not apply. ${e.reason.trim()}`).join('\n'),
    );
  }
  out.push(END);
  return out.join('\n\n');
}

export const findBlock = (text) => text.match(BLOCK)?.[0] ?? null;

/** Replaces the block, or adds it at the end. The rest of the file stays as it is. */
export function putBlock(text, block) {
  if (BLOCK.test(text)) return text.replace(BLOCK, () => block);
  return `${text.trimEnd()}\n\n${block}\n`.trimStart();
}
