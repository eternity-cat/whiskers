# Whiskers: how to work on this project

## Read first

- [README](README.md): what is inside and the commands.
- [Handoff](docs/handoff.md): what is done, what is checked, the next step.
- [Sign catalog](catalog/README.md): catalog fields and rules.

`CLAUDE.md` points to this file. Do not keep a second, different set of instructions.

## Rules

- **The catalog is the source of truth.** A new sign goes to `catalog/rules` first, then to the detector and the skills. `pnpm catalog:check` must pass.
- **Bans go in the detector, taste goes in a skill.** A sentence in `SKILL.md` is not a ban. If code can check something, the detector checks it.
- **An exception needs a reason.** The detector does not accept an `allow` entry without `reason`. A person adds exceptions, not an agent.
- **Skills work in both Claude Code and Codex.** Use only the `SKILL.md` format with the `name` and `description` fields. Do not use features that only one agent has.
- **No project names.** The catalog, skills and detector do not name the products where the tool is used. Everything project-specific goes in the project's taste file.
- **Tests use synthetic pages** in `packages/detector/test/fixtures`, not copies of other people's sites.

## Releases

- One task, one branch. Merge to `main` only after `pnpm check` is green.
- Versions are released only by a `vMAJOR.MINOR.PATCH` tag, and Ilya sets it. An agent never sets a tag.

## Reports

Keep these apart: implemented, checked by tests, checked on a real project.
