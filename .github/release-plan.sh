#!/usr/bin/env bash
# Is there a release to make on this commit? A new note docs/releases/vX.Y.Z.md on main is the command to release.
# Writes version=X.Y.Z, or an empty version when there is nothing to release. Changes nothing itself.
# Fails when the note is there but the release would be wrong. Tests: packages/framework/test/release-plan.test.mjs
set -euo pipefail

registry="https://registry.npmjs.org/@eternity-cat%2fwhiskers"
commit=$(git rev-parse HEAD)

fail() {
  echo "::error::$1"
  exit 1
}
finish() {
  echo "version=$1" >>"$GITHUB_OUTPUT"
  echo "$2" | tee -a "$GITHUB_STEP_SUMMARY"
  exit 0
}
# A registry that does not answer is an error, not "no such version".
on_npm() {
  local status
  status=$(curl -sS -o /dev/null -w '%{http_code}' --retry 3 "$registry/$1") || fail "npm does not answer"
  case "$status" in
    200) return 0 ;;
    404) return 1 ;;
    *) fail "npm answered $status about version $1" ;;
  esac
}

new=()
for file in docs/releases/v*.md; do
  [ -e "$file" ] || continue
  version=$(basename "$file" .md)
  version=${version#v}
  [[ "$version" =~ ^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$ ]] || fail "$file: the name must be vX.Y.Z.md, a draft is next.md"
  if tagged=$(git rev-parse -q --verify "refs/tags/v$version^{commit}"); then
    # The tag of this same commit without the package: the last run stopped between the two steps. Finish it.
    [ "$tagged" = "$commit" ] && ! on_npm "$version" || continue
  fi
  new+=("$version")
done

[ "${#new[@]}" -gt 0 ] || finish "" "Nothing to release: every note already has its tag."
[ "${#new[@]}" -eq 1 ] || fail "more than one note without a tag: ${new[*]}"
version=${new[0]}

package=$(node -p "require('./packages/detector/package.json').version")
[ "$package" = "$version" ] || fail "the note is for $version, the package is $package"
! on_npm "$version" || fail "version $version is already on npm"
last=$(git tag --list 'v[0-9]*.[0-9]*.[0-9]*' | sed 's/^v//' | sort -V | tail -1)
[ -z "$last" ] || [ "$(printf '%s\n' "$last" "$version" | sort -V | tail -1)" = "$version" ] || fail "version $version is older than $last"

finish "$version" "Release $version"
