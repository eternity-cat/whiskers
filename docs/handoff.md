# Project handoff

Updated: 01.01.2027. Current version: 1.18.0.

## Feature planning, 01.01.2027 (version 1.18.0)

- Implemented: `whiskers-plan` turns ideas into acceptance criteria and tasks, and records the results. `new` uses it before creating a project. See the [feature plan](features/plan-feature.md).
- Checked by tests: installation in Codex and preservation of existing docs during `whiskers sync`.
- Next step: try an underspecified feature in a real project and resume the documented plan in a second session.

## The same sign-in in every product, 01.01.2027 (version 1.17.0)

The new rule `sign-in`, how to build it is in `skills/new/sign-in.md`, the reasons are in [decisions.md](decisions.md).

- Implemented: the rule, the guide and warnings in `whiskers check` for another sign-in library and own password hashing.
- Checked by tests: the warnings.
- Checked by reading: the sign-in code of the live product that is the model, and the Firebase docs about import and limits.
- Not checked: the guide on a new product, and the move of live accounts to Firebase.

## One MCP connection for several workspaces, 31.12.2026 (version 1.16.0)

The new rule `mcp-workspaces`, how to build it is in `skills/new/mcp-workspaces.md`, the reasons are in [decisions.md](decisions.md).

- Implemented: the rule and the guide. This is only text, no check sees it.
- Checked against the MCP specification of 2026-07-28: the list of tools may differ by authorization.
- Not checked: the guide on a new server. The code of the project that it follows was not read, only its description.

## Smooth scroll with Lenis, 30.12.2026 (version 1.15.0)

The rule `motion` asks for Lenis on the pages of a site. The settings are in `skills/motion/web.md`, the reasons are in [decisions.md](decisions.md).

- Implemented: the rule, the guide and warnings in `whiskers check`: no Lenis, an old version, another library.
- Checked by tests: the warnings.
- In 1.15.1: the keys work right after the wheel (`smoothKeyboard`), and the oldest allowed version is 1.3.32.
- In 1.15.2: Back, forward and `router.push` end the glide, Lenis does not run with "reduce motion", and `whiskers check` warns about code without this.
- In 1.15.3: long text fields and dialogs scroll by themselves (`prevent`). Tried in Chromium with the styles of Firefox, not in Firefox.
- In 1.16.0: links that open something are left alone, and on Next.js links inside the page are `Link`.
- In 1.15.4: own code for links inside the page in place of `anchors`. Checked in Chromium, in WebKit on a Mac and in Safari of the iPhone 18 Pro simulator, on Next.js and on a plain site. Not checked: Firefox, a real iPhone. Without the Navigation API (before Safari 26.2) a page opened by `router.push` in a glide does not start at the top.
- Checked in Chromium on a small Next.js site with the code from the guide: the whole list of checks there except a phone, at rest and in a glide. On a plain site: Back and links inside the page.
- Checked in Chromium on a test page: the wheel, the keys, a link to a place on the page, a list inside the page, dialogs, "reduce motion".
- Not checked: Safari, Firefox, a phone, a real project with these settings.

## Emails in the look of the project, 30.12.2026 (version 1.14.0)

The rule `emails` asks for one shell around every email, also around letters from the admin MCP server. How to make it is in `skills/new/email.md`, the reasons are in [decisions.md](decisions.md).

- Implemented: the rule, the guide and a warning in `whiskers check` for a project without any email layout.
- Checked by tests: the warning.
- Checked by reading: the email code of four live projects.
- Not checked: the guide on a new project. The check does not see an email that goes past the shell.

## Releases without a computer, 30.12.2026 (first used for version 1.12.1)

A new note `docs/releases/vX.Y.Z.md` on `main` starts the release, see [release.md](release.md). The reasons are in [decisions.md](decisions.md).

- Implemented: `.github/release-plan.sh` decides if there is something to release, `release.yml` checks, tags and publishes.
- Checked by tests: the decisions of `release-plan.sh`.
- Checked on a real release: a push without a new note released nothing. The note for 1.12.1 set the tag and published the package, and `npx @eternity-cat/whiskers@1.12.1` works in an empty folder.
- Not checked in GitHub Actions: running the `publish` job again after a failure, and going back to an older version.

## The admin MCP server with email, 30.12.2026 (version 1.12.0)

The rule `admin-mcp` now names the tools and the address, the new file `skills/new/admin-mcp.md` says how to build the server. The reasons are in [decisions.md](decisions.md).

- Implemented: the rule, the guide and a new warning in `whiskers check`.
- Checked by tests: the warning.
- Checked by reading: the code and the documents of two live servers.
- Not checked: the guide on a new server.
- In 1.12.1: the guide says what to do in a project with only a site.
- In 1.13.0: the server writes to any address that the owner names. This is only text, no check sees it.
- Known gaps: `whiskers check` finds the tools by their names. It does not see who may call them, whether the server is on, or whether the mailbox is connected.

## Email through Resend, 30.12.2026 (versions 1.11.0 and 1.11.1)

The rule `emails` asks for Resend, the Gmail API may only read the support mailbox. The setup is in `skills/new/email.md`, the reasons are in [decisions.md](decisions.md). `whiskers check` gives an error for sending through Gmail. Version 1.11.1 removes the rest of the texts about it.

- Checked by tests: the check of `emails`.
- Checked against the documentation of Resend on 30.12.2026: repeats, limits, blocked addresses, permissions of keys.
- Not checked: `email.md` on the setup of a new project.

## Videos and the first idea, 27.12.2026 (version 1.10.0)

A new command `whiskers video`, new parts "Show the product at work" and "Sound" in `skills/motion/video.md`, a step about the first idea in `skills/design/SKILL.md`. The reasons are in [decisions.md](decisions.md).

- Implemented: all of the above, and one line in `skills/motion/apps.md` about examples of gestures and transitions in Open UI, without copying from it.
- Checked by tests: `whiskers video` on videos made by FFmpeg: a good one, an empty start, a frozen place, a slow zoom, a moving cursor, a wrong format, loops with and without a jump.
- Checked by hand: notes from Tone.js 15.1.22 through `Tone.Offline` in Chromium, saved as WAV and measured.
- Checked on a real project: `whiskers video` on one demo of 115 seconds. It found a file that is too big, a video that is too long and quiet sound; the loudness is the same in a second FFmpeg filter. No false findings on the places that we looked at. The check took 8 seconds.
- Not checked: the new text of the skills on a real task, and whether the first-idea step makes better pages.
- Known gaps: a background that moves hides an interface that stands still. A change between two colors of the same brightness is not seen as movement. Limits for still places and loop jumps are chosen by the agent.

## Ready-made components and fonts, 27.12.2026 (version 1.9.0)

A new part in `skills/design/SKILL.md`: read the license, take an effect only if it shows the product, check the letters of a font, write down the source. The reasons are in [decisions.md](decisions.md).

- Implemented: the text of the skill.
- Not checked: the text on a real task.

## Eight ideas from other design projects, 27.12.2026 (version 1.9.0)

New files in the skill `design`: `pictures.md`, `charts.md`, `review.md`. New parts in `presentation.md`, `interaction.md`, `web.md` and in the skill `critique`. New checks `WH-U10` and `WH-U11`, more widths and covered text in `WH-U05` and `WH-U06`, the command `whiskers contents`. The reasons are in [decisions.md](decisions.md).

- Implemented: all of the above.
- Checked by tests: both new checks, large text, covered text and `whiskers contents`, on synthetic pages.
- Checked on real pages: `whiskers render` on 28 public sites. `WH-U11` fired on four: three are drawn only by scripts, the fourth shows almost only empty places without them. The first version missed text that animation libraries send with opacity 0.001; it is fixed and tested. `WH-U10` fired on none, so its use on real pages is not confirmed. Some findings of `WH-U05` and `WH-U06` were compared with screenshots or measured and were right. Arrows and buttons over a strip gave false findings, and this is fixed.
- Not checked: the new text of the skills on a real task, and `whiskers contents` on a real redesign (it ran only on two different public sites).
- Known gaps: `WH-U06` does not see text under a CSS background picture, under a picture with transparent parts, or text that is covered as a whole. `whiskers contents` reads one page, right after it loads.

## Pages that present a product, 27.12.2026 (version 1.8.0)

New file `skills/design/presentation.md`, a part about sample sites in the taste file and a question about them in `taste-init`. The reasons and the limits of the test are in [decisions.md](decisions.md).

- Implemented: the text of the skills and both templates of the taste file.
- Checked by a blind test: the method, on 20 pairs of made-up pages. The written file itself was made after the test and was not tried by a new agent.
- Not checked on a real project.
- Existing projects have no part about sample sites in `design/taste.md`. The skill then asks the person.

## Motion 15 and videos that the owner can edit, 27.12.2026 (version 1.9.0)

New rules in `skills/motion/web.md` and `skills/motion/video.md`. The reasons are in [decisions.md](decisions.md).

- Implemented: the text of the skill.
- Checked: names and behavior against the source of Motion 15.0.3 and the documentation of Remotion 4.0.551.
- Checked by hand: a test scene written by these rules, opened in Remotion Studio 4.0.551. A changed text, a dragged title and a shorter duration were all saved into the code.
- Not checked: the rules on a real video and in a real project, `Track` and `TransitionSeries` in Studio, and the rules for Motion in a running app.

## Problems of use and how an interface answers, 27.12.2026 (version 1.7.0)

Nine new checks, `WH-U01` to `WH-U09`, all warnings: focus outline, zoom, names of fields and buttons, declared theme, page wider than a phone, cut text, small buttons, pale text and fields, movement with "reduce motion" on. `whiskers render` now also opens the page on a phone and in the dark theme. New files in the skill `design`: `interaction.md`, `web.md`, `phones.md`, `desktop.md`. The reasons are in [decisions.md](decisions.md).

- Checked by tests: all nine checks on synthetic pages, one page with every problem and one without; the exception for system bars of Apple in Figma.
- Checked on real pages: `whiskers render` on 12 public sites. The first run gave false findings in WH-U03 and WH-U06 (moving strips, faded text, hidden words of icon buttons), and they are fixed. The other findings were read, not measured by hand.
- Not checked: `WH-U01` and `WH-U02` on the source of live projects, the new skill files on a real task, the exception for Apple bars on a real Figma file.
- Known gaps: WH-U06 can count two layers of one animation as text on text. A page is read right after it loads, so what opens later is not checked.

## After the first releases on App Hosting, 26.12.2026 (version 1.5.0)

New in the rules: pictures and fonts are ready before the release, and command line tools are native. The reasons are in [decisions.md](decisions.md). `whiskers site` adds a script that makes smaller copies of pictures, `deploy-web.yml` checks the domain of the project and does not look for pnpm, and the skill `new` creates the bucket for the source.

`whiskers check`:

- new warnings: `next/image` without a loader, `next/font/google`;
- new error: `setup-node@v5` in a pnpm project on a runner without pnpm, because this job always fails;
- no more false findings: `id-token` in a job that calls another workflow, and a git hook that is called from the project's own `pre-push` (Git LFS, husky).

`whiskers sync` now also moves the version of the detector in `design:check`.

- Checked by tests: all of the above.
- Checked on real projects: the old and the new `whiskers check` were compared on 12 projects. There are no new errors, except that the block in `AGENTS.md` needs `whiskers sync`. The script for pictures ran on 19 real pictures. Its approach, the bucket, `package-manager-cache` and the check of the domain work in live releases.
- Not checked: `deploy-web.yml` from the template as a whole, and the commands for the bucket on a new project.
- Not done: `whiskers build` is only in the plugin, not in the npm package.

## The web on Firebase App Hosting, 25.12.2026 (version 1.4.0)

The rule `stack` now asks for Firebase App Hosting instead of Cloud Run for the site, the web app and the admin panel. `whiskers site` adds `apphosting.yaml` and the backend in `firebase.json` instead of a `Dockerfile`, `deploy-web.yml` deploys the source with the Firebase CLI, and `whiskers check` reports a web workflow that deploys to Cloud Run and a site without `apphosting.yaml`.

The rule `domains` now separates the site (`web`, `project.com`) and the web app (`app`, `app.project.com`). `whiskers check` reports pages under `/app` or `/dashboard` inside another Next.js app and links to `project.com/app`. Projects with a web app need `app` in `platforms`.

- Checked by tests: the files that `whiskers site` adds and the checks of `stack` and `domains`.
- Checked on a real project: a deploy from GitHub with the Firebase CLI and Workload Identity.
- Not checked: the step with `SENTRY_RELEASE`, the build with the token from Secret Manager.

## Backend in Go, 25.12.2026 (version 1.3.0)

The rule `stack` now asks for Go in the API and the MCP server. `whiskers check` looks for `go.mod`, for other databases and mail services in it, and for Sentry. A live backend in TypeScript is a warning.

- Checked by tests: the checks of `stack`, `sentry` and `emails` for Go. The Sentry example of the skill `new` compiles with `sentry-go` 0.50.1.
- Checked on real projects: the old and the new `whiskers check` were compared on 12 projects, no new errors.
- Not checked: a new API made by the skill `new`, the deploy workflow with a Go image.

## The framework, 23.12.2026

The common rules, their commands, hooks and the skills `new`, `adopt` and `sync` moved here from the unpublished `playbook` plugin. Design is now one function of Whiskers. See [architecture](architecture.md) and [decisions](decisions.md).

- Checked by tests: `init`, `sync`, `check`, the hooks, the automatic start after an update, the git hook, the SEO check, `whiskers detect` through the common command.
- Not checked on a real project: deploy workflows on GitHub, Sentry setup, the setup hook in Codex, `/whiskers:adopt` on a live product.
- Existing projects get the rules with the next version, in the state `"adopted": false`. Run `/whiskers:adopt` in them only when Ilya asks.
- Whiskers itself does not follow all of the common rules yet: it has tests in CI, and its `docs/` has `install.md`.

## Decisions

- The name is Whiskers. A separate repository, `eternity-cat/whiskers` (Ilya, 18.12.2026).
- The package is on npmjs.com, not in GitHub Packages, so it installs without a token (Ilya, 20.12.2026). Do not sign in to npm with a recovery code: it blocks publishing for 72 hours.
- The repository is public under the MIT license, with a clean git history. Whiskers is in English (Ilya, 20.12.2026).

## What exists

| Part               | State                                                                                                                                                                                     |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Catalog            | 49 rules: 38 signs of a template (17 visual, 21 text), 11 problems of use                                                                                                                 |
| Detector, static   | 28 rules, `whiskers detect`, JSON, `taste.json`. Checked by tests                                                                                                                         |
| Detector, render   | 15 rules, `whiskers render` (Playwright, Chromium: 1440×900 light, phone, other widths, large text, dark theme, no JavaScript). Checked by tests                                          |
| Detector, Figma    | 30 rules (`figma: yes` in the catalog), `whiskers figma <link>` through the Figma REST API or a saved JSON. Checked by tests on synthetic designs and one run on a real file              |
| Skills             | `taste-init`, `design`, `critique`, `copy`, checked in Claude Code and Codex, see below. `motion` is new (24.12.2026), not tried on a real project                                        |
| Claude Code plugin | Installed from the marketplace: `claude plugin marketplace add eternity-cat/whiskers` and `claude plugin install whiskers@whiskers --scope project`. Checked in 11 projects on 18.12.2026 |
| Codex              | Sees skills from the project's `.agents/skills` (checked 18.12.2026)                                                                                                                      |
| CI and release     | The `CI` workflow runs on PRs and main. `Release` publishes the package to npmjs.com after a new note in `docs/releases`, without a token (Trusted Publisher)                             |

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

## Writing tool, 24.12.2026

The skill `copy`, the rule `writing`, `whiskers text` and the text hook are ready and tested on synthetic files. Not tried yet: the hook in a live session of Codex and after `use_figma`, and texts in other languages read by a native speaker. The first comparison with and without the skill was close to a tie, see `docs/decisions.md`. Repeat it on real tasks, landing pages first.

## Next step

1. Italic word in a headline (WH-V09) in render mode.
2. Run `whiskers figma` on 2–3 real designs (needs `FIGMA_TOKEN`) and tune the thresholds.
3. Repeat the skill check on 3–5 tasks of different types: an app screen, a pricing page, an edit of an existing page.
