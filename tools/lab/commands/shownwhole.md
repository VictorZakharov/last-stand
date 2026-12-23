# `lab shownwhole`

What a player does in the village leaves nothing out of a frame. A draw whose pipeline is still compiling is left
out of its frame (`src/engine/pipelinesAside.ts`), the sky's pale clear in its place, so a player sees a white or
half-built scene filling in. From the owner, at Very low in the yard on #1217's preview: "when I opened the bag... I
saw a white screen, then it slowly started populating, the only thing I did is opened the inventory", then "bag
opening and screen blanking could be coincidence, it could be just a random event on startup".

It does in turn, on the square and in the yard: the bag opened and shut by I, the window gone full screen as I
opens the bag (a visit's first gesture makes the page full screen), full screen left with the bag open, the map by
M, the pause menu by Escape. After each it steps the page, the browser let go between frames, and counts each
frame's draws left out (`PIPELINES.unready`) and the pipelines first asked for in play (`PIPELINES.late`) until
nothing compiles, no switch waits and six frames more are whole; the first frames that leave any out are pictured.
Any draw left out is a problem.

- `--boot verylow` (or any level): the page booted as a player who saved it, its scene at the level's share. Run it at
  the level of the report: each level has its own making of the scene's pipelines (`lab levelswitch`'s entry).
- `--screen 1910x947@1`: a browser's tab on a 1080p screen, the report's.
- `--return`: the page opened again as a return (`node/asReturn.mjs`), the bag opened in its lobby's first second
  and watched till nothing is left to warm or build behind the lobby. Its first line says what was left to warm
  there: with nothing left, it measured a lobby already warm.
- `--first` (with `--boot auto`, as a player who never chose a level boots: a first visit starts at Low): a first
  visit's hero chosen on the hero selection screen it opens on, the village shown in the hall's place (report
  K74F-VDJ9, "white/blank scene again in village... only happens on cold startup": 3.4 s of the plain levels' lit
  pipelines left out after the pick, on a GPU compiling the other heroes' behind it). The lab's GPU compiles a
  pipeline within a frame, so a frame left out says little here: it reads what the village's frames set
  (`page/shownWholePick.ts`), and fails on a pipeline no wait under the loading screen saw compiled
  (`PipelineAsked.waitedFor`: a frame of the boot's last wait set it, or a warm-up's wait ended with nothing
  compiling). It judges the start the pick left him at, the one the boot's last wait drew, and says the other starts
  stood at in turn. Exempt: the rooms' two rounds (`LAYER_PART` 1 and 2), drawn only once compiled (`ROOMS`), and
  what draws a result kept (`KEPT`: the sight map), made at once when needed. Before the fix: 6 to 8 pipelines at the
  pick, never waited for (the village's ground, fountain, meadow and merged stills: a first visit never handed its
  village over, `compileTheBiome`); after it, none.
- `--first --boot auto --class mage --screen 1536x730@1.25` also exercises the overlap in TM2G-6JPJ on WebGPU.
  The ungathered logo particles can last 3.1 s past reveal. Auto stepped from Low to Medium after 3 s while
  the engine's boot wait budget was still finite. The lab starts after the logo leaves, so it restores that finite
  budget for six visible hall frames, feeds Auto the reported 4.85 ms GPU time at 60 fps and holds new pipelines
  through the first six village frames. It checks the switch actually asked for new pipelines, the pick restored
  Low and the scene stayed whole through release. Before the fix the hall lost 16 draws each frame. The final
  `sceneReady` ends immediate quality switches (`PIPELINES.booting`) even while the logo is leaving.
  On a wide window the pick also expands the view to 16:9 as the first gesture did in the report. The lab
  checks that the Wardenhollow crest appears without running its SVG metal filter during the pick. The
  panel paint timing includes pictures as well as text. The report recorded 214 ms in that phase, and the
  lab found the crest alone took about 40 ms. Compare the same command with `--ab` to catch the old filter draw.
  JXZZ-89Y0 still recorded 253 ms on a fullscreen start (`--screen 1536x864@1.25`). Turn the camera a little
  after the pick to make the minimap repaint even if the boot drew exactly the same view. This must reuse the
  village plan prepared for the hero's starting position and the map's actual pixel size. Warming the village
  centre instead cost 216 ms and three canvas allocations on that first turn. The lab checks the repaint ran
  without creating canvases and reports the longest panel phase using the game's own trace boundaries.
- `--probe verylow`: Auto's read of another level (`probe` in `src/core/quality.ts`: a first visit's, and every
  seventh day's) as a player's first key meets it: the level switched and, 0, 1, 3, 12 and 40 frames on, the window
  gone full screen as I opens the bag, and back.
- `--hole` (`page/shownWholeHole.ts`, about 100 s): a solid thing whose own pipeline is still compiling shows what
  stands behind it, never a hole. The village's road once came out black in a picture (`lab patch`'s, taken as a run
  was left): it lies a finger over the grass, the engine draws every solid thing's depth first, by a small pipeline
  made in a moment, and its shading after, by the lit shader's whole. With the shading alone left out, the depth hid
  the grass and nothing was drawn there. A slab laid on the ground as the road is, of a look nothing else has, has its
  shading held back and its depth let through: 95.8% of it was black before, 0.0% now (the engine is told which
  shadings wait, `docs/agents/shaders.md`, and lays no depth for them: Bulwark's `lab late`). Its canary leaves
  the engine untold and must read the hole.
- `--back` (`page/shownWholeBack.ts`): a run in each biome left for the village from its pause menu, watched till the
  lobby has stood a while: no draw left out and no pipeline first asked for on the way.

**It reads the game's own watch too** (`src/engine/leftOutWatch.ts`): the game notes every stretch of frames it
shows with draws left out, from the loading screen's end on, among the boot's notes a report carries. The command's
second line says what the page's boot noted (any stretch is a problem), and it ends with its canary, in every run:
every new pipeline held back as a busy GPU holds it (`PIPELINES.hold`) and a box drawn before the hero that asks for
one of its own (`boxOfItsOwn` in `page/rustReveal.ts`), 40 frames, then let go. The lab must count its draws left
out, and the game's watch must have noted the stretch among the notes, naming what it was drawn without, and ended
it. A first canary, the engine fitting drawing straight onto the screen at once (`rust.directAside` 0), was never
caught by these events: none changes the scene's share.

**The original Very low report (#1217).** At Very low, 1910 by 947: 0 draws left out and 0 pipelines first asked for in play over
the 18 events; a return's lobby had nothing left to warm and left none out; `--boot low --probe verylow` left none
out (the first cold switch asked for 52 pipelines in play, made aside). The preview itself, opened as a first visit
and as a return, drew whole. So the report is read as a startup event, a new build's shaders still compiling on a
busy GPU process as the lobby showed, which only a report from that page would say: the watch's notes are for that.
