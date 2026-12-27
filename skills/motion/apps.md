# Motion in native apps

Use what the system has. People know its motion from other apps, it follows the system settings and works at the full frame rate. No Lottie and no animation library for what the system can do. Check a name in the documentation for the project's minimum version of the system before you use it.

| What                                | iOS, macOS (SwiftUI)                                          | Android (Compose)                                 | Windows (WinUI 3)                      |
| ----------------------------------- | ------------------------------------------------------------- | ------------------------------------------------- | -------------------------------------- |
| A change of state                   | `withAnimation`, `.animation(_:value:)`, springs              | `animate*AsState`, `AnimatedVisibility`           | theme transitions, implicit animations |
| An element grows into the next view | `matchedGeometryEffect`, `.navigationTransition(.zoom)` (iOS) | `SharedTransitionLayout`                          | `ConnectedAnimationService`            |
| Content changes in place            | `.contentTransition`, `.symbolEffect`                         | `AnimatedContent`                                 | `ContentThemeTransition`               |
| A list changes                      | `.animation(_:value:)` on the list                            | `Modifier.animateItem()`                          | `ItemContainerTransitions`             |
| Several steps                       | `PhaseAnimator`, `KeyframeAnimator`                           | `updateTransition`, `Animatable`                  | Composition key frames                 |
| 3D object                           | RealityKit                                                    | ask the owner                                     | ask the owner                          |
| "Reduce motion"                     | `@Environment(\.accessibilityReduceMotion)`                   | the system's animator duration scale, 0 means off | `UISettings.AnimationsEnabled`         |

- Add a light haptic to a finished action on a phone: `.sensoryFeedback` in SwiftUI, `HapticFeedback` in Compose. Not to every press.
- Haptics follow the meaning: a choice, a thing that lands, success, an error. On Android `HapticFeedbackConstants`, never `vibrate` with milliseconds. A switch or a picker of the system already has its own.
- For a gesture or a transition that you do not know well, look at how real apps do it in [Open UI](https://github.com/21ar/open-ui): start with [AI.md](https://github.com/21ar/open-ui/blob/main/AI.md), find the entry in `guides/index.json` and open only its files, the whole repository is about 5 GB. It has no license: look and write your own code, do not copy its recordings, texts or snippets. Its tables do not give exact durations or easing, so take those from the project.
- A gesture leads the animation: the element follows the finger, and when it is let go it continues with the same speed. Where it lands depends on the speed too, not only on the place. A swipe can be turned back until the finger is lifted, and nothing is deleted before that.
- The small bounce is `.spring(duration: 0.38, bounce: 0.28)` in SwiftUI and `MotionScheme.expressive()` on Android.
- Do not carry the same numbers from one system to another. The default spring of SwiftUI is about twice as slow as the one of Material. On Android take it from `MaterialTheme.motionScheme`, on Windows from the system durations (83, 167, 250 ms).
- Look at it in the simulator and, before a release, on a real device: a simulator does not show dropped frames. SSH to the build computer shows no windows, so for Windows say "motion not checked" until somebody sees it.
- The signature motion is the same idea on all platforms, made with the means of each.
