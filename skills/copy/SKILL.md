---
name: copy
description: Writes and edits interface and website copy in English and Russian without AI text templates. Use it when an agent writes headlines, labels, buttons, FAQ or landing page text.
---

# Copy without the template

1. Read the “Voice” section in `design/taste.md`.
2. Write what the product does, with numbers and names from the product itself.
3. Before you hand it in, check every line against the list below and run the detector: the WH-T* rules catch some of these habits automatically. If the project's `package.json` has a `design:check` script, run it (`npm run design:check` or `pnpm design:check`). If not, run `npx --no-install whiskers detect <folder>`. Do not run plain `whiskers` from npm (`npx whiskers` without `--no-install`): a different package has this name on npm. The detector is the `@eternity-cat/whiskers` package.

## What not to write

- **Negative parallelism:** “not just X”, “X, not Y”, “это не просто…”.
- **Rule of three:** three items when the meaning has two or four.
- **Short phrases in pairs and threes:** “Plan. Build. Ship.”.
- **Headlines that fit any product:** “Build faster”, “The future of work”. Test: cover the logo and ask if a competitor could use this headline.
- **Marker words:** seamless, unlock, elevate, robust, pivotal, delve, showcase, effortless, supercharge, cutting-edge.
- **Questions only for form** in headlines and FAQ.
- **Made-up proof:** “Trusted by 500+ teams”, reviews, logos without permission.
- **Placeholders:** Acme, Jane Doe, lorem ipsum, example.com.
- **An em dash in every sentence.**
