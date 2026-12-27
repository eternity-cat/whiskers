# Web

- **New in all browsers in December 2026:** anchor positioning, transitions between pages, `popover="hint"`, `<dialog closedby>`. Older versions are still in use, so the page must work without them. Not in all browsers: `appearance: base-select`, `text-wrap: pretty`, `corner-shape`. Check a new feature at https://webstatus.dev before you use it.
- Dialogs, menus and tooltips are `<dialog>`, `popover` and `<details>`, or one library for the hard ones: a field with suggestions, a menu inside a menu.
- A component looks at its container (`@container`), the page looks at the window.
- `color-scheme` is always there: `light dark` with two real themes, or `only light`. Safari 27.3 can darken a page that says nothing.
- Colors are named by role (`surface`, `text`, `border`), not by hue. Text 4.5:1, borders of fields and icons 3:1, in both themes, also on hover and in placeholders.
- Focus ring: `:focus-visible`, 2 px, 3:1, never under a sticky bar (`scroll-padding`).
- Text to read: 60-75 characters in a line, 16-20 px in `rem`, zoom to 200% works. Small sizes such as 13-14 px are for tables and labels in dense apps.
- The largest picture of the first screen is in the HTML with `width`, `height` and `fetchpriority="high"`, not lazy. Everything that comes later has its place kept.
- Speed for 75% of visits: LCP 2.5 s, INP 200 ms, CLS 0.1. Measure INP on the screens where people work, not on the landing page.
- On a phone: `touch-action: manipulation` on controls, fields of 16 px or more, the right `inputmode` and `autocomplete`.
- No web feature depends on vibration: Safari and Firefox do not have it.
- The text is in the HTML from the server. An animation never hides text that waits for a script (`WH-U11`).
- Look at 320, 390, 768, 1280×800 and 1920 px, in both themes, with large text in the settings of the browser, with long names and with no data. `whiskers render <url>` opens all of these sizes and finds a part of the problems by itself.
