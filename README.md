# Whiskers

A framework for projects that AI agents build. It gives every project the same rules, so that a new one does not start with the same explanations. A plugin for Claude Code and a command line tool; Codex reads the same rules from `AGENTS.md`.

## What it does

- **Rules:** one stack, one `docs/` structure, one way to push, release and keep keys. The text is in [core.md](packages/framework/rules/core.md).
- **New projects:** a skeleton of the repository, docs, deploy workflows and a site that search engines and AI agents can read.
- **Feature planning:** a skill that asks about gaps in a product idea, turns acceptance scenarios into tasks and checks the result against the plan.
- **Checks:** `whiskers check` compares a project with the rules. Hooks stop the mistakes that cost the most.
- **Design:** skills and a detector that keep templated AI design out of the product, and a skill for motion, 3D and product videos. A project can use only this part.
- **Writing:** a skill for every text that an agent writes, and a check that shows the places that read like a template. In mockups, on sites, in apps and their translations, emails and docs.

The rules are opinionated: Google Cloud and Firebase, Next.js, Go, Swift, Kotlin, WinUI. A project can differ with an exception and a reason. If your stack is another one, use only the design part or change the rules in a fork.

## Start

```sh
claude plugin marketplace add eternity-cat/whiskers
claude plugin install whiskers@whiskers
```

| What you want            | How                                                                                       |
| ------------------------ | ----------------------------------------------------------------------------------------- |
| Start a project          | `/whiskers:new`                                                                           |
| Plan or resume a feature | `/whiskers:whiskers-plan` in Claude Code, `$whiskers-plan` in Codex after `whiskers sync` |
| Connect an existing one  | `/whiskers:adopt`                                                                         |
| Update the rules in it   | `/whiskers:sync`                                                                          |
| Only the design part     | [docs/install.md](docs/install.md)                                                        |

For example, ask to plan the first release of a booking site or to plan a change to an existing feature. The skill checks what the project already knows, asks about choices that affect the outcome and records acceptance criteria, tasks and verification in the feature file. The same file is where the next session resumes.

## Updates

A new version of the plugin brings its new rules and hooks to every project that has the plugin turned on in `.claude/settings.json`. Nobody has to run a command:

- The hooks work at once.
- The first session after the update writes the rules into the project: at once in a worktree, and in the main checkout the agent does it in the folder of its task. Codex and cloud sessions see them after the commit.
- A project that never had the rules gets `"adopted": false` in `project.json`. Until you run `/whiskers:adopt`, the rules apply to new work, and what the project does in its own way stays: its instructions, docs, keys and releases.

To use only the design skills in a project, make `project.json` with `{ "whiskers": "design" }`. Then the rules and hooks stay off.

## Commands

The plugin adds the `whiskers` command to Claude Code. Without the plugin run `bin/whiskers` from this repository.

| Command                                                | What it does                                                                                                                       |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| `whiskers init`                                        | creates `project.json`, the rules in `AGENTS.md` and the docs                                                                      |
| `whiskers sync`                                        | updates the rules in a project; does not overwrite its own files                                                                   |
| `whiskers check`                                       | shows where the project differs from the rules                                                                                     |
| `whiskers build [windows\|android]`                    | builds and tests these apps on the build computer                                                                                  |
| `whiskers site`, `whiskers seo`                        | adds the files for search engines and AI agents, checks a live site                                                                |
| `whiskers detect`, `whiskers render`, `whiskers figma` | look for templated design in code, on a page, in a Figma design; `detect` and `render` also show what breaks a page for its reader |
| `whiskers contents`                                    | lists the links, forms, fields and headings of a page, and shows what is gone after a redesign                                     |
| `whiskers video`                                       | checks a finished video: format, size, empty and frozen places, loudness. Needs FFmpeg                                             |
| `whiskers text`                                        | finds template writing in any text and compares facts after an edit                                                                |

The npm package `@eternity-cat/whiskers` has only the six commands of the detector: `detect`, `render`, `contents`, `video`, `figma`, `text`.

## project.json

```json
{
  "whiskers": "1.17.0",
  "name": "demo",
  "summary": "What it is and for whom.",
  "platforms": ["web", "api"],
  "stack": [],
  "check": "pnpm check",
  "domain": "project.com",
  "figma": "https://www.figma.com/design/...",
  "buildHost": "user@computer",
  "sentryOrg": "my-organization",
  "exceptions": [{ "rule": "docs", "reason": "Why this project differs" }]
}
```

- `stack` holds only what the project adds to the common stack.
- `buildHost` is the computer that builds the Windows and Android apps, `sentryOrg` is the organization in Sentry. In a public repository everyone can read them.
- An exception needs a reason, and only a person adds it. `design`, `secrets` and `agents-file` cannot be exceptions.
- `builds` is optional: commands for `whiskers build` when the usual ones do not fit, for example `{"windows": ["dotnet test apps/windows/Core.Tests"]}`. They run in PowerShell in the root of the project.
- `serviceAccounts` is optional: names of service accounts that the common list does not have.

## Develop

`pnpm install`, then `pnpm check`: lint, typecheck, the catalog against the detector, tests, format. How the parts fit together: [docs/architecture.md](docs/architecture.md). Why it is like this: [docs/decisions.md](docs/decisions.md).

## License

MIT, see [LICENSE](LICENSE).
