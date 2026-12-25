---
name: adopt
description: Connects an existing project to the common Whiskers rules - rules in AGENTS.md, project.json, the common docs structure and the taste file. Use when the owner asks to bring a project to the common rules, unify it, or connect Whiskers.
---

# Adopt an existing project

Change the files that describe the project first. Code, deploys and file moves come after the owner agrees.

## 1. Look

Work in a separate worktree from fresh `origin/main`. Read `AGENTS.md`, `CLAUDE.md`, `README.md`, the workflows, the package files and the list of files in `docs/`.

## 2. Connect

If `project.json` has `"adopted": false`, an update of Whiskers has already connected the project: correct its name, summary, platforms and check, add `domain`, `figma`, `buildHost` and `sentryOrg`, and skip `init`. Otherwise:

```sh
whiskers init --name <name> --summary "<sentence>" --platforms <list> --check "<the command that checks this project>"
whiskers check
```

If the command is not found, run `bin/whiskers` from the Whiskers repository (two folders above this file). `init` never overwrites a file. It adds the missing docs; replace each "Not written yet" with facts from the README and the code, or leave it.

## 3. Show the owner the plan

Before you change anything else, show:

- **Docs:** a table "from, to" for every file that `whiskers check` reports. Finished plans and dated reports go to `archive/`.
- **Deploys:** every workflow that starts on a push to `main` or on a pull request, and what starting it on a tag will change for them.
- The rule `push-main` is safe only when a push to `main` deploys nothing. Until then agents would release without knowing it. So move the deploys to a tag in the same change, or add exceptions for both rules.
- **Addresses:** what is not on its subdomain. Moving an address can break installed apps: the old one must keep answering, so it is a separate task.
- **Site and web app:** if one Next.js app has both, the signed-in part moves to `apps/app` on `app.project.com`. Before that find every place with the old address: OAuth callbacks and origins, links in emails already sent, universal links of the apps, payment return pages, the referrers of the web API key, the session cookie. The old paths redirect for good. People sign in once more if the cookie belonged only to the old address: tell the owner.
- **Stack:** what differs. Do not rewrite a working product for the rule: offer an exception or a separate task.
- **Firebase API keys:** names and limits, see [firebase-keys.md](../new/firebase-keys.md). If installed apps still use Authentication, Firestore or Storage directly, the keys stay as they are until those versions are gone.
- **Errors and analytics:** which parts have Crashlytics, Performance, another tracker or nothing. Sentry comes first, [sentry.md](../new/sentry.md), then the old SDK goes away. Tell the owner that the history stays in Firebase.
- **OAuth clients:** names and limits, see [oauth-clients.md](../new/oauth-clients.md). Before you remove an address, find out that no live version uses it.
- **GitHub:** secrets and variables in the repository settings, and workflows that use them without `environment: production`. GitHub never shows the value of a secret again, so find out where each one can be taken from or made anew before you delete the old one. Set up the environment as in [github.md](../new/github.md).
- **Release notes:** where they are now. They move to `docs/releases/vX.Y.Z.md`, and the site shows them on `/releases`; an old address of that page redirects there. What is on `main` but not released yet goes to `docs/releases/next.md`.
- **Windows and Android builds:** where they are built now. Try `whiskers build`; if the usual commands do not fit, put the right ones in `builds`. An own script for the same job goes away.
- **Failed runs:** `gh run list --event push` shows which workflows fail on tags and why. Each one starts with a job that runs `.github/release-ready.sh`, as in `packages/framework/presets/workflows/deploy-api.yml` of Whiskers, so that a tag that is not ready sends no email.
- **iOS and macOS builds:** which image and Xcode the workflows use. Moving to the version of the rule `apple-sdk` needs one build and a look at the main screens, because a new SDK can change system controls.
- **Hosting of the web:** if it is Cloud Run, Vercel or another place, it moves to Firebase App Hosting, see [app-hosting.md](../new/app-hosting.md). Show the owner the order: the new backend first, then the domain, and only then the old hosting is deleted. Ask before the switch of each domain.
- **SEO and AI agents:** run `whiskers seo https://<domain>` and show what it finds. `whiskers site` never overwrites files, so take from its templates only what the site does not have.
- **Service accounts:** names and ids. An id cannot be changed: a new account needs the same roles, then the service or the workflow moves to it, and only then the old one is deleted.
- **Old instructions:** lines of `AGENTS.md` that repeat or contradict the common rules.

For each difference the owner chooses: fix now, fix later, or an exception. You never add an exception on your own. An exception is an entry in `exceptions` of `project.json` with the owner's reason:

```json
{
  "rule": "release-by-tag",
  "reason": "Staging and the stores need a dev branch until the 2.0 release"
}
```

`design`, `secrets` and `agents-file` cannot be exceptions.

## 4. Apply

1. Move docs with `git mv`, then fix every link to them, also in code, workflows and other docs.
2. Move the text of `CLAUDE.md` to `AGENTS.md`; leave only `@AGENTS.md`.
3. From `AGENTS.md` remove what the common block already says. Keep everything that is about this product.
4. Delete `"adopted": false` from `project.json`. From now on all rules apply, the missing docs are added, and a release tag needs its note.
5. Run `whiskers sync`, the project check and `whiskers check`.

Report what changed, what is left, and which checks you ran.
