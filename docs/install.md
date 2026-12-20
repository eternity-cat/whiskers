# Add Whiskers to a project

The repository and the Claude Code plugin are public. The `@eternity-cat/whiskers` package is in GitHub Packages, and npm installs from there only with a GitHub token.

## 1. Package registry

In the project root, `.npmrc`:

```ini
@eternity-cat:registry=https://npm.pkg.github.com
```

For a local install you need a GitHub token with `read:packages` in `~/.npmrc` (not in the repository):

```ini
//npm.pkg.github.com/:_authToken=<token>
```

## 2. Detector

The project check is the `design:check` script in `package.json`. The `design`, `copy` and `critique` skills look for it first and run `npm run design:check` or `pnpm design:check`. Only if there is no script do they call `npx --no-install whiskers`.

Without a dependency, with a pinned version:

```json
"design:check": "npx --yes @eternity-cat/whiskers@1.1.0 detect src"
```

Or as a dependency:

```sh
pnpm add -D @eternity-cat/whiskers
pnpm add -D playwright   # only for whiskers render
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

## 3. Taste file

Run the `taste-init` skill. It creates `design/taste.md` and `design/taste.json` and adds a line to `AGENTS.md`.

## 4. Skills

- **Claude Code:** `/plugin marketplace add eternity-cat/whiskers`, then `/plugin install whiskers@whiskers` with project scope.
- **Codex:** copy the folders from `skills/` to the project's `.agents/skills/`.

## 5. CI

In the project's GitHub Actions:

```yaml
permissions:
  contents: read
  packages: read
```

and `NODE_AUTH_TOKEN` for the install. For eternity-cat repositories `secrets.GITHUB_TOKEN` works if the package gives access to the project repository (package settings → Manage Actions access). For repositories in other organizations, use a separate read-only packages token in an organization secret.

## Versions

The package is released by a `vX.Y.Z` tag on `main`, and Ilya sets the tag. The `Release` workflow checks that the tag is on `main` and matches the version in `packages/detector/package.json`, runs `pnpm check` and publishes the package.
