# Lab checks of GPU passes, pipelines, profiling and rendered pixels

Part of [`tools/lab/page/AGENTS.md`](AGENTS.md). Paths below are relative to `tools/lab/page/` unless given from the repository root.

- `gpuPasses.ts`: the frame by its parts is the engine's breakdown (`gpuParts`), the canary the bloom taken out: its
  passes keep a fifth of their time with `TUNE.bloom` 0 (0.17 ms of 0.78 at 2880 by 1800 at 2), so it asks them to
  halve, not to go.
- `gpuTurns.ts`: a change's GPU time is the engine's clock's (`gpuClock`, Bulwark's timestamps), or its fence where the browser gives none (a Mac's: [`MAC.md`](../MAC.md)). The clock takes one frame at a time and leaves untimed a frame drawn while one's time is on its way, so each frame is drawn in a browser frame of its own and waited for, the frame drawn untimed meanwhile so the GPU never idles (the profiler's way, `engineTiming`), and a canary's frame drawn twice is timed render by render and added (`times`). Each side is drawn whole before its turns (`drawnWhole`: no pipeline still compiling aside, whose draws are left out). Read it with the GPU loaded (`--screen 2880x1800@2`): at 1920 by 1080 on Low the 4070 Ti's frame is 0.35 ms, its clock wanders, and the drawn-twice canary read 1.34 times once (1.99 loaded). `scenecost`'s parts are the engine's own (`frameParts`, the profile's), and its `--frame` MSAA says what the engine draws: WebGPU has 1 or 4 samples, so High's 2 are drawn as one and no level asks for 4. `glowcost` dropped its third way (the glow's code taken out of three's programs: the engine's kit shader is one), and found the engine's shared kit materials never sent the glow's numbers past the 32 that tell them apart (its clock, shape and strength: `sendTail` in src/engine/materials.ts), so the glow stood still and Settings' Gear glow off left it drawn.
- `grassCount.ts`: the engine has one read of its blade counts in flight at a time, asked for as it draws a frame and taken in as it draws one after the read has come, which needs the browser let go: none comes while the lab steps frames without letting it go. So the first counts after a check's settle were asked for in its first frames, before the view had settled, or in the view before (over the shoulder the last view's count held seven frames, and three readings alike passed as steady). `drainReads` draws three frames, each waited for on the GPU and the browser let go, before counting; a count stands only if a frame drawn since the reading began listed as many blades (the list sways a little with the view). It was the flake `grassOnLow` hit in the suite's shard 2: High 526434 vertices over the shoulder against 635304 back, and 84582 from above against 76494.

- `pagePaints.ts`: every state of `lab ui` says what the page still paints itself (`page paints: N (...)`), each
  outermost element shown that paints words, a fill, a border, a shadow or a picture outside the kit's
  `.kit-mirror` and `.kit-ghost`: what is left to move onto the engine (#973), main's new UI among it. Any is a
  problem (#1251, from the owner: "we should have no native UI, only engine based by now"), but the loading
  screen and the two prompts that may show over it while it's up (`OVER_LOADING`: the update's toast and the full
  screen's prompt, drawn by the engine once it's gone). A read of a ported part waits a frame or more for the
  engine to draw it (`ui --states autoFull` read Back to window 0 px tall a moment after it showed).
- `perf.ts`, `programSwitches.ts`, `matrixWalks.ts`: each phase counts the programs switched and the objects walked as well as the draws (`gl.useProgram` and three's `updateMatrixWorld` wrapped as the page loads; no switches on WebGPU): a switch sets again every uniform a program reads that its material's don't, and the walk went down every hidden part too. Exact counts, where the page's ms moved by a millisecond or two with the shared PC's load: compare those first, then time on the lent 4080 (`--exclusive`).
- `perf.ts`, `uploads.ts`: each phase says what a frame sent the GPU: the engine's device's queue's writes
  (`writeBuffer`, `writeTexture`, `copyExternalImageToTexture`: their calls and bytes, the queue's prototype wrapped as
  the first count is asked), and the scene's buffers whose version changed, by object and attribute (each handed to the
  engine again): on a phone's GPU a buffer written while a frame queued still reads it holds the page. They were the
  WebGL context's calls, none under the engine: empty. The village at High sends some 375 to 470 KB of buffers a frame
  in 50 to 60 calls (the particles' pools the most) and a 208 KB texture every other frame. Its draws and triangles
  are the engine's (the scene's and the sun's map's), and what it calls compiled as it was timed is named: the
  village's walk at High asked for two lit pipelines at 1 sample, culling back faces, not looked into.
- `perfParts.ts`: the ways of drawing timed in turns are the engine's switches (`TUNE.depthFirst`, `nearFirst`,
  `shadows`, `shadowTurns`): three's draw order, a depth pass of three's own and three's shadow map's `autoUpdate`
  reached nothing the engine draws (it reads no `renderOrder`). What the switches ask for themselves (15 pipelines:
  the depth in one pass) is said apart from what play compiled late, which `perf` failed on. Its canary is caught
  with the GPU loaded (`--screen 2880x1800@2`) and missed at 2 Mpx, as its entry says.

- `pipelines.ts`, `pipelinesHeld.ts`, `askers.ts`: a pipeline first asked for in the boot's last step and drawn in the lobby is a problem only where a frame under the loading screen set it still compiling (`PipelineAsked.heldTheBoot`, set by the passes' `setPipeline` while `PIPELINES.booting`): judged by when it was asked alone, it failed on 11 none of which the boot waited for, 10 of them asked behind the lobby once it showed (the walk's rooms' layers) and one by the other heroes' warm-up beside the last step (`want('heroes')` in `main.ts`). Each is named by the game's functions that asked (`askerOf`, off the stack a dev build keeps on the census, `PipelineAsked.stack`: the engine asks inside its own draw and its warm-ups after an `await`, where three frames named nothing; six do), and the engine's own note of a pipeline met first in a frame's draw names its meshes (`askedInDraw`). On a cold boot here no pipeline held the boot's frames (0 of 64), so `--canary` plays the boot over in the lobby with every pipeline held back and a box of a blending of its own drawn: its pipeline must read as held.
- `pipelinesFolk.ts`, `tutorial.ts`: once every house's folk are seated, `lab pipelines` hands every room to the
  engine again: any pipeline that asks for anew was left for the engine's walk of the scene to meet in play, a problem.
  Each is named by the mesh that asked (`PipelineAsked.mesh`, the path a dev build's `Ahead` notes as it makes a
  mesh ready, `ASKING`): asked inside the frame's walk, its stack names only the walk. Named so, the back of the
  page Hollis turns was the late pipeline `lab tutorial` met on one walk in two, during the skills step, which
  `shownMaterials.ts` had guessed and ruled out in `perf`. `lab tutorial` says at each step what compiled since
  the last, by mesh. `--canary` hangs a hidden mesh of a look of its own in the library after seating. A cold boot
  (`--cold`) asks for nothing behind the lobby and seats no folk, so the check seats them itself first
  (`readyEveryRoom`, as the warm boot does, the browser let go after each frame) and says so in a line:
  it failed on every cold run with "not every house's folk are seated" from #1267 until #1269.

- `profileBudget.ts`, `profilePace.ts`: `lab profile` runs the whole profile again on a phone's pace (`phonePaced`: each of the browser's frames at least the S25's 21.7 ms, the work between frames as it ran), the game's parts and ladder with two page parts that change nothing, and fails over 60 s, or where it said at 20% of the way a whole over 35% off what it took. The lab's own profile took 37 s while the S25's took 56 to 77 (42XE-0770, 13ZW-J920), so this PC's time says nothing. Its canaries: the same profile with no time given its parts (66 to 72 s), and the pane's old count of time left (each part at all 6 rounds: 80 s said of 47). Half the scene's pixels is a stand-in there: run after a profile whose ladder drew the frame of light, its smaller scene stopped this GPU's clock (the S25 timed it in a second profile, 13ZW-J920), and a stopped clock fails the check as measuring nothing, as it ends the parts early.
- `profileLadder.ts`: `lab profile`'s checks of the profile's ladder (`src/perf/shownLadder.ts`): every rung timed over its 30 frames with a GPU time, the rung that sends nothing shown after 1 of the display's frames, none lost, the canvas and the scene left the size they were, no way that draws the frame as it is making a pipeline (each way's asks are noted and named: the quarter canvas made 8 of the other making's till the engine sized both in one call), and each rung drawn again reading the GPU's clock between two of its drawings. Two canaries, ways of their own left out of the report's lines (`asPlayed`): 30 ms of the page's work a frame which no GPU clock sees must be shown after more of the display's frames and read as work outside the clock; drawn twice with 20 ms of the page's work between the two, the GPU's clock must stand still that long less its own time (19.1 ms read for 22.1 less 2.9) and be told as the page's wait, never the GPU's work. Run it with the GPU loaded (`--screen 2880x1800@2`): at `--device phone` on Medium this PC's GPU ran out of memory, 170 ms a frame, and every check of the profile failed.
- `programCompiles.ts`: the compiles are keyed as the browser keys them, a stage's module, entry point and
  constants: the census by fields (`programs.ts`) counted 102 pipelines where 33 fragment stages were compiled and
  the rest came back from those in a millisecond or two, so a count of pipelines said nothing of what a boot pays.
  Modules are told apart by their labels (Bulwark names each shader's by its id, a joined one's apart), named by the
  game's shader (`Bridge.shaderNames`). Its canary is a look whose shader no list names, so a module of its own.
- `programCost.ts`: a time is the browser's clock's (`__labClock.realNow`): by the page's `performance.now`, the lab's,
  every compile read 0 ms. Salted by a comment at the code's end, the 80 pipelines took 21.5 s here; the same salt
  again came back in 1 ms of 519, the browser's caches keying a shader by its code. Salted alone, every pipeline
  pays its module's whole compile, which the game pays once a module: `costsShared` salts a module once for all its
  pipelines, the reading of what a boot pays (13.6 s where alone read 25.7).

- `rust*.ts`: the notes of `lab rustcheck`'s and `lab rust`'s checks, a bullet a module, are [`RUST.md`](RUST.md),
  moved out of this file as it passed 60k characters again: read it before changing one of them.
- `screenCells.ts`, `trail.ts`, `fire.ts`: a frame is read off the engine's canvas in the task that drew it (`webGpuPixels`) and summed on the CPU. The sums were made on the GPU by a WebGL program of the lab's own (`gridSums.ts`, gone), and `cast`, `fire` and `trail` stopped at their first frame under the engine ("gl.readPixels is not a function"). What still meant three under the engine, and what reads the engine now: a wait for the GPU is the engine's device's queue (`gpuDone` in `core/webgpu.ts`, `engineWorkDone`: three's queue alone never waited for the engine's frame), the exposure a canary strobes is the engine's (`TUNE.exposure`: three's `toneMappingExposure` reached nothing, and `cast`'s strobe went unseen), a count of what compiled is the engine's pipelines (`PIPELINES.made`: three's `info.programs` is undefined on its WebGPU renderer, and sixteen checks read 0 whatever compiled), and a particle pool hidden by `visible` is hidden from the engine too (`engine/sprites.ts`). **The engine's first frame after the camera is aimed isn't its steady one**: `fire`'s fire put out read lit by the fire's bed (77 pixels 0.09 of white apart from the next frame), so a reading taken right after a camera cut draws a frame first and lets it go.
- `shaderModules.ts`: `naga` reads the modules off the lab's page script's list (`__labShaderModules`), not the
  engine's census (`PIPELINES_ASKED`): the census holds the scene's pipelines alone, and a module never drawn with yet
  (an effect's, the post chain's) is still one Firefox must take. Modules of one code are checked once.
- `shadows.ts`: the hero's shadow from fewer triangles (the engine's `casterGeometry`, held whole by
  `holdShadowsWhole`) against every triangle, the pieces counted by the engine's `casters`, and his shadow taken away
  in every case: it compared his pieces cast as one (`castAsOne.ts`, since taken out) in three's shadow pass, which
  the engine never ran. Through the eyes he looks down at the ground away from the sun (`lookAtHisShadow`): level, his shadow falls
  below the view, and a check there read nothing whatever was cast (#869 failed every case through the eyes on it).
  His hidden body must cast there too (`castsUnseen`, #893: from #270 it cast nothing by design, his arms' shadow
  alone); its canary leaves it uncast. Close up, fewer triangles differ in up to 3.5% of his shadow's pixels, held
  to a share of it there (`COARSE_SHARE_EYES`).
- `shimmer.ts`, `thinPixels.ts`: a part is read by the frame drawn with it against the frame drawn without it,
  and **the engine shows a mesh's `visible` a frame late**: hidden and drawn at once, a part is still drawn, and
  every part read the light of the part before it. Each read draws a frame first and reads the one after
  (`settledFrame`, the first draw a pixel's box so it costs nothing). The square's curbs were kept out of what it
  hides, taken for never drawn again once hidden and shown: read so, they come back like every other part
  (`village --only curbsShownAgain`, 20 hides and shows at one moment). A slit is a dip in how far the two frames
  differ, never coverage: depth of field blurs what is near, and a board 4 m ahead read nothing as covered or not. A part is judged by its worst square of the screen
  (`TILE`): whole, the palisade's few popping slits among its steady edges flickered 0.04. The canary is a comb
  of slits as wide as the walk: one slit crossed a square in a few frames and no square read it. A thin pixel counts
  only on a line of them (`runsOn`): an edge's stair and a notch's point, which every silhouette has, read the
  palisade's tips as much as its slits once those were backed.

- `shownMaterials.ts`: what asked for a pipeline first in `perf`'s timed frames: the materials on meshes shown (their
  whole chain visible) at the frame against at its phase's start, and for each node under the scene they're on where
  it stands and the stack of its `scene.add` (`watchAdds`, from the measure's set-up on). A late pipeline's own
  description names its shaders, targets, depth, samples and culling, never what it's for: guessed from its `cull
  front`, the chest lid's lining and Hollis's turning page were each tried, a run apiece, and neither was it. It named
  the mage stood on the village's dais by `standHeroes` as the hall's doorway came on screen, his robe's lining
  (BackSide) the one material of his no other draw shared; the frame came in some runs alone, as the heroes' warm-up
  behind the lobby had or hadn't reached him.
- `shownWhole.ts`, `shownWholePick.ts`: `shownwhole --first` picks the hero by `closeHeroSelect`, never by a
  picture: `lab.screen` after a first visit's pick never came back, and the run hung its 60 s; its canary is the
  boot's box alone (re-opening the hero selection screen as a canary hung too). It reads the pipelines the frames
  set (`watchSet`, `setPipeline` wrapped), not the draws left out, which this GPU never shows: judged by when each
  was first asked for (`PipelineAsked.booting`) it passed the bug, the village's pipelines all asked in the boot and
  none waited for (`waitedFor` now). Read the trace's notes first: the 4 pipelines `--first` first named were the
  rooms' rounds, gated by `ROOMS`, and the trace's 16 left out were the plain levels' lit ones.
- `sparkle.ts`: a highlight is read as what a frame drawn as it is has over the same frame with the glossy materials
  made rough (their `roughness` set and put back, no pipeline made), the eye's adaptation held for both: summed as
  the brightest pixels in each bottle's box, the first readings were a candle's flame near the camera and the HUD's
  "Trade gear" prompt, which the engine draws on its canvas. The clock stands still and the camera alone moves, so
  nothing but the view changes from a frame to the next. The canary's speck is drawn in the first draw alone: a
  glowing thing drawn in both cancels out; it's a thing of its own floating before the walk's middle, as planted on a
  bottle a shelf or the bottle's own box drifting off it in a strafe hid it. Its things are found in
  `sparkleThings.ts`: a glossy material's merged meshes cut back into their things by their vertices and their
  triangles (by vertices alone the fountain's water, 300 over two metres, was 104 scraps and never read). Its places
  and walks are `sparklePlaces.ts`.
- `spotViews.ts`: `lab spotview`, every curio display spot's camera (`spotShot.ts`) at each of the menus' screens,
  with the tallest and the widest curio on it (from play, Kenneth's: "kinda blocked by fireplace collumn", once the
  Homestead was one room, #1304): rays from the shot to 27 points through the piece, held to the room's meshes cut
  into chunks, and each point inside what the dialog leaves of the screen. What is seen through isn't in the way: a
  mesh that writes no depth or adds its light (the hearth's flames read as hiding the mantel), or one thinned under
  half. Read as anything that may be transparent, the room's merged walls, which can thin from above, were left out
  and the chimney passed. The ledgers by the trophies were 9 points of 27 behind the chimney breast at every screen
  (their shot turned now, `SHOT_TURNS`). Its canary stands a box between the first spot and its camera. Under each
  ledger stack the room is read down from above, on a 2 cm grid over its ledgers (`spotGround.ts`): anything higher
  than the floor by 4 mm is a stack standing in it (Victor's review of #1309, the second's lower ledgers half sunk
  in the hearth's stone slab, 6 cm at most, which the shots' rays never met); its canary lays a slab under the first.
