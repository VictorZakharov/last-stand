# `src`

The game itself, booted by `main.ts`.

The rules across the game are the [root AGENTS.md](../AGENTS.md); each directory under this one has an AGENTS.md of its own.

- `heroGuide.ts` selects a hero and skill on the standalone `/heroes#warrior/tempest` page. The links, skills, tips and combos are built by `scripts/heroGuide.ts` from the game data. Link to `./heroes` and `./pictures` so both URLs work under a Pages base path. Keep the game and its storage out of this page. Check it after a build with `npm run lab -- landing --heroes`.
- `landing.ts`: the public home at / (`index.html`, `ui/styles/landing.scss`). Keep it independent of the game. Preload the first screen's Latin WOFF2 faces in index.html and use font-display optional to prevent late swaps. Keep them out of the render-blocking CSS. The game keeps its own font loader. Its What's new is a selection of major additions written for visitors in the HTML. Refresh those highlights when a feature changes what visitors can play. Play shares the visible crest with `play.html`'s actual loader during navigation. Run `npm run lab -- landing --film` after a build.
- `landing.ts` tracks only fragment links in `#sections` as page sections. Pictures opens a separate page. Keep the Discord and GitHub icons beside the sword outside that menu so they stay visible when the menu closes. `npm run lab -- landing` checks the tap targets and saves the headers at desktop, tablet and phone widths.
- `landing.ts` keeps the painted banner separate from the three in-game portraits under Meet the heroes (see `docs/screenshots/AGENTS.md`). The home page sets its own hand cursor in `ui/styles/landing.scss`. The lab records the computed cursor and its hotspot because browser recordings omit the mouse.
- `landingGallery.ts` and `ui/html/gallery.html` serve both the home page and Pictures. The viewer reads the full URL and caption from each thumbnail. Measure both ends of the zoom from the active image and its thumbnail. The next slide follows the pointer, with resistance at either end. Exercise both directions and skill swipes on touch with `npm run lab -- landing --launch`. Check the Pictures grid, links and full images with `npm run lab -- landing --pictures`.
- `landingPortrait.ts` plays the same silent films on the home cards and on the large guide portrait. Keep the WebP underneath, pause on exit and rewind after the fade. Keep the crop and sky of `.painting` identical on both pages as they are baked into the films. The films stay out of the install list in `scripts/pwa.ts`. Record the guide with `npm run lab -- landing --heroes --film`.
- `landingSmoke.ts` lights the shadows on both pages. Keep the banner, logo and portraits below the smoke (1), control groups above it (2) and the header at 3. A stacking context round a hero can trap its controls under the smoke. Keep the sky mask clear of the edge of its moving rectangle. `landingWake.ts` carries particles in a pressure-projected velocity grid. The mouse moves air only. Advect the smoke density between frames, not the sampling coordinates of a cloud picture. Those left painted streaks when kept and sprang back when damped.
- `main.ts`: the game at /play (`play.html`). Boots every system (behind the loading screen, yielding between steps) and owns the main loop and the flow between the lobby and a run: the lobby's sandbox and practice, starting and leaving a run, the bank and continue choices, a class or save slot switch, the views, and the music wanted where the player is.
- `platform.ts` identifies the separately built Patch player. Only server/patch/player.config.ts sets it.
  The regular build keeps its relay, cloud API and service worker. See server/patch/AGENTS.md for checks.
- `state.ts`: `G`, the shared mutable state systems read and write instead of passing long parameter lists. Keep it flat and documented.
- `events.ts`: a typed event bus, so systems react to each other without importing each other.
- `types.ts`: the shared types, data definitions (`SkillDef`, `ClassDef`, `EnemyDef`, `Item`...) and runtime ones (`Model`, `Effect`...). Type new data against them.
- `util.ts`: small maths and random helpers, among them the seeded `mulberry` for anything built deterministically.

| Directory | Contents |
| --- | --- |
| `audio/` | Music and the recorded voices of Bertram, Brother Hollis and Odo |
| `chess/` | Village chess: its rules, kept free of the engine, the page and the network (`npm run chess:test`) |
| `combat/` | Damage both ways, projectiles, lures, and the skills' behaviours (`skills/`) |
| `core/` | The renderer and its post chain, the views, input, sound and music, textures and materials, quality |
| `data/` | Pure tuning data, typed against `types.ts` |
| `dev/` | The developer mode (dev builds and PR previews only): the free camera, freezing, the dev panel |
| `engine/` | Bulwark, the Rust engine that draws the game (WebGPU, a WebGL2 build to fall back to), and its API (`api/`) |
| `entities/` | The player, the enemies and their AI, first person; their models (`models/`) |
| `fx/` | Particles, the pooled point lights, transient effects and the skills' looks |
| `game/` | The run (waves, loot, bank or continue), the warm-up at boot, the lobby floor, the scores, [the village tour](../docs/agents/village-tour.md) |
| `headless/` | The fight with nothing drawn, built for Node by the dedicated fight server (`server/fight`) |
| `loot/` | Items, profiles, loadouts, save slots |
| `net/` | Co-op |
| `perf/` | Performance traces: the frame recorder, the slow-frame detector, Profile this spot, the upload |
| `stats/` | Anonymous play stats: a heartbeat a minute for the operations dashboard |
| `ui/` | The page's UI, its styles (`styles/`), the world's overlays (`overlay/`), the skill icons |
| `world/` | The biomes' arenas, their props, the wall, navigation |

## Gotchas

- `main.ts` calls `Player.changeView` on a player's view cycle. Keep it out of `syncView`, which also runs every frame and during scripted camera changes. `lab runfilm --class warrior --views` starts side-on and holds D through V at speed and at the fountain. Check the world grip on return as well as facing. Resetting the two-hander's shoulder timer for the first-person grip made him lift it again.
- `main.ts` keeps a hidden co-op host on the same clock as a late frame (`tickTo` in `core/steadySteps.ts`).
  On one 100 ms worker tick the host may send two snapshots. Stamping both at dispatch loses the second pose
  on the guest when the timestamps match, or makes the guest infer a sprint when they are a millisecond apart.
  `lab coop --scenarios hidden-host` checks the packets sent before the host is shown again.

- `main.ts` on a saved visit builds the hall's other two heroes behind the loading screen (`prepareDaisBehind`), and `prepareDais` gives what's left a share of each village frame. Keep it independent of the idle queue. When the display misses several refreshes, its observed interval can be twice the actual budget. Use `lab heropick --returning --class ranger --boot high --screen 1536x864@1.25` for XQ7S-2827. The lab measures CPU work. Use the installed Chrome boot scenario for presentation intervals.

- **Lobby sandbox:** the village's skills are cast in its training yard alone (`inYard` in `game/village.ts`: anywhere else he isn't armed). Every cast there is real, the inventory open or not: a run's costs and cooldowns (from play: "lets remove free casting option... all casts will always be real"; it was free while the inventory showed, and Frenzy built nothing there). With the inventory open on a desktop the run's bottom bar is its skill bar (`#hud.bag`, `barInBag` in `ui/menus.ts`, `src/ui/AGENTS.md`), and a skill pressed outside the yard then says where skills are cast (`Player.unarmedPress`), but for the left button, which from above walks him to where it's clicked, and held, to where it's dragged (`steerByClick` in `game/village.ts`). With it put away (`lobbyPractice`: I again, or V into a close view) it is practice as a run is (`syncPractice` in `main.ts`): the run's bottom bar (`#hud.lobby`: health, the skill bar, energy, nothing else of a run's). `Player.sandbox` is a partner's copy's alone now (its casts replayed as its own game fires them). A run begun in practice, a co-op guest's as its host starts, once kept the lobby's free casting through it (`npm run lab -- practice`).
- `main.ts` routes Escape at live chess and Wordwatch tables through `playingAtTable` before `closeDialogs` can leave a match. `showPause` covers both tables and cancels held input without closing them. Use `G.time` for move and deal animations so solo play freezes and party updates continue. Keep the 4 dB music reduction through Pause and Wordwatch panels. Only Escape handling depends on which panel is open. The Music slider sets the saved level even during a match. Check with `lab ui --states chess,chessFour,wordwatch` and `lab coop --scenarios chess`.
