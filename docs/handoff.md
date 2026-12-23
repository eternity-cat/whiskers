# Project handoff

Updated: 23.12.2026. The repository was recreated with a clean history, translated to English and opened under the MIT license. Version 1.1.0.

## Decisions

- The name is Whiskers. A separate repository, `eternity-cat/whiskers` (Ilya, 18.12.2026).
- The package moves from GitHub Packages to npmjs.com, so it installs without a token (Ilya, 20.12.2026).
- The repository is public under the MIT license, with a clean git history. Whiskers is in English (Ilya, 20.12.2026).

## What exists

| Part               | State                                                                                                                                                                                     |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Catalog            | 25 signs: 16 visual, 9 text                                                                                                                                                               |
| Detector, static   | 13 rules, `whiskers detect`, JSON, `taste.json`. Checked by tests                                                                                                                         |
| Detector, render   | 6 rules, `whiskers render` (Playwright, Chromium, 1440×900, light color scheme). Checked by tests                                                                                         |
| Detector, Figma    | 19 rules (`figma: yes` in the catalog), `whiskers figma <link>` through the Figma REST API or a saved JSON. Checked by tests on synthetic designs and one run on a real file              |
| Skills             | `taste-init`, `design`, `critique`, `copy`. Checked in Claude Code and Codex, see below                                                                                                   |
| Claude Code plugin | Installed from the marketplace: `claude plugin marketplace add eternity-cat/whiskers` and `claude plugin install whiskers@whiskers --scope project`. Checked in 11 projects on 18.12.2026 |
| Codex              | Sees skills from the project's `.agents/skills` (checked 18.12.2026)                                                                                                                      |
| CI and release     | The `CI` workflow runs on PRs and main. `Release` publishes the package to npmjs.com on a vX.Y.Z tag, not run yet                                                                         |

## Skill check, 18.12.2026

Local run, one task: a landing page for a made-up product (accounting for bakeries), one run per case. In the runs with skills, the folder had a taste file.

| Run                      | Static | Render | Skill                  | Detector |
| ------------------------ | ------ | ------ | ---------------------- | -------- |
| Claude Code, no skills   | 8      | 2      | —                      | —        |
| Claude Code, with skills | 0      | 0      | design, copy           | yes      |
| Codex, no skills         | 3      | 1      | —                      | —        |
| Codex, with skills       | 0      | 0      | design, copy, critique | yes      |

Claude took about 2 minutes per run, Codex 15–20 minutes: it generated images and checked the layout at dozens of widths.

Fixed after the check:

- A different package has the name `whiskers` on npm. The skills now call `npx --no-install whiskers`, and our package is `@eternity-cat/whiskers`.
- The detector found signs in the skills themselves and in the taste file. Now `.claude`, `.agents`, `design/taste.md` and `design/taste.json` are not scanned.
- WH-V11 catches any “N+ something” (“1,400+ bakeries”), not only teams and users.

Missed by the detector, not fixed yet:

- One headline word in an italic serif (WH-V09) needs a sign in render mode.
- Made-up client logos (WH-T08) and a generic headline (WH-T03) are only in the `critique` skill so far.

## Adding v1.0.0 to 11 repositories, 18.12.2026

The PRs in the projects were merged to `main` on 18.12.2026. The detector runs from the `design:check` script with `npx --yes @eternity-cat/whiskers@1.0.0 detect <folder> --taste <path>`, without a dependency and without CI. Found and fixed in version 1.0.1:

- WH-V09 missed Inter in an import list (`import { Inter, JetBrains_Mono } from "next/font/google"`) and counted `"Geist Mono"` as Geist.
- `detect <folder>` looked for `design/taste.json` only in the checked folder. Now it looks there and above, up to the git root. After the release, `--taste` can be removed in the projects.
- The skills called `npx --no-install whiskers`, but the projects do not have the package as a dependency. Now they try the `design:check` script first, then `npx --no-install whiskers`.
- WH-T01 and WH-T04 fired on comments in tsx. Now the text rules do not read comments in jsx and tsx.

About Codex: version 0.178.0-alpha.5 has no `--full-auto` flag; `codex exec -s workspace-write` works. On a Mac, `codex` is inside ChatGPT.app and not in PATH.

## Open questions

- Should we take rules from Impeccable (Apache 2.0) and avoid-ai-design (MIT), with credit to the authors?

## Figma design check, 18.12.2026

Ilya chose the `whiskers figma <link>` command, not a plugin inside Figma. A plugin can be built later on top of the same rules (`inspectFigma`).

- Signs that can be checked in a design have `figma: yes` in the catalog. `pnpm catalog:check` compares them with `figmaRules`.
- Text rules (WH-T01, T04, T05, T09, WH-V10, V11) use the same regular expressions as in static mode, on the text layers of the frame.
- Contrast (WH-V16) is measured against the top filled layer under the text. It is not checked over an image or a gradient.
- Not checked: WH-V03 and everything marked `detect: manual`.
- First run on a real design (a page with 19 frames): WH-V16 found one gray on light backgrounds, 3.13:1 and lower, a real finding. False findings: WH-V14 on table column headers, WH-V15 on an orange button on a white panel inside a dark frame. Fixed: uppercase text counts as WH-V14 only if a heading of 20px or more is under it and its row has no other uppercase text; WH-V15 looks at the background right under the button; WH-V16 gives one finding per color pair across the whole selection.

## Next step

1. Move the package to npmjs.com.
   1. Done 20.12.2026: Ilya signed in with `npm login` and owns the `eternity-cat` organization on npmjs.com.
   2. Done 23.12.2026: 1.1.0 is published by hand from the `v1.1.0` tag and installs without a token. Do not sign in to npm with a recovery code: it blocks publishing for 72 hours.
   3. Done 23.12.2026: Ilya added the Trusted Publisher (GitHub Actions, `eternity-cat`, `whiskers`, `release.yml`, no environment). The first release must come before 25.12.2026 16:19 UTC, or the setting must be added again.
   4. Ilya sets the `v1.1.1` tag on `main`, and `Release` publishes 1.1.1.
   5. Move `design:check` in the projects to `@1.1.1`, remove `--taste` and the `@eternity-cat:registry` line in `.npmrc`.
2. Italic word in a headline (WH-V09) in render mode.
3. Run `whiskers figma` on 2–3 real designs (needs `FIGMA_TOKEN`) and tune the thresholds.
4. Repeat the skill check on 3–5 tasks of different types: an app screen, a pricing page, an edit of an existing page.
