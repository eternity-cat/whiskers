---
name: taste-init
description: Creates the project taste file design/taste.md and design/taste.json from an interview with a person. Use it when the project has no taste file or when the brand identity changes.
---

# Project taste file

The taste file holds the project's decisions. The `design`, `critique` and `copy` skills and the detector rely on it. Without it, the agent goes back to the average.

## Order

1. Collect what already exists: the logo, tokens and styles in the code, the Figma file, `docs/brand.md`, the site. Do not make up what is not there.
2. Ask the person the questions that the materials do not answer, one block at a time:
   - Product: who it is for, what it does, the one thing only it has.
   - Fonts: headings and body text. If the person picks a banned typeface (Space Grotesk, Inter, Geist, Instrument Serif), write it down as an exception with a reason.
   - Palette and theme: which world of the product the colors come from; dark, light or both.
   - Sites: three to five sites that the person likes, with links, and what exactly they like in each. Also one or two that they do not like. A project with only app screens can skip this.
   - Voice: language, formal or informal address, three example phrases that sound like the product and three that do not. Ask for 3-5 real texts that the person likes (their own, or of another product): samples teach the voice better than adjectives. Write down one name for each main thing, in each language.
   - Motion: its character in one word (calm, quick, playful) and the signature motion, how the main object shows what it does. Suggest one, do not ask the person to invent it. Then one easing curve and up to three durations.
   - What is banned beyond the catalog.
3. Write `design/taste.md` from the `templates/taste.md` template and `design/taste.json` from the `templates/taste.json` template.
4. Every exception in `taste.json` has a reason in the person's words. The detector does not accept an exception without a reason.
5. Add this line to the project's `AGENTS.md`: “Interface and text follow `design/taste.md`; run `npm run design:check` before handing in.” If there is no `design:check` script, use `npx --no-install whiskers detect <folder>` instead; for pnpm, `pnpm design:check`.
