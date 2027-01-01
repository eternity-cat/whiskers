# Decisions

Newest first. One entry per decision: what, why, what we gave up. Entries before 2026-12-23 about rules were made in a separate plugin, `playbook`, which was never published.

## 2027-01-01: Feature plans guide the work from idea to verification

A project or feature can start with an idea and a few practical questions. The `whiskers-plan` skill asks about decisions that affect the first delivery, turns observable behavior into acceptance criteria and orders tasks by dependency. After implementation it records the result against each criterion. These ideas come from [GitHub Spec Kit](https://github.github.io/spec-kit/quickstart.html).

Whiskers keeps the plan and the evidence in the project's existing feature file so Claude Code and Codex can resume from the same place. `new` uses the approach before scaffolding and records the first feature when the project has docs. A request to create a skeleton leaves the product work open. `whiskers sync` distributes the skill and the existing docs check covers the feature index. A task checklist needs judgment to create and verify, so it remains guidance in the skill. The cost is keeping the plan and the evidence current when behavior changes.

## 2027-01-01: The same sign-in in every product (Ilya)

Ilya: make a rule for how sign-in works in products, with one of his live products as the model. Moving the products that have another sign-in is a separate decision. The rule was written from the code of that product. The points below were not confirmed by Ilya one by one.

- **Taken from the model:** accounts in Firebase Authentication behind the API; email with password, Google and Apple; the redirect in a browser is run by the API and ends with a one-time code; cookies set by the server; own sessions, checked on every call; own two-step verification, because the one of Firebase sends its own emails; the same account on the MCP sign-in page.
- **Stricter than the model:** the API limits password attempts itself, and the page from an email confirms only after a click. Both were our rules already. New is that an app proves that it started the browser sign-in, because another app can register the same address scheme.
- **Two-step verification is not required.** The model has it, but it is a lot of work for a small product. Cost: products differ here.
- **Only warnings in `whiskers check`:** another sign-in library or own password hashing. Live products keep what they have until their accounts are moved.
- **The text about sign-in moved** from the rule `firebase` to its own rule `sign-in`.

Cost: every session of every project loads a longer text, and each call to the API reads the session from the database.

## 2026-12-31: One MCP connection works with several workspaces (Ilya)

The request of Ilya came through the agent of a project that already works this way: make it the rule for MCP servers. The reason: a person with several clients could not add the same connector a second time. Users of Claude report the same, "A server with this URL already exists" ([issue 178](https://github.com/anthropics/claude-ai-mcp/issues/178)). The solution is the one of that project. The points below were not confirmed by Ilya one by one.

- **The person chooses on the page where they allow the connection.** So the agent sees only what was chosen. Cost: a new workspace needs a new connection.
- **A required parameter, no "current workspace".** With a current one, a change can land in the wrong place after a switch in another chat. The MCP specification of 2026-07-28 also has no sessions to keep it in. Cost: one more parameter in every call.
- **The word is "workspace".** In MCP a "client" is the app that connects.
- **The parameter is only there when it is needed.** Older connections must not break. Cost: two forms of the same tools to test.
- **No check in `whiskers check`.** The code does not show whether one person can have several workspaces.

## 2026-12-30: A release note on `main` releases Whiskers (Ilya)

Ilya: the agent releases by itself, without his computer and without his word for each release. Before, Ilya set the tag, or an agent on his Mac did: a cloud session cannot push tags. Now the note is the command, and GitHub Actions sets the tag. This is only for this repository; the common rule `release-by-tag` stays. Everything below is a proposal of the agent.

- **The workflow looks at what is on `main`, not at what the last push added.** A note without a tag is a release. So after a failed check a fix on `main` is enough, the note stays. Cost: any next push tries the release again. To stop it, rename the note back to `next.md`.
- **The tag, then npm, in one job.** A tag made with `GITHUB_TOKEN` starts no other workflow. If npm fails after the tag, the job runs again on the same commit.
- **Tests and publishing are separate jobs.** Only the last job may write to the repository and sign in to npm, and it does not run code of the project or its dependencies.
- **The file is still `release.yml`.** npm trusts this file name. It does not look at the branch or the tag.

## 2026-12-30: The pages of a site scroll smoothly with Lenis (Ilya)

Ilya: use Lenis for smooth scroll in all projects, as one site already does. Everything below is a proposal of the agent.

- **Only the pages of the site.** In a web app, an admin panel or an editor people scroll all day, and a delay after the wheel is in the way. Native apps have their own scroll.
- **The old line "Do not take over the scroll of the page and do not slow it down" is gone,** because Lenis does take it over. What stays forbidden: to stop the scroll, to turn it into steps, to make a person scroll more.
- **Our settings, not the default ones.** Tried in Chromium with version 1.3.32. With only `autoRaf` the wheel over a list inside the page moved the page, and the page moved under a dialog. With our settings both were right, except a dialog that locks `body`: Lenis looks only at `html`.
- **1.3.32 or newer.** Versions before 1.3.26 do not follow "reduce motion". Corrected in 1.15.1: `smoothKeyboard` is only in 1.3.32, and without it End, Page Down, Space and the arrows do nothing right after the wheel. The first version of this rule missed it, because the keys were not tried.
- **Back during a glide, corrected in 1.15.2.** Three ways were tried on a Next.js site and on a plain one, 0 to 600 ms after the wheel. `popstate` with a look at `event.state` lost the place between two places of one page. `popstate` with the time of the last click lost it when Back came within half a second after a link. The `navigate` event was right everywhere. An older browser gets `popstate`: the place is right, but links inside the page jump.
- **Text fields and dialogs belong to the browser,** from 1.15.3. One project saw in Firefox that a long text in a form did not scroll. The reason is in the code of Lenis; it was repeated in Chromium with the styles that Firefox reports.
- **Links inside the page have our own code,** from 1.15.4, and `anchors` is off. One project saw on an iPhone that Back returned to 292 px and not to the top. It was repeated in Safari of the simulator, in WebKit on a Mac and, for Back during the glide, in Chromium. A first version of that project changed the address before the scroll. It cured the place, but on Next.js Back from another page showed the wrong page, because `history.state` was lost, and a link from an open dialog did not move the page. Our code covers both.
- **Links that open something are left alone.** With real Bootstrap 5.3 the code from 1.15.4 changed the address for a menu, a tab and a collapse, and a slide also moved the page. Attributes tell such links apart. The code cannot ask whether a script has handled the click: it runs before `Link` of Next.js, and so before every script.
- **On Next.js links inside the page are `Link`.** A plain `<a href="#…">` shows the wrong page after Back from another page. This was repeated without our component in Chromium, WebKit and Safari of the simulator, so it is Next.js, not Lenis. The component does not repair it with "reduce motion": there it leaves every link to the browser.
- **With "reduce motion" Lenis does not run,** also from 1.15.2. The browser's own scroll needs no trust in the library. One project saw in Firefox that keys and Back did not work with Lenis's own handling.
- **A warning in `whiskers check`,** so that an update stops no live project.

Cost: about 7 KB more on every site, one more script in the main thread, and in Safari the scroll is limited to 60 frames a second. Not tried: Safari and Firefox.

## 2026-12-30: Every email has the look of the project (Ilya)

Ilya: emails must be styled, in all projects. The rule asked for our own template, but did not say that it has a look, and nothing about letters from the admin MCP server. Everything below is a proposal of the agent, after reading the email code of four live projects.

- **One shell around the sender.** One project had nine senders and each sent bare paragraphs, until the shell moved into the code that sends. A helper that each email must call gets forgotten.
- **Personal letters too.** They have the same shell without a button. The agent gives plain text, so it cannot break the layout or put foreign HTML into it.
- **Tables, styles inside the tags, system fonts.** All four projects do it this way.
- **A warning in `whiskers check`** if the code calls Resend and has no layout at all.

Cost: the check does not see an email that goes past the shell, or whether it looks good. Colors are written a second time, because an email cannot read CSS variables.

## 2026-12-30: The admin MCP server writes to any address that the owner names (Ilya)

A server refused to write to a person without an account who had never written to support. Our rule was the reason: it allowed a bare address only in some projects, and the guide had no field for it. Ilya: the server must be able to do this. Everything below is a proposal of the agent.

- **The protection from a mistake stays the same:** `dry_run`, the address and the text shown to the owner, their yes, `idempotency_key`.
- **The address comes from the owner.** Letters are written by outsiders, and one of them could ask the agent to write to somebody.
- **Mailings to people who did not ask are still not allowed.** Resend forbids them.

Cost: a wrong address or a complaint counts for all projects of the Resend account. `whiskers check` does not see whether a server refuses an address.

## 2026-12-30: The admin MCP server works with email in every project (Ilya)

Ilya: every project has an admin MCP server like the two that already work, and work with email is a must. The rule of 2026-12-26 is completed after reading the code of both. Everything below is a proposal of the agent.

- **Four tools: people, send, list the inbox, read a letter.** Both servers have them, with the same names after the name of the project.
- **One tool with `dry_run` instead of two steps.** Both servers work this way. The earlier rule asked for `prepare_email` and `send_email`, so that exactly the letter that was shown goes out. Cost: an agent can change the text after `dry_run`; the server does not notice. A server with two steps may keep them.
- **The address is `mcp.project.com/admin`, also in the same service.** One of the two works this way, the other one is next to the admin panel. A separate service for each project costs more and protects no better, if the list of tools and the tokens are separate.
- **Sites too (Ilya).** A project with only a site gets this server as well, and an MCP server that the owner already has gets the tools for email.
- **A warning in `whiskers check`.** Most projects have no such server yet, and releases must not stop. The check sees only the names of the tools.

## 2026-12-30: Email goes through Resend, Gmail is only read (Ilya)

For four days the rule asked for sending through the Gmail API. Ilya took it back: Gmail is inconvenient, has too many settings and is not made for mailings. So the decision of 2026-12-20 counts again, and the texts about sending through Gmail are removed. Everything below is a proposal of the agent.

- **Gmail may still be read.** The admin MCP server needs the answers of people, and they come to a normal mailbox.
- **News and offers only to people who agreed.** Resend itself forbids cold letters.
- **Sending through Gmail is an error in `whiskers check`,** like every other way around Resend.

Cost: a letter from the admin MCP server is not in the Sent folder of the mailbox. The limit of requests, the emails of the month and the list of blocked addresses are common for all projects of the account.

## 2026-12-27: Checks and rules for videos, and a step against the first idea (Ilya)

Ilya sent 27 tools for video, sound and drawing. The agent read their pages, licenses and part of their rules, did not run them, and proposed four things. Ilya took all four. They are written in our own words; no code and no text is copied.

- **A new command, `whiskers video`.** The skill already had limits for a video, but nobody checked them. The idea is from huashu-motion, huashu-art-motion and Cinetic. It uses FFmpeg, which the skill already asks for. It fails only on a format that does not play everywhere and on sound in a loop. An empty or still place can be right, so it is a warning.
- **Sound:** where notes, music and effects come from, and how loud they are. The sources do not agree: Barty-Bart forbids sound made in code, huashu-motion makes music in code. We allow quiet notes from Tone.js and ask for a recording when it is music. The limits of loudness are what these projects use (-16 to -14 LUFS), not a standard.
- **How a video shows a product.** From Barty-Bart, bang-motion and video-shotcraft. Good practice, not a result of a test.
- **The first idea is named and left,** in the skill `design`. From antialgorithm. Its samples were picked by its author, so the gain is not proven.
- **A look at five places of a page that moves on scroll,** in the skill `motion`. Ilya sent one more project, ai-studio-skill, and agreed to this line. Its ready sites may not be given out as templates, so nothing else is taken.
- **Not taken:** the skills themselves, for the same reason as on 24.12.2026. HyperFrames still does the same as Remotion. It is free for a company of any size, so it is the way out if a Remotion license becomes a problem. Not open for our use: the texts of lemo-opuscar and all of anything2explainer (noncommercial), blender-mcp (GPL), collections of other people's prompts without a clear license.

Cost: `whiskers video` needs FFmpeg, also in CI, where it is installed before the tests. It sees that nothing moves, but not that a movement is boring, and it does not hear if the sound is pleasant.

## 2026-12-27: Ready-made components and fonts (Ilya)

Ilya sent six sites with components, templates, fonts and samples, and agreed to a short rule about what a project may take from such places. It is a part of the skill `design`.

- **Why the license comes first.** The terms on these sites were very different: free for any site but not for templates and libraries; no automatic collecting and no training of AI; no license at all next to a "Copy code" button.
- **Why an effect needs a job.** A popular effect is on thousands of sites, so it makes a page look like the others. This is our opinion, not a result of a test.
- **Why the letters are checked.** 13 of 29 open fonts that we looked up in Google Fonts have no Cyrillic there.
- **It is in a skill and not in the detector.** Code cannot see where a component came from.
- **What we did not take:** the components themselves, and a list of good fonts or libraries. A list in Whiskers would give the same choice to every project.

## 2026-12-27: Ideas from six open design projects (Ilya)

The agent read Hallmark, ui-ux-pro-max, taste-skill, ppt-master, diagram-design (all MIT) and archify (Apache 2.0) and proposed eight things. Ilya took all eight. The ideas are written in our own words; no code and no text is copied.

- **Skills:** pictures of the real product instead of drawn ones, a review by an agent that does not know the plan, what a visitor looks for first, photos, diagrams and charts, and more rules about behavior (unsaved changes, dragging, maps, typing in Asian languages).
- **Two new checks, `WH-U10` and `WH-U11`:** the headline or the first button below 1280×800, and a page that is empty without JavaScript. `WH-U05` and `WH-U06` now look at more widths and at large text, and `WH-U06` also finds text that goes under a picture. All of them are `P2`, so no live project stops.
- **A new command, `whiskers contents`.** It compares a page before and after a redesign. It always ends with 0, because removing a link can be right.
- **What we did not take:** ready themes, palettes and first screens, a ban on drawings, a limit of words. Themes give the same page to everyone, and the pages that won our blind test had many drawings. The projects themselves are not added to Whiskers.
- **Not proven.** None of the six projects has a published blind comparison of its result. So this is good practice, not a fact about taste, and a sample that the person likes is still the first step.

Cost: `whiskers render` opens the page at four more widths and once more without scripts, so a check of a real site is several seconds longer. A review with fresh eyes takes more time and tokens; a small change does not need it.

## 2026-12-27: A page that presents a product starts from a sample (Ilya)

A new file in the skill `design`, `presentation.md`: first study one site that the person likes, then show the product large and with a working demo. Samples are in the taste file of the project, and `taste-init` asks for them.

The reason is a blind test: 20 pairs of landing pages for made-up products. In a pair the text and the function of the demo were the same. One page was made by the skill of version 1.7.0, the other after studying one site that the judge had liked before. The sides were mixed. The second page won 20 of 20, the limit was 15.

- **What the test does not show.** One judge. The same agent made both pages and knew which was which. The winning pages had more drawings, more color and more work in them, so it is not known what helped: the sample, the drawings or the effort. The first five pairs were a trial and are counted in the 20. After them the judge knew that one method had won all five, but not which one.
- **Only for pages that present something.** App screens were not in the test. For them the default taste stays.
- **What did not work.** Before this, the agent looked for common features of 114 liked and not liked sites and tried to guess the answers for new ones: 23 of 37 and 25 of 40, both below the limits set before. So there is no rule about the number of colors, the amount of space or “a style of its own”.
- **It is taste, so it is in a skill and not in the detector.** The detector found almost no signs on the losing pages: it catches a template, not a pale page.

Cost: a page takes longer to make, and the person has to name sites they like.

## 2026-12-27: Motion 15 and videos that the owner can edit (Ilya)

Ilya sent five projects: the Remotion skills, Motion, Anime.js, Lottie and Lume. The agent read them and proposed two changes in the skill `motion`. Ilya took both. No code and no text is copied.

- **The rules for `motion` are written for version 15:** which part of the library to load, lists that are put in order from the keyboard, a separate time for leaving, and what changed for SVG. An upgrade of a live project is a separate task.
- **Scenes in Remotion are written so that Remotion Studio can edit them.** The owner wants to correct a video in place and not to describe every correction in words. Cost: colors and sizes are written as numbers in each scene and not taken from tokens, so a change of the design has to be repeated there by hand.
- **Not taken: Anime.js.** It does almost the same as `motion`, and one library is enough. Its new visual editor works only with its own animations and has a closed license.
- **Not taken: Lottie.** It plays files from After Effects. Without a designer who gives such a file there is nothing to play.
- **Not taken: Lume.** It is a layer over Three.js, still an alpha version, and its last release was in June 2025.

## 2026-12-27: Problems of use are checked apart from signs of a template

Ilya chose to add rules that can be checked, as warnings only, and to decide taste in a blind test. The details are a proposal of the agent.

- **A new kind in the catalog, `use`, ids `WH-U`.** Cut text, small buttons, a removed focus outline or a theme that is not declared break a page for its reader, but they are not signs of a template. So they are in `defects`, not in `signs`, and the score of the `critique` skill stays comparable with the Krebs audit.
- **All of them are `P2`.** New checks turn on by themselves in live projects, and an update must not stop them. A project can make `P2` blocking in `failOn`.
- **`whiskers render` opens the page three times:** on a computer, on a phone (390 px), and in the dark theme with "reduce motion" on. Signs of a template are still read only from the first one. Cost: a check takes a few seconds longer.
- **The skill `design` has a short file for each platform and one about how the interface answers.** An agent opens only what it needs. In published tests of skills short ones helped more than complete ones.
- **Glass that the system draws in apps for Apple platforms is not a sign.** Apps built for iOS 27 and macOS 27 cannot turn it off. Glass on content is still `WH-V06`.
- **Confirmed by studies or by the rules of a platform:** people stop reading repeated questions, errors after submit, no bounce for color, movement replaced by a fade. **Not confirmed, so not in the rules as facts:** that a skeleton feels faster, an exact time for a transition of 150-400 ms, the scale of a pressed button.

## 2026-12-27: Default taste comes from a blind test (Ilya)

Pairs of made-up screens and controls, one thing changed, the sides mixed. A rule needs 15 of 20; by chance this happens about once in 48 tries. One judge, so this is a taste and not a fact, and the taste file of a project is stronger.

| Question                                                     | Result                             | In the skills                  |
| ------------------------------------------------------------ | ---------------------------------- | ------------------------------ |
| The main object twice as large, or the same size as the rest | 20 of 20 for the large one         | `design`                       |
| A quiet menu and space, or frames, lines and panels          | 20 of 20 for the quiet one         | `design`                       |
| A pressed button darker and smaller, or only darker          | 20 of 20 for darker and smaller    | `design`, `interaction.md`     |
| A small bounce at the end, or an even stop                   | 20 of 20 for the bounce            | `motion`                       |
| Leaving in 200 ms, or in 300 ms                              | 2, then 20 of 20 for 200 ms        | `motion`, the last round       |
| Three sizes of text, or five                                 | 0, then 3, then 19 of 20 for three | `design`, chosen by Ilya after |

In the first round of the bounce 4 pairs were broken and got "no difference"; the table has the second round. In the first round of the sizes the large numbers were also smaller, so it was not fair. It is not certain that the second round already had the corrected pairs. The answers disagree, so Ilya chose three sizes directly. The two rounds about leaving are opposite too; Ilya went through it again to replace the first answer, so the last round counts. These two are the weakest of the six. The judge knew the questions in all repeated rounds.

## 2026-12-26: Every project has an admin MCP server that sends letters (Ilya)

The owner talks to users from the same place where an agent works, without copying addresses by hand. A project can have an exception. Everything below is a proposal of the agent.

- **A separate server.** Tools for the team are never one mistake away from the users of the public server.
- **Two steps, `prepare_email` and `send_email`.** With a preview as an option of one tool, an agent can forget it or change the text after it. Now the letter that was shown is the letter that goes out. This does not prove that a person said yes: the client can be set to always ask.

Completed on 2026-12-30: the address, the tools and a check.

## 2026-12-26: What the first releases on App Hosting taught

Everything here is a proposal of the agent, except the language of command line tools.

- **Pictures are made smaller during the build.** The optimizer of Next.js does it on the first visit. On a server with 512 MiB a page with dozens of pictures took all the memory, and a part of the pictures did not load. Cost: a longer build, and WebP only, so pictures can be about a fifth heavier than AVIF.
- **Font files are in the repository.** `next/font/google` downloads them during the build, and one release failed on it. The same build passed a minute later. Cost: the project updates the font itself.
- **Both are warnings.** Live sites work as they are, and an update must not stop them.
- **The bucket for the source is made in the setup.** The deploy account may not create buckets, and a backend that was built from GitHub before has none.
- **The workflow checks the domain of the project.** The address at `hosted.app` can be switched off, and then a good release ends in a failed run.
- **A command line tool is native (Ilya, 2026-12-25):** Swift on macOS, C# on Windows. Linux was not decided, so the rule says to ask.

## 2026-12-25: The site and the web app are separate (Ilya)

The public site is on `project.com`, the web app on `app.project.com`. The addresses were in the first set of rules, but nothing said that they are two apps, and in some projects the product lived in the site under `/app` or `/dashboard`.

- **Two Next.js apps with their own backends and releases.** The site stays static and fast, and a mistake in the product cannot break it. This is a proposal of the agent, as is everything below.
- **All account pages are in the web app,** also sign-in and links from emails. So the session cookie never belongs to the site.
- **A new platform `app` in `project.json`.** Before, `web` meant both, and the rules promised an address that many projects do not have.

Cost: two builds and two workflows, and the common components need a shared package. Links to the old addresses need redirects for good.

## 2026-12-25: The web is on Firebase App Hosting (Ilya)

In every project, not on Cloud Run. This replaces the decision of 2026-12-20. What showed the difference is a big site whose pages are made on the first visit: App Hosting has a CDN in front of the site, and on Cloud Run the same needs a load balancer, which is paid for every month. App Hosting also keeps the certificates and needs no `Dockerfile`.

- **Releases stay by tag.** The backend has no link to GitHub. The workflow uploads the source of the tagged commit with the Firebase CLI, and Firebase builds it.
- **The API and the MCP server stay on Cloud Run.**

Cost: the web is built by Firebase and not in GitHub Actions, so what the build needs (the token of Sentry) is in Secret Manager, and the web is released in another way than the API. An exact version of `next` is needed in `package.json`.

## 2026-12-25: The backend is in Go (Ilya)

The API was in NestJS and the MCP server in TypeScript. Seven technologies were compared for our stack: NestJS, Go, C#, Kotlin, Python, Rust and Swift. Go was chosen: it takes little memory, holds many long connections, and a service is one file. The Admin SDK of Firebase, Firestore, Resend, Sentry and MCP have official Go libraries with everything we use. What the Go Admin SDK does not have (publishing security rules, managing projects, queues of Cloud Functions) we do not need in a service.

- **A live backend in another language is a warning, not an error.** An update must not stop a live project. The owner decides about each rewrite.
- **The standard library, no web framework.** This is a proposal of the agent. The router of `net/http` knows methods and parameters of a path, and every service then looks the same.

Cost: the backend and the site no longer have one language, so they cannot share types. Live services in TypeScript stay different from the rule until they are rewritten.

## 2026-12-24: Every text goes through one writing tool (Ilya)

The `copy` skill was for interface and website text. Now it is for all text, with a common rule `writing`, a command `whiskers text` and a hook that shows bad places right after the agent writes. It is based on a study of detectors, signs and ways to fix them. What follows from it:

- **No verdict "written by AI".** Detectors are weak on short texts and wrong about some people, and passing them is not the goal. The tool shows places to rewrite.
- **Facts first, then one edit.** Rewriting in many rounds and a bare "make it human" make texts worse and lose words such as "may" and "from". So there is one pass over the found places, and then a comparison of facts.
- **The long list of signs is in the code, not in the skill.** A long list of bans in a prompt helps little. The skill has nine habits, each with what to write instead.
- **New signs are warnings (P2).** Only leftovers of a chat (WH-T10) stop a check. Each sign has a source and a date, because habits change with every model.
- **Russian and Spanish have their own signs.** The dash, "ёлочки" and "ё" are not signs in Russian.
- **WH-T01 lost its weak half.** "X, not Y." stopped the check, but on 20 real projects all matches in app texts were facts ("kept on our server, not in the app"). Now it is a warning, WH-T21, and only for short slogans.

The signs were tuned on about 7 million words from 20 real projects. **What the first test showed.** Two agents of the same model wrote the same texts from the same facts, one with the skill and one without, and a third one compared them without knowing which was which. In 7 pairs the texts with the skill won 4 and lost 3, mostly with low confidence, and the landing page lost both times: first too dry, then with a promise that the facts did not give. So the gain on clean facts is not proven. The skill was changed after each round, and the last changes were not compared again. What did work is the check: in a text full of clichés it found 14 places, and the comparison of facts showed the lost limits.

Not taken: ready skills of strangers (most have only their author's tests), Vale (one more program to install, and the rules would still be ours). Cost: the hook runs after every edit (about 0.05 s), Codex projects get three more files that the owner has to trust, and there are no measured signs for Catalan, German, French and Italian.

## 2026-12-24: Motion is part of every product (Ilya)

Sites and apps should be modern and dynamic. The owner's list of 12 video tools was compared with what a product needs. Taken: Remotion and FFmpeg for videos of the product, Whisper for their subtitles, Three.js for products that have a 3D object. The interface itself uses other tools: CSS, view transitions, `motion` and what the native systems have.

Not taken: `yt-dlp` (other people's videos), Auto-Editor (recorded speech), HyperFrames (does the same as Remotion, which already works in one project), and the sets of skills for motion, FFmpeg, Three.js and video. Our own `motion` skill is shorter, covers interfaces and native apps too, and does not bring instructions from strangers into every project. Only the official Remotion skills are allowed, inside the folder of the video.

More motion easily becomes the usual template, so there is a new sign, WH-V17: every block fades in on scroll. It is P2, a warning, so that an update does not stop a live project. Cost: Remotion is free only up to 3 people in a company, and motion takes design time in every project.

## 2026-12-24: `sync` also updates the skills for Codex

It copied a skill to `.agents/skills` only when it was missing, so a changed skill never reached Codex. Now it replaces a copy that differs. Cost: a change made in the project's copy is lost; it stays in git.

## 2026-12-23: An update turns on the new rules and hooks by itself (Ilya)

In every project that has the plugin turned on, without a command. The first plan was to wait for `/whiskers:adopt`, and then most projects would stay without the rules. Some live projects publish from `main`, ask for pull requests or have keys that installed apps use, so a project that was not compared with the rules has `"adopted": false`: the rules are for new work, and its own instructions win. Files are written only in a worktree or by the agent in its task, never by a hook in the main checkout. Cost: other people who installed Whiskers for design get the rules too and have to turn them off with `"whiskers": "design"`.

## 2026-12-23: Settings are in each project (Ilya)

The build computer and the Sentry organization are in `project.json`, not in a file on the owner's computer. Then Codex, cloud sessions and another computer see them too. Cost: they are repeated in each project, and in a public repository everyone can read them.

## 2026-12-23: Whiskers is the framework, and design is one of its functions (Ilya)

The common rules were in a separate plugin that required Whiskers. Every project needed both, with two versions, two marketplaces and two updates. Now there is one plugin, one command and one version. What follows from it:

- The npm package is the same as before, only the detector. The framework comes with the plugin.
- The repository is public, so it has no addresses of computers and no names of accounts.

Cost: the rules are one person's choice of stack and are now public, and a change of a rule and a change of the detector have the same version number.

## 2026-12-23: No rule about two Google Cloud projects (Ilya)

For a few hours the rules asked for `<project>-production` and `<project>-staging`, with staging deployed from `main`. Work on a real project showed that one Google Cloud project is simpler, so the rule and everything made for it are gone. The rules say nothing about staging again: a project that needs one decides it for itself.

## 2026-12-22: Sentry in place of Crashlytics and Performance (Ilya)

Firebase does not cover desktop apps: neither service exists for Windows, and Performance does not exist for macOS (Crashlytics does). So Google Analytics is the only client Firebase service, and errors and speed go to Sentry on every platform, also on servers. Google Analytics has no SDK for Windows either; there the API sends the events through the Measurement Protocol. Google says that this may give only partial reports. Personal data is off, because the new versions of the Sentry SDK for JavaScript and .NET collect cookies, request bodies and IP addresses by default, and our API receives passwords. Cost: a second service with its own limits and price, and an auth token that only a signed-in person can create.

## 2026-12-20: A tag that is not ready is skipped, not failed (Ilya)

In one project the apps release failed on 8 of the last 9 tags because they had no release note, and each time GitHub sent an email about a failure. Our workflows had the same checks, in each workflow, so one such tag would give one email per platform. Now `.github/release-ready.sh` decides for all of them: no settings at all (the part is not set up yet) or no note means a green run with a warning, and the deploy job is skipped. It still fails if only some settings are there or the tag is not on `main`. The git hook stops both kinds of bad tags before they leave the computer. Cost: a green run does not prove that something was deployed, so the agent looks at the deploy job and at production.

## 2026-12-20: Apple apps are built with one Xcode, set in the rules (Ilya)

App Store Connect warned about the iOS 26.5 SDK (ITMS-90725), and projects solved it one by one: some were on `xcode-27`, others still on `macos-latest`. Apple asks for a new SDK every April, so the version is in one place, `packages/framework/rules/apple.json` and the rule `apple-sdk`. Checked on 2026-12-20: GitHub has Xcode 27 only on the image `xcode-27`; its default is 27.1, so the version is written out, 27.2. Apple asks this for iOS, not for macOS; macOS follows the same rule to have one Xcode everywhere.

When Apple announces the next requirement: find the image that has the new Xcode in `actions/runner-images`, change `packages/framework/rules/apple.json` and the rule, then run `whiskers sync` in the projects.

## 2026-12-20: Windows and Android are built on a separate Windows computer (Ilya)

Over SSH, with one command, `whiskers build`. Before, each project had its own script or none. The command sends the working files, not a commit, so an agent can check its work before the push. Builds wait for each other because the computer has 7 GB of memory. Cost: when the computer is off, these apps cannot be checked. Release builds stay in GitHub Actions: they start from a tag and need the signing keys.

## 2026-12-20: `main` is protected by a git hook

The first version was a Claude Code hook that read shell commands. Codex and other agents did not run it. A git hook works for all of them and needs no command parser. Cost: it can be skipped with `--no-verify`.

## 2026-12-20: Clients reach Firebase only through the API (Ilya)

Authentication, Firestore and Storage are used only by the API. The client SDK stays for Analytics (until 2026-12-22 also for Crashlytics and Performance), on the site, in the web app and in the apps. Android may also use Firebase Cloud Messaging, because push notifications there need its SDK. Cost: the API does what the SDK does by itself, such as token refresh, Google and Apple sign-in, live updates and offline data.

## 2026-12-20: Firebase API keys have the smallest rights (Ilya)

A client key works only for Analytics and, on Android, Cloud Messaging. Keys are named "Web API Key", "iOS API Key", "Android API Key". The list of services follows the Firebase docs; commands are in `skills/new/firebase-keys.md`. An agent hook checks this at setup, because agents can miss a written rule (Ilya). Not in `pre-push`: keys are set once, and that would run on every release. Cost: a new Firebase service in a client needs a change of the key, and the hook exists only for Claude Code and Codex.

## 2026-12-20: OAuth clients have the same names and limits everywhere (Ilya)

"Web OAuth Client", "iOS OAuth Client", "Android OAuth Client", "Desktop OAuth Client", each with limits and without `localhost`. Cost: sign-in with Google on a developer's computer works only through the Firebase Authentication emulator. Google has no API for these clients, so nothing can check them automatically.

## 2026-12-20: One format for service accounts (Ilya)

"X Service Account" like the API keys and the OAuth clients. The id is the same in lowercase, `x-service-account`. A short id without this ending was tried and dropped: Google needs at least 6 characters, so `api` or `mcp` would need another ending anyway. X comes from a short list, because agents named the same thing in different ways. Google Play has one account for everything, "Play Console" (Ilya). Cost: the account that uploads the app can also see purchases, and the other way round. The same agent hook checks it.

## 2026-12-20: The web runs on Cloud Run (Ilya)

Replaced on 2026-12-25: the web is on Firebase App Hosting.

Not on Firebase App Hosting: the web, the API and the MCP server are deployed in the same way, from one image built in GitHub Actions. Cost: we keep a `Dockerfile` for the web, and there is no CDN in front of it by itself.

## 2026-12-20: Every site is ready for search engines and AI agents (Ilya)

One list of public pages behind `sitemap.xml` and `llms.txt` (two lists drift apart), Markdown versions of pages, structured data, `robots.txt` open to AI crawlers. Also ready files (`packages/framework/templates/site`) and `whiskers seo`, which reads a running site, because a missing canonical address or an empty page without JavaScript cannot be seen in the code. Cost: what we publish can be used to train models.

## 2026-12-20: Changes collect before a release, and every release has a note (Ilya)

Before this, an agent tagged after every finished task. Now a tag takes out everything collected since the last one, when Ilya asks for a release. The notes are in `docs/releases/`, so the path is the same in a monorepo and in a single site, and the git hook can find them; the site shows them on `/releases`. Lines are collected in `next.md` together with the change, so nobody has to remember later what was done. Cost: a finished fix waits for the next release, and `next.md` can conflict when several agents work at once.

## 2026-12-20: Releases run in a GitHub environment (Ilya)

Secrets and variables are in the environment `production`, without required reviewers, and every releasing job declares it. The environment lets in only tags of the form vX.Y.Z, not `main` (Ilya), because nothing is released from a branch. No variable stays in the repository settings. The deploy workflows used to skip themselves until the variables were set, through the `if` of the job. The GitHub docs do not say that variables of an environment can be read there, so a step checks them.

Google Cloud checks the id of the repository and the environment, not the `sub` claim: GitHub changed the format of `sub` for repositories created after 2026-07-15.

## 2026-12-20: Email goes through Resend, with our own templates (Ilya)

The template emails of Firebase Authentication are replaced: the API asks Firebase only for the link and sends our own email. Cost: we make the page that receives the link, and every template, ourselves. The Firebase docs do not say whether its notice about a changed address can be turned off, so this is tried in each project.

## 2026-12-20: Firestore, no Drizzle ORM (Ilya)

Drizzle ORM works only with SQL databases, and the projects are built on Firebase. So the database is Firestore, without an ORM.

## 2026-12-20: Rules are copied into each project

A generated block in `AGENTS.md`, not only a plugin. Codex and cloud sessions do not load the plugin. Cost: projects need `whiskers sync` after a rule changes.

## 2026-12-20: The first set of rules (Ilya)

- Work is pushed straight to `main`; no pull requests.
- No tests in CI.
- Production moves only by a tag. Agents create the tags themselves (since the same day only when Ilya asks for a release, see above).
- Agents create all keys themselves; the values live in Secret Manager or the GitHub Actions secrets.
- Worktrees are inside the project folder.
- iOS goes only to TestFlight, Android only to the Internal testing track of Google Play.
- Repositories are in English.
- The same subdomains in every project: `app`, `api`, `mcp`, `admin`. The MCP address has no `/mcp` at the end.
- The same `docs/` structure in every project.
- The taste file and the design skills are required in every project.
- Stack: Google Cloud and Firebase, Next.js in TypeScript with TanStack Query, NestJS in TypeScript on Cloud Run with Firestore, Swift for macOS and iOS, WinUI and C# for Windows, Kotlin for Android.
- Mockups and code are always in sync; the mockup changes first.
