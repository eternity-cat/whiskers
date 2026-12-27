---
id: WH-U11
kind: use
level: P2
detect: render
figma: no
source: https://www.gov.uk/service-manual/technology/using-progressive-enhancement
reviewed: 2026-12-27
---

# The page is empty without JavaScript

**What it looks like.** When a script fails or is still loading, most of the text is missing. Often the text is in the HTML but stays transparent until an animation shows it. Many robots that read sites for search and AI do not run scripts either.

**How to fix.** Send the text in the HTML from the server. An animation starts from the visible state, or hides the text only after the script has started. An app behind a sign-in may need scripts: then a person adds an exception with this reason.
