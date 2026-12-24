# OAuth clients

Google has no command or API for ordinary OAuth clients (checked on 2026-12-20; `gcloud iam oauth-clients` makes another kind). Work in the console: `https://console.cloud.google.com/auth/clients?project=<project id>`. If you have no browser, or the owner is not signed in there, give the owner the exact values from this table.

Create only the clients the project needs. Firebase may have made some already, named "... (auto created by Google Service)": rename and limit those, do not make a second one.

| Name                   | Type            | Limits                                                                                                                                                                                             |
| ---------------------- | --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Web OAuth Client`     | Web application | Authorized redirect URIs: the exact callback of the API, `https://api.project.com/<path>`. Authorized JavaScript origins: `https://app.project.com`, only if the page itself shows Google's button |
| `iOS OAuth Client`     | iOS             | Bundle ID and Team ID; App Store ID as soon as the app has one                                                                                                                                     |
| `Android OAuth Client` | Android         | Package name and the SHA-1 of the Play App Signing certificate                                                                                                                                     |
| `Desktop OAuth Client` | Desktop app     | Google has no limits for this type                                                                                                                                                                 |

- No `localhost`, `127.0.0.1` or `[::1]` in any field, also in the development project. Local development signs in through the Firebase Authentication emulator, which needs no OAuth client.
- Google shows the secret of the web client only once, when it is created. Put it into Secret Manager at once; do not leave the downloaded `client_secret_*.json` on the disk.
- Google deletes a client that nobody used for six months.

After saving, open the client again and compare every field with the table. A change can take from five minutes to a few hours to work.
