After `npm run build`, serve its result under a Pages subpath. Check the page's widths, the online count
(sample responses including zero, a missing count and a game checking in from another tab), mobile navigation,
guide, screenshot controls, every hero's full set of skills, Play links and old room invites and sign-in returns.
Before warming the individual pictures, check that each icon's CSS position selects a distinct nonempty
cell on one locally served sprite sheet. The recording checks that icons move while a drag is held.
Desktop and phone pictures go to `out/landing`. The zoom checks combine seven window sizes and pixel ratios,
including 175% zoom with 125% OS scaling in `zoom-175.jpg`.
`--canary` points the main Play button back at the home page and must catch it. Finally install the
worker over a previous cache with an old logo, check the current logo and read both navigation responses
offline, including the app's start URL. `lab pwa` checks game loads.

Use `npm run lab -- landing --pictures` to follow the home and guide links, count visible pictures at ten
window sizes and check every thumbnail and full JPEG. Add `--film` to record the viewer opening, stepping
to the next screenshot and closing again in `pictures-loading.mp4`.

Use `npm run lab -- landing --heroes` to check the stills against each film's opening frame, the background
smoke, every link to the Heroes guide, its class tabs, combo links, reload and Back. It saves the guide at
desktop, tablet and two phone sizes and the smoke across the banner in `out/landing`. The lab checks the
artwork and controls against the smoke's stacking order. It compares particle travel with and without mouse
strokes, then reads the smoke as it rises after the last stroke (`smoke.png`, `smoke-lifted.png`). It counts the entries
that fit on one screen and checks the skill grid and base figures stay above the fold on desktop. Add
`--film` to record a hover loop and fade for each guide portrait in `guide-portraits-loading.mp4`.

The lab reports the approximate first download at nginx's gzip level, excluding music and on-demand art.
`out/landing/landing.jpg` is the 1200 × 630 masthead for the root link. After a change to the scene,
review it and copy it to `docs/screenshots/landing.jpg`. The next build gives it a content-hashed URL.
`--film` records one loop per hero and the return to each still portrait in `portraits-loading.mp4`.
It checks for playback after a quick pass across all three cards and for unwanted loads on touch and with reduced motion.
It also records the real-time cursor, parallax and Play zoom into the built game's inline loading scene
in `out/landing/landing-loading.mp4`, the phone launch in `phone-loading.mp4` and gallery and skill navigation
in `gallery-loading.mp4`. Only the game module is held back at launch. For just the touch swipes, taps and the
two transitions without recording, run `npm run lab -- landing --launch`. This delays the loading artwork by
550 ms to check that the zoom waits for it and then finishes. This run also starts the game through the
first art worker and checks that the zoom finished before it. Both runs check for the shared crest animation
on the incoming page. Seeing the destination URL alone still passes if Chrome skips the animation.

`npm run lab -- landing --fonts` blocks Google Fonts on a cold visit to `dist` and checks that
only the three preloaded WOFF2 files were requested, each once from this build.
Chrome reports the faces it drew in the heading, body and player count. The regular offline check
also verifies these faces. If `lab pwa` built a previous release, compare `out/landing/fonts-previous.jpg`
and `fonts-local.jpg`.
