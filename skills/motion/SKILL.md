---
name: motion
description: Adds motion to a site, a web app or a native app - animation, page transitions, scroll effects, 3D scenes and product videos. Use it when an interface should feel alive or modern, when something is animated, or when a demo video of the product is needed.
---

# Motion

Motion makes a product feel modern when it shows how the product works. The same fade on every block does the opposite: it is a sign of a template (`WH-V17`). So choose few places and do them well.

## Order

1. **Read the taste file**, `design/taste.md`, the section "Motion". If it is empty, suggest a character to the owner in one sentence (calm, quick, playful) and write down the decision: one easing curve, up to three durations, one signature motion.
2. **Find what should move.** Go through the list below from the top. Stop when the page has enough.
3. **Choose the tool**, the simplest one that can do it: [web.md](web.md) for a site or a web app, [apps.md](apps.md) for iOS, macOS, Android and Windows, [video.md](video.md) for a video of the product.
4. **Put it in the mockup first.** The start and the end are frames in Figma. Next to them is the animation itself or a note: what moves, what starts it, how long it takes, which easing.
5. **Write the code** with the durations and easing as tokens, not as numbers in each component.
6. **Check it**, see below.

## What should move

1. **The main object of the product.** On the home page of the site it is at work, not a still picture: a table that fills in, a map that is drawn, a real screen in use. This is the signature motion, and it gets most of the time. A product has one.
2. **A change of place.** What the person pressed grows into the next screen, a list moves aside, back goes back. The person sees where they are.
3. **A change of state.** Added, removed, sorted, saved, failed, loading. Things move from the old place to the new one and do not jump.
4. **An answer to the hand.** Press, drag, swipe. It starts at once, and the person can interrupt it.
5. **A story on scroll.** Only when the steps really follow each other, once on a page.

The scroll of a site's pages is smooth, with Lenis: [web.md](web.md), "Smooth scroll". This is not the signature motion.

What does not need motion: text that a person came to read, blocks that only appear on the screen, every card under the cursor, a background that moves for no reason, numbers that count up.

## Limits

- An answer to a press starts at once, with no fade in, and settles in 80-200 ms. A panel, a dialog, a change of place: 200-400 ms. Only the signature motion may be longer. Leaving is faster than coming, about 200 ms.
- What a person does many times a day, or starts from the keyboard, is quick or does not move at all. Nobody waits for the end of an animation to do the next thing.
- What moves or changes its size ends with a small bounce: it goes about 4% too far and comes back. Color and opacity never go past their end value.
- What opened from a button closes back into it, on the same side.
- Animate `transform` and `opacity`. Width, height and position on the page make the browser count the layout again in every frame.
- The content is there without the animation: in the HTML, visible with JavaScript off, and never waits for a scroll to appear.
- Whoever turned on "reduce motion" in the system sees no movement across the screen, no parallax and no video that starts by itself. Put a short fade in place of a slide, take the bounce away, and keep the answer in color: a control that stopped answering is worse.
- What moves by itself for longer than 5 seconds can be paused.
- Nothing flashes more than three times a second.

The time of leaving and the bounce are the taste of the owner of Whiskers from a blind test, not a fact from studies. The project's taste file is stronger, and so are the system's own controls and durations in a native app.

## Check

- Look at it in a real browser or simulator, at the start, in the middle and at the end, on a phone width too. A screenshot of the end proves nothing about motion.
- If the page tells a story on scroll, stop at 0, 25, 50, 75 and 100% of the page, on a computer and on a phone. Look for a scene that got stuck: two stops with the same picture, an empty place, a page that became wider than the screen.
- Turn on "reduce motion" and go through the same steps.
- Press fast, twice, and go back in the middle of an animation.
- On the site, the largest element still appears within 2.5 seconds and nothing jumps (LCP and CLS). Compare with the page before the change.
- Run `design:check`. For a finished video run `whiskers video <file>`, see [video.md](video.md).

Report what moves and why, what was checked with "reduce motion", and how much the page grew.
