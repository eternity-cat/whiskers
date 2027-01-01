# Sign-in

The rule is `sign-in`. This guide follows a live product that works this way. Names of paths are examples; a live API keeps its own.

## Calls of the API

| Call                                                        | What it does                                                                                        |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `POST /auth/sign-up`, `POST /auth/sign-in`                  | Email and password, through `accounts:signUp` and `accounts:signInWithPassword` of Identity Toolkit |
| `POST /auth/google`, `POST /auth/apple`                     | The ID token from the system window of a phone, through `accounts:signInWithIdp`                    |
| `GET /auth/<provider>/start`, `/auth/<provider>/callback`   | The redirect in a browser. Google calls back with `GET`, Apple with a form `POST`                   |
| `POST /auth/exchange`                                       | A one-time code from the redirect for the answer of a sign-in                                       |
| `POST /auth/refresh`                                        | New tokens, through the Token Service                                                               |
| `POST /auth/password-reset`, `/auth/password-reset/confirm` | Sends our email; sets the new password and ends all sessions                                        |
| `POST /auth/confirm-email`                                  | Confirms an address after the click on our page                                                     |
| `POST /me/sessions`, `GET`, `DELETE /me/sessions/<id>`      | Starts, lists and ends sessions. `POST /me/sessions/end-others` ends all but this one               |
| `POST /me/password`, `POST /me/email`                       | Ask for the current password. A new address works only after the link sent to it is used            |

A sign-in answers with an access token (about an hour), a refresh token and the user. Errors have a stable `code` that the clients read: `invalid_credentials`, `email_in_use`, `account_exists`, `weak_password`, `too_many_attempts`, `token_expired`, `session_ended`. A text for people is made from the code.

## Firebase

- Turn on the three providers and "Link accounts that use the same email" (one account for one address). Add the client IDs of the iOS and Android apps to the Google provider, or their tokens are refused.
- Turn on [email enumeration protection](https://docs.cloud.google.com/identity-platform/docs/admin/email-enumeration-protection): it is on by itself only in projects made since 15 September 2023. Sign-up still says that an address is in use.
- The API uses the "Server API Key" (rule `api-keys`). The keys of the apps cannot call Identity Toolkit.
- Local development uses the Firebase Authentication emulator.

## Google and Apple in a browser

1. The button is a plain link to `start`. The API makes a random `state`, saves only its hash for 10 minutes, puts the value into an `HttpOnly` cookie and redirects. Apple answers with a `POST` from another site, so the cookie needs `SameSite=None; Secure`.
2. In `callback` the `state` must match the cookie and works once. Otherwise somebody could send a person a link that signs them in to a foreign account.
3. The API changes the provider's code for an ID token and signs the person in, by the same code as for the phones.
4. The browser goes to `app.project.com/auth/callback` with a one-time code: 60 seconds, one use, only its hash is saved. The server of the web app changes it for tokens. Tokens are never in an address.
5. A failure goes back to the sign-in page with a reason: cancelled, the address signs in another way, not available, failed. Each has its own text.

`next` may only be a path inside the web app: it starts with one `/`, without `//`, `\` and control characters. Check it in the API and in the web app.

## Phones and computers

- **iOS, macOS:** Sign in with Apple from the system, with a nonce; Google with its own library (without Firebase).
- **Android:** Google through Credential Manager; Apple through the redirect of the API in a Custom Tab, which ends in the app.
- **Windows:** both through the redirect in the browser.
- When the redirect ends in an app, another app may have taken the same address scheme. So the app sends a hash of a random value to `start` and the value itself to `exchange`, as in PKCE, and the API compares them.
- Apple gives the name of the person only once, at the first sign-in. Save it at once.
- After Android closed the app in the background the answer of the browser can come to a new process: do not lose it.

## The web app

- Its server calls the API and sets the cookies: `HttpOnly`, `Secure`, `SameSite=Lax`. The browser never gets a token.
- When the access token has expired, the server refreshes it and returns the person to the same page. Only a clear "no" of the API ends the session, not an error of the network.
- A person without a session goes to `/sign-in?next=<page>`, also from a link in an email.
- The pages: sign in, create account, forgot password, new password, confirm email, the code of two-step verification. All have `noindex`, and pages with a token in the address also have `referrer: no-referrer`.
- Each password field has a button that shows the text. After an error the address stays in the field.

## Sessions

- Right after the sign-in the client starts a session and sends its id with every call. The API checks that it belongs to this person and is open. Write "last seen" at most once in 5 minutes.
- Ending a session also removes the push token of that device. Signing out on a device ends its session in the API.
- The list shows the device, the system and the last activity, and marks this device. "End all other sessions" asks first.
- AI apps that connect through the MCP server are not in this list. The person needs another place to take their access away.

## Limits

- Firebase sees one address, the one of the API. So the API counts failed passwords for each email address and each IP address, and also sign-ups, password resets and emails with links. Keep the counters in Firestore: Cloud Run has several instances.
- On Cloud Run the client can write into `X-Forwarded-For`. Trust only the part that Google adds, and find out on the real service which one it is. When the web app or the MCP server calls for a person, it passes the address on, and the API believes it only from them.
- Firebase allows [100 new accounts an hour from one IP address](https://firebase.google.com/docs/auth/limits). Before a big launch look at this limit.
- The answer after the limit is `429` with the time to wait. It must not tell if the account exists.

## Two-step verification, if the product has it

- Codes of an authenticator app (RFC 6238), made by the API. The secret is encrypted in the database, the key is in Secret Manager.
- After a right password, Google or Apple the API gives no tokens, only a short-lived token for the second step. The tokens after the code carry the claim `mfa`, and the API refuses a token without it.
- A code works once. Five wrong codes lock the check for 15 minutes.
- 8 recovery codes are shown once, and only their hashes are saved. A spent one turns two-step verification off and ends all sessions.
- It needs a confirmed address. Turning it on and off sends an email.

## The MCP server

Its sign-in page looks like the one of the web app, with the same three ways and the same texts, and names the AI app that asks. Google and Apple go through the same redirect of the API and come back to the MCP server with a one-time code. "Forgot password" and "Create account" open the web app.

## Moving a live product

The move changes live accounts, so the owner says yes to the plan and the day.

1. **Save a copy** of the accounts and try the whole move on a test project.
2. **Keep the user ids.** [`ImportUsers`](https://firebase.google.com/docs/auth/admin/import-users) of the Admin SDK takes the old id as `uid`, up to 1000 people in a call, so the other data stays as it is. It does not look for the same address twice, and it replaces an account with the same `uid`: check both before.
3. **Passwords:** Firebase takes hashes of bcrypt, scrypt, PBKDF2, HMAC, MD5 and SHA, and nobody has to choose a new password. Argon2 is not in its list: these people get a link to set a new password.
4. **Google and Apple:** import the id of the person at the provider with the account, so the person comes back to the same one. Do not join accounts only because the address is the same if it was never confirmed.
5. **Installed apps** use the old calls. Keep the addresses and the answers, and change only what is behind them, until the old versions are gone.
6. **Open sessions:** say before the move if people have to sign in again. Better: the API accepts the old tokens until they end.
7. After the move compare the number of accounts and sign in to an old account in each way. Delete the old passwords only when the owner says so.

## Check before the release

1. Each way in works on the web, on a real phone and from an AI app, and all lead to the same account.
2. An address with a password, then Google with the same address: one account, or a clear message. Try it also with an address that was not confirmed: the one who made the account first must not stay inside.
3. A wrong password and an unknown address get the same answer. So do two password resets.
4. "End session" on one device: the next call from it is refused.
5. After a password reset all devices have to sign in again, and the old link does not work.
6. Wrong passwords in a row give `429`.
7. Opening the link from an email without a click changes nothing.
8. `next=//example.com` stays inside the web app.
9. No tokens, codes or addresses in the logs and in Sentry.
