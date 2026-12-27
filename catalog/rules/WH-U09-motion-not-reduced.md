---
id: WH-U09
kind: use
level: P2
detect: render
figma: no
source: https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html
reviewed: 2026-12-27
---

# Movement stays with “reduce motion” on

**What it looks like.** The person asked the system for less motion, and large blocks still slide, turn or grow. For some people this means dizziness.

**How to fix.** Put the movement in `@media (prefers-reduced-motion: no-preference)`, or replace it with a short fade. Keep the answer in color and opacity. A small spinner may stay.
