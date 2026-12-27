# Phones and tablets

One product on two systems: the same words, colors, data and main object. Bars, back, sheets, controls and fonts belong to the system.

## Both

- The main sections are visible, 3-5 with words. No menu button as the only way.
- The layout follows the size of the window, not the model or the orientation. Folding phones and resizable windows are normal now, on both systems.
- Text grows with the system setting. At the largest size rows become columns and nothing is cut.
- No tour at the first start. Begin with something that works, give a hint in its place.
- Ask for a permission when the person uses the feature, with a reason.
- Screens read from the device, the network only updates them.

## iOS

- Liquid Glass comes with the system bars and cannot be turned off in apps built for iOS 27. Use standard bars and take your own backgrounds off them. **No glass on cards, rows and backgrounds**, and no glass on glass.
- A floating control of your own: `.glassEffect(.regular.interactive())`, with no other press effect on top. Look at it with "Reduce Transparency" and "Increase Contrast".
- One tinted main action in a bar. The tab bar is for places, not for actions, and there is no "More".
- Back is the system symbol. One sheet at a time; a sheet with unsaved changes asks before it closes.
- System text styles, not below 11 pt, no thin weights. Inner corners follow outer ones: `ConcentricRectangle`.

## Android

- Material 3 with your own colors and shapes. Expressive size and shape are for the one main action; lists stay lists, buttons keep their words.
- Content goes under the system bars with insets, and nothing to press is under them or under the keyboard.
- Back is the system one, with its preview. Do not catch `KEYCODE_BACK`.
- Do not lock orientation or size. From April 2027 Google Play asks new versions to keep the place, the text and the video when the window changes. A wide window has a rail in place of the bottom bar.
- No imitation of glass and no iOS "‹ Back".
