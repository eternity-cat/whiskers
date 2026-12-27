---
id: WH-U04
kind: use
level: P2
detect: render
figma: no
source: https://developer.apple.com/documentation/safari-release-notes/safari-27_3-release-notes
reviewed: 2026-12-27
---

# The theme is not declared

**What it looks like.** The page has no `color-scheme`, or it promises `light dark` and stays light. Browsers then guess: Safari 27.3 can darken such a page by itself, and system fields and scroll bars come in the wrong colors.

**How to fix.** `color-scheme: light dark` when both themes exist, `only light` or `only dark` when there is one.
