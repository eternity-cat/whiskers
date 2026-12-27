# Email through the Gmail API

The rules are `emails` and `admin-mcp`. Here is how to set it up. Live projects already send this way. Still do the check at the end: each mailbox is set up a little differently.

## 1. What the owner does

Prepare everything else first and give the owner exact values.

1. The project's domain is in Google Workspace, with SPF and DKIM for Google. Without them letters go to spam.
2. One Workspace user whose mailbox sends and gets all mail of the project. If there is no such user yet, tell the owner the price first, because each user is paid for. A group is not enough: it has no mailbox that the API can open. A second user, only for automatic emails, is for a project that comes close to the daily limit.
3. If the project's address is an alias of another Workspace user, the alias must be in "Send mail as" in the Gmail settings of that user before the first letter. An alias from the admin console does not appear there by itself, and without it Gmail puts the main address in `From`. The form opens in a separate window, so the owner fills it in.
4. The owner signs in as this mailbox and agrees to the access, once for each scope. For an alias this is the main address of the user, not the alias.

If the owner decides that several projects send from one mailbox, tell them what is shared: the 2,000 messages a day, a block by Google, and the stop of all tokens when the password changes. The counter of each project sees only its own emails, so agree on a lower limit than 1,500 for each one, so that together they stay under it.

## 2. The OAuth client

The user type belongs to the whole Google Cloud project, not to one client:

- **Internal**, if nobody outside the organization signs in through this project. The project must be in the organization of the same Workspace. Google does not verify such an app and shows no warning.
- **External, In production**, if users sign in to the product with Google through this project. Internal would lock them out, so never switch a live project to it. Google does not ask to verify an app with fewer than 100 users of these scopes, and here it is only our own mailbox. The sign-in shows the warning "unverified app": tell the owner about it before, and they continue past it. Do not ask any user of the product for a Gmail scope.
- **Never External, Testing**: its refresh tokens stop after 7 days.

After the first sign-in of our mailbox look at the sign-in of a normal user: it must show no warning. The Google docs do not say this clearly. If the warning is there, tell the owner: a small separate project with the type Internal, only for mail, solves it.

If the Workspace blocks the app, an administrator marks this client as trusted in the admin console. Domain-wide delegation is the last choice and only with the owner's yes: a separate service account for each scope, no JSON key (`signJwt`), the address of the mailbox only in the settings.

- Make the "Mail OAuth Client" of the type Desktop. Its secret goes to Secret Manager.
- A small command in the repository opens the sign-in page with `access_type=offline` and `prompt=consent`, checks that the right mailbox signed in (compare with the main address of the user, not with an alias), and puts the refresh token straight into Secret Manager. It never prints the token.
- Ask for one scope at a time, without `include_granted_scopes`, so that the token for sending cannot read.

If a live product already has the consent of this mailbox with wider access, use it and do not make a new client. Narrow it to `gmail.send` later. If its token is already in Firestore, it may stay there.

| Token   | Scope                                            |
| ------- | ------------------------------------------------ |
| Sending | `https://www.googleapis.com/auth/gmail.send`     |
| Reading | `https://www.googleapis.com/auth/gmail.readonly` |

## 3. When a token stops

It stops when somebody takes the access away, the password of the mailbox changes, it was not used for six months, an administrator restricts Gmail for apps, or more than 100 newer tokens were made for the same user and client. Google then answers `invalid_grant`.

- Once a day the API gets a new access token with every refresh token. This finds a problem early, and the token is never unused.
- On `invalid_grant` report to Sentry at once. Do not try again in a loop.
- An automatic email that did not go out waits in Firestore. After the new sign-in send only what is still useful: an old sign-in link is not.
- The document of the project says who signs in again and with which command. Tell the owner not to change the password of this mailbox without this step.

## 4. The code

- **Sending:** `POST https://gmail.googleapis.com/gmail/v1/users/me/messages/send`, the whole MIME message in base64url in `raw`.
- **Headers:** encode the subject and the names. Refuse line breaks in every header value, or a caller can add recipients.
- **Answers:** set `In-Reply-To` and `References`. A `threadId` works only in the mailbox it came from. Fold a long `References`: a line may have at most 998 characters.
- **Order:** save the key in Firestore, send, save the result.
- **Easy to forget:** the counter with its limit from the rule `emails`, and the daily check of the tokens. Sending works without them, so nothing shows that they are missing.
- **Letters that did not arrive:** Gmail does not call us. The notice comes as a letter to the sending mailbox, so agree with the owner who looks there.
- If a mailbox or the support address is missing in the settings, sending and reading do not start; the rest of the API works.

## 5. Check before the first real letter

1. Send one letter to the owner. They answer, and the answer can be read and answered in the same conversation.
2. The same call twice sends one letter.
3. A private letter in the same mailbox is not in the list and cannot be read by its id.
4. The letter is not in spam, and `From` is the project's address, not the main address of the Workspace user.
5. Take the access away in the Google account: the error comes to Sentry, and a new sign-in repairs it.
