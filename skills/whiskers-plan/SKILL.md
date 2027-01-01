---
name: whiskers-plan
description: Turns a product idea or substantial feature into a scoped plan, testable acceptance criteria and ordered tasks. Use to plan a first release, clarify an underspecified change, resume a feature plan or verify delivered behavior against it.
---

# Plan a feature

Read `AGENTS.md`, the relevant feature docs and the code that already handles this behavior. Check `docs/handoff.md` when resuming work. For a new product, start with the first outcome a user needs. If there is no repository yet, keep the brief in the conversation and write it into the project once it exists.

## Clarify

Identify who needs the change, what they need to do, and what belongs in the first delivery. Ask only about choices that affect behavior, scope, or the work required. Group related questions, skip answers already in the request or the repo, and offer a recommended choice when useful. Write down any assumption that you can safely reverse. Keep decisions that need the owner open and continue any work that can proceed independently.

When asked to assess an idea, record what supports it, what evidence is missing, and whether to proceed, investigate or stop. Only plan delivery when the request calls for it.

## Write the plan

Use the existing feature file when there is one. For a new feature, add `docs/features/<slug>.md` and link it from `docs/features/index.md` with status **planned**. Follow the project's own docs convention if it has one. Keep the goal, plan and verification in that same file so someone else can resume the work.

- **Goal and scope.** Who needs what, the first usable outcome, and any deliberate deferrals.
- **Acceptance criteria.** Describe an initial state, an action and an observable result. Cover the main flow and relevant failures, permissions or existing behavior. Give criteria short IDs when several tasks need to reference them.
- **Implementation and tasks.** Note the parts that will change and what can be reused. Order a checklist by dependency, with each item delivering a change or check tied to an acceptance criterion. Put a small end-to-end slice first where possible. Record what blocks any task that cannot start.
- **Open questions and verification.** Keep unanswered choices and assumptions visible. Record the expected check for each criterion so another agent can run it.

Before coding, check that the tasks cover every acceptance criterion and match the agreed scope and project rules. For a planning request, hand over the plan and the next task. When implementation is in scope, start with the first unblocked task and keep the checklist current. For a small fix, record a short reproduction and verification in the existing feature docs.

## Verify and hand off

Check the result against the acceptance criteria. Record which passed in tests, which were tried in a running product, and which remain unchecked or failed. Turn gaps into open tasks with the evidence needed to close them. Update the same feature file and its status in the index. Use **implemented** when the code is complete and **verified** when the agreed checks have passed. Link the plan and next unfinished step from `docs/handoff.md` when someone will need to resume it.
