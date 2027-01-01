# Feature planning

An owner can start with an idea, agree on the first useful outcome and leave enough in the repository for the next session to build or verify it.

## Acceptance criteria

- **A1.** With a product idea that leaves a consequential choice open, the skill asks about that choice, uses what the owner already said and turns the first outcome into observable scenarios.
- **A2.** With a substantial feature in an existing project, the skill produces a plan of dependent tasks in the feature file and resumes from that file when work continues.
- **A3.** After a change, the skill records actual test and live results, and leaves an open task for an acceptance criterion that still needs work or verification.
- **A4.** Claude Code receives the skill through the plugin. `whiskers sync` puts the same skill in a Codex project without altering its existing feature docs.

## Tasks

- [x] Add the shared planning skill with questions, criteria, tasks and verification (A1–A3).
- [x] Connect the new-project workflow to the plan and record it after scaffolding (A1–A2).
- [x] Distribute the skill through `whiskers sync` and document how to start it (A4).

## Verification

- A1–A3 are described in the skill. A live planning and implementation session is pending.
- A4 has coverage in the framework tests for skill installation in Codex and preservation of existing docs. Claude Code invocation on a live project is pending.
