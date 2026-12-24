# A video of the product

For the home page of the site, a page of a feature, the release notes and social networks. It is made from code, so after a change of the interface it is rendered again and not filmed again.

## What to use

| Tool                                      | For what                                                                                                                                                  |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Remotion](https://www.remotion.dev/docs) | Draws and assembles the video from React components                                                                                                       |
| FFmpeg                                    | Cuts, compresses, takes the poster out of the video                                                                                                       |
| Whisper                                   | Subtitles from a voice. Read them: it makes mistakes in names. If you wrote the script yourself, take the text from the script and only the times from it |

Remotion is free for a person and for a company of up to 3 people, founders and contractors included. If there are more, tell the owner before you use it: a license is needed. It is only a tool on the developer's side: the site gets a ready file, never `remotion` among its dependencies.

Inside the folder of the video you may add the official skills, `npx remotion skills add`. Do not install other sets of video skills: they repeat this and bring somebody else's instructions into the project.

## Make it

1. The project of the video is in `tools/demo`, with its own `package.json`, outside the workspace. The rendered files in `tools/demo/out` are not in git.
2. Write the script first: one idea, what is on the screen, how many seconds. Show it to the owner before you draw.
3. Show the real product: its components, colors and fonts, realistic data. No invented numbers, reviews or logos, and nothing the product cannot do yet. Real data of users never gets into the video.
4. The first second already shows the product. No logo at the start.
5. Look at still frames of every scene, then at the whole video.
6. Voice and music: only what the project has the rights to. Write the source and the license next to the file. Do not download other people's videos for it.

## Two kinds

|                 | A loop in the page                           | A demo                                                              |
| --------------- | -------------------------------------------- | ------------------------------------------------------------------- |
| Length          | 5-15 seconds, the end meets the start        | 30-90 seconds                                                       |
| Sound           | none, and no sound track in the file         | yes, with subtitles (`<track kind="captions">`)                     |
| Start           | by itself: `autoPlay muted loop playsInline` | after a click, `preload="none"`                                     |
| Size            | up to 2 MB                                   | up to 10 MB, 1080p. If it is bigger, compress it or make it shorter |
| "Reduce motion" | the poster and a play button                 | nothing changes                                                     |

- H.264 in MP4 with `yuv420p` and `-movflags +faststart` plays everywhere.
- Always a `poster`, and `width` and `height`, so that the page does not jump. If the poster is the largest thing on the first screen, load it with high priority.
- A loop below the first screen loads when it comes near. A loop has a pause button.
- What the video says is also on the page as text. A page with a demo gets `VideoObject` in its structured data.
- An App Store preview may show only a recording of the app itself, so a drawn video does not fit there.
- When the interface in the video changes, render it again in the same task, or write in `docs/handoff.md` that it is out of date.
