# Whiskers

A tool against templated AI design. Skills guide Claude Code and Codex agents, and the detector keeps the template out of `main`.

## What is inside

| Folder              | What it is                                                            |
| ------------------- | --------------------------------------------------------------------- |
| `catalog/rules`     | Sign catalog: one file per sign, the source of truth for everything   |
| `skills`            | Skills `taste-init`, `design`, `critique`, `copy` (`SKILL.md` format) |
| `packages/detector` | The `whiskers detect` detector: CLI and library                       |
| `templates`         | Templates for the project taste file: `taste.md` and `taste.json`     |
| `.claude-plugin`    | Plugin and marketplace manifests for Claude Code                      |

## Detector

```sh
pnpm install
pnpm build
node packages/detector/dist/cli.js detect path/to/site
node packages/detector/dist/cli.js detect path/to/site --json
```

A Figma design:

```sh
export FIGMA_TOKEN=<Figma personal access token with file_content:read>
node packages/detector/dist/cli.js figma "https://www.figma.com/design/<key>/<name>?node-id=12-34"
node packages/detector/dist/cli.js figma saved-answer.json
```

`figma` reads a frame, section, page or the whole file through the Figma REST API. It checks the signs with `figma: yes` in the catalog (19 of 25). Instead of a link you can pass a saved API answer (`GET /v1/files/:key` or `/v1/files/:key/nodes`). A finding names the top-level frame and the layers with their ids. Some signs need a whole site, not one frame: WH-V04 fires only if all checked frames are dark.

Exit code: 0 means clean, 2 means there are findings at a level from `failOn`, 1 means an error.

If `--taste` is not given, the detector finds the taste file itself. It looks for `design/taste.json` in the checked folder, then in the folders above it, up to the root of the git repository (the folder with `.git`). It takes the nearest one. So `whiskers detect src` and `whiskers detect apps/web/app` both find `design/taste.json` in the project root. `whiskers render` looks the same way, starting from the current folder. Paths in `ignore` are relative to the checked folder, not to the taste file.

In jsx and tsx, the text rules (WH-T\*) do not read comments: `//`, `/* */`, `{/* */}`.

## Add it to a project

See [docs/install.md](docs/install.md).

## Checks

`pnpm check`: lint, typecheck, tests, catalog check against the detector, format.

## License

MIT, see [LICENSE](LICENSE).
