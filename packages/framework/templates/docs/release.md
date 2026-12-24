# Release

Changes collect on `main` and go out together, when the owner asks for a release. Production moves only by a tag `vX.Y.Z` on a commit of `main`. The agent does the release:

1. Compare `docs/releases/next.md` with `git log` since the last tag and add what is missing.
2. Choose the version, rename the file to `docs/releases/vX.Y.Z.md` and fill in its header: version, date, title, platforms.
3. Run the check and push to `main`.
4. Tag that commit:

```sh
git tag -a v0.1.0 -m v0.1.0 origin/main
git push origin v0.1.0
```

5. See that the deploy job of every workflow ran: a tag that is not ready is skipped and its run is still green. Then check production.

Not written yet: what one tag deploys, how to verify the release, how to roll it back.
