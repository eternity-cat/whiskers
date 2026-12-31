# Motion on the web

Take the first line that can do the job.

| What                                           | Tool                                           |
| ---------------------------------------------- | ---------------------------------------------- |
| Hover, press, open, appear                     | CSS transitions, `@starting-style`             |
| From one page to another, a list into a detail | `<ViewTransition>` of React                    |
| A story on scroll                              | CSS `animation-timeline: scroll()` or `view()` |
| Smooth scroll of the site's pages              | Lenis, see [Smooth scroll](#smooth-scroll)     |
| Drag, springs, a list that changes its order   | `motion` (Motion for React)                    |
| An object that a person turns or looks inside  | Three.js with `@react-three/fiber`             |
| A long scene that is the same for everyone     | a video, see [video.md](video.md)              |

One animation library in a project: `motion`. No GSAP, AOS, anime.js or React Spring next to it. `framer-motion` is the old name of the same package.

## View transitions

They work in the App Router of Next.js 16 with React 19.3, with no settings. `<Link>` and `router.push()` start them, the back button of the browser does not. Read the guide for the installed version before you write the code: https://nextjs.org/docs/app/guides/view-transitions. A browser that does not know them just changes the page.

- The same `name` on the thumbnail and on the large picture makes one grow into the other. A name is unique on the page.
- Sliding pages mean forward and back. Tabs in the same place get a crossfade, not a slide.

- A transition of the whole page cannot be interrupted: a second one makes the first jump to its end, and while it runs its layer can take the clicks. So it is for a change of place, up to 300 ms. For sorting, filters and opening a card use `motion`, or free the page: `::view-transition { pointer-events: none; }`. Press something in the middle of it and see if it works.

## Scroll

Chrome 115, Safari 26 and Firefox 159 have scroll-driven animations. In older browsers the block must simply be visible, so the whole animation, with its hidden start, is inside both conditions:

```css
@media (prefers-reduced-motion: no-preference) {
  @supports ((animation-timeline: view()) and (animation-range: 0% 100%)) {
    .step {
      animation: step linear both;
      animation-timeline: view();
      animation-range: entry 0% cover 40%;
    }
  }
}
```

Do not stop the scroll, do not turn it into steps, and do not make a person scroll more to get further.

### Smooth scroll

The pages of a site scroll with [Lenis](https://github.com/darkroomengineering/lenis) (MIT, about 7 KB). It moves the browser's own scroll, so `position: sticky` and the scroll-driven animations above keep working. A web app behind the sign-in, an admin panel or an editor does not need it: people work there all day, and a delay after the wheel is in the way.

```tsx
"use client";

import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { useEffect } from "react";

export function SmoothScroll() {
  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let lenis: Lenis | undefined;
    const start = () => {
      lenis?.destroy();
      lenis = calm.matches
        ? undefined
        : new Lenis({
            autoRaf: true,
            allowNestedScroll: true,
            autoToggle: true,
            stopInertiaOnNavigate: true,
            smoothKeyboard: true,
            // Firefox: Lenis does not see that a long text field scrolls by itself.
            prevent: (node) => node.matches("dialog, textarea"),
          });
    };
    // Going back or to another page ends the glide, or it goes on over the place that the browser brings back.
    const stop = () => lenis?.reset();
    const onNavigate = ({ navigationType, destination }: NavigateEvent) => {
      if (
        navigationType === "traverse" ||
        new URL(destination.url).pathname !== window.location.pathname
      )
        stop();
    };
    // A link inside the page. The address changes before the first step, or Back returns to that step and not to
    // the place of the click. The browser jumps, moves the focus and remembers the place; Lenis then glides there.
    let followed = "";
    // These links open something on the page. The browser and their own code know what to do.
    const opens =
      "[role=button], [role=tab], [aria-controls], [aria-expanded], [aria-haspopup], [data-bs-toggle], [data-bs-slide], [data-bs-slide-to], [data-bs-dismiss]";
    const onClick = (event: MouseEvent) => {
      const link =
        event.target instanceof Element ? event.target.closest("a") : null;
      if (
        !lenis ||
        lenis.isStopped ||
        event.defaultPrevented ||
        event.button !== 0
      )
        return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return;
      if (
        !link?.hash ||
        link.matches(opens) ||
        (link.target && link.target !== "_self") ||
        link.hasAttribute("download")
      )
        return;
      if (link.href.split("#")[0] !== window.location.href.split("#")[0])
        return;
      event.preventDefault();
      stop();
      const from = window.scrollY;
      const { state } = window.history;
      followed = link.href;
      window.location.assign(link.href);
      // Next.js keeps its page in the state. Without it Back from another page changes only the address.
      window.history.replaceState(state, "");
      const to = window.scrollY;
      window.scrollTo({ top: from, behavior: "instant" });
      lenis.scrollTo(to);
    };
    // A browser without the Navigation API. `popstate` also comes right after a link inside the page.
    const onPopState = () => {
      if (window.location.href !== followed) stop();
      followed = "";
    };
    start();
    calm.addEventListener("change", start);
    window.addEventListener("click", onClick, true);
    const navigation = "navigation" in window ? window.navigation : undefined;
    if (navigation) navigation.addEventListener("navigate", onNavigate);
    else window.addEventListener("popstate", onPopState);
    return () => {
      calm.removeEventListener("change", start);
      window.removeEventListener("click", onClick, true);
      navigation?.removeEventListener("navigate", onNavigate);
      window.removeEventListener("popstate", onPopState);
      lenis?.destroy();
    };
  }, []);
  return null;
}
```

Put it into the layout of the site once. The types of the Navigation API are in TypeScript 6 and newer. A site without React uses the same code without the effect.

- **Do not take the default settings.** With only `autoRaf` the wheel over a list with its own scroll moves the page and not the list, and links to a place on the page jump.
- **An open dialog or menu** must stop the page. `autoToggle` sees `overflow: hidden` on `html`, but not on `body`, where many libraries set it. So write `html:has(dialog[open]) { overflow: hidden; }`, or put `data-lenis-prevent` on the dialog.
- **A long text field:** Lenis asks the browser for `overflow`, and Firefox says `visible` for a `textarea`. Then the wheel moves the page and not the text, and in a dialog nothing moves. So `prevent` leaves text fields and dialogs to the browser. The page under a dialog still needs `overflow: hidden` on `html`.
- **Keys:** without `smoothKeyboard` End, Page Down, Space and the arrows do nothing for about a second after the wheel, because Lenis is still moving the page. This setting is new in 1.3.32; an older version ignores it. Typing in a field and pressing a button with Space work as before.
- **Back, forward and another page:** without `reset()` the glide goes on after the page has changed. Back then loses the place, and a page opened by `router.push` does not start at the top. Use the `navigate` event (Chrome 102, Safari 26.2, Firefox 147). `popstate` also comes after a link inside the page, and on a plain site its `state` is empty for both, so it cannot tell them apart.
- **Links inside the page** have their own code, and `anchors` of Lenis stays off. With `anchors` Lenis can make its first step before the address changes. `Link` of Next.js always changes it later than the click. The browser then remembers that step, and Back returns below the place of the click. `anchors` also scrolls this page after a click with Cmd or Ctrl. The code takes the click first, changes the address and then starts the glide. It keeps `history.state`, or Next.js shows the wrong page after Back. In an open dialog Lenis stands still, so there the link stays with the browser.
- **A link that opens something** (a menu, a tab, a slide) is not a link to a place. The code leaves it alone when it has `role="button"`, `role="tab"`, `aria-controls`, `aria-expanded`, `aria-haspopup` or an attribute of Bootstrap. Otherwise the address changes and the page can move. If your own script handles such a link, give it one of these, or better make it a `<button>`.
- **On Next.js a link inside the page is `<Link href="#…">`,** not a plain `<a>`. After a plain one Next.js 16.5 loses its state: go to another page, press Back, and the address is right but the page is the wrong one. This happens without Lenis too, so the component helps only while Lenis runs, not with "reduce motion".
- **"Reduce motion":** then Lenis does not run at all, and the browser scrolls by itself. The code follows a change of the setting while the page is open.
- **Leave the feel alone:** no own `lerp`, `duration` or `wheelMultiplier`, unless the owner asks. On a phone the finger moves the page as always: leave `syncTouch` off.
- Remove `scroll-behavior: smooth` from the CSS of the site: one thing moves the page. For a fixed header use `scroll-margin-top`.
- CSS `scroll-snap` does not work with it. Over an `iframe`, such as a map, the scroll is the normal one.

Check each of these at rest and once more right after the wheel, while the page still glides:

- back and forward, between pages and between places of one page, also when the link was the very first action;
- a link inside the page, as `<a>` and as `Link`: once, twice, with Cmd or Ctrl, from an open menu, and Tab after it;
- links that open a menu, a tab or a slide: the page and the address stay;
- a link inside the page, then another page, then Back: the right page must be there, not only the right address;
- a link to another page, with and without `#`, and a button that calls `router.push`;
- End, Page Down and Space; an open dialog; a list with its own scroll; a long text in a `textarea`, also in Firefox;
- "reduce motion", also switched on while the page is open;
- all of it in Chromium and in Safari, and the links with Back in Safari on an iPhone or in its simulator.

## Motion

These rules are for version 15. A project with an older one: read the [upgrade guide](https://motion.dev/docs/react-upgrade-guide) and upgrade in a separate task. Before you write a drag, a layout animation or a list, look at the documentation, not only at what you remember: the API grows every month.

- Import from `motion/react`. Put `<MotionConfig reducedMotion="user">` around the app once: then movement is off for whoever asked for it, and opacity stays.
- On public pages use `m` from `motion/react-m` with `LazyMotion`: about 5 KB at the start in place of 33 KB. Give it the smallest set that is enough: `domAnimation`, then `domDrag` or `domLayout`, and `domMax` only when dragging and layout animation work together, as in `Reorder`.
- Inside an app plain `motion` is fine: it loads the code of `drag` and `layout` by itself, the first time a component needs it. A test that expects them at once calls `await preloadFeatures()` first.
- A list that a person puts in order is `Reorder.Group` with `Reorder.Item`. It also works from the keyboard: Space takes and drops, arrows move, Escape puts everything back. Do not write your own dragging for it, show the focus, and go through it once without a mouse.
- Leaving has its own time. For an element that goes away it is `transition` inside `exit`. For the end of a hover or a press it is `out`: `whileHover={{ scale: 1.02, transition: { out: { duration: 0.2 } } }}`.
- `AnimatePresence` makes a leaving element `inert`: it takes no clicks and no focus. So an "Undo" button cannot be inside the element that goes away.
- `initial={{ opacity: 0 }}` goes into the HTML from the server, and the text stays invisible until JavaScript runs. In version 15 it is written there as `0.001`, so look for that too, not only for `0`. Never use it on the first screen or on text for search engines; `initial={false}` is the way out.

- Values of an SVG, such as `fill` and `r`, are now written into `style` and are stronger than the stylesheet. Change such a color in the animation, not in CSS.
- What a finger drags or what can be interrupted needs a spring with `visualDuration` and `bounce`, or with `stiffness` and `damping`. The default is `visualDuration: 0.38, bounce: 0.28`; for color and opacity `bounce: 0`. A spring set by `duration` forgets the speed.
- A menu or a tooltip grows from its button: `transform-origin` on that side, `scale(.98)` and a fade.

## 3D

Only if the product has an object with a volume: a thing, a room, a globe, a model. Not as decoration in the background.

- Load the scene with `next/dynamic` and `ssr: false`, from a client component, when it comes near the screen. Before that, and without WebGL, there is a picture of the same size.
- Draw only when something changes: `frameloop="demand"`. Limit the pixel ratio, `dpr={[1, 2]}`. Stop when the scene is off the screen.
- Models are GLB with Meshopt or Draco, textures are KTX2 or WebP. The scene with its model is under 2 MB.
- The page has the same facts as text, and the scene does not catch the scroll on a phone.
- Free geometry, materials and textures that you made by hand when the component goes away.

## Reduced motion

```css
@media (prefers-reduced-motion: reduce) {
  ::view-transition-group(*) {
    animation: none !important;
  }
  ::view-transition-old(*) {
    animation: 120ms ease both fade-out !important;
  }
  ::view-transition-new(*) {
    animation: 120ms ease both fade-in !important;
  }
}

@keyframes fade-out {
  to {
    opacity: 0;
  }
}

@keyframes fade-in {
  from {
    opacity: 0;
  }
}
```

In Tailwind write `motion-safe:` before an animation. A scene in Three.js and a video that starts by itself read `useReducedMotion()` and show the picture.
