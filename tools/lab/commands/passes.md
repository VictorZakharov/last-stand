# `lab passes`

What each of the frame's passes takes of the GPU (`page/gpuPasses.ts`), as the engine times them within one frame
(`src/perf/gpuParts.ts`, Bulwark's `gpu/parts.rs`, the profile's "the frame by its parts"): every pass stamped at its
start and its end, the scene a pass for each run of its draws of one kind by one shader (the page's own shaders named:
`crypt-damp`, `forest-moss`, the kit...), the rows adding up to the frame broken down, beside the frame as it is by the
engine's GPU clock over `--frames` (30).

```bash
npm run lab -- passes --village --heroes --hour 12 --device mac         # the hall of heroes' screen as the 4K Mac
npm run lab -- passes --village --hour 12 --level verylow --screen 2560x1318@2 --turns .   # every part, in turns
npm run lab -- passes --village --heroes --targets --screen 2560x1318@2 # what each pass loads and stores
npm run lab -- passes --village --room tavern --hour 12                 # inside a house
npm run lab -- passes --village --map 1 --device phone                  # the large map open, its sheet by itself
npm run lab -- passes --wave 36 --level verylow --screen 2560x1318@2    # a fight
```

- **Read it with the GPU loaded** (`--screen 2880x1800@2`): an idle desktop GPU's frame under a millisecond reads
  several times its time broken down. On a lent PC with other jobs its wait between passes swells (47 ms of a 4.9 ms
  frame): run it `--exclusive`.
- `--features` times each of the lit shading's parts in the whole frame (the point lights and the lamps, the sun's
  shadow, the lamps' shadows, the maps read, the fog, each part of the lit shader), taken out and put back in turns by
  the engine's own switches (`frameParts` in `src/perf/sceneParts.ts`, `costInTurns`), each with how far it may be off.
- `--turns pattern,...` does the same for every part a profile can take out whose name a pattern matches (`.` for
  all, a dot for a space), and for two no profile has: the level's MSAA against one sample, and the canvas at the
  screen's own pixels against one at the scene's. A part's number is what it takes; under nothing, having it saves (the
  depth drawn first).
- `--targets` lists the frame's render passes by what each loads from memory and stores to it
  (`node/gpuPassTargets.mjs` notes them, `page/passBytes.ts` adds them up): a GPU that draws by tiles (Apple's, a
  phone's) moves a whole target for each, and no desktop GPU's clock shows it. `--canary` with it plants a pass that
  loads and stores a target of a known size, which must be found with its bytes.
- `--device` plays a slow device's GPU (`node/devices.mjs`, [`perf.md`](perf.md)) and says its frame's time and rate.
- `--map zoom` (with `--village`; `page/mapTimed.ts`) opens the large map, so many times closer, and times its sheet by
  itself, as it lies still, as it's drawn from its shapes every frame while it comes closer (some 1 ms a million
  pixels on the owner's 4070 Ti), and as Low and Very low draw it then, a sixth of it a frame. A phone's or a weak
  laptop's screen (`--screen`) is what to read it on, times the device's factor (`node/devices.mjs`): at
  `--device`'s own pixels the labels' atlas has no such size.
- `--heroes` (with `--village`) times the hero selection screen, the hall of heroes opened as its dais opens it, once
  the hero in focus has shown his skill off; `--room` a house's room (the tavern's, the library's).
- **The frame is timed once the place's light stands still** (`steadyLight`): a room's lights are baked a step a frame
  as it's come into, each step a submit of its own ahead of the frame's, and the GPU's clock runs from the first to
  the frame's end with the page's work between. Timed meanwhile, the tavern read 7.8 ms and the hall 13.3 against
  parts adding up to about 2.
- `--canary` takes the bloom out and breaks the frame down again: the bloom's passes must fall to half their time or
  less (the engine keeps a fifth of them with it off: 0.17 ms of 0.78 at 2880 by 1800 at 2).
- It pictures the frame it timed, as the browser shows it, so `--ab` compares the look of a cost cut.
- `--paused` pauses the game as its pause menu does (no update, the same scene drawn), and `--resolution` draws the
  scene at that Resolution's share of the screen: graded there and laid onto the screen in one read a pixel since
  Bulwark 786d782 (as the laptop at a quarter, the frame 3.6 ms to 2.7). A phone's GPU took 11.5 ms a frame paused and
  24 in the lobby, the same view and level (traces N5TH-2XC9, R5FJ-9TNN).
- `--village` stands the hero in the lobby's village, as `draws --village` does (`--at` there, the square by default):
  a phone's slow report was taken there (FJJ1-Z9XM), and `--biome` stands him in a fight's arena. `--hour h` holds the
  village's hour (0 by night, its lamps lit): left to the page's own, the sun moved between an A/B's two sides and its
  shadows differed by 5% of the pixels.
- Under three it read three's timestamps, every render call named by what it drew, and `--features` took three's
  environment, shadows, point lights and fog off its scene pass: the engine replaced three's drawing, and both read
  nothing.
