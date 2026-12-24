---
name: sync
description: Updates a project to the current version of the common Whiskers rules and shows where it differs. Use when the owner asks to update the common rules, check a project against them, or when the Whiskers block in AGENTS.md is out of date.
---

# Sync with Whiskers

After an update of the plugin a session does this by itself, see "Updates" in the README. Use this skill to do it by hand.

1. `whiskers check` shows the differences before the update.
2. `whiskers sync` updates the block in `AGENTS.md`, the plugin setting and the missing docs. It does not overwrite other files.
3. Read the diff of `AGENTS.md`. If a new rule contradicts the project, tell the owner: they choose to change the project or to add an exception with a reason to `project.json`. Do not add exceptions on your own.
4. `whiskers check` again, then the project check.

To change a common rule, edit `packages/framework/rules/` in the Whiskers repository, raise the version there, then sync the projects. Never edit the block in a project.

If the `whiskers` command is not found, run `bin/whiskers` from the Whiskers repository (two folders above this file).
