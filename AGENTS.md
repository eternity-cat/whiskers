# Whiskers: how to work on this project

## Read first

- [README](README.md): what is inside and the commands.
- [Architecture](docs/architecture.md): the framework, the detector and how they fit together.
- [Decisions](docs/decisions.md): what was decided and why.
- [Handoff](docs/handoff.md): what is done, what is checked, the next step.
- [Sign catalog](catalog/README.md): catalog fields and rules.

`CLAUDE.md` points to this file. Do not keep a second, different set of instructions.

## Rules

- **The rules for projects are in `packages/framework/rules`.** The text is short: every session of every project loads it. If code can check a rule, `whiskers check` or a hook checks it. A new or changed rule gets an entry in `docs/decisions.md`.
- **An update must not break a live project.** New rules and hooks turn on by themselves in every project with the plugin. While `project.json` says `"adopted": false`, they do not change what the project already uses.
- **The catalog is the source of truth for design.** A new sign goes to `catalog/rules` first, then to the detector and the skills. `pnpm catalog:check` must pass.
- **Bans go in the detector, taste goes in a skill.** A sentence in `SKILL.md` is not a ban. If code can check something, the detector checks it.
- **An exception needs a reason.** The detector does not accept an `allow` entry without `reason`. A person adds exceptions, not an agent.
- **Skills work in both Claude Code and Codex.** Use only the `SKILL.md` format with the `name` and `description` fields. Do not use features that only one agent has.
- **Nothing personal.** The repository is public: no addresses of computers, account names or emails. They go to `project.json` of each project.
- **No project names.** The rules, catalog, skills and detector do not name the products where the tool is used. Everything project-specific goes in the project's taste file or `project.json`.
- **Tests use synthetic pages** in `packages/detector/test/fixtures`, not copies of other people's sites.

## Releases

- One task, one branch. Merge to `main` only after `pnpm check` is green.
- Versions are released only by a `vMAJOR.MINOR.PATCH` tag, and Ilya sets it. An agent never sets a tag.
- The version is the same in `.claude-plugin/plugin.json`, `package.json` and both packages. A test checks it.

## Reports

Keep these apart: implemented, checked by tests, checked on a real project.
