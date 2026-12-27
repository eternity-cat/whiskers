---
id: WH-U03
kind: use
level: P2
detect: render
figma: no
source: https://webaim.org/projects/million/
reviewed: 2026-12-27
---

# A field or a button without a name

**What it looks like.** A field with only a placeholder, a button with only an icon. A screen reader says “button”, and the placeholder goes away with the first letter. 51% of home pages have a field without a label (WebAIM 2026).

**How to fix.** A `<label>` for each field, `aria-label` or hidden text for a button with an icon.
