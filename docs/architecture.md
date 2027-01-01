# Architecture

Whiskers has two parts. The framework holds the rules and keeps projects to them. The detector finds templated AI design and template writing. The framework uses the detector; the detector knows nothing about the framework and works alone.

| Folder                         | What it is                                                                                                                                  |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/framework/rules`     | The rules: text (`core.md`) and data (`stack.json`, `docs.json`, `apple.json`, `build-computer.json`)                                       |
| `packages/framework/lib`       | The code of `init`, `sync`, `check`, `build`, `site`, `seo`. No dependencies                                                                |
| `packages/framework/presets`   | Files for a new project: `product` (monorepo), `site`, deploy workflows                                                                     |
| `packages/framework/templates` | Files that every project gets: docs, the taste file, the git hook, the base of the site                                                     |
| `packages/detector`            | `detect`, `render`, `contents`, `video`, `figma`, `text`. The npm package `@eternity-cat/whiskers`                                          |
| `catalog/rules`                | The signs of templated design and the problems of use (`WH-U`), the source of truth for the detector and the skills                         |
| `skills`                       | `new`, `adopt`, `sync`, `whiskers-plan` for projects and features; `taste-init`, `design`, `critique`, `copy`, `motion` for design and text |
| `bin/whiskers`                 | One command for both parts. Claude Code puts it into `PATH`                                                                                 |
| `hooks`                        | Hooks of the Claude Code plugin                                                                                                             |
| `templates`                    | The taste file for the `taste-init` skill                                                                                                   |

`bin/whiskers` runs the framework from this folder. For the design and text commands it starts the detector: the built one if it is here, else the same version from npm, because an installed plugin has no build.

## The page in the browser

`packages/detector/src/render` opens a page in Chromium with Playwright. `page.ts` reads signs of a template once, at 1440×900 in the light theme. `use.ts` looks for problems of use in several passes: on a phone, at 320 px with usual and large text, at 768, 1280×800 and 1920 px, in the dark theme and without JavaScript. The same problem at several widths is one finding. The extra widths change the size of a page that is already open, so a site gets four visits, not eight. `contents.ts` lists what a page has and compares two lists; it never fails and has no levels.

## A finished video

`packages/detector/src/video.ts` starts `ffprobe` and `ffmpeg`, which must be on the computer; the package does not bring them. It reads the format, then ten small gray frames a second, then the loudness. A frame is compared with the first frame of the same still place, not with the frame before it, so a slow zoom counts as movement. The findings have no ids in the catalog: they are about a file, not about signs of a template. An error is only a format that does not play everywhere or sound in a loop.

## Signs of template writing

`packages/detector/src/text` is plain JavaScript, not TypeScript: the text hook runs it from the plugin, where nothing is built.

- `segments.mjs` takes the text that a reader sees out of a file: pages, Markdown, translations of the web, Apple, Android and Windows. Code, comments, quoted phrases, tests, prompts and instructions for agents are left out.
- `rules.mjs` holds the signs. The detector, the Figma check, `whiskers text` and the hook use the same list.
- `facts.ts` compares numbers, links, names and words such as "may" and "from" before and after an edit. `notes.ts` counts long sentences and even rhythm; notes never fail a check.

## In a project

The framework leaves two things: `project.json` (what the project is, exceptions with reasons) and a generated block in `AGENTS.md`. The block is committed, so Claude Code, Codex and cloud sessions see the rules without the plugin.

## After an update of the plugin

`packages/framework/hooks/session-start.mjs` runs at the start of every session and compares the version in `project.json` with the plugin (`lib/connect.mjs`). If the project is older or has no rules yet, it runs `whiskers sync`: by itself in a linked worktree, which belongs to one task; in the main checkout, where other sessions may be working, it tells the agent to do it in the folder of its task. A project without `project.json` gets one with a guess and `"adopted": false`. In this state `sync` adds only the rules, the hooks and the skills for Codex, the block in `AGENTS.md` says that the project's own instructions win, and the git hook does not check release tags.

## What stops an agent

- **Git hook** `.githooks/pre-push`: no force-push to `main`, no release tag without its note in `docs/releases/`. It works in every agent and in a plain terminal. Git does not turn on hooks from a repository by itself: `whiskers sync` does it in this clone, and the `prepare` script does it in a new clone with `pnpm install`.
- **Setup hook** `templates/agent-hooks/cloud-setup.mjs`: after a command that creates a Firebase app, an API key, a service account or a GitHub secret, the agent cannot finish until they follow the rules. OAuth clients cannot be read by a command, so for them the hook only repeats the rule when the agent opens their page. Claude Code gets it from the plugin, Codex from `.codex/` in the project, where the owner has to trust it once with `/hooks`.
- **Text hook** `templates/agent-hooks/text-check.mjs`: right after the agent writes a file for readers or changes a design in Figma, it shows the places that read like a template. It never stops the work. It looks only at what this edit added, and is silent about a single weak sign. Codex gets a copy with the signs in `.codex/hooks/`.
- **Start of a session:** one line if the project differs from the rules. Only in Claude Code.

Limits: `git push --no-verify` skips the git hook. Other agents have only the text of the rules.
