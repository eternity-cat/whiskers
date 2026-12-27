---
name: critique
description: Reviews a finished page, a Figma design, a screenshot or a PR for signs of templated AI design and gives a score and fixes. Use it to review interfaces and designs.
---

# Template review

## Input

- Code: take the detector findings. If the project's `package.json` has a `design:check` script, run it: `npm run design:check` or `pnpm design:check`. If not, run `npx --no-install whiskers detect <folder> --json`. Do not run plain `whiskers` from npm (`npx whiskers` without `--no-install`): a different package has this name on npm. The detector is the `@eternity-cat/whiskers` package.
- Figma design: if `FIGMA_TOKEN` is set, run `npx --no-install whiskers figma "<frame link>" --json` (or `npx --yes @eternity-cat/whiskers@<version> figma …`). The detector checks the signs with `figma: yes` in the catalog. Check the rest (`figma: no`) by hand, from a screenshot and the frame structure. Without a token, check the whole catalog by hand.
- Screenshot: the detector does not read it. Go through the `catalog/rules/` catalog by hand.
- A page in the browser or a screenshot: before you read the taste file and the code, write what the page is, for whom, what you can do there and what you saw first. If you made this page yourself, give this step to an agent that did not. If the answer is wrong, this is the first problem in the output.
- In all cases read `design/taste.md` and `design/taste.json`. If the project allowed a sign with a reason, it is not a violation.

## How to score

The score is the number of different signs from the catalog, as in the Krebs audit: 0–1 is clean, 2–3 is noticeable, 4 or more means the page reads as generated. One sign proves nothing; the total matters.

Problems of use (`WH-U`, `defects` in the JSON) are not in the score: cut text, small buttons or a pale field can be on any page. List them separately and first, because a person cannot use what they cannot see or press. For a running page add the findings of `whiskers render <url>`.

## Output

1. Problems of use, if there are any, then the score and the list of signs with their place: file and line, or a Figma frame.
2. What on the page is already its own and should stay.
3. Fixes in three groups: can be done now; needs a person's decision (font, palette, theme, anything written in the taste file); open to debate.
4. Do not silently change what the taste file records as a decision. Suggest the change and ask.
