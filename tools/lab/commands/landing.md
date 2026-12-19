After `npm run build`, serve its result under a Pages subpath. Check the page's widths, the online count
(sample responses from the lab, including zero and a missing count), mobile navigation, guide, screenshots,
play links and old room invites and sign-in returns. Desktop and phone pictures go to `out/landing`.
`--canary` points the main Play button back at the home page and must catch it. Finally install the
worker over a previous cache with an old logo, check the current logo and read both navigation responses
offline, including the app's start URL. `lab pwa` checks game loads.

The lab reports the approximate first download at nginx's gzip level, excluding music and on-demand art.
`out/landing/landing.jpg` is the 1200 × 630 masthead for the root link. After a change to the scene,
review it and copy it to `docs/screenshots/landing.jpg`. The next build gives it a content-hashed URL.
`--film` records the real-time cursor, parallax and Play zoom into the built game's inline loading scene
in `out/landing/landing-loading.mp4`. Only the game module is held back in that shot.
