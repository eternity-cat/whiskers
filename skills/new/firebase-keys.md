# Firebase API keys

Firebase makes one key per platform, named "... (auto created by Firebase)", and allows about twenty services on it. Rename each key and leave only what its client needs. `P` is the Google Cloud project.

```sh
gcloud services api-keys list --project "$P" --format='table(name,displayName)'
```

`update` replaces all restrictions of the key, so always pass the full list. If the key had other traffic in the last 7 days, the command refuses: find out who uses the key, do not add `--no-check-existing-usage`. `KEY` is the `name` from the list.

```sh
targets() { for s in "$@"; do printf -- '--api-target=service=%s.googleapis.com\n' "$s"; done; }
common="firebase logging firebaseinstallations"
```

Run the commands in `bash`: zsh does not split `$common` into words.

```sh
# Web
gcloud services api-keys update "$KEY" --display-name="Web API Key" \
  --allowed-referrers="https://project.com/*,https://app.project.com/*" $(targets $common)

# iOS
gcloud services api-keys update "$KEY" --display-name="iOS API Key" \
  --allowed-bundle-ids="com.example.app" $(targets $common)

# Android. Leave out fcmregistrations if the app has no push notifications.
gcloud services api-keys update "$KEY" --display-name="Android API Key" \
  --allowed-application="sha1_fingerprint=$SHA1,package_name=com.example.app" $(targets $common fcmregistrations)
```

- `SHA1` is the Play App Signing certificate (Play Console, App integrity), because users get the app from Google Play. Add one more `--allowed-application` for each other certificate that signs real builds.
- No `localhost` in the limits, also in the development project: on a developer's computer Analytics is off.
- The key of the API is a separate one, "Server API Key", with `identitytoolkit` and `securetoken` only. It is a secret: it goes to Secret Manager. Never give it to a client. Cloud Run has no fixed outgoing address by default, so this key has no IP restriction; add `--allowed-ips` if the project gets one.

## Check

1. `node .codex/hooks/cloud-setup.mjs "$P"` finds nothing. Claude Code and Codex run the same check by themselves after the commands above.
2. A forbidden service is refused. The answer must contain `API_KEY_SERVICE_BLOCKED`:

```sh
curl -s -X POST -H 'Content-Type: application/json' -H 'Referer: https://app.project.com/' -d '{}' \
  "https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=$(gcloud services api-keys get-key-string "$KEY" --format='value(keyString)')"
```

For the iOS key send `X-Ios-Bundle-Identifier` instead of `Referer`, for Android `X-Android-Package` and `X-Android-Cert`.

3. The allowed services still work: open the real app and see in the realtime report of Google Analytics that it gets data. A key that is too narrow fails without any sign for the user.

## Where the list comes from

The table of required APIs in https://firebase.google.com/docs/projects/api-keys (read on 2026-12-22). It names `firebase` and `logging` for all products and `fcmregistrations` for Cloud Messaging. It has no line for Analytics: `firebaseinstallations` is here because the Analytics SDK for the web depends on Firebase Installations. Read the table again when a service is added or stops sending data.

A key of a live app that still has Crashlytics or Performance needs their services too, until those versions are gone.
