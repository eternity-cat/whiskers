#!/usr/bin/env bash
# From Whiskers: can this tag be released? Usage: release-ready.sh SETTING..., each one an environment variable of the step.
# Not ready yet is not a failure: the step stays green, says why and sets ready=false, so the jobs after it are skipped
# and GitHub sends no email. It fails only when a person has to fix something.
# Do not edit: `whiskers sync` writes this file.
set -euo pipefail

finish() {
  echo "ready=$1" >>"$GITHUB_OUTPUT"
  [ "$1" = true ] || { echo "::warning::Not released: $2" && echo "Not released: $2" >>"$GITHUB_STEP_SUMMARY"; }
  exit 0
}

git merge-base --is-ancestor "$GITHUB_SHA" origin/main || { echo "::error::$GITHUB_REF_NAME is not on main" && exit 1; }

missing=()
for name in "$@"; do [ -n "${!name:-}" ] || missing+=("$name"); done
if [ "${#missing[@]}" -gt 0 ]; then
  [ "${#missing[@]}" -lt "$#" ] || finish false "this release is not set up yet, the production environment has none of: $*"
  echo "::error::not set in the production environment: ${missing[*]}"
  exit 1
fi

if [ ! -f "docs/releases/$GITHUB_REF_NAME.md" ] && ! grep -Eqs '"rule": *"release-notes"' project.json; then
  finish false "docs/releases/$GITHUB_REF_NAME.md is missing. Add the note on main and tag the next version"
fi
finish true
