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
- A gesture leads the animation: the element follows the finger, and when it is let go it continues with the same speed.
- Look at it in the simulator and, before a release, on a real device: a simulator does not show dropped frames. SSH to the build computer shows no windows, so for Windows say "motion not checked" until somebody sees it.
- The signature motion is the same idea on all platforms, made with the means of each.
