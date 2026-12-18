# `src/world/trials`

The Trials' places as built: the Stone Chamber under the ruins (`houses/trials.ts` puts these pieces together) and
the sunken stair down to it in the ruins behind the hall (`places/ruins.ts`). The rules across the game are the
[root AGENTS.md](../../../AGENTS.md); the world's are [`src/world/AGENTS.md`](../AGENTS.md).

The chamber as Kenneth asked for it in his review of #1130: "cave wayyyy too small, and it should be like an island
ish thing, around it are crevices/cliff off into some water wayyyy down, and ceiling should be a lot higher... both
with tall ceilings, not like an egg shell". Part 2's battleground keeps the same rules (an island over a deep drop,
very tall, its edge guarded but the drop plain).

- **Two islands, one builder** (`buildIsland` in houses/trials.ts, `IslandOpts`): the chamber's and the Guardian's
  Deep's (`houses/trialsDeep.ts`, part 2's battleground), the Deep's built under a shape of its own (`shapedAs` in
  `shape.ts`: the shape's values are `let`s and objects every piece reads as it builds, swapped in for the build and
  the chamber's put back after, whatever it throws). What's read at run time after the build (the roof's cut's eye,
  `ceilingEye`) is taken while the shape stands. The Deep's mouth is closed (`MOUTH.open`: `mouthNear` and
  `inMouth` read nothing). The chamber builds no ruins now (the fight left it): its floor is clear round the stone.
- **One shape, read by all** (`shape.ts`): the island's reach round its middle (`islandReach`: lumps, chips and five
  crevices cut into its edge; at its front, where the way up comes down, it runs under the cavern's rock), the
  cavern's foot (`cavernReach`), the drop (`DROP`, 58 m to the water), the roof (`ROOF`, 46 m over the middle), and
  the guard (`bandReach`). Paving and props use `guardReach`, set back from nearby crevices for their footprints.
- **The guard** follows the same 160 edges as the drawn lip, 22 cm in. The wall also allows for the hero's radius.
  Using the paving's minimum over ±0.09 rad for collision left metres of walkable stone inaccessible at notches.
  `lab trials` walks seven ways to the rim (nearest stop 0.66 m) and checks all nine shards at the doorway halfway
  through the idle orbit. Keep that orbit local to the altar as the visitor leaves, separate from the scripted dance.
- `cavern.ts`: use `shaleFaces` on the steep rock. A cylindrical map smeared fissures, and the roof projection
  collapsed to lines on vertical shelves. The roof's radial offset and phase variation must vanish at its centre.
- `cavern.ts`: the cavern's rock (walls to `WALLS_TO`, then the roof, lumps, ridges, ribs and ledges, its front
  never pushed in at the floor, the way up's mouth opened in it), every face its own (flat-shaded: smooth-shaded, the
  walls read as soft folds), in 16 slices round the island, each cut away as the eye stands outside it, and the roof
  cut away from above. **The roof is no dome** (Kenneth's round 3: "have a rocky ceiling, should look realistic"): its
  rock in layers (`LAYER`: each band held near level, then stepping up, its underside overhanging), sharp ridges,
  deep recesses (`RECESS`), and a cleft over the stone (`OPENING`) with a jagged crack of light at its head that
  the shaft comes down from (`lightCrack`, set under the cleft's lowest rock round it: at its middle's height, its
  arms were inside the rock). Hung from it: 46 clusters of stalactites (one long, the rest shorter, a fifth broken
  off), 22 slabs of its layers (coarse, `boulderGeo` at detail 1: finer, they read as smooth pillows stuck on), 7
  crystal clusters; all in the rock's own colours (`hungRock`: in the loose stones' grey they were black blobs
  against it), none over the cleft or the shaft. **The walls** (Kenneth's round 4: "We need some better walls"; they
  were smooth, pale and evenly lit, with plain dark slabs standing before them): the same rock as the roof, finer
  (`WALL_AROUND`, `WALL_ROWS`), with buttresses standing in, fissures running up, strata stepping in layers each
  overhanging the one under, caves and scree spreading from their foot into the water (`WALL`), darker
  (`ROCK_GREY` 0.36 against the roof's 0.5, the front's rock nearest the stone's lights darker still), streaked with
  seeping water, every face shaded by which way it looks (`byFacing`: a ledge's top paler, an overhang's underside
  darker) so the light catches its edges alone; 18 veins of crystal in them and rubble on the scree. **The island's
  sides** craggy (crags, cracks, each band of strata jutting over the one under), narrowing into the dark, never
  jutting far out just under the rim where it would hide the drop, roots hanging from its rim. The columns standing in
  the water are blocks of rock one on another (`stack`), out near the walls, where nearer the island they stood in
  every view; the island's top skin and its cliffs down past the water
  with scree; 84 stalactites (every sixth a crystal), 7 broken stacks standing out of the water (pointed spires read
  as teeth), 16 crystal clusters on the cliffs (clusters on the far walls read as floating shards and went), 7 far
  lamps as emissive boxes (no light: the pool is spent), the water a dark emissive plane with three sets of soft
  glints (soft slivers: hard points read as confetti) and two layers of haze down the drop. Colour is the vertices'
  (strata, recesses), over the cave shale. **Round 16** (Kenneth: "texture transition from ceiling to wall is too sudden"): the walls' `byFacing` lets go over their top 12 m and their grey and strata ease into the roof's over 18 m (`cavernShade`); the towers' crowns and face clusters are laid on the tower as drawn, tilted about its foot (`axis`), sunk into its flutes at the least radius round them and the crown spread no wider than the tower's top: laid on the untilted line they hung in the air beside it ("some crystals are floating").
- `masonry.ts`: laid masonry (round 19, Kenneth's 372: "Fix blocks here"): a wall laid out first as its stones' cells on its face, meeting edge to edge, each stone its cell drawn in by half a joint (`laidStone`, a `dressedBlock` laid between two chains of points) with mortar behind its joints (`mortarSheet`), its layout kept on its holder (`userData.masonry`). The portal and the stair up's walls are laid so; `lab masonry` reads every laid wall as laid (no overlap, no hole wider than a joint) and as drawn (rays every 2 cm: each stone flush or proud as laid, no joint deeper than its mortar, nothing breaking through), its canary a voussoir slid 6 cm and a stone left out. The portal's old voussoirs leaned off their ring, its courses were cut to a guess of the keystone, worn 0.5 to 0.75 its joints read as dark wedges, and the stair walls' blocks overlapped up to 333 cm² and left holes.
- `portal.ts`: the carved jambs and their walk bounds share `PORTAL_FACE` in `shape.ts`. Each rock beside them
  supplies its own hull. A box at z 14.5 cut across the floor beside the plinths at 15.77. Keep the island
  guard open over both pillars or it stops the hero short on the east. `lab trialtunnel --portal` walks to both
  jambs, checks the body against their faces and goes through the centre to the stairs.
  It also checks low views across the arch and the hero against the drawn rim stones. Checking only the
  drop missed 44 cm of overlap with loose rock. Keep the low camera inside the entrance cliff and leave
  the slice behind the rocks visible from inside it. Cutting the whole slice at its nearest point exposed
  the underside of the tunnel.
- `portal.ts`: the tunnel's mouth framed in dressed stone (round 15, Kenneth's 328: "fix the arch/canopy round the
  tunnel mouth"; it was the cavern's flared rock): plinths, jambs of quoins long and short in turn, imposts, an arch of
  13 voussoirs and a deeper keystone standing proud, coursed spandrels cut to the ring's back up to a cornice of long
  blocks, one broken and its piece fallen at the foot, a rune carved in each quoin of the jambs and each stone of the
  ring, and the cliff's boulders heaped either side so it reads built into the rock. **Round 17** (Kenneth: "Fix
  simbols, look unfinished (around tunnel entry)"): the glyphs were random bars of light 1.2 cm off the face, on a
  grid that crossed the joints; now ten runes drawn as a carver cuts them (`runes.ts`, `RUNE_SHAPES`: a stem with
  branches, a diamond, a fork, an eye...), one centred on each stone, each stroke a V whose two walls are shaded as a
  groove's (their normals tilted into the cut, the upper wall darker), merged into the stones' mesh, with a thread of
  the chamber's cold light along its floor (the glow's mesh, additive at 0.3: brighter, the jambs read as a sign).
  Clip each stroke against the rectangles of the earlier strokes, separately for groove and thread. A second
  coplanar groove flickers as the camera turns. Check the arch from below with `lab masonry` as well. The tunnel
  vault starts behind the arch face and the cavern cutout clears the crown.
  `lab trials` pictures the face whole and a jamb close up. Slabs floated over the heaps once and were taken out.
  A quoin's rune is 0.22 m (round 17, `lab runes`): at 0.3 its strokes' ends reached the quoin's worn edges and
  stood up to 22 mm off the stone there. Merged into one mesh, in the chamber's
  stone.
- `stair.ts`: the way down from the village since round 14 (Kenneth: "move entry, redo it, make entry wiser"): a stair 3.6 m wide sunk into the ground, 13 steps of split coping down to a flagged landing and an arched door into the hill (voussoirs, a keystone, jambs carved with glyphs, a dark passage beyond), coursed side walls under a ragged parapet, two gate pillars at its head (the west whole with a capital and an arch's springing, the east broken, its stones fallen on the court), each with glyphs up its face and a lantern on the stair's side. Fallen stone chokes its landing while the way is shut (`rubble`); the glyphs and the light up from the door (`breath`) wake as it opens and by night (their opacities, set by `places/ruins.ts`). Built in its own frame (x across, -z down), placed at `CRACK` turned by its facing. **Round 16:** its blocks are `wornBox`es (`worn.ts`), the glyphs up the pillars runes drawn on a canvas atlas (`RUNES`: stems, branches, bowls, dots; the boxes read as unfinished letters) in one merged mesh, and a dark box (`hill`, back faces) closes the ground behind the back wall, where white slivers of the sky showed between the voussoirs. **Round 17** (Kenneth: "Some simbols are floating thought the crack, attention to detail please. Need better effect for entry"): the runes ran in one strip up each pillar and jamb across the blocks' joints, guide lines and all; now one rune a stone (`runeOn`, `RUNE_ON`), centred on a dressed panel the block keeps flat under it (`wornBox`'s `panel`) and turned and placed with the block, the guide lines gone; the door's jambs are four stones a side, each with its rune, and the keystone has one. The arch's voussoirs are wedges (`wornBox`'s `lay`), their joints tight and backed with mortar: as boxes, the open wedge between two showed the dark through. The flat veil in the door went: five veils of mist (`mistVeil`, the `breath` material, no pipeline of its own) at falling depths into the passage, thickest low, wisps by noise and soft at every edge, swaying on 9 to 13 s periods (`driftMist`, still under reduced motion), and a soft cold glow rimming the opening's inner stones, fading to nothing at the face (`rimGlow`). Dark boxes now close the ground beside each side wall, before the stair's head and under the whole of it, as the `hill` does behind: the sky showed white through the side walls' chipped joints and down past the top step's ends. `lab runes` reads every rune against its stone.
- `stair.ts`: round 26 (Kenneth: "nothing floats unintentionally"; `lab trialrocks` reads every solid piece of the ruins, `RUINS_LAID`): the west pillar's springing is two stones set down on its capital and each other (`settleOnto`: laid on the arch's curve, the first stood 12 cm over the capital and the third out past the second over nothing; its seed is still drawn), the door's leaves stand on a sill of their own (`SILL_SEED`, so no block before it wears otherwise: they stood over the gap between the landing and the passage), and the dark fills under the ground (`beyond`, `hill`, the side earth, `head`, `under`) are `noSettle`, backdrops no stone rests on.
- `stairDoor.ts`: the sunken stair's door wall laid as masonry (round 25, Kenneth: "spots around the arch where the portal is, on left and right, where some rocks are missing"): the back wall's old coursed blocks stopped short of the arch's curve and the jambs, and the dark showed through beside the ring. Now it's a `LaidWall` (`masonry.ts`) of 15 stones from the landing to the ground, each course's stones cut along the reach of the jambs, the ring and the keystone (`reachAt`) half a joint off, mortar behind, running to the side walls' backs (`ends`), no cut within `STONE.least` of the side walls' face (a sliver stone there read 100% sunk). `coursed()` in `stair.ts` skips its old blocks over the landing (`laid`) but still draws their random numbers, so nothing built after moves. `lab masonry` reads it in the village (0 holes, 0 broken through, worst sunk 9%) and pictures it from up the stair and at three quarters; its canary leaves a stone out.
- `stairRubble.ts`: the landing's fallen stone floated out of the stair as the ruins wake (round 26, Kenneth's picture of the door with red arrows: "left, up-right and right, out of the whole door area"; round 25 hung it by the side walls with a bob, by the door, and he read it as floating for nothing): each piece rises over the walls' top (`ASIDE.wallTop` and `clear`), drifts out at that height and comes down onto its rest, in one of three plots dealt in turn (`PLOTS`: left past the west wall, right past the east, behind the door on its right over the hill's boulders, all past the stair's hole), a spot clear of those laid before (`spotIn`), a ripple out from the door (`starts`), the whole in `WHEN.rubble`. Where it rests is set down on what's there once the ruins are whole (`settleAside`, from `places/ruins.ts`: the ground, a boulder, a piece laid before it; the gate's lost stones left out, as they fly home), and the lying rubble is set down onto the landing first (laid by a guess at its size, a piece hung 24 cm over the one under it). It rises before it drifts and drifts before it comes down, so no piece passes through a wall. `lab ruinswake` reads it (`page/rubbleAside.ts`); `ASIDE_CANARY.vanish` hides them as round 24 did.
- `stairWake.ts`: what the ruins' waking moves (round 20): the gate's lost stones (each from where it fell to its home, on an arc, a glow on it while it flies), the door's two leaves drawn into the walls, the seal's rune, the blue portal in the doorway, the storm's three bands over the stair (`STORM_AT`: built at its foot, it turned inside the stair's walls, seen from no shot) and the Sunken Key with its halo, each set by `lookWake` from one `WakeLook` (0 asleep, 1 awake) and handed to the ruins' updater through `RUINS_WAKE`. **Every moving part's matrix is made as it's placed (`placed`)**: the village freezes what it builds (`standStill`), the stair with it, and a part placed by its `position` alone stood where it was built (the key was drawn at the stair's origin, its place read right). Its parts are hidden at boot, so `places/ruins.ts` hands the stair to `AHEAD.prepare` once, or the key's pipeline was first asked for mid-cutscene and it never showed.
- `crack.ts`: the ruins' stones now (`outcropStone`, `weathered`); round 13's split boulder (below) is gone with the crack. Round 13's crack was an outcrop about a head and a half high (`FACE.tall` 2.7 m): one weathered boulder split
  top to bottom (`splitHalf`: both halves from one seed, its points past the zigzag laid onto it, the halves drawn
  apart by the split's width, a finger's at its head and a hand's at its foot, leaning off it a little), boulders
  stacked round it (`STONES` in ruins.ts), in the village's field stones' material (`M.fireStones`) and colours
  (`weathered`: their greys, moss on what faces up and at the foot, dark into the split), 1.6 times paler than the
  campfire's (`PALE`: in the hall's shadow, at their greys, it read as dark blobs, the split unseen). A faint cold
  glow deep in the split once Hollis's quest is begun. Round 2's face was two flat slabs 3.4 m tall with a blue sliver
  (Kenneth: "does not look like a rock formation... make it look more natural, and smaller"); round 1's two boulders
  and a capstone over a black triangle. Broken columns framed it.
- `altar.ts`: the stone's altar (Kenneth's round 5, k12: "the dais"), three tiers of 40 sides with a chamfer,
  chipped rims, a band of glyphs sunk into the middle one, cracks, the rune circle sunk into its top (`SUNK`) and
  rubble round its foot, in granite coloured by its vertices (moss where it faces up). It replaced the broken
  pedestal; `PEDESTAL` in `stone.ts` reads its height and reach.
- `boulders.ts`: every piece of fallen rock (`rockPiece`; round 6, Kenneth: round 5's were "a few big flat facets,
  like crumpled paper", 80 to 180 faces each): one of five kinds (`KINDS`: boulder, slab, wedge, block, river stone,
  each its own proportions and squareness, a superellipsoid), cut flat by a few fracture planes, grooved along tilted
  strata, displaced by noise at three scales (lumps, chips, grain), its base flattened and sunk 14% of its height,
  built in uneven rings (`stoneShell`, 48 to 196 triangles, one fan underfoot). Keep the bearings aligned
  and cut radially so fractures stay flat and cannot fold. Map the grain from the crown by latitude before
  cutting. Box projection changed the grain across individual triangle edges. Normals are creased by kind (softer on river
  stones and boulders). `lab trialrocks` reports the loose pieces, chips, kerb and paving before batching.
  Each is coloured in its vertices
  (blotches, specks, seams, streaks, moss, a dark foot, `dust` on what faces up). The island's spires
  (`rockSpire`) are built in fluted rings (`dripstone`): round 5's (`spire` in cavern.ts,
  a coarse sphere drawn up, flat in the loose grey) read as black pyramids among the new rock; painted pale
  flowstone (`FLOWSTONE`: in the rock's grey, backlit by the altar, they still read dark). They're set down after
  every rock is laid (`spiresClear` in houses/trials.ts): a spire's foot, as built, must stand `SPIRE_GAP` clear of
  every rock's points at its height and of the spires before it, else it tries spots round the compass a step or two
  off (`SPIRE_STEPS`) and is left out where none is clear. Round 7's were laid among the boulders by their middles
  and one stood up through a boulder's back (Kenneth's round 8); `lab trials` tests every spire against the rock as
  built (`TRIALS_ROCK`, dev builds). Fresh-broken rock (`rockPiece`'s `fresh`, `FRESH`): more fracture planes,
  lumps worn less, its fracture faces paler and bare, as new-broken rock is: the rockfall's. The rim (round 7, "few
  stones at the rim"): its lip's stones 0.3 to 0.75 m, and 18 blocks broken off the edge (`RIM_STONES`, a stream of
  their own) lying on it, each kept off as an obstacle, with a piece or two by it; the pieces under 0.45 m and the
  pebbles cast no shadow (`chips`). The island's, the rim's (they were 78 meshes of their own in the
  loose grey) and 14 round the altar merge into one mesh, the tunnel's rockfall into another, in `M.stones`.
  `weatheredBoulder`'s size is a piece's reach from its middle, as the chamber's always were.
- `cavern.ts`, `chamberWake.ts`, `crystals.ts` (PR #1286): a tower runs from +x toward +z. Wind its
  sides outward, keeping the diagonal `gridGround` reads. Its cap meets a chord between adjacent rim vertices,
  not an arc. The towers and their crystals must rise by one shared offset, or their different heights pull the
  crystals off the rock during the song. Only the floor clusters need their own stone bed. Elsewhere
  `crystalSpill` bakes reflected light into the parent mesh at build time. The quartz atlas is shared by both
  rooms. Small shafts keep the first 54 vertices in order for the lab and omit the bevel (18 triangles vs 30).
  `lab trialcrystals` checked 941 rooted shafts, `lab trialrocks` 167 and 458 pieces on the two islands.
- `chamberWake.ts`: the chamber asleep and waking (round 21): one `ChamberLook` (0 asleep to 1 awake: the
  Wardens, the towers, the kerb and flagstones settled, the fall, the seam, the roof's cleft, and the stone's
  `STONE_WAKE` in `stone.ts`) sets every part, kept out of the room's merge by its builder (`markWake`,
  `chamberParts.ts`, `moving`) and found by name on the page (`readyWake`). **Nothing asleep is hidden**: a hidden mesh compiles nothing, and its pipeline was
  first asked for mid-cutscene. The Wardens and the towers are sunk 2 m under the water (opaque), not under the floor
  alone (a Warden 34 m tall still stood across the drop), the fall and the seam faded to none, the cleft scaled to
  a thousandth, the shockwave held at a hundredth. Each part's matrix is made as it's placed (the room freezes
  what it builds). The room steps the waking and draws its look in an updater pushed before the stone's
  (`islandLive.ts`): after it, the stone read the frame before's look and the beam struck a frame late
  (`lab chamberwake`'s sync read 16.7 ms off the hit, 8.3 now). The Deep's stone is awake as built (`WOKEN`).
  Awake, the stone plays tricks (`askTrick`, `TRICK`; its first idle one timed as it first wakes: drawn as it was made,
  in a room built in a worker, it fell on the frame the room came, and `lab chamberwake` read differently each
  run): its shards toward him as he comes near, a spiral when touched, a slow ring every 22 to 36 s, each eased in
  and out over 4.2 s.
- `chamberSight.ts`: the chamber's fog of what he can't see from above, the village's (`core/sight.ts`) with what
  he can't see hidden whole, black (from play: "can we use fog of war from village? except here we cannot show outside
  of it... would ruin the surprise"; from the steps' head he saw the waterfall and most of the cave). Its walls are the
  tunnel's, as lines on the floor, and a ring 6 m past the cavern's foot (its caves and buttresses stand back from
  their foot, and inside it they'd go black from the island), left out by the tunnel and joined to the mouth's sides.
  The room hands them over (`Room.sight`, the chamber alone, not the Deep), and `game/village.ts` tells them while
  he's in it, `SIGHT.uSightHides` 1 (Bulwark's `sight[3].w`: the fog mixed to black, whole). From above alone, and while
  the view glides or the cut eases (`RoomSight.cut`: a part fading, never one settled cut): over his shoulder and
  through the eyes there's none (from play: "fog of war should not apply in 3rd person or 1st, only top down").
  `lab trialtunnel` reads every tenth pixel of the frame from above at the steps' head, four ways round, by a ray
  naming what it meets (`page/trialUnseen.ts`): nothing he can't see glows, the dark past everything too, by a
  pixel's brightest channel from 0.0005 (`--canary glow`: the fog greying it). The engine's light in the air was
  never fogged: the floor crystals' lights glowed blue over the black at the steps' head (0.003, 13 pixels) and in
  the dark round the tunnel as the view rose from it, fading with the chamber's share seen (from play: "some lights
  flicker in the fog of war when changing views"); it is now (`docs/agents/air.md`). Every switch of views at the
  six stands is read too, frame by frame (`page/trialFogGlide.ts`); `--fog` runs the fog's checks alone. A
  spot's light is read round where it falls on screen only where nothing drawn hides it (`page/trialSightline.ts`):
  at the bend, coming down over his shoulder, the east wall's foot fell on the tunnel's rock by the lantern and read
  the rock, 0.023 of white. The switches run only where they're judged: the fog's and the glow's canaries read the
  settled view alone, and ran past 15 minutes with them (2 now).
- `columns.ts`: The Deep's cover, the shrine posts and the colonnade by the Sunken Stair share a fluted profile.
  The foot of each upright is at y = 0. Centre a drum on its length before tipping it on its side. The stone
  shares the local material (`M.dressed` below, `M.fireStones` above). Keep the two random draws for the break
  in `ruins.ts` so a change in carving does not move the cover or fallen drums. `lab trialfight` pictures a
  matched pair of low and high views and checks the beam against a column. `lab trialrocks` checks support
  for the colonnade and fallen pieces in the village.
- `crystals.ts`, `gridGround.ts`: every shaft of a cluster grown out of rock is rooted in it as drawn (round 17, Kenneth: "Some crystals appear to be floating still", a tower's face cluster seen from below, its shafts' open feet before the face and one stabbing in through it). A cluster's shafts stood on a plane square to its way out: on a tower's face, tilted up off it and flat across its curve, the lower and outer feet in the air. Now each shaft starts in its rock's heart (`ROOT.foot`) and is pushed back along itself till every corner of its foot is `ROOT.sunk` inside its ground (`rooted`), and is left out where it can't be, where too little of it would show, or where past coming out it runs into the rock again (a shaft leaning across a tower's curve). The ground is read off the drawn facets (`gridGround`: the triangles between the grid's nodes along the way into the rock, the towers', walls', roof's and cliffs'), never the smooth shape their nodes come from: a wall's facets are metres across and cut far inside its bumps, and 25 cm of sinking buried most small shafts. A line through a tower's axis met its far side under its broken top: a hit counts only among the cells round the point. A tower's top rim stood below the row under it, its skin folded back on itself; its break is eased in over its top rows now (`brokenHeight`), the rim at the same heights. The tower faces' clusters spread no wider than the face (`TOWER_CROWN.faceSpread`) and the cliffs' sit on the cliff as drawn. Some 950 of the 1,600 shafts are left, most of those left out buried before. Rooting costs some 140 ms of the room's build (about 2 s in a dev page, the same before within its noise). Dev builds record each cluster and the rock it grows out of as drawn (`growsOn`, `CRYSTALS_GROWN`) for `lab trials` to check.
- `cutFade.ts`: what the room's cut takes away from above and gives back eases over a moment (`CUT_FADE.rate`, 2.2
  a second), never in a frame (from play: "when I move forward, the area opens like fades in over time... but the
  arch shows/hides instantly... can we make all geometry show/thin like a fade?"). Each cut part (the slices, the
  ceiling, the tunnel's roof and caps) has a twin built with the room after its merge (`fadeTwin`: its meshes again,
  geometry shared, in blended copies of its materials, writing no depth, casting nothing), drawn in its place while
  it's part way (`Fading`): whole, its own meshes; gone, neither. The arch fades through its ghost to
  `ARCH_GHOST`'s share, the cut walls' feet (`FadingGhost`, a material a slice now) in as their slice goes. The
  twins are shown as built and by `showAll` (a warm-up readies their pipelines), and the room's dark round the
  tunnel leaves them to the fades (`ownParts`). `lab trialzoom --cover` reads it frame by frame from over his
  shoulder to above (`page/trialFades.ts`), its canary the cut at once (`holdCutFades`); its other checks and
  `lab trialtunnel` read the cut settled, the fades held at once (`cutAtOnce`): read a few frames after the camera's
  cut, a slice half faded read as 48% of the floor covered. `lab trialzoom --film` films him walked out of the tunnel
  from above, the arch easing out as he leaves it.
- `dressed.ts`: a dressed stone block (`dressedBlock`, round 15), what the old builders cut: a box in rows every
  11 cm, its edges rounded, worn and chipped by noise, painted in its vertices (a paler worn face, dark in its joints,
  `GREY` 0.26: at 0.33 the portal read as plaster), creased and box-mapped. Its `lay` places each point in the world
  after it's worn (an arch's voussoir laid round its ring as a wedge, a course's end cut along the ring's back), so one
  block makes every cut stone.
- `flags.ts`: the island's floor, broken flagstones on a jittered grid (Voronoi slabs, dark gaps, some gone, cracked
  or chipped, tilted a little), each slab's grey and tint its own; the floor read as pale tiles when the slabs were
  even and light. Round 5
  (k11): ragged, bevelled edges, a worn paler middle, dirt, grit in the gaps, and a carved ring of curved slabs in
  two bands round the altar with a groove between (`RING`), the floor's slabs clipped off it.
- `floorUnder.ts`: the island's floor as drawn (its skin and the flagstones, their triangles on a 0.5 m grid), and every loose piece set down onto it as it's laid (`setDown`, round 19, Kenneth: rocks "properly placed, on the floor or fused into the wall"): raised or lowered till no point of its foot stands over the floor, sunk 2 cm where it stood highest, and left out where a fifth of its foot stands over the drop or a crevice or the floor would swallow it; a piece a body is kept off (a boulder, the altar's large ones, the spires) is kept whatever and set down alone. Laid at the floor's flat height, the rim's lip and the island's crevices left 6 pieces in the air and 16 out over the drop in the chamber, 38 and 33 in the Deep, up to 15.8 cm under a foot; now none (`lab trialrocks`, its canary a rock lifted 0.3 m and one pushed past the rim). No random number is drawn, so nothing placed after a piece moves.
- `ruins.ts`: the battle's remains on the island (part 2): six broken fluted columns round the stone at
  `TRIAL_ARENA.columnReach` (jagged tops, each an obstacle a hero hides behind from the Guardian's beam, which
  `propTopAt` stops), a fallen drum by each laid along the ring against its column (an obstacle too: lying out
  across the ring, a drum and a boulder made pockets a Sentinel wedged in), rubble of `weatheredBoulder` (casting
  shadows), old blades and shields; each guardian kneels in a shrine (`shrine`, `SHRINE`; the Guardian's
  `DEEPSTONE_SHRINE` times a Sentinel's, at `TRIAL_ARENA.deepstone`): an octagon of worn coping round its floor, a
  carved ring glowing on its floor, a stele with a pointed head and a ring on its face toward the stone behind it,
  a broken post either side, the shorter's top fallen at its foot. Its dressed stone is `dressedBlock`, merged with
  the rubble; the glyphs one mesh. **Round 17** (`lab runes`): the coping's blocks were turned a quarter off, each
  laid along its radius like a spoke across the floor and its carved ring (`rotateY(b + PI/2)`); they're the
  octagon's sides now. The floor is one slab, not four flags (the ring ran across their joints), and the island's
  flagstones keep off each shrine's floor (`shrineFloors`, `brokenFlags`' `keptOff`, the Deep alone). Built in the Guardian's Deep alone (`IslandOpts.ruins`). The island's rocks keep
  off the fight's floor (`fightFloor`, 20 m in the Deep, every rng draw still drawn). In the chamber the ruins left
  no way 2 m wide between the shrines and the stone, and the Guardian pressed into the altar's boulders; in the Deep the
  columns stand at 11 m and the shrines at 15 to 15.5 (`TRIAL_ARENA`), and both walks read clean.
- `stone.ts`: the Waking Stone floating over its altar (bobbing `BODY.bob` over `BODY.bobFor` s), jagged
  veined granite whose veins' glow and the weave over it breathe at `CHAMBER.pulse` (0.22 a second), two slow rings
  of light with a bead each, nine shards, a rune swirl on the pedestal (`runeCircle` at 512: at 1024 it was 5.3 MB
  with its levels for a ring seen at most 300 px across), and the shaft of light down onto it. The glow's lights stand
  low (by its foot and before it): over it they blew it out white; moved over the altar's top and dimmed,
  the hero stood at it is lit, not glared (round 5, k9). It stirs as he comes within `STIR.near` (6.5 m: its
  swell, twist, rings and shards quicken, it lifts a little, `stoneSounds.stir`) and settles past `STIR.far`;
  touched (`wakeStone`, from the quest's use) it twists and rises for `WAKE.for` s with `stoneSounds.wake`.
  It opens into a black hole as the hero is drawn in and thrown out (`openMaw`, `MAW`: a black sphere swallowing
  it, a disc of arcs spun round it and a rim of light turned to the eye, its veins let go; Kenneth's round 16): all
  built tiny inside the stone, so their pipelines are the room's from the start. The disc in `stoneVortex.ts` banks once at opening, independent of how long the stone was idle.
  Its streams and sparks turn in 3D at different rates behind and in front of the dark core. Only the halo
  follows the eye. `lab trialshots --film` records the entry through to black at 30 fps. The Guardian's Deep builds the altar alone (`layStone`'s `afloat` false, `IslandOpts.stone`):
  "for the battleground where the fight happens, there should not be a rock there".
- `stone.ts`, round 24 (Kenneth: "When you interact with the stones, they spin way too much... a lot less please"): a shard's spin past its orbit's, in a trick (`SHARD_SPIN.trick`), circling him as he rises (`roundHim`) and in the dance (`DANCE.spin`), is added a frame at a time and kept (`turned`), at a quarter of round 23's rates, the dance's about its upright alone with a slight tilt; the stone's twist as it's touched 0.2 of a half turn (0.75). The tricks' and the circling's were the game's clock times their weight: a trick coming in a minute into a game spun them at some 130 rad a second, faster the longer it ran. A shard rising off its heap is turned the short way from how it lay to its orbit's turn as it began to rise, its orbit's turn since laid on top (`roseFrom`): its three angles eased one by one, an orbit's angle of tens of radians spun it round many times in its 1.7 s rise (39 rad a second), and eased the short way to the orbit's moving turn, the way flipped sides as the two came half a turn apart (0.8 rad in a frame). `lab chamberwake` reads every trick and the dance (`page/shardSpin.ts`).
- `stone.ts`, round 25 (Kenneth: "When you get in and out of the magical rock, the rocks around it start spinning wayy too quickly"): one cap on how fast the stone's parts go round, `STONE_TURN` (`core/tuning.ts`'s `stoneTurn`: a turn in 3 s at most, 2.09 rad a second, its speed eased by 5 rad a second each second). A shard is drawn round the shards' middle no faster than it (`capRounds`, `roundAtMost`): its reach and height as its moves put them, its angle following where it's sent, exactly while that goes within the cap, else behind it at the cap's pace (m a second at its reach), eased up and down, the short way, till it has caught up. Way over the cap were the circling round him as he rises (lerped from its orbit to the circle round him, 6.6 rad a second), the spiral on come-out and the black hole's whirl (7, now three quarters of the cap, eased); the dance's gyro and vortex were 2.6 and 3.25 (now 1.9), and its flight home swept them round at 3 to 4 rad a second, its angle the clock times a falling speed (now that speed summed). Inside 1 m of the middle the cap lets go as the reach falls (`ROUND_NEAR`): a shard flying past the middle swings its angle half a turn in centimetres, and held there it curved round the middle and fell behind its flight; let go at once, it caught up in a kick (`lab chamberwake`'s shards coming home, 77% then 36% of a step). A frame with no time moves none (the dance holds its clock: read as new, every shard snapped, 26 rad a second), and a leap of the way it's sent (a seek, a skip: over 1.5 m round in a frame) is followed at once. `STONE_TURN_OLD` turns it all as before, the canary of `lab trialshots --turns --canary` and `lab chamberwake --canary turns`; the sounds' marks are untouched, as no scene was retimed.
- `shale.ts` (in `core/`): the cave shares one procedural tile across both rooms. Test the repeat with
  `lab maps --maps shale --pictures`. Use the colour on raw rock and just its relief under limestone
  on the dressed blocks and flags. Full cracks there obscured the runes. The tunnel follows distance
  around the arch before displacement. Mixing height and lateral position folded the grain at the roof.
  Each tower carries one wrap, and the drop uses cylindrical coordinates even in the row at the lip.
- `tunnel.ts`: where he arrives (round 5, k1 to k3): a twisting tunnel from the way he came down. Its end behind
  him was a rockfall (rounds 6 to 8: 64 fresh-broken slabs, wedges and blocks heaped across the passage) and in
  round 15 a shaft up through the roof over it, roots and a sky at its head, daylight down it; from the manager's
  round 15 ("tunnel end as a stone staircase fading into glowing mist") both went, as they read as a cave-in rather
  than the way from the ruins. Now the old stair goes up there (`upStair`, `UP`): 11 steps of the builders' dressed
  stone (`dressedBlock`), two blocks across each at a wandering joint, solid down into the floor, low walls of
  blocks either side rising with it under a coping stone, as the sunken stair outside; the roof rises over it
  (`roofBase` by x too) and the passage runs on 1.2 m past its head to a ragged end (`crackEnd`, reaching the risen
  roof). It goes up into mist (`mist`, `MIST`): 7 veils across the passage, each thicker up the stair, the last a
  wall of glow, each thickest low over the steps and fading to the walls and roof, additive in its vertices' colours,
  in the roof's node so from above they're cut away with it; its first veil 2.1 m up the stair from its foot (at 1.1
  the arrival's camera stood behind it and the lower screen washed pale). The steps paler and colder the higher up
  they stand (`misted`: the mist's glow in their colours, no light of its own; the room's 10 are spent). **Round 17** (Kenneth: "Allow to go up stairs a bit more, also stair have too big gaps, and need a bit more detail"): a
  body climbs 4 of its steps (`UP_STAIR.climbed` in `shape.ts`: the walk a slope through its treads' middles,
  `upWalk`; its walls bounds of their own; the mist's box a body's radius past the last, `BODY_SHORT`), and Climb out
  stands up the stair (`CLIMB.at`), in reach from its foot to its top. Two things stopped him 3 steps up, x -7.6,
  before the mist's box: the guard round the island's edge was opened over the tunnel only to -0.345 rad (`OPEN`, now
  -0.39), and the camera's roof bounds stood at one height (now a piece a tread, rising). Its joints were 2 cm with
  up to 6 cm of worn edge either side, read as gaps a hand wide: now 6 mm and edges worn 0.42, two or three stones
  a step, some cracked through into two halves a hair apart, their tops worn hollow where feet went and their noses
  chipped (`stepStones`, `treadStone`); the walls' joints 6 mm too. `lab trials` climbs it with W held: 4.5 steps,
  feet within 0.07 m, Climb out never out of reach. **The walls** (round 15, 330): strata
  lips and dark seams (`STRATA`), the inside of the bend kept short of its axis and the outside recessed
  except at the lantern bracket (`LAMP`), scree at their foot (`wallFoot`), their sheets an indexed grid creased at
  `WALL_CREASE` (flat-shaded, the finer walls read as a checker of light and dark triangles). **Seen from above**
  (331: "Should not be able to zoom out of tunnel and see all around it"): in the tunnel (`inTunnel`) the room holds
  the top view's zoom close (`TUNNEL_ZOOM` in `islandLive.ts`, `holdZoom`), giving the chamber's own back past
  its mouth. Each holds only how far out it goes: in, the wheel and a pinch reach the game's closest (`CAMERA.minZoom`),
  the chamber and the Deep starting where they were held from (`House.zoom.start`, 0.75 and 0.95). Held from there,
  he came in at the closest and the wheel did nothing toward him (from play: "cannot zoom in the camera in top
  down"); `lab trialzoom` wheels in from the start in every place, its canary the old hold. The chamber zooms out
  to 0.85 at most (1.3 before: the eye rose over the walls' top, 31 m, and the frame showed the void round the cavern,
  the walls' outsides and crystals beyond them, "when zoomed out too far, seeing junk"); `lab trialzoom` reads its
  frames and the Deep's from above at their outermost, 10 stands each turned four ways (the top view turns by a
  middle drag), and fails one over 0.5% outside. From there it runs round a bend lit by a lantern on its bracket, down stairs (`STEP_GREY`, worn in their
  middles) into the chamber. Its floor is walked as a ramp through the treads' middles (`tunnelWalk` in
  `shape.ts`, the room's relief): read as steps, his feet stood 0.25 m off them, the body's height trailing the
  ground by its damping (0.21 m still, `lab trials`' limit 0.25). Its arches pushed a ring's points out by a way
  divided by its length, near zero at the west leg's foot: a point at 1e19 m made giant slabs across the chamber
  out of the merged cliffs; the way is now 1 where its length is 0, and `lab trials` fails any point past 120 m. **Round 16:** the steps down are two or three dressed blocks across each (a smooth sheet with grooves read as no stair); the stair up's walls are coursed blocks, joint over joint, their tops cut to the slope under three long coping stones (a block and a coping a step read as stacked plates); the strata's lips ease into the rock (slits read as loose geometry); the bend's inner corner is a post of its radius (`TUNNEL_BOUNDS.inner`), so he walks right up to the wall round it ("unable to cut corner"). **All round it is dark** while he's in it and the eye stands outside its passage (`eyeInTunnel`, the arch as drawn, its mouth's flare and the stair's mist: the room's `cutAway` hides every part of the room but the tunnel and its lights, `darkAround`, taken as the room's children stand as the dark falls, since its still parts are merged in after it's built): the room's black background all round, and the walls, facing in, hide nothing of him from outside. Out of the mouth at a man's height the eye is in the chamber, which shows. Round 16's rock over it (`cap`, 9 m out from its walls) and a black shroud 48 m round it stood over him from above as a striped dark shell and cut across him, and the cap's flat top read as an odd plane behind the arch; the camera kept inside after it ("dont let the cam go out of the tunnel") gave way to this, Kenneth's first choice: "just darkness around it, no matter where you look outside the tunnel". `lab trialtunnel` reads 384 eyes along it (6 stands, 16 turns, every view at its longest zoom and its lowest and highest pitch): at the 178 outside the passage, nothing but the tunnel lit (0.00% of the frame; round 16: up to 70%) and him shown; its canary shows the room again (164 lit). **What each place sees** (round 18, Kenneth's 361 to 365: "You should be able to see things if you are standing in front of them... Figure a system to make it all work, seamlessly"; and "remove some myserious lights in the darkness"), one rule, `TUNNEL_SPACES` in `houses/trials.ts`: over the shoulder and through the eyes the camera is kept in the passage by the room's camera wall (`Room.camera`: the tunnel's bounds, passed by a cast once he's out of it), so the rock hides what it hides and the chamber is seen through the mouth alone, with no dark in front of him; from above (the roof cut, `tunnel.top`) every place but the tunnel is dark, and what his place opens onto shows: the chamber from the straight leg (`chamberSeenFrom`, by x: eased in round the bend, all of it from the steps' head on, where it was opened down the steps and stood black from above at their head and the landing, "3rd person can see it fine"), eased in at 1.6 a second under a veil of the room's black (`chamberVeil`: a lid and a front at the mouth, shown only as it comes or goes, never with the eye over the chamber), the cavern's slices over the tunnel left out (`OVER_TUNNEL`) and the portal standing whole only to an eye up the tunnel behind it (`PORTAL_BEHIND`: beside the mouth its jambs hid him), its ghost to an eye before it (left out, from play: "why the arch disappears when looking from another direction?"), and gone from above only while he stands under its stones, within `UNDER_ARCH` of them (its stones' ghosts lie three deep over him there, and hid him). The walls' cut tops are capped from above (`caps` in `tunnel.ts`: level rock from each wall's top, its own for 3.4 m and then the room's black out to 30 m over all that stands lower round it, each cap stopped short of another stretch's passage and at the portal's face, `capReach`: the west leg's north caps reached over the chamber's floor beside the arch, a black slab once the chamber showed from the steps' head), so no wall reads as a sheet; 11k triangles and the lying mist over the stair up, one draw each, shown only from above. The chamber's lights go with its share seen (all but the tunnel's lantern, `tunnel lantern light`): their glow in the air was the blobs of light in the dark. `lab trialtunnel` holds it all: from above, the chamber seen at the two stands that open onto it (7% of the frame at the least) and none at the four that don't, the caps shown, the chamber's lights out where it's unseen, him shown from every eye (counted from a change of 0.003: lit by the lantern alone his robe changed fewer pixels by 0.01); a canary each (`--canary room|chamber|caps|lights`), each caught.
  Round 19, the masonry checked over the rest of the tunnel (`lab masonry`): each step of both stairs is a laid wall of its own, read from above (`tunnel steps down, step k`, `tunnel stair up, step k`). Read so, their joints were grooves 5 to 28 cm deep and some 3 cm wide where the stones were laid 6 to 8 mm apart: the dressed stone rounds its edges by 4.5 cm with a row of points every 11 cm, so its top edge was cut back as a slope from its top's last row down to its side's first, deeper the taller the stone (dressed whole down to the rock, a tall step had a row every 20 cm). Each tread is now rounded 1.2 cm (`TREAD_ROUND`), dressed 45 cm deep on a plain footing (`TREAD_HEAD`, `footing`), worn 0.2 up and 0.25 down (the stair up's were worn 0.42, the steps down laid 2 cm apart and worn 0.95), with mortar 3 cm under every joint and crack (`mortarStrip`): open past its mortar 4 to 184 cm² a step, to 8 at the most.
- `walls.ts`: what makes each of the cavern's walls its own (round 18, Kenneth's 367: "the walls around the cave look quite boring, we can do better"): two Wardens carved either side of the far wall (`WARDENS`, a = PI ± 0.36, between the towers), hooded, hands crossed on a sword's pommel (the second's blade broken), each in a niche cut into the walls' rock with a round head and a shelf standing out under his plinth (`carved`, read by `cavernAt`); a dark hollow under the hood and two cold points of light for eyes (without the hollow the hood read as a helmet). Their stone is `M.stones` cloned with a faint glow (`GLOW`) and painted paler where it faces the island and darker turned away (`SPILL`): glowing even, a Guardian read as a flat pale cut-out. A thin fall down a chute cut in the back west wall (`FALL`, a = -2.13): three additive ribbons of a tiling streak picture scrolled down by an updater (a texture's offset is read as its material is sent, so each layer's `needsUpdate` is set; the picture `RepeatWrapping`), the rock round it darker and bluer (`wetAt`, in `cavernShade`). Two columns of flowstone from the water into the roof before the east wall (`COLUMNS`), the rock's material cloned with a glow. A seam of glowing crystal up the west wall (`SEAM`) on a ridge of harder rock left standing proud along it (`carved`): laid on the wall's face as drawn, its caves and fissures buried most of it; `cavern.ts` grows 7 clusters along it on a stream of their own. The walls' strata are told apart by colour too (`BANDS` in `cavernShade`: some warm, some cold, a pale seam at a band's foot). Each is built into the slice it stands in, so it's cut away with it, and sized by `cavernReach` for the Deep. No light: the eyes, the water and the seam glow by themselves. Cost (`lab trialscost --ab`): 2 and 7 draws more, 8k and 12k triangles (the way in, the rim); on the phone 8.3 to 8.8 ms and 8.4 to 8.5 a frame.
- `walls.ts`: round 19 (Kenneth: the seam and the fall read as neon, "toned down"): the seam was one flat colour edge to edge, 1.4 times its colour at 0.85, every pixel it covered 0.62 of white over the rock; it's a picture now (`seamPicture`: a thin core wandering down its middle, lit in facets, a soft glow round it fading to nothing at its edges) at 0.75 and 0.8 (`SEAM_LOOK`), 0.146. The fall went from 1.5 at 0.55 to 1.05 at 0.42 (`FALL_LOOK`), 0.175 to 0.091. `lab trialglow` reads both from the rim, each held to a limit of its own, its canary doubling their colour.
- `wardenArms.ts`, `wardenCarving.ts`, `wardenStatue.ts`: the peaked hood, layered mantle, pleated robe and cuffs
  are indexed panels. Give a crease its own row or column and shade it there. The hood lip returns into the dark
  behind the face. The two wrists follow the carving's tilt while the elbows stay under the shoulders. Keep the
  cloak tucked behind them, especially at the bowed Warden's right arm. The limestone is the village coping's
  existing upload, projected across the assembled carving. `walls.ts` keeps the body indexed through the merge
  and the eyes separate for the waking scene. `lab trialstatues --ab=d812c0f91` measured 25,124 and 25,172
  triangles including eyes down to 9,356 and 9,382, the pair's CPU geometry buffers 6,624,672 bytes down to
  728,380. Check the low angle too for hands clear of cuffs, the neck under the jaw and the cloak behind the arms.
- `wardenStatue.ts`: the Wardens carved into the far wall, round 19 (Kenneth: "much more detailed"): a moulded plinth (base, moulding, die, cornice, a corner broken off at its foot) with five runes carved along its die (`carvedRune`, turned to face out); a robe cinched at a belt, its folds of two sizes; a cloak open before him, thick, its edges turned back, its folds deep at its hem and some to its top; a mantle over his shoulders and chest, its hem scalloped where its folds hang lowest (under the cloak's top alone his chest read as a flat slab); a belt with a clasp (a buckle's ring, its tongue, two rivets, the end hanging) on the side his cloak leaves open; bell sleeves with their cloth hanging to a point under each wrist (a hanging ball read as an egg); hands clasped on the sword, the right round the grip with four fingers and a thumb, the left laid over the pommel, its fingers draped over the right's knuckles; a hood with a rolled lip and a point fallen back, a face carved in its shadow (brow, nose, cheekbones, beard) before the dark. Two poses (`WARDEN_POSES`): the second bowed over his broken blade, his head turned, his cloak drawn across his right, his sword tilted. Lit by nothing but the stone's faint spill, the folds' facets read flat, so their hollows are painted darker and their crests paler (`foldShade`, `FOLD_SHADE` 0.5: at 0.3 still flat). 2,484 and 2,540 triangles to 11,660 and 11,708; the rim's frame 440k to 450k. `lab trialstatues` holds each part present and the poses apart, and pictures each whole and close from before him. Statues round 2 (the manager's queue, Kenneth: "smoother hood and face, shoulders, cloak folds... proper hands"): the cloth, the hood, the face, the shoulders, the arms and the hands are welded and shaded smooth (`wornSmooth` in `walls.ts`; shaded a face at a time, the folds and the face read as cut facets), the plinth, the belt, the clasp and the sword still cut flat; the robe turned 64 times round and the cloak 72 by 30 (at 32 and 36 their finer folds, 21 and 23 waves round, fell between the points), the hood 44, the palms rounded pads and each finger knuckled and tipped (`finger`). 13,944 and 13,992 triangles to 24,924 and 24,972.
- `worn.ts`: round 17: a block may keep a flat panel on its front face for a rune (`panel`: no dents or cracks there, its wear eased out round it, its broken corner put at the back) and lay its points where it stands (`lay`: the door's voussoirs as wedges).
- `worn.ts`: a worn block (`wornBox`, round 16, Kenneth: "Blocks/ruins too blocky, more detail, look like perfect bricks, have some dents, cracks"): rounded edges, chipped and worn along them, up to 4 dents, a broken corner 45% of the time, and a long one (0.6 m or more) cracked through 30% of the time, its halves a hair apart and askew. The sunken stair's blocks and every ruin block 0.1 m or taller are made of it (the paving stays flat).
- **The walls cut as the eye looks** (round 5, k5: they vanished when he looked away): a slice is cut by its own
  span of angles and the eye's nearest rock, never by the camera's facing; `lab trials` reads it from 192 eyes.
  Its nearest rock is read up to the eye's height (`innerUpTo`, `SliceCut.byHeight`, a band a metre): the walls
  lean in over the island above 12 m (the front's rock 10 m from the middle at 16 m up, 17 at its foot), and cut by
  its foot alone the front stood over 48% of the frame from above before the stone (from play: "you only fixed
  part"). From over 8 m up a slice is cut too wherever the line from the eye to him crosses its rock (`CUT_HIGH`,
  `SIGHT_POINTS`, the hero handed in by `islandLive.ts`): before the mouth the slices beside the eye's stood over 15
  to 30%, and cut half a slice or a whole one past their own way round instead, the frame from round the island
  showed the void past them (5%). Seen from over the tunnel with its slices cut and him out in the chamber, the
  tunnel shows with its roof cut and the portal's back is left out (`islandLive.ts`, `BESIDE_MOUTH`: "also bug");
  left out whole, the floor ran to a bare edge and the way out read as a cliff ("I see this, I walk down and end up
  here"), and capped as from inside it, its caps' 30 m of black lay over the chamber's floor (8% of the frame).
  `lab trialzoom --cover`, its canary the old cut (`SLICE_CUT_OLD`).
- `wallGhost.ts`: a slice cut away leaves its foot as a ghost (`WALL_GHOST`: its rock from under the floor to 3 m
  up, clipped level, blended at 0.5, writing no depth), so the rock that stops him still shows from above (from play:
  "I should see obstacles too, otherwise why I cannot move there, they should be semi transparent"). It's drawn from
  both sides: a slice is cut as the eye stands outside it, where its faces turn away, and one-sided it drew nothing.
  It's shown as built (a hidden mesh compiles nothing) and hidden by the room's cut till its slice is cut away.
  `lab trialzoom`'s reported views name the ghosts shown and their heights; `--cover` reads through them.
  The portal's arch is drawn as a ghost of itself once the eye stands a metre over its top (`ARCH_GHOST`, 0.55,
  one-sided: `portal.ghost`, its stones' geometry, its runes hidden with them), as the hall of heroes' walls thin
  from above (from play: "why didn't you thin part of the arch similar to hall of heroes? one where player can see
  the ground under it"): its cornice and spandrels hid the chamber's floor past it from the steps' head. At 0.35 the
  arch all but went; over the shoulder the eye is under its top and it stands whole.
- **The towers** (`tower` in `cavern.ts`; rounds 6 to 8: "invisible in every picture", "too dim", "still very
  dark"): 16 sides, a row every 1.85 m, with tilted shelves broken across the flutes (`TOWER_DETAIL`). Each bunch stands `off`
  (3 m) and up to 5 more in from the wall's nearest face between the water and the towers' tops (`wallNearest`):
  placed by the wall's face at the water alone, the strata overhanging above swallowed each tower but a pale sliver
  (round 7, found with the towers drawn red and unlit). Their faces toward the island are painted paler, as if the
  stone's spill lit them, with a cold rim where they turn away (`litFromIsland`), and their material is the rock's
  cloned with a faint glow (`glow`, a hint: at round 6's strength it drowned their paint and they read as flat pale
  sheets once clear of the wall). Crystal clusters grow out of their faces toward the island (`towerCrystals`, a
  stream of their own), and since round 15 (332: "Crystal towers need work") a crown of crystal on each top
  (`TOWER_CROWN`, no rock lump under it: one read as a mushroom's cap) and 3 or 4 large clusters on its face; round
  8's veins of crystal ribbon up the faces (`towerVeins`) read as flat stripes and went. The crystals glow as their
  material does: no light reaches the towers (the pool is spent).
  `trials-towers` pictures two bunches from back on the island, up 10 m (from 2 m past the rim the nearest filled
  the frame like the wall), and `trials-towers-eye` the same from the rim at a man's eyes.
- **Lights: 10 point lights, 2 casting** (the shaft's key from 26 m up, and one over the stone), the rest the stone's
  glow, four crystal clusters on the floor, both rim lanterns (strength 6) and the tunnel lamp
  (5 over 12 m, offset into the passage to avoid washing out its wall). Gradient glass keeps the frames clear; the Deep, with no tunnel, lights the runes at the stone's foot in its
  place. Round 27 (Kenneth: "Why only 1 light? Make sure they all emit light"; and the stone "too bright"): the second
  rim lantern took the foot light's place, whose cyan blotched the altar's tiers, and the stone's glow went from 22 and
  20 to 8 and 6 (`GLOW_LIGHT`); the stair up's mist from 0.95 to 0.32 at its last veil, its steps half as pale
  (`MIST`, `misted`): it read as a white hole. `lab trialglow` reads both spots as the player sees them. The far
  lamps are emissive alone.
- **The kerb** (round 15, 11: "more obvious where you can and where you cant go"): a ring of low dressed blocks
  (`KERB` in houses/trials.ts, `dressedBlock`) 0.4 m in from the cliff lip, gaps at the crevices and a share
  missing, so the line he stops at is drawn on the floor.
- **Costs** (`lab trials`' cost lines, the engine's frame at 1920 by 1080): through his eyes at the way in 56 draws,
  426k triangles; over his shoulder at the rim 69 draws, 555k triangles (round 15: the portal, the shaft, the kerb
  and the towers' crowns, about 95k at each; round 8, 54 and 330k, 69 and 464k: the towers' veins and the
  rockfall's fracture planes, 6k; round 7, 324k and 458k: a row off the large pieces,
  `rowsFor`, the rockfall's buried pieces two rows coarser, the tunnel's stone casting no shadow, the rim's chips and
  pebbles receiving alone: the stones' mesh 101k where round 6's was 115k, the shadow casters 53k where they were 122k;
  round 6: 54 and 353k, 67 and 486k; round 5: 54 and 231k, 67 and 364k; round 4: 77 and 195k, 63 and 312k; round 3:
  77 and 124k, 59 and 244k; round 2's dome: 79 and 106k, 60 and 221k). Nothing compiles going in (0 pipelines made).
  **On the phone** (`lab trialscost --device phone`, the best quarter of 48 frames, the engine's GPU clock): rounds 5,
  6 and 7 all read 9 to 11 ms a frame at both stands (round 5 10.4 and 9.2, round 6 10.4 and 9.7, round 7 10.4 to
  10.9 and 9.6 to 10.0, round 8 10.4 and 9.6, round 15 8.5 and 7.6 on a quiet GPU), the same tree moving 0.5 ms from run to run, and 23 to 27 ms with
  another's work on the GPU (both sides alike; a side kept by the A/B's cache keeps such a reading, so judge a cost by
  runs taken when the GPU is quiet): drawn at the phone's load (its screen at six
  times the pixels) the frame is filled pixels, not triangles, and the chamber is well inside the phone's frame.
