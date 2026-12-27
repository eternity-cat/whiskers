---
id: WH-U01
kind: use
level: P2
detect: static
figma: no
source: https://webaim.org/projects/million/
reviewed: 2026-12-27
---

# Focus outline removed

**What it looks like.** `outline: none` with nothing in its place. A person who uses the keyboard does not see where they are. 67% of sites remove the outline (Web Almanac 2025).

**How to fix.** Draw your own ring in `:focus-visible`: at least 2 px, 3:1 against what is around it. A place that only a script gives focus to, such as a dialog, may stay without it.
