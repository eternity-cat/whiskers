---
name: design
description: Designs or changes a page, screen or interface component without templated AI design. Use it when an agent builds a site, a landing page or an app screen, or changes how they look.
---

# Design without the template

A model with no limits picks the most common solution from its training data. This skill sets an order of work in which the common solution cannot get into the result unnoticed. The bans here guide the work; the `whiskers detect` detector is what blocks them.

## Order

1. **Read the taste file.** `design/taste.md` and `design/taste.json` in the project root. If they do not exist, stop and run the `taste-init` skill: without the project's decisions, the agent goes back to the average.
2. **Find the main object.** One thing only this product has: a real screen, log, table or data. Write in one sentence what a person sees on the first screen. If there is no such thing, ask the person. Do not make it up.
   **Then name the first idea and leave it.** Write in one line what most people would make for this request: "the usual answer here is X". Take another way for a reason that comes from this project: its thing, its people, its place. Two checks: would the idea fit another product as well, and can you explain it in one sentence with a fact of this project? The opposite of a cliché is a cliché too, and strange is not the goal. If the usual answer is right here, keep it and say why. Do this for the main object, the character, a name or a picture. Not for what the person or the taste file already decided, and not for menus, forms and tables.
3. **Build the page around the object.** There is one main section, and the others are quieter. Vary the rhythm of sections: a table, a list, a screen, text. Not “label → H2 → paragraph → cards” every time.
   Keep what people already know: where the menu is, how a table sorts, what a link looks like. Be original in the main object and in the character, not in the way to use the page.
4. **Read the file for the platform:** [web.md](web.md), [phones.md](phones.md) or [desktop.md](desktop.md). Read only the one you need. If the person can do something here, not only read, read [interaction.md](interaction.md) too. If the page presents a product, a shop, a person or a place, read [presentation.md](presentation.md) **before step 3**: there you study one site that the person likes. For screenshots and photos read [pictures.md](pictures.md), for a diagram or a chart [charts.md](charts.md).
5. **Draw the states, not only the full screen:** loading, empty, an error, one item, too many items, a very long name.
6. **Decide what moves.** The main object is at work, not a still picture. The `motion` skill says what should move and with which tool.
7. **Check yourself against the bans below** before you write code.
8. **Run the detector:** if the project's `package.json` has a `design:check` script, run it with the project's package manager: `npm run design:check` or `pnpm design:check`. If not, run `npx --no-install whiskers detect <folder>`. Fix until there are no findings at a level from `failOn`. Do not silence a finding by editing `taste.json`: only a person adds an exception, with a reason. Do not run plain `whiskers` from npm (`npx whiskers` without `--no-install`): a different package has this name on npm. The detector is the `@eternity-cat/whiskers` package. If there is no script and no command, ask the person to add `@eternity-cat/whiskers`. Do not look for a workaround.
9. **Look at the real screen**, not at the code: wide, on a phone, in both themes. Run `whiskers render <url>` the same way as the detector: it also finds cut text, small buttons and pale fields (`WH-U`). Name each defect and its place, fix the main one, look again. At most three rounds, and keep the best version, not the last one. A new page or screen also gets a look with fresh eyes, first after its first screen and then at the end: [review.md](review.md).
10. **Hand it in with a report:** the main object, what the detector checked, what was looked at on the screen, what the fresh look found, which P2 findings are left and why.

**When you redesign a page that already exists,** first write down what it has: `whiskers contents <url> --json > before.json`, run the same way as the detector, outside of git. At the end run `whiskers contents <new url> --before before.json`. It shows which links, forms, fields, headings and tags are gone. Put back what was lost by accident, and name in the report what you removed on purpose. The text and the facts of the old page stay unless the person asked to change them.

## Default taste

Chosen by the owner of Whiskers in a blind test, not proven by studies. The project's taste file is stronger.

- **The main object is about twice as wide and twice as high as what stands next to it.** A grid of equal blocks hides it.
- **A page that presents something starts from a sample.** Study one site that the person likes, then show the product large and working: [presentation.md](presentation.md).
- **The rest is quiet.** The menu has no panel behind it and its text is softer than the content; the open section is stronger. Space makes the groups, not frames, lines and colored panels. This is not about fields: their border is still visible (`WH-U08`).
- **Three sizes of text on a screen:** small text, large numbers, the title; for example 13, 21 and 29 px in a dense app. Show other differences with weight, color and space, not with a fourth size. Text to read keeps the sizes of its platform, and text still grows with the system setting.

## Default bans

The full list with explanations is in the `catalog/rules/` catalog. An exception is allowed only if it is written in the project's taste file.

- A centered first screen with two buttons. A “New · Early access” pill above the headline.
- Gradient text, a purple accent (#8b5cf6, #a855f7), glow and glass. The only glass allowed is the one the system draws on bars and controls in an app for Apple platforms.
- Space Grotesk, Instrument Serif, Geist, Inter without a decision in the taste file; one headline word in an italic serif.
- An almost black background with one acid accent, unless the project recorded it as a decision.
- Spaced-out uppercase labels above every section, 01 / 02 / 03 numbering, “·” separators and arrows in every link.
- More than one grid of identical cards per page; an icon in a colored box; a colored card edge.
- A stat strip, made-up reviews and logos, Acme and Jane Doe.
- Fade-in on every section and a lift on every card on hover. Motion goes to the main object, to a change of page and to a change of state: the `motion` skill.

## Ready-made components and fonts

- **Read the license before you copy.** Open the license page of the library itself, not the words "free" or "copy code" on the first page. No license means no permission: look at the idea and write your own code. Some licenses allow a site but not a template, a starter project or a library. Do not go around a sign-in, a paid part or a limit of copies.
- **A ready-made effect has a job.** Take it only if it shows the product, for example turns it or opens it. Not for a background, a cursor, a button or every headline: thousands of sites copy the same one. Then change it to the colors, sizes and motion of the project.
- **A font needs an open license and all the letters.** Set a real headline and a paragraph in every language of the project, with its digits and currency signs, before you choose it. A missing letter silently comes from another font. The bans above are also for fonts from a collection.
- **Write down what you took:** the name, the link and the license, in the file next to the code or the font.

## Copy

The `copy` skill is for all text, also in the mockup. If it is not available, at least check every headline with the competitor test: could it be on another product's site?
