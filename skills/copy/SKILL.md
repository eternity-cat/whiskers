---
name: copy
description: How to write and edit any text for people in any language, so that it is clear, true and does not read like an AI template. Use it before you write or change text in a Figma mockup, a website, an app or its translations (headlines, buttons, errors, empty states, notifications), an email, a post, an article, a store page, documentation, a README or a release note, and when someone asks to make a text better, shorter or more human.
---

# Texts for people

A text reads like a template when it has nothing to say: general words stand where facts should be. So the work starts with facts, and style comes last.

Read `kinds.md` for the kind of text you write (interface, site, email, docs, release note, post, store page). Read `languages.md` for the language: English, Russian, Spanish and what to do with the others.

## 1. Collect before you write

- **Reader:** who reads this, where, and what they want to do right now.
- **One thought:** what they must know or do after reading.
- **Facts:** what the product really does, with numbers, names, limits and prices from the code, the docs or the owner. Note where each one comes from.
- **Voice:** the section "Voice" in `design/taste.md` and its samples. The samples are stronger than any rule here. No samples: take 3-5 texts of this project that the owner wrote or approved. Nothing at all: write calmly and simply, choose one form of address and name your choice in the report.
- **Words:** what the main things are called in the product. One thing has one name everywhere.

If a fact is missing, ask the owner, at most five short questions at once. If you cannot ask, leave the claim out and say so in the report. Never make up a number, a customer, a review or a promise. "Your text is still here" and "you cannot undo this" are promises too: check in the code that the product does this.

If the owner asked for a part that has no facts, such as reviews of a new product, put something true there that does the same job: in place of reviews, a way to try the product on their own data. Do not tell readers "we have no reviews yet"; tell the owner, and say what is needed for the real block.

## 2. Write

- Start with the main thing. The reader may stop after the first line.
- Say what the thing does and what changes for the reader. Use a verb and a real object: "Send the invoice from your phone".
- Short common words. One thought in a sentence. Active voice: who does what.
- Say what is true and also where it stops: "Works only with Gmail".
- Give a fact its use: what the reader can do with it, when it helps, an example from their day. Facts in a row without this are a price list, and a dry text is not a good one. The use must follow from the fact by itself: "the invoice is on your phone, so you can show it at the door". If it needs one more fact, it is a promise: "you will never chase a payment again".
- Vary nothing on purpose and repeat nothing: one thought is said once, in its best place. Only the main offer and its button come back on a long page.
- As many items in a list as there really are. A list is for steps, options and prices; linked thoughts are sentences.
- Let the length follow the content. When there is nothing more to say, stop.

Test each headline and each general sentence: put a competitor's name in it. If it is still true, it says nothing about this product. Replace it with a fact.

## 3. Check and edit once

1. Keep the draft, so that you can compare. Run `whiskers text <file>`; `whiskers text -` reads the text from the standard input, for a mockup or an email. Without the command: `npx --yes @eternity-cat/whiskers text <file>`. Never run plain `npx whiskers`: a different package has this name.
2. Read the text as the reader. The command does not see an empty sentence, a wrong word or a claim that is not true, so "0 signs" does not mean that the text is good.
3. Rewrite only the places that fail, and write them again from the facts. Do not swap one cliché for another. Cut what is empty, not what helps: an example, a reason and a kind word stay.
4. Compare: `whiskers text <new> --before <old>`. An edit easily loses "may", "usually", "from", "up to", a condition or a promise. Put back what was lost, and remove what you added without a source. The command counts numbers, links, names and such words. It does not see whole thoughts: look for those yourself.
5. Stop. A second round only if a check still fails: more rounds make a text worse, not better.

A text that many people will read (the main page of a site, a mailing, a long article) gets a second reader before step 3 ends: a subagent that gets only the text, the facts and this skill, and answers with places and reasons, not with a new text. What it finds is part of the same edit. Shorter texts do not need this, it is expensive.

The signs show places to rewrite. They do not say who wrote the text, and the goal is not to pass an AI detector. One sign can be right where it is. Do not add mistakes, slang or made-up personal stories to look human.

## Habits to look for

| Habit                                                                    | Write instead                                                             |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| "Not just X, but Y", "less X, more Y"                                    | Only Y, as a fact. Keep the contrast if readers really believe X          |
| "This matters", "plays a key role"                                       | What happens without it: "A retry can charge the customer twice"          |
| "Seamless", "robust", "dependable"                                       | The behaviour: "Syncs every 5 minutes"                                    |
| "Without sacrificing quality", "to the next level"                       | What it costs and how it is solved                                        |
| "The result?", "Here's the thing", "Honestly,"                           | The statement itself                                                      |
| "In today's world…", "In conclusion…"                                    | Delete. Start with the first fact, end with the last one or the next step |
| "…, ensuring your team stays aligned"                                    | End at the fact                                                           |
| Three items by habit, a bold label in each line, sentences of one length | What the content needs                                                    |
| "Experts say", "trusted by thousands"                                    | A name and a link, or nothing                                             |

## A text that a person wrote

Change as little as you can: mark the places and suggest, or fix only what was asked. A rewrite by a model removes the person's own voice. If the owner asked to make the text better and it is full of empty phrases, rewrite those and leave the sentences with facts as they are.
