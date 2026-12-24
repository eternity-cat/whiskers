---
name: design
description: Designs or changes a page, screen or interface component without templated AI design. Use it when an agent builds a site, a landing page or an app screen, or changes how they look.
---

# Design without the template

A model with no limits picks the most common solution from its training data. This skill sets an order of work in which the common solution cannot get into the result unnoticed. The bans here guide the work; the `whiskers detect` detector is what blocks them.

## Order

1. **Read the taste file.** `design/taste.md` and `design/taste.json` in the project root. If they do not exist, stop and run the `taste-init` skill: without the project's decisions, the agent goes back to the average.
2. **Find the main object.** One thing only this product has: a real screen, log, table or data. Write in one sentence what a person sees on the first screen. If there is no such thing, ask the person. Do not make it up.
3. **Build the page around the object.** There is one main section, and the others are quieter. Vary the rhythm of sections: a table, a list, a screen, text. Not “label → H2 → paragraph → cards” every time.
4. **Decide what moves.** The main object is at work, not a still picture. The `motion` skill says what should move and with which tool.
5. **Check yourself against the bans below** before you write code.
6. **Run the detector:** if the project's `package.json` has a `design:check` script, run it with the project's package manager: `npm run design:check` or `pnpm design:check`. If not, run `npx --no-install whiskers detect <folder>`. Fix until there are no findings at a level from `failOn`. Do not silence a finding by editing `taste.json`: only a person adds an exception, with a reason. Do not run plain `whiskers` from npm (`npx whiskers` without `--no-install`): a different package has this name on npm. The detector is the `@eternity-cat/whiskers` package. If there is no script and no command, ask the person to add `@eternity-cat/whiskers`. Do not look for a workaround.
7. **Hand it in with a report:** the main object, what the detector checked, which P2 findings are left and why.

## Default bans

The full list with explanations is in the `catalog/rules/` catalog. An exception is allowed only if it is written in the project's taste file.

- A centered first screen with two buttons. A “New · Early access” pill above the headline.
- Gradient text, a purple accent (#8b5cf6, #a855f7), glass and glow.
- Space Grotesk, Instrument Serif, Geist, Inter without a decision in the taste file; one headline word in an italic serif.
- An almost black background with one acid accent, unless the project recorded it as a decision.
- Spaced-out uppercase labels above every section, 01 / 02 / 03 numbering, “·” separators and arrows in every link.
- More than one grid of identical cards per page; an icon in a colored box; a colored card edge.
- A stat strip, made-up reviews and logos, Acme and Jane Doe.
- Fade-in on every section and a lift on every card on hover. Motion goes to the main object, to a change of page and to a change of state: the `motion` skill.

## Copy

The `copy` skill is for all text, also in the mockup. If it is not available, at least check every headline with the competitor test: could it be on another product's site?
