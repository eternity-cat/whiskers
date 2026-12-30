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
5. Look at still frames of every scene, at its start, middle and end, then at the whole video.
   `npx remotion render <id> out/frames --frames=0,30,90 --image-format=png` draws several at once.
6. Add the sound when the picture is ready: see "Sound" below. Do not download other people's videos for it.
7. Check the finished file: `whiskers video out/demo.mp4`, for a loop in a page with `--loop`. Without the plugin: `npx --yes @eternity-cat/whiskers@<version> video <file>`, with the version from `design:check`; the command is in 1.12.0 and later. It finds a format that does not play everywhere, a file that is too big, an empty start, places where nothing moves, and sound that is too loud or too quiet. A warning is a place to look at: a calm video may stand still on purpose. Fix it or say in the report why it stays.

## Show the product at work

These are habits from open video skills, not results of a test. The project's taste file is stronger.

- **A real screen is used, and something comes out of it.** The person types, presses, and the result appears. Zooming into a still screenshot is not a demo. Take the components of the product or its real screens; do not draw a similar one.
- **One thing at a time:** one line of text and one part of the interface.
- **The camera has a reason to move.** It comes close for a press that matters and goes back to show the result. It does not follow every press and does not shake.
- **The cursor arrives first, then presses.** The button answers, and only then the result comes. A person must have time to see all three.
- **The result stays for about a second** before the next scene, a line of text for as long as it takes to read it twice.
- **One object goes through the scenes,** for example the same order from the form to the list. If every scene is a new picture that fades in, with a headline under it, it is a slide show.
- **Not the usual order** of a hook, three features, a promise and a logo. Begin with what only this product does.
- Text in the interface has to be readable on a phone. If it is not, come closer or show a smaller part, and render the screen larger than it is shown, so that it stays sharp.

## Sound

A loop in a page has none. A demo must be clear without sound too: many people watch it muted.

- **Calm notes** can be made in code with [Tone.js](https://tonejs.github.io/) (MIT): soft notes at the change of scenes, no melody. `Tone.Offline` draws them into a buffer; it needs a browser, so run it in a page opened by Playwright and save the buffer as WAV. Add `tone` only to `tools/demo`.
- **Music** with instruments is better as a ready recording that the owner chose.
- **Effects** are recordings under CC0, for example from [Kenney](https://kenney.nl/assets) or from [the list of Barty-Bart](https://github.com/Barty-Bart/motion-graphics/blob/main/skills/sound-effects/LICENSES.md), which names the author and the source of each file. On Freesound every sound has its own license.
- **Rights:** write the source and the license of each file next to it. "Free" on a site is not a license.
- **An effect belongs to something on the screen:** a press, a thing that lands. Not to every movement. If one sound repeats, change it a little each time and make it quieter.
- **The loudest moment of the effect is on the frame of the event,** not the start of the file: many recordings begin with silence. If you move a scene, move its sounds.
- **Voice first, then effects, then music.** Under a voice the music goes 8-12 dB down.
- **Loudness** of the finished file: -16 to -14 LUFS, the highest peak below -1 dBTP. `whiskers video` measures it. `loudnorm=I=-15:TP=-1.5` in FFmpeg corrects it.
- **You do not hear it.** Never say that the sound is good. Give the owner three to five moments to listen to, with their times.

## The owner can edit it by hand

The owner changes the text, the place and the time of things with the mouse in Remotion Studio (`npx remotion studio`), and the change is saved into the code. This works only if the code is written for it, so write it this way from the first scene. It needs Remotion 4.0.534 or later.

- Everything the owner may want to change is its own element, `<Interactive.Div>` and the like, with a clear `name`: "Title", "Price", not "Div 3". What only holds the layout stays plain HTML.
- Values are written in place. The text is inside the element, `style` is a plain object with no constants, no spread and no math. An animation is `interpolate()` right in the property that changes, with numbers for the output.
- Use `translate`, `scale` and `rotate`, not `transform`: Studio cannot edit `transform`.
- Two cards that should be edited apart are two elements, not a loop.
- Scenes that must stay next to each other go into `TransitionSeries`: when one gets longer, the next ones move. Scenes with their own start time go on one named `Track`.
- `defaultProps` of a composition are an object written in place.
- What comes from data or is counted for every frame cannot be edited there. Say so to the owner, and say where to change it.
- Before you change the code again, read the file: the owner may have moved something. Keep it.

Check it: open Studio, move one title, change its text, see both changes in `git diff`, then undo them. Studio saves in its own code style, so run the formatter before a commit. When you give the video to the owner, name the command and what can be changed.

The colors and sizes come from the design of the product as numbers in the scenes. When the design changes, look for them there too.

## Size of text

A video is not a page: in one scene there is one thing to look at. For a width of 1080 the authors of Remotion advise at least 84 px for a headline and 44 px for other important text, 80 px free on the sides, 100 px above and below. For another width change the numbers in proportion. It is their advice, not a fact from a study; the project's taste file is stronger.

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
