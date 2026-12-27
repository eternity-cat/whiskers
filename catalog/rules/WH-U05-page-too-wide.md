---
id: WH-U05
kind: use
level: P2
detect: render
figma: no
source: https://www.w3.org/WAI/WCAG22/Understanding/reflow.html
reviewed: 2026-12-27
---

# The page is wider than the screen

**What it looks like.** The whole page moves sideways, most often on a phone or with large text in the settings of the browser. Usually one table, a long word or a block with a fixed width does it.

**How to fix.** Let the wide thing scroll inside its own box, or lay it out in another way at this width. `overflow: hidden` on the page only hides the problem.
