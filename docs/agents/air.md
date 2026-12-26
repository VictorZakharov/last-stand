# The light in the air

Volumetric light and fog (#1179): the sun through the trees and between the houses standing in the air as shafts, a
lamp's light a glow in the mist round it. Read this before changing the air's look, its levels or its checks.

## How it's drawn

- **The engine's** (Bulwark's `gpu/volume.rs`, `shaders/volume_air.wgsl`, `volume.wgsl`, `volume_over.wgsl`): a grid
  of cells on the view (its slices spaced further apart the further off they are), one compute pass lighting each
  cell by the sun where its shadow map says it reaches (four fixed steps a cell through the map) and by the lights
  the engine knows (the light cache's still lamps, the ground's grid of point lights), with Henyey and Greenstein's
  phase for the sun; a second summing them from the eye outward, each cell's light and how much of what's behind it
  is let through (`rgba16float`, energy kept as the sum goes); and a pass over the frame of light before the grade,
  each pixel taking the sum at its depth (`dst * through + light`). The scene's depth is read for it at any samples
  (sample 0 where it has four). It is a part of the frame of its own, "the light in the air" (`FramePart::Volume`),
  so the profile and `lab rust --parts` time it alone.
- **The contact shade is drawn with it** (Bulwark 72e7fcd, `gpu/volume_occlusion.rs`, `shaders/occlusion.wgsl`;
  `AIR.occlusion`, `AIR.radius`; WebGPU alone): every frame the scene's depth is brought down to half the pixels
  each way (`occlusion depth half`, one pipeline for 1 sample and one for more), the shade worked out there
  (`occlusion half`), and the pass over the frame lays it with the air. Nothing of it is kept from frame to frame,
  and both targets are cleared to white, which is no shade: a draw left out while its pipeline compiles shows no
  wrong picture. So all three are compiled aside while booting (`ASIDE_BOOTING` in `src/engine/pipelinesAside.ts`),
  and the lobby waits for the two its frame draws with (`sceneReady`), so it has its shade from its first frame.
  Unlisted there at first, they were made on the GPU's process's main thread under the loading screen
  (`lab pipelines`).
- **Where a fog that hides whole hides, the air sends nothing** (Bulwark 48157da: the sum reads the watcher's sight
  as the lit shader does, `air_kept` in `volume.wgsl`, a cell's light kept by `1 - unseen * sight[3].w` at its
  middle): the Trials' chamber from above, its lights in the part he can't see glowed in the air round them, blobs
  of blue over the black, standing at the steps' head and fading out as the view rose from the tunnel (from play:
  "some lights flicker in the fog of war when changing views"). A fog that greys (the village's, `sight[3].w` 0)
  leaves the air as it was. The WebGL2 build's air (`volume_webgl.wgsl`) isn't fogged. `lab trialtunnel --fog`
  reads it.
- **A frame that suddenly holds more keeps its air** (Bulwark 8018421). The engine makes its rows'
  buffer larger for a frame of more things than any before it, which lets go of what binds it; the air was readied
  ahead of that, so that one frame was drawn with no haze and no contact shade, on WebGPU and WebGL2 alike, and the
  next was right again. It's readied after now. `lab rustcheck --only holdsMoreKeepsItsAir` holds it (`--webgl2` for
  that build), and `lab air` in Bulwark. A single frame that reads wrong and is right when drawn again is a fault of
  this kind: what was let go, and when, before any second reading is taken for the truth.
- **The game's** (`src/engine/air.ts`): the look, `AIR`, a tunable (`--tune air.thick=0.05`, `air.on=0` leaves it
  out), told the engine each frame by the bridge (`Air.tell`) and only when its numbers change. The air lies low:
  thickest on the ground and halving every `halves` m up, so the camera over the hero looks down through thin air.
  It takes from what's behind it as much as it scatters (`kept` 0, the share of its thickness that scatters light
  without taking any), so it veils the distance without lifting the frame. The lamps' share is low (`lamps` 0.2): at
  1.5 the night square was an orange fog. A point light is as soft close to it in the air as a lamp at least (Bulwark
  da84dcf, `AIR_SOFT` in volume.wgsl: 4 m² added to the distance's square): read as 1 / d^2, a light whose softness
  is none made a ball in the air a hundred times its strength round its place, with nothing there to give it (the
  Trials' fill light over the way up, from play: "this whitespot seems like a glitch"; `lab trialzoom --spots`). The crypt's air is lit by its moon at `crypt` (0.3) of the sun's share
  (`Air.tell` takes the place shown, `G.arena.place`): its dark is lifted by thin air the forest's day hides.
- **How bright** (`lab light --biomes forest,crypt,village --places outdoors --views third`, each view's mean light
  with the air against without it, `--tune air.on=0`): the first look (`kept` 0.6, `thick` 0.025, `sun` 1)
  only added light, x1.12 to x1.78 (the crypt facing 270° x1.78, the village at 13h facing 0° x1.68), the middle
  pixel lifted 2 to 4 times (from play: "too bright, it made all scenes brighter", "crypt is mostly playable, but
  still too bright for the mood"). Now (`kept` 0, `thick` 0.01, `sun` 0.7, `crypt` 0.3): x0.94 to x1.08 in every
  view, the middle pixel x1.0 to x1.5. `kept` 0 alone left the crypt at x1.56; its share of the sun took it there.
- **None for a scene apart** (a guide's portrait), and none where the scene is drawn straight onto the screen
  (Very low, Bulwark's `draws_volume`: no frame of light to lay it over). Bulwark's `set_air` makes its grid the
  first time it's told, on or off, so a level without it can be given it in play.

## The levels

- `airCells` in `data/quality.ts`, the grid's cells across: High 160, Medium and Low 96, Very low none. Handed to
  the engine in the frame's grade (`Grade.airCells`, `core/renderer.ts`). Its cost is the grid's, not the screen's
  pixels: 160 by 90 by 64 cells of 8 bytes is 7.4 MB on the GPU, made as the game first turns it on (at the boot).
- **Very low goes without it** (from the owner: "Very low goes without"): the one thing a level may be darker than
  High by. `lab light --levels` holds such a level to the first level drawn again without the air ("… without the
  air"); every other level is still held to the first as drawn.
- **Advanced graphics' Volumetric light** (`#opt-adv-airCells`, `AdvancedKey` `airCells`): Auto as the level says,
  On 160 cells, Off none. On at Very low draws the scene into a frame of light instead of straight onto the screen
  (`rustPlain` and `directAsked` go direct only with no air), so the air has one to lie over. `lab ui --states
  pauseAdvancedGraphics` reads it as "air on" or "air off".

## Cost

- Bulwark's lab at 1080p: +0.09 to 0.12 ms at 160 cells, +0.30 at 320.
- The game at a phone's screen (`lab rust --biome forest --parts --screen 832x384@3.75`), High: the light in the air
  0.23 ms, 17% of that frame on the 4070 Ti. A phone's own cost hasn't been read (estimated 1.5 to 6 ms from the
  desktop's ratio: read it from a profile, Profile this spot, before calling it cheap).
- The wasm grew some 20 KB.

## Checks

- Bulwark's `cargo run --profile harness --bin lab -- air`: a lit window's shaft in a dark room within its bounds,
  its canaries the sun taken out of the shadow (a haze everywhere) and the window shut (nothing).
- `lab rustcheck`'s `airAsTheLevelAsks` (`tools/lab/page/rustAir.ts`): at noon in the village the air moves the
  frame's 24 px blocks 1.54 of 255 on average (two frames alike 0.11; the canary, the level's cells none, 0.21), and
  its mean light x1.004, held under x1.05; the first look, its brightness's canary, reads x1.111 there. A haze this
  thin moves no block past the step a shadow's check counts (`blocksChanged`: 0.6% of blocks), so it's read as
  how far the blocks moved (`blocksShift`).
- What reads a frame by parts taken out leaves the air out with them, as it leaves the lit shading:
  `rustHouseRule.ts` hides the houses to read their cover, and their shadows in the air went with them (the portico
  views read 67 to 73% of the cover left over ground he sees). A page module reaches the switch through
  `tools/lab/page/airSwitch.ts`, which an A/B's main, with no air, still loads.

## Left

- Low was brighter than High in the forest through the eyes at 0° with the first look (`lab light --levels`;
  not read again since): the simple trees' leaner shadows (`simpleTrees`, `--swap simpleTrees` names it) let more of
  the sun into the air.
- The lights of the frame's own loop (a skill's, a foe's pooled light) aren't in the air: only the light cache's
  lamps and the ground's grid of point lights.
- A phone's cost, unmeasured.
