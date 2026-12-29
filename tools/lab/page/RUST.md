# The Rust engine's checks

What was learned writing the checks of `lab rustcheck` and `lab rust` (`page/rust*.ts`), one bullet a module,
moved out of [`AGENTS.md`](AGENTS.md) as it passed 60k characters again. The rules there hold here: each note
in its alphabetical place, never at the end.

<!-- sorted -->
- `perfSettled.ts`: with `--room`, `lab rust` waits for the place's fewer triangles before it times it: made on the lab's page
  while timed, they read as 20 ms a frame. `--detail-worker` makes them in the worker as a player's page does, and says
  what a frame takes meanwhile. A wait must let the browser have a frame each turn, or the worker's answer never comes.
- `poolSteady.ts`: a hero whose level was just stepped is drawn by a coarse rung (2,693 of the pool's triangles, his
  coat's stripes broken up) until his clusters come from their worker (18,454), and the lab's steps never let them
  come: a picture after a step waits for `poolDrawnSteady`. `plainShaderSameFrame` read it as the held frame moving.
- `rustAir.ts`, `airSwitch.ts`: the light in the air read by the frame with it against the frame without it (`docs/agents/air.md`): how far its blocks moved, its canary the level's cells none, and its mean light held under x1.02, its canary the first look, which brightened every place. A check that reads parts of the frame taken out turns the air off with them (`rustHouseRule.ts`: the houses hidden took their shadows out of the air, read as cover left); a page module reaches the switch through `airSwitch.ts`, which an A/B's main, with no air, loads. `AIR.on` switches the contact shade (`occlusion`) with the air, so the shade is held out of every reading, the steps are drawn, and the eye is held: with it in, the first look read x0.976 to 0.991, and a frame with no light in the air would have passed on the shade alone.
- `rustAsOne.ts`: a wave's foe is asked about by the body it's drawn as (`Enemy.crowdMember`: its pooled rig's while
  it borrows one, itself where its model is its own), never by the foe itself: since the swarm (#1149) a wave's foe
  has no model of its own, the map of bodies drawn as one is keyed by the rig's body, and asked of the foe every one
  read "drawn piece by piece" on main (#1259), each of them drawn as one all the while. A foe with no rig
  (`hasRig` false: an instance of the swarm's draws) has no pieces to compare and is counted apart; with none that
  has, the check fails as having read nothing.
- `rustCheck.ts`: every check of the village starts with the camera at rest over the hero (`settleCamera`). It swings
  round to him over 45 frames, which the first checks of a whole run took up: `revealDrawnWhole` run alone paused
  the game with him off the screen, its canary's box was culled, and it failed on main too. Before asking why a
  planted thing isn't drawn, project it onto the screen.
- `rustCoveredBy.ts`: `lab houserule` names the kind that covers the ground he sees where a view breaks the
  rule (`covered by hallWest 11 of 11`): each house kind drawn as played is hidden in turn, and a block counts as
  that kind's where its cover left falls by 0.3. The marked picture said where, and the first guess at what
  stood there, from the slates' look, was a cottage's roof: it was the hall's west wall (#1518's finding).
- `rustEngine.ts`: exercise all the street lamps and the scene's other lights together at midnight with
  `lab rust --village --at=-4.75,-4.1 --turned 62 --hour 0 --zoom 0.45 --boot high --class mage --tune rust.lightCache=0`.
  Bulwark's old 16-entry lists dropped four light assignments. The 32-bit grid must miss none. The normal
  cached view alone missed none even before the fix.
- `rustFlames.ts`, `rustStill.ts`: a check of the doorways' cull or the flames stands him in the hall turned to its
  door (`inHallLookingOut`, `lab village`'s stand): before its dais, his back to the door, the camera looks out of no
  doorway and into none, and from above no flame is in view, so both read nothing whatever the switch (405,428
  triangles either way; no flame at fewer pixels). The cull is read by the frame's triangles: the engine batches
  alike things as one instanced draw, which a hidden one leaves with an instance fewer.
- `rustGone.ts`, `rustStill.ts`: two pictures of one frame, a switch between them, are each taken once the frame
  draws whole (`drawnWhole`): a stand's pipelines are made aside on the browser's time, which `lab.step` never
  gives, and a picture takes real time. The interface is left out of both (`heldStill`, once he stands there:
  getting there presses its buttons): "leaving out what's thinned
  to nothing" read 6.12% of the frame changed in two runs of eight on the shared PC, "what the doorway hides" 5.24%
  in one of those, and 5.68% on the lent 3060. It was no draw left out, as first taken, but the slow-game prompt
  (`perf/consent.ts`), which a slow boot brings up on the browser's own time: 440 px at 1080p's scale, 587 px
  centred at the top, the very box the pictures parted in (665,1 to 1252,231). A picture that parts only on a slow
  PC is first read for where it parts.
- `rustGrown.ts`: 16,000 small boxes added to a paused village in one frame, and the first frame that holds them held
  to the next, each read off the canvas as it's drawn (a picture taken by the browser is of a later frame, and never
  saw it). The engine made its rows' buffer larger after it had readied the air, and let the air go: 48% of that
  frame's pixels differed, with no haze and no contact shade in it, and none of the next's. Its canary draws the frame
  with no air. The buffer grows by half again each time, so what's added must be more than half of the most any frame
  before held: raise `BLOCK` if the village ever holds more. `--webgl2` runs it on that build.
- `rustLook.ts`: photo mode's look is read at saturation 0 and 2, each 8 px block's colour apart from the frame's
  mean tint, over the screen's middle: the engine draws the HUD's panels on its canvas, the grain is coloured pixel
  by pixel, and the grade tints shadows cool and highlights warm after the look, so on the village's square
  saturation 0 kept 0.36 of the colour with the look plainly grey on screen.
- `rustMaps.ts`: a map painted after it was handed over fails only where the engine gives the painted picture the
  blank one's number, its first free one, so the check takes every free number under it first (`numbersUnderTaken`):
  left to chance, the unfixed code passed. A card with a look of its own was read as the ground behind it till its
  shader had compiled aside: `drawnReady` waits for a frame that leaves no draw out.
- `rustMotion.ts` runs `lab rust --motion` in three phases. Repeat with `--fixed` for the original
  dense rows and fixed command groups. Match frame count, spawn count, clock and viewport. The report
  checks displacement, actual yaw and zoom and nonempty solid passes. Draw counts are cumulative per phase,
  uploads are bytes per frame. Visits count owners, including dynamic and pending-paint resources.
  `lab rust --routes` pairs both paths in the village, Crypt and 36/100-foe forest on one page.
  Add `--resident` to compare persistent ranges with and without GPU-resident sets, or
  `--resident --direct` to exercise the fallback when indirect first-instance is unavailable.
  Use `--routes --passes` for the previous shared visibility list and the separate camera and sun lists.
  Compare absolute solid draw counts before reuse percentages. Full inspections count draws inspected
  on recording and full validation, excluding the new version comparisons. Restored rows and argument
  slots count returns after absence or re-recording, not consecutive frames of uninterrupted reuse.
  Sum object, visibility and argument bytes. Bone traffic is separate. At the end of each pair,
  `instanceParity` redraws the very same state with TAA off, outside the timing window.
  Add `--reverse` to swap which path runs first. By default the foes are held dazed, as in `rust --foes`.
  `--routes --action` measures distance gained toward the Crypt portal and two live fights (90 frames by
  default). Each renderer starts the sequence in a fresh page with the game's detail worker. All frames
  must match for hero and foe transforms, life, incoming damage, firing, camera yaw and zoom. Two fights
  on one page used to give 137 vs 114 damage despite the same inputs.
  Use `--current` to run the shipping renderer alone. Add `--crowd 1000` to time one surrounded fight
  instead. Use `--profile=routeStep` separately from `--work` to sample only input, update and drawing.
  Pair `--routes --action --crowd 1000 --meshlets` (also `--reverse`) to compare the two upload
  formats on fresh boots. Chrome thread time covers the actual engine calls during the fight, including
  Wasm copies and submission. The lab expands local corners for the raw path before the clock starts.
  Compare those upload totals only. Measure complete frames separately with `--current --work`.
  Empty, refused or mismatched workloads and combat drift fail the comparison.
  `--work` fails at 20 ms of Chrome thread time on any step. Frame numbers start at zero. The stage
  breakdown uses elapsed time and includes scheduling gaps. The thread clock excludes those waits but
  can still vary with clocks and cache contention. Upload totals compare the old whole pages for the
  exact same changes with bytes sent (objects, indices and bones, at most eight writes per store).
  Foes start at full life and wake as timing starts. A fight needs moving enemies, a fired attack and
  damage in either direction. Read incoming hits from `playerHurt` as the lab tops up Health each step.
- `rustPixels.ts`: `heldStill` holds what moves over a paused game, the eye's adaptation and the UI's own fades:
  without it `stillSameFrame` read 29% of a held frame moving (run alone with `--only`), with it 0.00%.
- `rustPlain.ts`: `levelSwitchLeavesNothingOut` starts from a frame drawn whole and names the draws a switch leaves
  out. It found the hero gone for 28 frames as High stepped to Very low (26 draws, "pool lit"): the page makes the
  other making's pipelines aside, and Bulwark's pool kept one set, replaced at its next draw. It keeps one a making and
  makes them with the scene's (Bulwark 7dc27f1).
- `rustRange.ts`: a ball 6 m before the camera drawn by its range alone (whole, a third, none, whole again), each
  read by the engine's triangle count against a frame without it, within 64 (#1275: a range set alone reached
  nothing, and the stash's coins stood whole under the shut lid). A range of none must draw nothing: a record's
  count of 0 is the whole geometry to the engine. Its canary writes the range into `drawRange`'s fields, which
  nothing is told of: the ball must still be drawn whole.
- `rustSamples.ts` (#1629): `lab rust --village --hour 0 --at=-1.9,-29.3 --turned 180 --zoom 0.45 --frames 60`
  reports the CPU and GPU p50 and p95 and how many static and moving shadow faces were redrawn. A frame can
  arrive on the GPU clock several draws late. Match the stamps around each step to `clockTimes()` as the
  profiler does. Repeating the last `gpuMs` once a step counted the same time many times. An overlay over a
  still scene inherits its shadow counters, so leave it out. Read the sample count with the times. No timestamps
  means no GPU reading, common on the Mac lab. The test plants an old reading, a duplicate and an overlay.
- `rustScreen.ts`: a label's middle with the scene at a quarter of the pixels is held to the same pixels at full, and
  the canary's label is checked to be there. It wasn't: `overlayRows` scaled the labels' rows in place, so a frame
  drawn twice from one layout (a step, then the picture's own draw) had them scaled twice, the label at a sixteenth
  of the screen, and the canary read the scene behind where it should stand, dark pixels counted as the label's
  black: caught over the village's bright square with `--only`, "stayed sharp" (47%) in a whole run, where the
  flames' check had left him in the hall over its dark floor. Two guesses were wrong (the label past the smaller
  canvas's edge; its pipeline still compiling) till a probe pictured the whole screen: picture it first.
- `rustStill.ts`: pause temporal AA for the pixel comparison and restore it afterwards. A paused simulation still
  gets a different projection sample and a different history each frame. Compare fixed WebGPU draws with the
  persistent path in the same held scene, then hide and restore the still meshes as the canary.
- `rustStripCanary.ts`: the strip canary (`lab houserule --canary`, `lab rustcheck`) lets his sight out through
  the hall's side walls, as through the windows the strips were first seen out of, then reads the door view twice:
  as played (the guard, `SEEN_IN` and the engine's `crosses`: 0 pixels opened past the room) and planted
  (`rust.wallsSeenIn` 0: 7198, of a most of 40). With the plant alone it read 25 and was missed on main for weeks:
  his sight had come to stop at a room's walls, so no ground past the room was seen for a wall to open over.
- `rustWingSeam.ts`: the roofs' map where a wing meets its cottage is read off the map itself (`roofsMapAt` in
  `src/core/sight.ts`), along the wall they share and a step either side: `lab houserule` reads the frame in
  8 px blocks, and held every view with the hall's wall opened in two slivers a pixel high along that wall
  (found by a blind review of a picture, #1199's). Its canary paints the wing's footprint edge to edge with its
  cottage's (`holdRoofsAs`), where the map dips to 0.75, under the 0.79 the engine's rule takes for within
  walls. It reads the sight module's harness exports through the module, so a commit from before them (an
  A/B's other side) says it wasn't read; a named import of an export the other commit hasn't got stops the
  page loading there.
