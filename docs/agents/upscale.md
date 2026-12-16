# A scaled scene laid onto the screen

From `src/engine/AGENTS.md`: how a scene drawn at fewer pixels than the screen (every level below High: its
share of the screen's pixels, `sceneShare`) is laid onto it, what it was measured against and how it went wrong
before. Read it before changing the laying, the grain or `lab upscale`. Paths are under `src/engine/` unless
they're given whole; the engine's are Bulwark's.

The rules across the game are the [root AGENTS.md](../../AGENTS.md).

- **The canvas is the screen's size and the scene alone is drawn at a share of it** (`Levels.sceneSize` in
  `levels.ts`): the grade grades the frame at the scene's pixels, and a step after it lays the graded frame onto the
  screen (Bulwark's `post.rs` and `post/lay.rs`, `fs_upscale` in `shaders/post.wgsl`), where the labels, the outline
  and the panels are then drawn at the screen's own pixels. Where the scene is the screen's size there is no such
  step.
- **The share is the quality level's by default, the player's where chosen** (`sceneShare` in
  `src/data/quality.ts`: High 100%, Medium 75%, Low and Very low 50% of the screen's pixels each way;
  `setRenderQuality` in `src/core/renderer.ts`). The pause menu's Resolution is Auto (the level's share) by
  default, or 100%, 75%, 50% or 25% held at every level and through Auto's steps (`setResolution` in
  `src/core/quality.ts`, laid over the level in `apply`; the cookie `last-stand-scene-resolution`): from the
  owner, as players said resolution and quality didn't work as meant, "lets bring back resolution slider we
  removed yesterday.... but have an Auto option, which will be the default, but they could tweak if they
  want". The Resolution kept before #1256 (`last-stand-resolution`, a fixed share) is let go as the game boots,
  so every player starts at Auto. `npm run lab -- resolution` holds it (`tools/lab/commands/resolution.md`).
  For a day the pause menu had no Resolution (100% to 25%, the cookie `last-stand-resolution`): once a scaled
  scene's lettering read at 25%, from the owner, "lets remove resolution slider 100% to 25% from pause menu set
  tings and autotoggle 100% on high, 75% on medium, 50% at low, and 25% at very low... this would solve performance problem on phones".
  **Very low was a quarter for a day, and is a half**: from the owner, having seen it, "lets make very low a 50%
  instead of 25%, 25% is too much quality loss" (a blind review of its pictures had failed it too: crisp lettering
  inside a face's sawtoothed edge, a signpost's board a blur round a crisp rectangle). What reads 25% below is a
  harness's share now (`lab upscale` still reads it).
  `setResolutionShare` stays as a harness's call, undone by the next level applied. **No level is drawn straight
  onto the screen in play now** (`rust.direct`, `src/engine/AGENTS.md`): that making needs the scene the screen's
  size at the barest level, whose scene is half of it; it's kept, and reached by a harness alone. What a
  level's share takes off its frame on the GPU, the level as main drew it against as it's drawn now, in turns
  within one page on the 4070 Ti (`npm run lab -- levelcost --village --hour 12 --boot <level> --screen <screen>
  --with sceneShare=1`, `,msaa=0` too at Low and Very low; `--biome forest --view third` the Thornwood):

  | ms a frame of GPU, main to now | High | Medium, 75% | Low, 50% | Very low, 50% | Very low at 25% (not played) |
  | --- | --- | --- | --- | --- | --- |
  | an S25's screen (3120 by 1440), the village | 2.01, the same | 1.45 to 1.08 (1.35 times) | 1.25 to 0.58 (2.14) | 1.45 to 0.77 (1.89) | 1.35 to 0.35 (3.87) |
  | the same, the Thornwood | 1.50, the same | 1.30 to 1.09 (1.19) | 2.11 to 1.01 (2.08) | 1.25 to 0.56 (2.25) | 0.70 to 0.24 (2.94) |
  | 4K (3840 by 2160), the village | 5.9, the same | 5.53 to 3.79 (1.46) | 1.73 to 0.88 (1.97) | 1.48 to 0.81 (1.84) | 1.12 to 0.35 (3.22) |
  | the same, the Thornwood | 3.48, the same | 5.56 to 3.64 (1.53) | 1.64 to 0.91 (1.79) | 1.53 to 0.80 (1.90) | 1.16 to 0.34 (3.39) |

  A cell's two numbers were drawn in turns at one held moment, so their ratio holds; a level's against another
  level's were pages minutes apart on a shared GPU whose clock wanders at a millisecond a frame (Low's Thornwood
  read over Medium's), and aren't to be compared. **This is a desktop card's time, never a phone's**: a phone
  pays for its pixels far more, and at Very low it now pays for a frame of light, a grade and the laying where it
  drew straight onto the screen. Its frame there is unread: the pause menu's Profile this spot on the device.
- **It is laid through a cubic** (`TUNE.upscale`, the engine's `set_upscale`, `cubic_at`): Keys's cubic over the 4 by
  4 texels round each screen pixel in five filtered reads (the two middle weights each way are one read between
  their texels; the four corners, a few hundredths of the sum, are left out), where it was one filtered read a
  pixel, which blurs the scene by the share it's scaled: at 75% the village kept 59% of the fine detail of the frame
  drawn at every pixel, at 50% 42% (`lab upscale`, below).
- **Held to the texels round the pixel** (`TUNE.upscaleHeld`): a cubic overshoots an edge, a pale line along its dark
  side and a dark one along its pale side. One gather of the four nearest texels' green more, and the cubic is
  brought back toward its middle read (which lies among the four) until its green is among theirs, so its colour
  stays on the line between the edge's two. Bulwark's own `lab -- upscale` (a drawn pattern of edges, lines and
  text) holds the overshoot to 1.0 of 255 and catches the cubic unheld. No picture review found a halo.
- **Film grain defaults to off.** It is a saved preference under Settings → Advanced graphics.
  Its value is in the paused frame key so a click redraws the scene. Turning it on requests grading
  even at Very low. Both the upscaler and redrawn lettering follow the switch. Earlier measurements
  below included grain. The placement setting alone cannot enable grain.
- **When enabled, grain is added after upscaling** (`TUNE.upscaleGrain`, `Lay.grain_after`, `grained` in `post.wgsl`): the
  grade's grain is hashed a pixel of what it draws, so added by the grade to a scene at 75% it is a grain a scene
  pixel scaled up with the frame: a regular lattice over dark flat things under the filtered read, and a coarse
  speckle through the cubic, which the first picture review failed ("grain harsher everywhere"). The grade leaves
  it out while the frame is laid, and `fs_upscale` adds the same grain at the screen's pixels, as a frame drawn at
  every pixel has. The laying's step shares the grade's numbers for it (the time). On an HDR canvas the grade keeps
  it (the frame is laid in extended range there): unchecked on an HDR screen.
- **The cubic is whole from 75% of the screen's pixels each way up and half the laying at 50% and under, the
  rest the filtered read's** (`easedBy` in `levels.ts`: `TUNE.upscale` 1, `TUNE.upscaleHalf` 0.5, between the two
  between them; `Lay.cubic` is a share). A scene scaled far crawls more as the view moves the sharper it's laid: a
  thin thing a scene pixel wide is whole in one frame and split over two in the next, and a sharp laying shows
  both as they are. `npm run lab -- shimmer --places forest --walks eyes-strafe-0 --resolution <share> --parts
  "forest,trees' leaves: Oak Medium,trees' leaves: Ash Medium,trees' bark: Oak Medium,trees' leaves: Oak Small"`,
  the same five parts by each laying (`--tune "rust.upscale=0;rust.upscaleGrain=0"` the filtered read,
  `--tune rust.upscaleHalf=1` the cubic whole), their mean flicker and their blinks together:

  | The Thornwood's strafe | filtered read | the cubic whole | half | a quarter |
  | --- | --- | --- | --- | --- |
  | the scene at 75% | 0.69, 31 blinks | 0.66, 26 | | |
  | the scene at 50% | 0.71, 39 blinks | 0.85, 51 | 0.78, 42 | 0.75, 42 |

  At 75% the cubic crawls no more than the filtered read (on the square by day too: its worst part 0.74 against
  0.83, 23 blinks against 44 over the walk's seven parts); at 50% it does, by a fifth, and half of it by a tenth
  for most of the detail (the village 56% of the whole frame's against 60% whole and 42% filtered). **Neither the
  cubic's pull nor its hold is the lever**: at 50% a pull of 0.25 read 0.84 and of 0 0.81, unheld 0.84. Every laying
  of a scaled scene fails the walk as the whole frame does (`commands/shimmer.md`): a part's line is compared, never
  the verdict.
- **The cubic's pull is eased with the share too** (`TUNE.upscalePull` 1 from 75% up, `TUNE.upscalePullHalf` 0.5,
  Catmull-Rom's, at 50% and under): at 50% a scene pixel is four of the screen's, and pulled as hard as at 75% the
  Thornwood's canopy and the crypt's cobbles read as painted, cut out of paper (the first picture review). The
  engine's own lab comes no nearer the whole frame past a pull of 1.
- **Its maps can be read finer by the share it's scaled, and the game leaves that off** (`TUNE.upscaleFiner` 0
  since its shimmer was measured, the next bullet; it was 1. Bulwark's `Lay.finer` and
  `Post::maps_finer`: a level's bias the engine writes into `Globals.cam_right.w`, the lit shader's four map reads
  by `textureSampleBias`). A map is read at the level its pixels' steps across it pick, and a scene at 75% steps a
  third further, so every map was read 0.4 of a level coarser than the frame drawn at every pixel reads it, a whole
  level at 50%: a sign's lettering blurred before it was ever laid (from the owner, of the far signpost at 75%:
  "the text is not very readable still"). Read finer by exactly the scaling it lies nearest the whole frame: round
  the shop's sign at 75% it keeps 94.5% of the whole frame's detail, 3.39 of 255 from it (90.1% and 3.58 at the
  scene's own level); read finer still it drifts off again (3.59 at 1.5 times the scaling, 3.77 at twice).
  **Never a map whose alpha cuts** (a material with an alpha test, `m.emissive.w`): a leaf card's holes read finer
  than the scene's pixels step across them are met by one pixel and missed by the next, and the village's canopy
  was a speckle of sky, the frame 12.05 of 255 from the whole one where it had been 10.06. It crawls a little
  more as the view moves (the square's strafe by day at 75%, `lab shimmer --places square-day --walks
  eyes-strafe-0 --resolution 0.75`: 8 parts and 30 blinks against 7 and 23 with `--tune rust.upscaleFiner=0`;
  the filtered read's 44). Where it's on (`--tune rust.upscaleFiner=1`) `lab upscale` holds it: the laying must
  keep more of the whole frame's detail than the same laying with its maps at the scene's own level, read beside
  it.
- **A scaled scene shimmers as he walks, and its maps read finer were most of what could be helped** (from play
  at 25%: "there is grass shimmer on below 100%, especially noticeable at 25%, when walking", "also stairs shimmer
  (to the hall of heroes), and portico column foundation stone shimmer", "also house window frame shimmer too"). A
  scene pixel at 25% is four of the screen's each way, and what is thinner (a blade, a stair's edge, a glazing
  bar) falls on a pixel in one frame and between two in the next. `npm run lab -- upscale --village
  --at=-0.6,-5.9 --zoom 0.5 --phase` moves the view whole screen pixels by its projection alone, moves the frame
  back and reads what still differs over the floor, in 48 px squares, of 255 (`tools/lab/page/upscalePhase.ts`),
  beside main's filtered read, the softest laying there is:

  | before the hall, High, 1920 by 1080 | 75% | 50% | 25% |
  | --- | --- | --- | --- |
  | by one filtered read | 0.66 | 1.20 | 1.86 |
  | the game's laying, its maps read finer | 0.99 | 1.89 | 3.14 |
  | the game's laying (the finer read off) | 0.85 | 1.36 | 2.02 |
  | the canary, the maps three times as fine | 1.13 | 2.33 | 3.92 |

  A map read finer than the scene's pixels step across it is met by one pixel and missed by the next: sharper
  still, and crawling as he moves. The lettering it was for is drawn again at the screen's pixels (below), so
  turning it off loses half a point of the detail kept (the tables below) and nothing of a sign. The game's
  laying must read no more than 1.35 times the filtered read's, or 0.3 over it (`PHASE_MOST`, `PHASE_SLACK`);
  `--canary-phase` reads the maps three times as fine. What's left at 25% is the scene's own: no laying holds
  still what a quarter of the pixels draws in another place each frame.
- **The scaled levels draw 4 samples a pixel where the scene's own density leaves room** (`msaa` in
  `src/data/quality.ts`: Low and Very low ask 2 now, where they asked none; `samplesOn(asked, canvasRatio() *
  levelShare)` in `src/core/renderer.ts`: the samples go by the scene's pixels per css px, not the screen's). A
  scene at a quarter of a desktop's pixels each way has a quarter of a pixel per css px, each 16 of the
  screen's: an edge that covers a share of its samples moves by shades where it jumped whole. Before the hall at
  1920 by 1080: Low's 50% read 1.60 filtered and 1.76 as laid at one sample, 0.91 and 1.03 at 4; Very low's 25%
  2.41 and 2.57, then 1.63 and 1.74 (a harness's share now). On an S25 (3.75 pixels per css px) every level's
  scene is over 1.8 pixels per css px and gets none, as before (a quarter there, under one, got them: 780 by 360
  at 4 samples).
  The engine's 4-sample frame draws no pass at a share of the pixels (the flames are drawn in the scene's own).
- **A blade's pixel is shaded by coordinates held to the blade** (`TUNE.grassHeld`, the blades' `surface_hook`
  in `looks/meadow.ts`): with 4 samples a pixel, a pixel a hair-thin blade covers one sample of is shaded at its
  middle, off the blade, where the blade's coordinates read many widths past its edge and its colour came out
  under none: black dots along every blade seen edge on, wherever blades are drawn whole (below High) at 4
  samples. One pixel each in a scene at every pixel (Medium on a desktop had them on main), 16 of the screen's
  at a quarter (Very low's first share), where the retaken pictures of #1256 showed the meadow strewn with them. `lab upscale`
  counts dark specks among lit pixels over the frame's lower half (`tools/lab/page/darkSpecks.ts`, at most 60 in
  a million): the village over the shoulder at Very low reads 3 at every pixel and 0 at 25%, and 314 and 529
  unheld (`--canary-specks`). **A look's varying read past its triangle is the look's to hold**: the engine's
  varyings are read at the pixel's middle whatever the samples cover.
- **A far sign's letters are the scene's pixels' to draw, not the laying's**: the village's signpost seen from the
  street's far end has capitals 5 pixels tall on a phone's screen and under 4 of the scene's at 75%. Read finer
  they are darker and "YARD" reads; "TAVERN" is never drawn right by any laying, and at 50% neither board reads
  (the fourth picture review). So the lettering is drawn at the screen's pixels after the laying (next).
- **What bears lettering is drawn again at the screen's own pixels, over the laid frame** (`TUNE.sharpDrawn`, on;
  `src/core/lettered.ts`'s `lettered(material)`, the record's flag `SHARP` in `draws.ts`; Bulwark's `plan::SHARP`,
  `gpu/sharp.rs`, `shaders/sharp.wgsl`. From the owner: "what stops us from rendering just those at 100%
  resolution and overlay on top of 50% or 75% frame ?", and "not only signs, we should do this with all text in the
  game... inside tavern text, library etc"). A marked face is drawn twice. In the scene as before, where its pixels
  write 0 in the frame of light's alpha (every other opaque pixel 1; what blends over it raises it again by its own
  alpha, so smoke before a sign stays before it), which the grade and the cubic carry to the screen. Then in the
  laying's pass, after the cubic, by a pipeline of its own lit shader at one sample a pixel with no depth, blended
  over the laid frame by that alpha: only where the marked face is what shows. Its fragment grades itself as the
  grade does (bloom, the eye's adaptation by both areas, the highlights' knee, the tone map, the vignette, the
  cool shadows and warm highlights, grain, low health's grey, a blow's red: `sharp_shown`), reading the grade's own
  two targets where the lit shader's group already had bindings, so no pipeline reads a texture more.
  - **Marked** (a material is marked where it's made, never by its mesh): a signpost's arms, the door signs and
    the contributors' board (`paintedFace` in `world/signPaint.ts`); everything `writing()` makes in a room
    (`world/rooms.ts`: name boards, banners, charts, plaques, ledgers, pages, price tags, the tavern's map and its
    party board) but what's passed as a `picture` (the Homestead's paintings, the merchant's runner); an open
    book's pages (`world/openBook.ts`), the shop's bottle labels (`world/bottleLabels.ts`), the compass's card and
    the globe (`world/decor/`). New lettering in the world calls `lettered()` on its material.
  - **The light in the air is the frame's, not the surface's** (`docs/agents/air.md`): the frame lays the air's
    volume over the scene before the grade, and the first redraw, without it, read 4 of 255 darker than the frame
    round it by day (`lab upscale --letters` says a lettering's mean light against the whole frame's). The redraw
    takes the air's summed cells at its own distance (`sharp_aired`), bound where a material's own volume is
    (a bind group of its own a material, kept: `Gpu::sharp_materials`), its reach in the globals
    (`openings[3].yzw`).
  - **What it read** (`npm run lab -- upscale --village --view third --screen 832x384@3.75 --letters`, and
    `--room tavern|library|records|merchant`: over the lettering's own pixels, the detail kept of the frame drawn at
    every pixel and the distance from it of 255, left as laid and drawn again):

    | | 75% as laid | 75% drawn again | 50% as laid | 50% drawn again | 25% as laid | 25% drawn again |
    | --- | --- | --- | --- | --- | --- | --- |
    | the village by day | 77.0%, 7.89 | 99.4%, 3.22 | 59.9%, 12.53 | 97.6%, 4.10 | 42.2%, 18.95 | 93.6%, 7.81 |
    | the village by night | 79.3%, 11.24 | 98.8%, 4.43 | 60.4%, 19.13 | 97.1%, 6.38 | 40.0%, 30.20 | 92.5%, 11.84 |
    | the tavern | 94.2%, 3.08 | 99.7%, 2.10 | 75.2%, 6.87 | 99.4%, 2.19 | 54.5%, 11.21 | 98.6%, 2.57 |
    | the library | 82.8%, 7.72 | 99.7%, 2.95 | 59.5%, 11.67 | 99.0%, 3.68 | 40.6%, 16.55 | 97.3%, 5.46 |
    | the house of records | 87.0%, 6.65 | 97.9%, 4.75 | 73.0%, 9.73 | 98.1%, 6.78 | 64.4%, 13.76 | 92.6%, 9.80 |
    | the merchant's, faced at its shelves (`--turned 90`) | 92.9%, 5.32 | 99.1%, 3.00 | 77.2%, 10.35 | 97.4%, 3.55 | 60.4%, 18.04 | 93.3%, 6.04 |
    | a cottage's label from above (`--at=-13.0,1.6 --zoom 0.3 --hour 12`, no `--view`) | 98.8% | 99.9% | 89.8% | 99.8% | 76.8%, 20.21 | 99.9%, 3.91 |

    Its mean light is within 0.8 of 255 of the whole frame's in every row but the house of records' at 25% (2.0
    darker; 2.8 as laid). The whole frame's own readings (the table below) don't move: the lettering is 0.2 to
    2% of a frame. As laid it keeps less than while the maps were read finer (the village by day 93.6% at 75%
    and 72.0% at 50% then): the redraw is what carries it.
  - **A lettered cover is no ghost's layer** (`ownFlags` in `seeKinds.ts`): a cottage's label seen from above is
    a house's part, which the house rule blends as a smooth ghost's layer, and a face that blends is left as
    laid (from play at 25%: "you forgot to enhance house labels"). A lettered material is never a layer: drawn
    opaque, it's drawn again as any lettering. It stands whole where its wall is a ghost: unpictured.
  - **Where it's left as the laid frame has it**: a frame not laid plainly (HDR, photo mode's look, blood round
    the edges); a face that blends, of
    its own or because a room's ghost thins its kind (a room's meshes are blended copies, `world/roomGhosts.ts`,
    drawn solid while nothing thins them, `SOLID`: with the hole round him open or its wall a ghost a board is
    laid, and the lab's line says how many are, "N blended now"); a material with a volume of its own while the air
    is on; an instanced shape that places itself. The redraw has no depth: two marked faces one over the other are
    drawn the farthest first by their middles. Its edges are one sample a pixel, softened by the laid frame's own
    edge in the alpha. A phone's cost and limits are unread: the lit fragment again over the lettering's pixels,
    and a pipeline a marked material's key, asked for ahead with the material's (`ready_material_sharp`).
  - **Its bindings are let go wherever the grade's targets are made again** (Bulwark's `size_post` in
    `gpu/quality.rs`, every remake's one way in): the redraw binds two of them (the areas' light and the bloom),
    and a remake destroys the old ones. Bloom's share set (Low's half) and the edges' map made remade them with
    the redraw's group kept, so the next frame's submit was refused, "Destroyed texture "target" used in a
    submit": a frame dropped at a switch to Low in play (`lab village --only bloomOnLow`, the page's error).
- **The laid frame can be sharpened, and the game leaves it off** (`TUNE.upscaleSharp` 0, Bulwark's `Lay.sharp`,
  `sharpened` in `post.wgsl`: contrast-adaptive after FSR 1's second pass, four filtered reads a screen pixel
  more, a pixel pushed from the four round it by as much as keeps it among the light they span; eased to none
  at 50% by `easedBy`, none under HDR). It brings back contrast, a greyed stroke dark again, never detail. A
  quarter (`--tune rust.upscaleSharp=0.25`) keeps 90.4% of the village's detail at 75% (82.0% without, the maps read finer as they then were), 10.47 of
  255 from the whole frame (10.06), round the shop's sign 99.5% and 3.49; a half 103.8%, more than the whole
  frame has, and 11.31; whole 187%. The square's strafe: 35 blinks at a quarter, 41 at a half (30 without). The
  fourth picture review: a quarter the nearer in its pair with a mild sparkle in the canopy, a half reads the
  letters best with grain on the roofs and inked edges, and a half at 50% fails (white speckle on the roofs,
  coarse grain, a cut-out look), which is why it's eased out there. Whether the game turns it on at 75% is the
  owner's choice, put with pictures in #1256; with the lettering drawn at the screen's pixels it has no text left
  to help.
- **What it read** (`npm run lab -- upscale`, `tools/lab/commands/upscale.md`: one moment drawn at every pixel, then
  at each share by each laying; a phone's screen, `--screen 832x384@3.75`, the canvas 3120 by 1440, High). The
  detail kept of the frame drawn at every pixel, by the filtered read and as the game lays it:

  | | 75% filtered | 75% laid | 50% filtered | 50% laid | 25% filtered | 25% laid |
  | --- | --- | --- | --- | --- | --- | --- |
  | the village by day | 59.4% | 81.5% | 42.6% | 56.4% | 27.9% | 42.3% |
  | the village by night | 58.9% | 82.9% | 42.5% | 60.4% | 28.4% | 48.1% |
  | the crypt | 74.9% | 96.1% | 64.9% | 89.8% | 56.3% | 85.7% |
  | the Thornwood | 72.9% | 90.1% | 59.5% | 71.6% | 45.2% | 58.4% |

  Its distance from the whole frame falls in the crypt and the Thornwood (3.03 of 255 to 2.45 at 75%, 7.09 to 6.49)
  and holds in the village (9.83 to 10.06 at 75%, 12.28 to 12.24 at 50%, 15.06 to 15.08 at 25%: its grass's
  blades lie a pixel aside of the whole frame's at any laying). With its maps read finer (`--tune
  rust.upscaleFiner=1`, as they first were) the laid frames kept 82.0%, 83.3%, 96.3% and 90.7% at 75%, and 56.9%,
  60.7%, 90.1% and 72.6% at 50%. **Each level as it plays** (`--boot <level> --shares <its share> --letters`, the
  village by day over the shoulder, with the level's own samples, grass and lit shading): Medium keeps 87.6% of
  its own frame at every pixel (65.1% filtered) and 99.4% of its lettering (76.9% as laid); Low 71.4% (51.4%) and
  98.0% (59.5%); Very low 57.7% (37.0%) and 91.5% (39.4%).
- **Its cost** is five filtered reads and a gather a screen pixel more than the one read: 0.03 ms of a 2.6 ms frame
  on the 4070 Ti at 3120 by 1440 (`lab upscale --timed`, the two layings drawn in turns). A phone's own cost is
  unread: the pause menu's Profile this spot times it there as a part ("the scene laid onto the screen through a
  cubic", `src/perf/sceneParts.ts`).
- **The picture reviews** (blind sets of a whole frame's crop, the two layings shuffled): the first failed the
  cubic (the grain, the painted look at 50%), which the grain after the laying and the eased pull answer; the
  second passed it narrowly, the cubic the nearer to the whole frame in all 12 sets and no halo, ringing or colour
  fringe found. What it named at 50% is the scene's own aliasing shown crisp where the filtered read blurred it:
  leaves against the sky as hard-edged shapes with two-pixel steps, studs and stitches as beads bolder than the
  whole frame's, slanted rafters' edges stepped; half the cubic there softens each. A scene at half the pixels each
  way has a quarter of them: no laying draws what it never had. The fourth (9 sets round the signpost and the
  shop's sign, the maps read finer and the frame sharpened a quarter and a half, each against the laying without)
  couldn't tell the finer read from the scene's own level at the size it looked (a hair darker in the letters'
  strokes, no fault of its own), and judged the sharpening as its bullet above says.
- **Not done**: edge-directed laying (FSR 1's first pass,
  twelve reads), which would smooth the stepped slants at 50% at twice the reads; and what a scaled scene's crawl
  really wants, the frames before it (temporal anti-aliasing), which the engine has none of.
