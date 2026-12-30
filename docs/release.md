# Release

A new note `docs/releases/vX.Y.Z.md` on `main` is the command to release. An agent can do everything here, also from the cloud.

## How to release

1. Choose the version: patch for fixes and improvements, minor for something new, major only when Ilya says so.
2. Write the version in `.claude-plugin/plugin.json`, `package.json`, `packages/framework/package.json` and `packages/detector/package.json`. Then find the old version in the examples: `git grep -F "<old version>"`.
3. Compare `docs/releases/next.md` with `git log` since the last tag and add what is missing. Rename it to `docs/releases/vX.Y.Z.md` and add the header:

   ```md
   ---
   version: vX.Y.Z
   date: YYYY-MM-DD
   title: The main change in one sentence
   ---
   ```

4. Run `pnpm check`, open a pull request and merge it when CI is green.
5. Watch the `Release` workflow to the end. See that the `publish` job itself ran: a run with nothing to release is green too.
6. Check the version: `npm view @eternity-cat/whiskers version`, then `npx @eternity-cat/whiskers@X.Y.Z` in an empty folder.
7. Write to Ilya what is out.

The plugin for Claude Code has no separate release: it is installed from `main`, so its new version is there right after the merge.

## What GitHub Actions does

`.github/workflows/release.yml` runs on every push to `main`:

1. `plan` looks for a note without a tag. There is none: the run ends, nothing is released. `next.md` does not count.
2. `build` runs the build and `pnpm check` and packs the package. If something fails, there is no tag and no release.
3. `publish` sets the tag `vX.Y.Z` on this commit and publishes the same package to npmjs.com.

It stops with an error if the version is already on npm, is older than the last tag, is not the version of the package, or if two notes have no tag.

There is no npm token. npm trusts the file `release.yml` of this repository, so do not rename it. It does not check the branch or the tag. There is no cloud access here.

## If a release fails

- **Before the tag:** fix it on `main`. The next push tries the same version again. To call the release off, rename the note back to `next.md` and return the old version in the four files.
- **After the tag, npm did not take the package:** run the failed job of the same run again. It goes on only if the tag is on the same commit.
- **Never move or delete a published tag.** If the tagged commit cannot be published, release the next patch version.

## How to go back to an older version

A published version stays on npm. Going back is a new release with the old code:

1. `git revert` the bad commits on `main`.
2. Release this as the next patch version. In the note, say what was taken back.

This also returns the plugin, because it is installed from `main`. While the new release is being made, a project can use the good version at once: `npx @eternity-cat/whiskers@1.12.0`.

`npm deprecate` and `npm unpublish` need Ilya's sign-in on npmjs.com. They are not needed to go back.
