---
id: WH-U02
kind: use
level: P2
detect: static
figma: no
source: https://almanac.httparchive.org/en/2025/accessibility
reviewed: 2026-12-27
---

# Zoom is blocked

**What it looks like.** `user-scalable=no` or `maximum-scale=1` in the viewport tag, the same in the `viewport` of Next.js. A person with weak sight cannot make the text larger.

**How to fix.** Remove the limit. If iPhone zooms into a field on focus, give the field 16 px text.
