# The village's checks

What was learned writing the checks of `lab village` (`page/village*.ts`), one bullet a module, moved out of
[`AGENTS.md`](AGENTS.md) as it neared 60k characters. The rules there hold here: each note in its alphabetical
place, never at the end.

<!-- sorted -->
- `houseBack.ts`, `village.ts`, `villageSight.ts`: a house with a wing built onto its back (`wingOf`: the living
  room's, behind the house of records since #1076) reaches back by the wing's depth too (`houseBack`, unit tested): the
  walk round each house was sent to a spot inside cottage 0's wing and "stopped 4.9 m short", and the sight's back
  wall was read inside it, "off the frame". A wing is no house to walk round (`isWing`), and the route says how many
  walks it made, so none read is seen. A check that lays a spot by a cottage's plan asks the plan for what's built on.
- `villageBloomLow.ts`: the bloom's pixels are the engine's own sizes at the share it was told (`Levels.now`'s
  `bloomSent`, Bulwark's post.rs), the bloom taken out by `rust.bloom`: it read three's bloom passes, 0 pixels both
  ways. Low's level switched in play makes its plain set aside (`plainSet.ts`), 72 pipelines, waited for with frames
  drawn (the switch begins as a frame tells the engine the level); and what a view first draws at Low asks for its
  own, so the bloom's switches are counted from a frame of each view on.
- `villageBuiltBehind.ts`, `behindQueue.ts`: the game queues a hero as the one before is done (`queueLobbyWork`), so the
  queue stands empty between two: the check waits for every hero, where it ended at the first and read 1 built for 5.
  The lobby hands `buildBehind` its own time, so the canary builds them all in one piece (`queueAllAtOnce`, 929 ms).
- `villageCapitalAfterThinning.ts`: from play, "sometimes column top foundation shows in the front... after looking at it from behind a column (with thinning)": he walks behind a hall column till it's thinned and back into the aisle, the camera drawn out and looked up, and points on each shaft's front just under its capital are read with the capitals shown and hidden, every third frame of 150. A far column's capital lay over a near shaft at all 45 points in frames 3 to 18: the room's columns are merged by their parts (every shaft one record, every capital another), the kind's depth is let go as it thins (`fadeWhole`), and the depth twins the game makes for what stays whole (`depthOfWhatStaysWhole`) write no colour, which the engine draws as casters alone, so nothing wrote the columns' depth and their records' order chose. Bulwark now writes a column's whole pixels' depth at the head of the scene's pass, its ghost's not (`UNDER_LAYERS`, set in every view, `rust.columnsUnder`); its canary is that switch off. Kept by the game instead (the columns' depth written as they thin), the column hiding him wrote its ghost's depth too, and the brazier behind it went out of the frame: what's behind a ghost must still show. A point with another column's capital between it and the camera (`behindAnother`) is left out: read, that capital rightly over a far shaft counted as this fault, 1 to 6 frames of 50 on main. The light a capital throws on a shaft moves a point by 0.012, one drawn over it 89 of 90 points by over 0.02 (`OVER_APART`); a failure names its first point.
- `villageChestLid.ts`: the stash's chest stands in the hero's living room since #1076, and its lid swings only
  while its room is shown: read on the square, where the chest was, the lid never moved and the check failed on main
  from that merge. It goes into the chest's room (`goInto`), reads the lid at the door, at the chest's stand and at
  the door again, and goes out; its canary keeps him at the door. With the lid shut it reads the hoard's coins off
  the engine's frame (its triangles with the coins against without them, the sun's map drawn every frame): none
  may be drawn, and all 56,448 were, wherever the chest was in view. The engine took a draw range of none for
  the whole geometry, and wrote a mesh's range again only when something else of it changed (`src/engine/draws.ts`,
  `chestHoard`'s `redraw`). It showed as the sweep reading the Homestead's rooms 56,256 triangles apart by what
  ran before it. A reading that moves by one exact number between runs is one thing drawn or not: name it.
- `villageClickWalk.ts`: a spot it clicks keeps 2 m from every object out of doors (`OFF_OBJECTS`), and off the panels the engine draws on its canvas (`overPanels`, which the page's own lookup takes for the canvas): with the training yard made larger, the first open way round the square was 0.6 m from the ghost by the yard's gate, and a click there walked him to the ghost, 1.3 m short of it; with the bag open that way's spot lay under the bag's panel and walked him nowhere.
- `villageCurbsShown.ts`: every frame is drawn at one moment, never stepped between (`drawFrame` draws without the
  game's clock moving): stepped 15 frames between the reads, the clouds' shadows, the grass and the water moved 0.7
  Mpx of the frame from above, and the curbs read 81% off with every one of them drawn.
- `villageDaisOpens.ts`: in the hall it reads the heroes' pieces cast from fewer triangles in its frame (the engine's
  `casters`) and no mesh the shadow map alone draws shown: it drew three's shadow map to make his shadow cast as one
  again, which three's WebGPU renderer and the engine never do, and stopped there.
- `villageDrag.ts`: `dragPictures` counts what is in the kit's drag layer, which the Alt cursor's room shared from
  #1251: 1 was left there after every drop and four lines failed on main. It was a fault of the game's too (a dragged
  item's picture, made after the cursor, was drawn over it): the cursor has the layer above (`ALT_LAYER` in
  `src/ui/cursorSheet.ts`), and the count is the drag's alone again.
- `villageFires.ts`: "1 of 28 fires' shaders told elsewhere" was the Hall of Records' hearth, dark in play since
  #1076: its room is built at the world's middle and then set 7.8 m before the living room, and its fire kept the place
  it was built at (`firesMoved` in `src/world/fire.ts` tells it again). The fires are the whole scene's (a room's
  too, shown or not), not the village's group's 13: to find one, list each off its mesh with its parents' names.
  The check read the flames alone, and that hearth's coals were as dark: each bed's and charred log's glow
  (`emberCentreOf`) must lie within 1 m of the box of all that wears it, 36 of them, 2 off with the fix taken out;
  the canary throws the first one off with the embers.
- `villageFiresAfterColumn.ts`: from play, "hall torches briefly disappear after going behind a column, they show up 1-2sec after" ("big torches too", "braziers"): each flame's fewest bright pixels over 150 settled frames from the aisle, then each frame as he walks back out from behind a column, a flame judged only wholly in frame and in plain sight (no column's box nor his on the ray to it) and gone after 6 dark frames running (their flicker leaves single dark frames on their own). Not reproduced here at any level, cold or warm: read from the aisle, where no column hides him, it never met the cause, a column fading to its ghost before him writing its depth for its first half second (`villageGhostShowsBehind.ts`). It stands as a guard, its canary a flame hidden for 40 frames.
- `villageFog.ts`, `fogLeapFrames.ts`: `fogHoldsSteady` pictures the frames round its biggest leap (before, the
  leap, after: `leapPictured`, the walk stood again and stepped to the leap's frame), the place ringed in magenta
  where it is on the screen, and says where it is (`placeSaid`: on or off the screen, at a share across and down).
  The pictures' label holds no frame number, so an A/B pairs them. Read so, the leap the grown village failed
  (0.436 at (-9, -13)) and main's 0.333 were both at a place some 30% past the screen's left edge: one no player
  sees. A change is counted only where the place is on the screen in both frames (`onScreen`, #1270), and its
  canary was made one a player would see: the rays shown at once, as it was, moved a place on the screen 0.222
  (the game's 0.214) and were caught only off it; cast every 1.5 m too (`holdSightStep` in src/core/sight.ts),
  the fog steps as he walks, 1.000.
- `villageFountain.ts`: since #1198 an arrow past the training yard's fence is ended in the lobby (`yardBinds`),
  so none reached the basin and all five readings failed on main. The check holds the fence off (`holdYardOff`) as it
  arms him everywhere: what it reads, the basin stopping an arrow, no player's arrow meets while the fence binds.
- `villageFurnitureAsOne.ts`: the living room from above at one moment, its still furniture laid as one against each piece drawn apart (as Arrange holds them) and laid as one again: 0.01% of its pixels apart (0.1% at most), with fewer draws. A page script that imports the game's modules anew (an `eval` after the source changed) may read another copy of the module than the game's, and read nothing laid as one; the check runs on the page's own.
- `villageGhostShowsBehind.ts`: from play, "column disappears briefly, when behind other columns... fire disappears
  too". The room's columns fade to their ghost over the shoulder as one (`fadeWhole('hallColumn')`, eased to 0.4 in
  about a second), and kept their depth until 0.3 (`DEPTH_LET_GO`, the walls' rule for the fog): for some 28 frames a
  column thinning before him wrote its depth, and what blends behind it was gone, the far columns in its own merged
  mesh and the torches' flames. The checks that stood him by a column read it settled, or came from a stand where a
  column already hid him (the share one for all of them), and never saw a fade: each stand now begins in the aisle,
  the columns whole, and is read at frames 3 to 33 of the fade and once settled. A marker of the lab's own and each
  flame behind the column alone are read through the columns against the same moment with them taken out (a share of
  a flame's box read nothing: a flame fills little of it). The room's columns are merged by material, so a far column
  can't be taken out alone: the marker stands for it. On the branch before the fix 6 flames read 0 of their pixels at
  frames 3 to 27, none at 33; `--canary` has the columns write their depth throughout.
- `villageGrassLow.ts`: its first High reading came back short in the suite (84582 and 526434 vertices first, 76494 and 635304 back on High), blamed in turn on the zoom and on pipelines still compiling. It was the engine's count read back stale (`grassCount.ts`). A switch that compiles names each pipeline: after `portalReturn` the switch to Low compiled 6 of the plain levels' lit pipelines, which Bulwark had dropped and asked for again (`src/engine/pipelinesKept.ts`).
- `villageHallCull.ts`, `villageStillHeroes.ts`, `villageSweep.ts`: a frame is counted by the engine's own stats
  (`countedFrame`: its scene's draws and triangles, the meadow's blades among them): it was three's draws round
  `renderBufferDirect`, which three's WebGPU renderer hasn't got, and all three stopped there. The sweep's budgets were
  read again so; the switches (`materialSwitches`, `programSwitches`) stay 0. The still heroes' frames hold the sun's
  turns off (`rust.shadowTurns` 0): kept every other frame, the frames merged and apart differed by 0.5 to 1.1% with
  the heroes the same to the pixel close. Stood on the square with the heroes warm and both standing, the game never
  merged them under the engine (0 merged meshes; merged by the check's own `standHeroes`, 48 draws fewer): the merge
  was off by default (`stillAsOne.on`, WebGL's alone, left off as WebGPU's own `drawAsOne` went), and the check's
  noon passed only as its midnight reading's clean-up switched it on. A hero never merged is said with why
  (`stillSaid`: shown or hidden, the merge's state, how often and why it was let go, merging held off).
- `villageHallEntry.ts`: drawn without the UI: the porch chest's "Open the stash" slides over the paving as he passes
  and was every patch of the one walk that failed (0.43%). Its canary hides the columns too (`hideHallColumns`): thinned,
  only what stands before him goes, and the six walks from above read nothing with the fault planted.
- `villageHallOpens.ts`: `heroSeenPastHall`'s canary held the game's walls whole (`holdHallWallsNone`) and went
  unseen, 94% and 91% of him read shown with it: the engine's own rule opens a house over him whatever the game's walls
  are told. It holds that too (`rust.housesWhole`), as the stair's canary does: 0% and 0%.
- `villageHallWalls.ts`: the room's shafts are read with the HUD left out of the frame (`showPanels`): the engine
  draws the minimap on its canvas, and in the frame's corner it lay over the east row's far shafts seen from the east,
  "7 of 14 shafts' places gone" where the west row from the west read 14 of 14. `heroLitInHall` lets the night stand
  60 frames once the hour is held (`NIGHT_FALLS`): read at once its first stand was 0.31% burned, 0.18% from 30 frames
  on, and it failed run alone and passed in the suite. A check that reads the world's pixels leaves the panels out.
- `villageHeroChosen.ts`: `heroChosenQuick` judges each frame's work on the page (from its start to its step done)
  and says beside it how long the frame then waited for the GPU (`gpuDone`), judging that wait not at all: timed
  whole, the frame after the choice read 374 ms alone on the lent 4080 and over 500 in the suite, where four shards
  share its GPU (#1277); split, its work was 173 ms there and its wait 401.
- `villageHeroesStand.ts`: the building behind the lobby is timed by the browser's clock (`perfClock`): by the lab's, standing still in a frame, every frame built its most pieces and none was ever named the slowest. A failure names the slowest frame's parts as the game timed them (`lastFrameParts` in `src/perf/frameParts.ts`), which found the engine's check of its frame (`lab.ts`).
- `villageHeroInView.ts`: every frame it reads him by is drawn with the sun's map drawn that frame
  (`mapDrawnEveryFrame`: `rust.shadowTurns` 0, and one more frame so before it's let go). The game draws the map
  every other frame, so the frame right after a hide or a show is lit, one time in two, through the map of the frame
  before: the hidden thing's shadow stays, the shown one's is missing, and which, goes by how many frames were drawn
  before. `hisPixels` (the village hidden, then him) read 1.4 million pixels as his at midnight on the terrace where
  he covers 41 thousand, and `stepPlainAtNight` found no point of the step seen; `shownOf` read 97% of him behind the
  hall room's column on one turn and 56% on the other, 56% with the map drawn every frame, so that column has a least
  of its own (`LEAST_SEEN_GHOSTED`: its ghost stays over him). It was first met as "the hole open and shut differ by
  0.06%" and held for that reading alone, as held for the whole check his share behind the fountain and a portico
  column "fell under its least": those were the true readings (the column's 71%; the fountain's 66 to 67% here and
  61% on the lent 4080 in the suite, its basin a ghost over his legs and its water falling before him, so it takes
  the ghosted least too). The portico's column had measured nothing since #848: the engine's house rule opens the
  hall over him there (its roof, and the column a ghost) whatever the game's columns are told, so shut by the
  props' hole and the columns' share he read the same both ways (58% and 58% on the lent 4080, 72% and 72% here;
  main's 73% with the hole was the stale map). Its shut state holds the houses whole too now (`underHouse`,
  `rust.housesWhole`: none of him shows), and its least is the ghosted one (91% of him with the columns hidden). A
  scenario's shut state must change his reading: where it reads the same both ways, find what really opens. The stands
  settle 240 frames: after a check that left him in the hall its columns were still a ghost of 0.01 at 90, and the
  stair's cheek, whose frame has the portico in it, read 0.47% opened. Find such a thing by drawing the same frames
  again and counting what differs from one to the next: none should.
- `villageHoard.ts`: what the hoard draws as the stash fills was counted off the game's draw ranges, which grew
  while the engine drew every coin at every size (11,792 triangles at 0, 1, 20 and 40 with the game's code as
  main has it; 11,792, 11,792, 29,008 and 68,048 now). It's the frame's own triangles, with the hoard against
  without it. A count is read off the engine's frame, never off what the game asked for.
- `villageLampShadows.ts`: `everyLampCasts` holds the shadows off once and back on once, each toggle settled (the
  light cache baked, at once with `setLightCacheSync`, and no lamp's maps waiting), and reads each lamp's ground light
  kept from both, pixel by pixel. Toggled for each side of each lamp and read a frame after, every toggle baked the
  cache again, a bake done cleared every lamp's maps, drawn again a lamp a frame, and lamps 2 to 9 read 0.0% (on main
  from the paced bake, 6d77b1fa1, to #1637).
- `villageMinimap.ts`: the houses read upright are those the minimap marks (`MARKED`: each walked into from the
  village), not every room: a room within another's (the living room, behind the house of records) has no mark of
  its own, and looked for at its own cottage it read "home (no gold at 104.7, 138.7)" on main from the day the
  house was one (#1076), `minimapOut` failing for every change since. A list a check reads beside the game's is
  filtered as the game filters it. Its canary went unseen from #973 on: it set the tracker over the minimap by an
  inline style on the page's `#training`, which the engine draws; it's planted where it's drawn (`plantLayout`),
  and a canary run names each of its three plants that went unseen, as "0 of 1 caught" said nothing of which.
  It reads the minimap at the whole village (`setMinimapAcross(Infinity)`, where the commit has the zoom), the
  arrow and the marks where that map puts them: the minimap opens at 24 m across now, and read there it found no
  arrow on the square or in the yard and no house upright.
- `villageOrderSteady.ts`, `blendedOverlap.ts`: a frame's `pixels` are floats of white, 0 to 1 (`readCanvas`): compared as levels of 255 no pixel ever differed, and a pair that shared a third of the frame read none, so the check proves its pixel test first (the room's plinths through a ghost) or throws. The frames compared are drawn at one moment of the game, with the eye's adaptation and the sun's shadows held: a game frame between them moved the torches' flicker, and a record hidden took its shadow and the eye's light with it, and a third of the frame changed either way. Pairs are judged by their pixels, not their boxes on the screen: by boxes, main read 134 pairs, the portico's columns behind the front wall and two windows across the room among them, none of which shared a pixel. Its stands are the hall's: the square, the cottages and the rooms read nothing in a sweep of 136 places, 9 minutes a side. A hall column, under the layers in every view now, is sorted before the rest of the thinned (`Sorted.under`), and its whole parts share no pixel: the pixel test looks beside a column first, where it's a ghost, and needs `LEAST_SHARED` (94 there; the aisle's 1981 were a plinth over a whole shaft).
- `villagePathsFenced.ts`: `pathsInside` holds every road and footpath to meet the palisade only in a gap, read from
  the plan, and the minimap's palisade (`fenceRuns` in `ui/villageMinimap.ts`) to draw no logs over one. From the
  owner, of the Thornwood's road under the logs on the minimap zoomed in: "shouldn't be blocking the path, right?".
  The world's gaps were open; the minimap traced the palisade as one closed ring, which the whole village's map
  drew too small to see. Its canary moves a gap 12 m along the line and draws the ring closed.
- `villageSeenPast.ts`: a portico column's ghost is read with the hall's roof and beam out of its three frames (`OVER_THE_COLUMNS`) and the sun's shadows held off (`rust.shadows = 0`, as in `blendedOverlap.ts`): hiding the column in `none` also lifted its shadow off the wall behind it, making the smooth ghost over the shadowed wall read `0.23` against the unshadowed wall's `0.27` (`10%`) instead of its true `31%` ghost share. `capitalOverItsShaft` checks the pattern cover path (`rust.houseSmooth = 0`, Very low's `barePattern` where capitals write depth to occlude their shafts; under smooth `underLayers` blending the shaft's ghost intentionally shows through the capital's middle, `rustColumnOver.ts`), with live canaries (`houseLeft`/`columnLeft` 0 and `capital.depthWrite = false` with `houseRule = 0`). `columnParts` reads the material’s `columnShaft` flag. Counting vertices lost the portico as soon as it acquired flutes. The room and portico still have to be found separately.
- `villageSunStep.ts`, `villageLampHandOver.ts`, `villageHeroShadow.ts`: a frame's draws are the engine's counts
  (`FrameStats.lampFaces`, `moverFaces`, `shadowDraws`, `shadowTriangles`); a map drawn whole is told from the movers
  over a copy by its triangles, the draws alike as the idling hero is among the movers. The moon's map at midnight was
  drawn whole every frame, a lamp's face planned in the engine's frame plan (Bulwark plans it aside now:
  `commands/village.md`). Between two lamps his moon shadow read 0% at every
  pair, as the by-lamp reading's hold of the shadow's turns (`engineShadowTurns`) was missing there: a frame between
  turns read the map from before he stopped casting. One lamp's shadow of him reads 3 to 14% between four pairs on
  main and here, under the 15% the check asks. The sun's step reads its frames beside the step only once the
  sun's map has gone 4 frames undrawn whole (`untilMapKept`, 150 at most): a caster joins the kept map after 30
  frames standing (Bulwark's `STILL_AFTER`), so what comes a piece a frame after he's stood draws it whole as each
  piece's 30th frame comes, and after the sweep's switches of level the lent 4080's suite read it whole on 3 of 4.
- `villageSweep.ts`, `villageBudgets.ts`: the culled frame is read first and the whole one right after it in the same moment, and the second reads fewer materials and programs switched (a cottage's 158 and 76 against 135 and 49), as what the first frame of a moment draws (most likely the shadow maps) isn't drawn again: the budgets are the culled frame's alone. The draws are the game's camera's alone (`countedFrame`) and agree. Square facing 0 reads 235 draws at midnight against 187 at noon at High in every boot read (187 both at Very low); its cause wasn't looked into. The canary's plant (the hall culling all it may) is set again before the moment's second culled frame: letting the culls run again sets the hall's back to the doorway, and the canary's moments never stood still. Every stand was read again on 2026-12-07 on main with the village grown (#1265) and the stash's coins fixed, each budget the largest of three runs (this PC alone, the lent 4080 alone and in the suite): 20 stands had none (the living room's and its cottage's, #1076), the house of records, the library and the shop had grown past theirs (20 budgets raised past their slack), and 119 stood more than 15% over what's read (the tavern's 304 draws read 161 to 166). Very low's draws were read again with the lettering drawn a second time at the screen's pixels (`sharpDrawn`, a draw a lettered face in view): 84 of its 100 stands draw 1 to 21 more, High's none. A budget well over its reading holds nothing: `villageSweep.ts` says each that is ("well under"), which is the line to act on. The shop is stocked for one held day (`SHOP_DAY`): by the browser's, the merchant's room went from 441 to 488 thousand triangles at midnight UTC, over its budget with nothing changed.
- `villageWalkways.ts`: `walkwaysWide` holds every gap a body walks between what's built to `WALKWAY` (3 m): each
  cottage's walls (its eaves left out: he walks under them), a house and its wing as one hull, the terrace, its
  stair, the hall and the yard, two by two, and each against the palisade with `FENCE_ROOM` (2.5 m). From the
  owner, of roofs over each other on the map: "lets fix clumped up houses too", "be able to walk around all those
  houses normally + some extra (not too thin walkways)". Read before the village was grown, 9 gaps failed, the
  Homestead's wing 0.42 m off cottage 1; grown (`data/villageGrown.ts`), 3; with three cottages nudged, none, the
  narrowest 3.24 m. Its canary lays cottage 1 onto cottage 0. Pure geometry from the data: no frame is read.
