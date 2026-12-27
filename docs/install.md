# Use only the design part

This page is for a project that takes the design skills and the detector without the common rules. Turn the rules off with `{ "whiskers": "design" }` in `project.json`, otherwise they come with the plugin. To start or connect a whole project, use `/whiskers:new` or `/whiskers:adopt`: they do all of this.

Everything is public: the repository, the Claude Code plugin and the `@eternity-cat/whiskers` package on npmjs.com. No keys or tokens are needed.

Versions up to 1.1.0 were in GitHub Packages. If the project has `@eternity-cat:registry=https://npm.pkg.github.com` in `.npmrc`, remove this line when you move to 1.1.1 or later: newer versions are only on npmjs.com.

## 1. Detector

The project check is the `design:check` script in `package.json`. The `design`, `copy` and `critique` skills look for it first and run `npm run design:check` or `pnpm design:check`. Only if there is no script do they call `npx --no-install whiskers`.

Without a dependency, with a pinned version:

```json
"design:check": "npx --yes @eternity-cat/whiskers@1.10.0 detect src"
```

Or as a dependency:

```sh
pnpm add -D @eternity-cat/whiskers
pnpm add -D playwright   # only for whiskers render and contents
```

```json
"design:check": "whiskers detect src"
```

The detector looks for the taste file `design/taste.json` in the checked folder and above it, up to the root of the git repository. It works this way since version 1.0.1. Version 1.0.0 looked only in the checked folder, so with it `detect src` needs `--taste design/taste.json` (the path is from the folder where the script runs).

Do not call plain `whiskers` from npm: a different package has this name on public npm. These are fine: `whiskers` from `node_modules` in a script, `npx --no-install whiskers` and `npx --yes @eternity-cat/whiskers@<version>`.

### Figma designs

`whiskers figma <frame link>` checks a design before it is built. You need a Figma personal access token (Settings → Security → Personal access tokens) with `file_content:read`, in the `FIGMA_TOKEN` variable. Do not put the token in the repository and do not pass it as an argument. The taste file is searched from the current folder, as for `render`.

```sh
FIGMA_TOKEN=... npx --yes @eternity-cat/whiskers@<version> figma "https://www.figma.com/design/<key>/<name>?node-id=12-34"
```

### Videos

`whiskers video <file>` checks a finished video, with `--loop` a silent loop for a page. It needs FFmpeg on the computer. It is in version 1.10.0 and later.

## 2. Taste file

Run the `taste-init` skill. It creates `design/taste.md` and `design/taste.json` and adds a line to `AGENTS.md`.

## 3. Skills

- **Claude Code:** `/plugin marketplace add eternity-cat/whiskers`, then `/plugin install whiskers@whiskers` with project scope.
- **Codex:** copy the folders from `skills/` to the project's `.agents/skills/`.

## Versions

The package is released by a `vX.Y.Z` tag on `main`, and Ilya sets the tag. The `Release` workflow checks that the tag is on `main` and matches the version in `packages/detector/package.json`, runs `pnpm check` and publishes the package to npmjs.com. There is no npm token: the workflow signs in as a trusted publisher.
