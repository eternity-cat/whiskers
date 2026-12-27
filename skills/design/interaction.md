# How the interface answers

What a person feels between a press and a result. It is the same for sites, web apps and native apps; how to animate it is in the `motion` skill.

## Every control

- It has these states before it is done: normal, under the cursor, pressed, focused by the keyboard, selected, off, busy.
- **Pressed shows at once**, with no fade in: the button gets darker and a little smaller, `scale(.96)`. Only the release fades, about 140 ms. A system button keeps its own effect. The action runs when the finger is lifted, and moving the finger away cancels it.
- Hover on the web is inside `@media (hover: hover) and (pointer: fine)`, or it sticks after a tap on a phone. Nothing is reachable only by hover, by swipe or by a long press.
- The finger area is larger than the picture: 44 on iOS, 48 on Android, at least 24 px anywhere.
- Busy: the button keeps its words and its width and ignores a second press. The server also ignores the repeat.
- A tooltip opens after about 600 ms, the next one beside it at once, on keyboard focus at once.

## Waiting

- What can be undone and rarely fails changes at once: rename, sort, like. If the server refuses, the old value comes back in the same place, with a reason and "Try again". Never do this with a payment, a message that is sent or a permanent deletion.
- On refresh or a filter the old content stays and is marked as updating. A placeholder is only for an empty place. A skeleton is not proven to feel faster than a spinner.
- Less than a second: show nothing. Longer: a mark in the place where the result will be. Longer than ten: the real step ("Checking 12 of 40 files") and Cancel. A long task goes on when the person leaves the screen.
- A progress bar never starts slowly and speeds up: with such a bar more people leave. No invented percent and no added delay.

## Result, mistake, undo

- The result shows where the person looks: the row is there, the state is changed. A message in the corner is for what happened off the screen.
- An error stays until it is fixed, next to its cause, and what was typed stays too. Never only a message that disappears.
- **What can be undone needs no question.** Do it and offer Undo. People stop reading repeated questions: after 20 of them, about one person in five noticed that the text had changed.
- For a rare thing that cannot be undone, name what will be lost, put the focus on the safe button and ask the person to type the name.
- "Saved" shows only after it is saved. No connection: "Saved on this device".

## Forms

- No error while a person fills a field in for the first time. Check everything on submit, show the errors at the fields, move the focus to the first one. The submit button is never gray without a reason.
- Accept what people paste: spaces, dashes, a country code. Clean it in code.
- A passkey is offered first to whoever has one. A one-time code is one field with `autocomplete="one-time-code"`.
- Steps keep the answers on Back and after a reload.
- An error goes away as soon as the value is right, not after the next submit.
- Leaving with changes that are not saved: save a draft by itself. If that is impossible, ask before the page or the layer closes, and only when something was really changed.
- Enter that chooses a word while a person types Chinese, Japanese or Korean does not send the form: check `event.isComposing`.

## Keyboard and going back

- The main task can be done without a mouse. Tab goes between groups, arrows go inside a group, Escape closes only the top layer.
- When a layer closes, the focus goes back to what opened it. After a deletion it goes to the next row.
- Shortcuts and a command menu are an addition. Each command also has a visible place, and the shortcut is written next to it.
- Back closes the open layer or takes off the last filter. A list comes back with the same place, filters and loaded rows.
- In a search field an old answer never replaces a newer one, and the list does not change its order under the cursor.

## Dragging, maps, things that move by themselves

- What can be dragged can also be done with single presses: "Move up", "Move to…", a field with a number. The keyboard can do it too, and Escape puts the thing back.
- A map has the same places as a list or an address in text. Its zoom buttons and points work with a keyboard, and a page that scrolls past the map does not get stuck in it.
- What changes by itself for more than five seconds (slides, a moving line, a demo that repeats) has a pause button. It also stops under the cursor and on focus.

## Check by hand

Press twice fast. Press and slide the finger away. Turn the network off in the middle. Go through the main task with the keyboard only. Go into an item and back. Delete and undo. Change a field and close the page.
