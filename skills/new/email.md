# Email through Resend

The rules are `emails` and `admin-mcp`. Here is how to set it up.

## 1. The domain

1. Add the project's domain in Resend and choose the region near the users. The number of domains depends on the plan: look at it first, and if there is no room, tell the owner the price.
2. Put the DNS records that Resend shows into the DNS of the domain. They are next to the records of a normal mailbox and do not replace them: do not change its `MX` and SPF. Look at the present records first and change only what is new. A DMARC record is needed too; if there is one, leave it.
3. Wait until Resend says that the domain is verified.
4. Leave the tracking of opens and clicks off. It is off by default, and it changes the links in the email.

News and offers go from a subdomain, so that complaints about them do not hurt the emails for sign-in.

## 2. The key

- One key for each project, with the permission `sending_access` and limited to its domain. It goes straight to Secret Manager; never print it.
- A key with full access is only for the setup, on the owner's computer. It is never in a service or in the repository.

## 3. The code

- **Sending:** `POST https://api.resend.com/emails` with `from`, `to`, `reply_to`, `subject`, `html` and `text`. Set a `User-Agent`: Resend refuses a request without it.
- **Repeats:** the `Idempotency-Key` header, for example `password-reset/<id of the request>`, up to 256 characters. The same key with the same content sends nothing new for 24 hours. The same key with other content gives `409 invalid_idempotent_request`. If a retry can come later than 24 hours, save the result in Firestore first.
- **Limits:** 10 requests a second for the whole Resend account, so all projects share them, and also the emails of the month. On `429` for the speed wait and try again. On `daily_quota_exceeded` or `monthly_quota_exceeded` report to Sentry: Resend does not keep the email for later.
- **Letters that did not arrive:** Resend stops writing to an address after a hard bounce or a complaint, and this counts for all projects of the account. If a person says that no email comes, look there first. To know about it in the product, add a webhook for `email.bounced`, `email.complained` and `email.suppressed`, and check its signature on the raw body.
- **Answers:** `reply_to` is the support address of the project. In an answer to a letter set `In-Reply-To` and `References` in `headers`.
- **Logs:** no addresses and no subjects. An error of Resend can hold the address, so log only its name.
- Without the key the API starts and says in the log that emails are off. In local work emails go to a folder, not to people.

## 4. The look

Every email has the look of the project, also a letter that the owner sends through the admin MCP server.

- **One shell for all emails**, in the code that sends, not in each email. An email gives only its heading, text and button. A test checks that every email goes through the shell.
- **Take the look from the project:** its taste file, tokens and Figma. The new look is a visible change, so the mockup comes first (rule `figma-first`): one automatic email and one personal letter are enough.
- **Parts:** the logo and the name, a card with the heading and the text, at most one main button, and a footer with who writes and why. Write the name as text next to the logo: many mail apps hide pictures.
- **A personal letter** has the same shell, but reads like a letter: its text in paragraphs, no button, and the footer says that an answer reaches a person. The API makes the paragraphs from the plain text and escapes it. The agent never sends HTML.
- **Mail apps are not browsers.** Use tables with `role="presentation"`, styles inside the tags, a width of up to 600 px that gets narrower on a phone, and system fonts. No scripts, no web fonts, no CSS variables: write the colors as values and let a test compare them with the tokens.
- **Pictures** have a full `https` address on the project's own domain, a size and `alt`. The email is clear without them.
- **Light and dark:** set `color-scheme`, and look at the email in both themes. Some apps change the colors by themselves, so the text must stay readable.
- **Under a button** also write the full link, if the person cannot go on without it, as for a password.
- **The hidden first line**, which the mailbox shows next to the subject, says what the email is about.
- **`text`** has the same words and links as `html`.

## 5. Reading the support mailbox

The admin MCP server reads the answers of people. The mailbox stays in Google Workspace, and the API reads it through the Gmail API. Letters sent through Resend are not in its Sent folder.

- The "Mail OAuth Client" of the type Desktop, and one scope: `https://www.googleapis.com/auth/gmail.readonly`. The owner signs in once as the mailbox (for an alias, as the main user). A small command in the repository puts the refresh token straight into Secret Manager.
- The user type of the Google Cloud project is **Internal** if nobody outside the organization signs in through it, otherwise **External, In production**; the owner then sees the warning "unverified app". Never "Testing": its tokens stop after 7 days. Never switch a live project to Internal: its users could not sign in.
- The token stops when the password of the mailbox changes or the access is taken away. Check it once a day and report `invalid_grant` to Sentry. Sending does not depend on it.
- Only conversations of the support address, also when a letter is asked for by its id.

## 6. Check before the first real letter

1. Send one letter to the owner. It is not in spam, and `From` is the project's address. SPF, DKIM and DMARC pass in the source of the letter.
2. The owner answers, and the answer comes to the support mailbox.
3. The same call twice sends one letter.
4. One automatic email and one personal letter have the project's look in Gmail on the web, in Gmail or Mail on a phone, and in the dark theme. With pictures turned off they are still clear.
5. A wrong key gives an error in Sentry without the address of the person.
