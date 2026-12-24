# By kind of text

What a text "has" here is what the reader needs. If you do not know it, ask the owner; until then leave it out and name it in the report. Do not fill it with a guess.

Limits marked with a source are rules of that platform or guide. The others are our own and may be broken for a reason.

## Interface

The user is in the middle of something. Say what this is and what to do next.

| Text          | What it has                                                         | Bad                                        | Good                                                                 |
| ------------- | ------------------------------------------------------------------- | ------------------------------------------ | -------------------------------------------------------------------- |
| Button        | The action and its object, 1-3 words. In an alert 1-2 words (Apple) | Submit; Get started                        | Send invoice; Add worker                                             |
| Screen title  | What is on the screen                                               | Manage your orders                         | Orders                                                               |
| Empty state   | What will be here and the first step                                | Nothing here yet! Your journey starts now  | No invoices yet. Create the first one, it takes a minute             |
| Error         | What happened, why if it helps, what to do. No "oops", no blame     | Oops! Invalid input                        | The card was declined. Try another card                              |
| Unknown error | What did not happen, is the work safe, what to do                   | Something went wrong                       | The report was not saved. Your text is still here. Try again         |
| Confirmation  | What exactly will happen. Buttons repeat the action                 | Are you sure? Yes / No                     | Delete 3 invoices? You cannot restore them. Delete invoices / Cancel |
| Success       | What is done, and the next step if there is one                     | Your changes have been saved successfully! | Saved                                                                |
| Field         | A label that stays visible; the hint is an example of the format    | Enter your email address here              | Email                                                                |
| Notification  | What happened and to what. It is read without the app               | You have a new update!                     | Anna returned the drill Bosch GSB 13                                 |
| Onboarding    | Only what is needed to start                                        | A tour of all features                     | The first real action                                                |

- Names, numbers and dates that change are variables in the format of the project (`{count}`), with plural forms from its translation library. Write next to the text what a variable holds if the name does not say it.
- One word for one thing on all screens, in emails and in help.
- The label of a button is the same word as the title of the screen it opens.
- Do not explain the interface with text if you can change the interface.
- Leave room for translation: Russian, Spanish and German labels up to 10 characters can become 2.3 times longer, texts of 11-30 characters 1.8 times.

## Mockups

- Real text from the first version, never "Lorem ipsum" or "Headline goes here". Text that is wrong in the mockup goes to the code as it is.
- Show the hard cases too: the longest real name, an empty list, an error, numbers 1, 2, 5 and 21 (Russian has different endings).
- Believable data of this product, not "Acme" and "John Doe".
- After the change take all texts of the frame and run them through `whiskers text -`, or run `whiskers figma <link>`.

## Site

- **Headline:** what it is and for whom, or what the visitor will be able to do. "See who has the tool and when it comes back", not "Tool management, reimagined". Read it aloud in its language: a translated headline sounds wrong at once.
- **Subtitle:** how it works, or the main limit. It does not repeat the headline.
- **Block:** the heading already says the thing: "A refund takes 3 days", not "Refunds". The text adds a detail, not the same thought in other words.
- **Benefits:** do not make three equal cards by habit. The strongest gets more place, the weak ones go away.
- **Proof:** a named customer who agreed, a number with a source, a screenshot of the real product. Nothing of this: leave the block out.
- **FAQ:** questions that people really ask before they pay, in their words. A fact that has no question is not a question. The answer is in the first sentence.
- **Price:** what is included, what is not, what happens after the trial.
- Page title up to 60 characters, description 50-160 (rule `seo`).

## Email

- The subject says what is inside: "Your invoice for December", not "Important information".
- Polite as a person would be: a greeting, a full sentence, no bare command in the subject.
- The first sentence is the reason for the email. No "I hope this email finds you well".
- One email, one action. The button says what will happen. If the action is not in the app, such as bringing a camera back, there is no button: say where, when and what to do if it does not work out.
- A service email has no advertising. Only emails about access (sign-in, a new password, a changed address) say what to do if the person did not ask for it.
- A letter to one person: why them, what you want, one easy question at the end.

## Documentation and README

- First what it does and when to use it, then how. Describe how it works now; history belongs in `decisions.md`.
- A step is a command or an action with its expected result.
- Lists, tables and repeated structure are fine here: readers look things up.
- Name what does not work yet and what was not checked.

## Release notes

- What the user can do now or what works better, in one or two sentences. No "We are thrilled".
- "You can now export a report to Excel", not "Enhanced export capabilities".
- "Fixed bugs" says nothing. Say which one: "Reminders came an hour late after the clock change".

## Articles and posts

- One thought for the whole text. If you cannot say it in one sentence, do not start.
- Start with a case, a number or the answer, not with the history of the subject.
- Have a position: recommend one thing and say when it is wrong.
- Own experience, own numbers and own pictures are what a model cannot invent. Ask the owner for them.
- A post is not a short article: one observation is enough. No hashtags in a pile, no moral at the end.

## Store pages

- App Store: name and subtitle up to 30 characters, promotional text 170, keywords 100. Google Play: title up to 30, short description up to 80.
- The first two lines of the description say what the app does: the rest is hidden behind "more".

## Answers to the owner

- The result first, then what is left and what was not checked.
- Short sentences, simple words, no names of files or tools unless the owner needs them.
