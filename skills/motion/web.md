# Motion on the web

Take the first line that can do the job.

| What                                           | Tool                                           |
| ---------------------------------------------- | ---------------------------------------------- |
| Hover, press, open, appear                     | CSS transitions, `@starting-style`             |
| From one page to another, a list into a detail | `<ViewTransition>` of React                    |
| A story on scroll                              | CSS `animation-timeline: scroll()` or `view()` |
| Drag, springs, a list that changes its order   | `motion` (Motion for React)                    |
| An object that a person turns or looks inside  | Three.js with `@react-three/fiber`             |
| A long scene that is the same for everyone     | a video, see [video.md](video.md)              |

One animation library in a project: `motion`. No GSAP, AOS, anime.js or React Spring next to it. `framer-motion` is the old name of the same package.

## View transitions

They work in the App Router of Next.js 16 with React 19.3, with no settings. `<Link>` and `router.push()` start them, the back button of the browser does not. Read the guide for the installed version before you write the code: https://nextjs.org/docs/app/guides/view-transitions. A browser that does not know them just changes the page.

- The same `name` on the thumbnail and on the large picture makes one grow into the other. A name is unique on the page.
- Sliding pages mean forward and back. Tabs in the same place get a crossfade, not a slide.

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

Do not take over the scroll of the page and do not slow it down.

## Motion

- Import from `motion/react`. Put `<MotionConfig reducedMotion="user">` around the app once: then movement is off for whoever asked for it, and opacity stays.
- On public pages use `m` from `motion/react-m` with `LazyMotion`: about 5 KB at the start in place of 33 KB.
- `initial={{ opacity: 0 }}` goes into the HTML from the server, and the text stays invisible until JavaScript runs. Never use it on the first screen or on text for search engines; `initial={false}` is the way out.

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
  ::view-transition-old(*),
  ::view-transition-new(*),
  ::view-transition-group(*) {
    animation-duration: 0s !important;
    animation-delay: 0s !important;
  }
}
```

In Tailwind write `motion-safe:` before an animation. A scene in Three.js and a video that starts by itself read `useReducedMotion()` and show the picture.
