# `src/world/castle`

Highwarden, the Marshal's castle over the village: its ward (`room.ts`, a chunk `houses/castle.ts` fetches), with the keep's
roof, and the keep's inside: its two lower floors round the great hall (`keepRoom.ts`, `houses/castleKeep.ts`), its second
floor (`highRooms.ts`, `houses/castleHigh.ts`) and its cellars (`cellarRooms.ts`, `houses/castleCellars.ts`). Its walls,
courts and ways up are data (`src/data/castlePlan.ts`), and so are its folk and their rounds (`castle.ts`, `castleKeep.ts`) and
what they say (`castleTalk.ts`). The rules across the game are the [root AGENTS.md](../../../AGENTS.md); the world's are [`src/world/AGENTS.md`](../AGENTS.md).

**The lore, kept to by every line:** the Marshal rode out by the north road the autumn before last with nine riders, and
hasn't come back. The watch-fire was lit that night and is kept lit; her seat stands empty, her chamber is kept ready,
nine pegs in the armoury are bare. This spring a slide took the pass road, so the tinker's Wayfarer's Arch on the
village's green is the only way up, **till the road is dug**.

**The arch is temporary** (from the owner: "put a temporary teleport from village to there"). To take it down:
`data/places/castle.ts` says which lines go and where the road's `way` goes instead.

- **It's pictured by `npm run castle`** (`tools/castle/README.md`): one of its four places alone, with its folk, in a minute. **`npm run castle -- check`
  after any change to its walls, its furniture or its cloths**, under a minute a place: every floor walked as a body walks it (what's
  shut that looks open, what's walked through, who can't be come to, both ways up the great stair climbed and come down), faces lying on
  one plane, cloths waving through walls, lights too near. All but the stairs have a canary. It was made after the owner found half of
  every room shut and surfaces flickering, none of which a still shows.
- **Four places, one behind the other**, so only the floor he's on is drawn (the first floor with the ground's, being open to the
  hall). The keep is a house reached `from` the castle, its second floor and its cellars from the keep: the place he left is held
  (`keptHeld`, `game/roomsAhead.ts`), and `House.back` is where in it he comes out. None is built in the rooms' worker
  (`roomBuild.worker.ts` leaves out `castle*`): their folk and fires are the page's.
- **A place is held while its door is** (`heldInto`, `game/roomsAhead.ts`). On the keep's stairs each frame of the hold used to hand
  the whole next floor to the graphics card and let it go again in the same frame: 2.9 GB sent for a place of 45 MB, and the
  card's queue stood still. `lab castlestairs` weighs what each door hands over against what its place weighs.
- **The lab's boot leaves them unbuilt** (`LAB_READIES`, `game/roomsAhead.ts`): with the first two every lab page took 13 to 16 s
  more of some 55. A measure that goes in uses `goInto`, or `builtFirst` before `enterRoom` (`tools/lab/page/roomsEntered.ts`).
- **Built late:** all are `later`, nothing of them in the main bundle or made at boot. Keep `data/` and `talking.ts`
  free of imports from the rest of this folder, as the page loads those.

## Its layout

From the owner: "keep needs to be completely inside the walls, otherwise it makes no sense", "walls player can climb via spiral
stairs, ladders or smth, walls with guards, towers with archers".

- `data/castlePlan.ts` is the one plan: the ring (`RING`, ten stretches), its towers, the terrace, the keep standing free
  inside, the ways up. What's drawn, what stops a body, the heights he walks at and the camera's walls are all read from it.
  A place on a wall is `byWall(nth, along, off)`. A number typed anywhere else goes stale with the first change.
- Heights: the lower ward 0, the upper court and the garden 1.2 (`COURT`), the walls' walk 5.4, an open tower's top 7.8,
  the garden gate's tower 6.6, the keep's roof 16.2 (`KEEP_ROOF`), its two open turrets 1.2 and 1.8 over that. The walls' walk
  and the roof are both the ward's upper floor (`Relief.upper`; which one stands at a spot: `upperAt`, `castleRoof.ts`).
- **The keep has five floors** (from the owner: "we definitely need more than 4 rooms per level, and more than 2 levels"): ten
  cellars and the passage by the cells; on the ground the hall and eight rooms that serve it, the kitchen's together and the armoury's together; on the first
  the riders, the pages, the linen, the chapel, the castellan and the guests round the galleries; on the second, which nobody
  passes through, the Marshal's four behind her guard, the library, the star room, the maids and the watch; and the roof.
- **A turret a purpose** (`data/castleStairs.ts`): the household's stair south-west, cellar to maids; the Marshal's north-east,
  council to chapel to her guard; the watch's north-west, riders to watch room and on to the roof; the south-east holds the
  privies. A stair is a door taken with E held, and he comes out facing away from it (`landingOf`).
- A floor is a plan of rooms, walls and doorways (`FloorPlan`, `data/castlePlans.ts`; `castleRooms.ts`, `castleHigh.ts`,
  `castleCellars.ts`). The walls, what's hung on them, what a frame leaves out, the lamps and the checks read it.
  `npm run castle:test` walks the doorways: no bedroom is a passage, the treasury is behind the guard room, and no room is shut.
- Whatever stops a body reaches down to y = 0 in its own frame: a wall's outline is read at 0.4, 1.0 and 1.7 m.

## How it's made

The bar is the Homestead and its furniture (from the owner: "look at how detailed the homestead is, with its furniture, and
match that level of detail here"). What each rule below was learned from is a picture that failed.

- **No bare boxes.** A board is `board` (its edges eased, `joinery.ts`), a leg or a post is `turned`, a front has a `trim` or a
  `frieze`: a plain box has no edge a light can catch and reads as cardboard. `block` and `board` take their foot's height,
  not their middle's; a board has no turn of its own (`framed` gives one).
- **Shade has no direction in the engine**, so a normal map vanishes there. What must read in the shade is darkened in its
  vertices: the hollows of flutes (`mats.fluted`), pleats (`mats.pleated`), a horse's muscle, a wall's loops.
- **What casts:** the engine takes every still mesh that receives a shadow for a caster (`TUNE.castAll`), whatever
  `castShadow` says. `onlyLargeCast` turns both off on what's too small for the sun's map to show, or the garden's every
  petal was drawn into it.
- **Materials:** gilt and straw glare flat on a floor. White blooms in the sun. `mats.stone` is static on a small block: use
  `rubble`, `trim` or `wall`. `mats.iron` glints by a fire: use `cast`. `mats.wax` is a candle's, a seal's is `red`.
  A light within half a metre of a surface burns it.
- **Faces:** two in one plane facing one way stand 1.6 mm apart at least (`check` finds under 0.8). A flat shape mirrored by
  a scale of −1 faces away and vanishes. A sheet seen from both sides is laid twice, single-sided: `DoubleSide` turns its
  normal and one side goes dark. A lathe's profile runs up the outside, over the lip and down the inside.
- **A pattern painted by vertices isn't sampled at half its period**, or it fades to one colour (Needle's bars did).
- **Instances are culled one by one, and blended each is a draw of its own**: keep their counts low, and lay leaves into a
  plain mesh (`Planting`) where they needn't be apart.
- **One sheet a kind:** the rugs, the tapestries, the papers, the woollens and the signs are each one canvas (`sheet.ts`), so
  all of them are one material and, merged, one draw.
- **What moves is a mesh of its own** under a named node: the studio's `motion` finds it by the name. Everything else is merged
  a material a place (`roomed.ts`), or a cell of the ward (`room.ts`' `mergeCell`).

## Notes by module

- `../../core/carving.ts`, `../../core/castleStone.ts`: the castle's carvings and dressed stone, recipes of `core/pbr.ts` made in
  its workers. Their maps are 1024 by 512, twice as wide as tall, so a material repeats them half as often across
  (`repeat [0.5, 1]`). A carving is a part of the one sheet laid on a board's face (`CARVED`, `eased.ts`), never a map of its own.
- `../../game/roomsAhead.ts`: `cameByStair` keeps the floor he came up to the roof from held too: it isn't the ward's own way back.
- `../doorCones.ts` is shared with the village: a doorway's cone is turned by the opening's own middle. By a point past it, a side
  was turned about when seen from well aside, and the larder went while it was in sight.
- `../villageSky.ts`: the hour's sky, shared with the village; the keep's lancets and the ward's lamps follow `dayness`,
  asked again as the hour changes (`Room.byHour`): read once as the place was built, it stayed the hour he came at.
- `acts.ts`, `folk.ts`: reach the wrists first, then turn a tool in the root's frame with `guide` and seat it in
  the closed hand. A handle nearly parallel to the forearm needs a palm direction (Maud's tongs). Check contact
  through the stroke with `npm run castle -- motion` and `npm run castle -- --keep motion`.
  A guard signalling across his body needs room in front of the breastplate. Limit his reach across and
  up separately from its depth in chest space. A length limit alone let the elbow fold through 160°.
  Alder's shears close on the new shoots above the 42 cm edging. Keep both hands on the same stroke
  through the cut. Independent wrist offsets separated the handles and rolled his hands over when
  checking the hinge. Solve the two tilted grips in body space before closing the fingers once.
  At `ARCH_WORK` he stands 90 cm back from the near post and cuts the climber at two heights.
  Follow the forearms as the handles rise. The bed pose here put his head and hands through the lattice.
- `ahead.ts`: heads start in parallel near the arch or as the map opens. Keep `Company.seating` in the room's own opening
  sequence until all the workers and bodies are done. A 1200 ms deadline used to open the ward with missing
  characters and talk targets on cold visits. The studio and live game now take the same path. A map a place alone
  wears is begun here before the heads: the keep's floor's, asked for as the keep was built, came 4 s behind them. The
  keep's heads wait for the ward's, as the lab's boot readies every room at once. In play start the keep's
  people near its door so their workers stay off the ward's upload path.
  Start at most four portrait workers, spacing their first imports by 100 ms. Scenery, clothes and ground
  are starting too. Refill each slot as soon as a head finishes.
- `arch.ts` (stood by `ward.ts`): the Wayfarer's Arch stands against the south wall, midway between two buttresses east of the
  gate, never before the gate (from the owner: "portal blocking the gate is not logical"); the open gate shows the slide's rocks and the sky, or it's a black hole. Only
  its timber casts, and its glass and plates are plain: it stands on the village's green too, whose frame has a budget (it
  costs the square 7 draws and 2,000 to 4,000 triangles).
- `archLanding.ts`: the flags the arch stands on, square to its wall, with the path run up to their sill. On the bare earth, the
  path run in under its feet, it read as left there by chance (from the owner: "needs polish in portal placement"). A stall by
  the path leaves it 1.5 m.
- `armouryPieces.ts`, `armouryWalls.ts`, `armouryWork.ts`: the armoury's things, its walls and the armourer's work.
  Its harnesses are `suits.ts`.
- `armouryWalls.ts`, `ridersPlaces.ts`: the nine riders' pegs are **bare**. A mark on the board where each
  cloak had hung was tried twice, the second time faint: it read as nine cloaks hanging there, and the story is that they
  took them.
- `arms.ts`, `signs.ts`, `papers.ts`: her arms, the boards' names and every painted sheet are one picture each.
- `arrival.ts`: on six or more logical cores share one floor and scenery batch between the village map,
  the arch and the builder. Drop unclaimed batches after 30 s. Only the builder attaches a scene. The
  map skips speculative work with Save-Data. Never start the castle in the village boot.
- `balustrade.ts`, `sweepLine.ts`, `stairPanels.ts`: a rail is carried along a line, up a flight or round a sweep. A pier at a
  flight's end stands over its rail and is wider than its coping, or the rail pokes out of it.
- `barracks.ts`: the watch's quarters, a lean-to on the south wall. Its roof meets the wall under the walk's string course.
- `bedding.ts`, `wardrobe.ts`, `clothing.ts`: a bed is made, not a box: its ticking, its quilt over both sides, its linen
  turned back. The Marshal's own cloak hangs over a rail by her fire.
- `birds.ts` reads the hero by where he stands (`heroPosition`, `company.ts`), his height with it: a raven on the wall
  minds one on its walk. Its hop, its flight and its way back are `SHY`'s. `lab castlebirds` walks him up to each.
- `birds.ts`, `plumage.ts`: a folded wing and a spread one are two meshes and one is shown at a time. `fist.ts` is where Needle
  sits (`falconHeld`): her feet follow the glove, never the other way.
  Yield between birds. Building the falcon and four ravens together took 70 ms in a cold trace.
  Pose Wren first, then update Needle. The whistle releases her for two circuits, narrow over the east
  lane until she clears the turret. Wren collects her on returning to the mews. If supper starts during
  the descent, finish the approach before turning for the block. Changing the target midair jumped 4.6 m.
- `blooms.ts`, `roses.ts`, `clipped.ts`, `greenery.ts`: a flower is a clump on an instanced mesh, coloured at its vertices. A
  hedge is a mesh with its leaves' picture on it and a fringe of real leaves at its edges. Thin leaves alone read as wire.
  Flowers are in patches of 13 m, each an instanced mesh, so the ward's side of the wall draws none of them. Each kind has
  a shape for afar (`userData.afar`), fewer and wider petals, which the ladder (`roomLadder.ts`) swaps in.
- `castleRoof.ts` (`data/`), `roofWalk.ts`, `keepRoof.ts`: the roof is a walk all round the slates, not a deck: the slates are
  leaned on, never climbed. What stands over the parapet (gable, slates, roofed turrets) is a cut of its own (`risen`,
  `keepOutside.ts`), so the walk under his feet stays while they go. The beacon there is laid and never lit: the watch-fire
  in the court is the one kept for her. Seen from above the slates go, and the loft's boards and ties lie under them
  (`attic`): its wall's bare top read as an unfinished platform. All of it is built in the scenery's worker with the
  keep's outside: nothing there may burn, wave or shine by a light of its own.
- `bread.ts` follows the changing ellipsoid under the baker's hands. Only the keep has this bench.
  Both fists follow the same eased roller. Easing each wrist again in `folk.ts` left them 11 mm behind.
  Store the pin on the front hooks. On top of the bench it intersected both wrists as the baker kneaded,
  and at the far edge he couldn't reach it. Finish putting it away before leaving at half past nine.
- `breadOven.ts`, `kitchenYard.ts`, `forge.ts`, `smithy.ts`, `hearths.ts`: a fire's flames are kept under what's over it
  (`buildFire`'s `clearance`), and its own coals inside its bowl's width. Coals are `coalBed` or `bowlOfCoals`, not
  balls. A flue in the wall's own stone reads as a hole: it's another stone or it's capped. What's smoothed on by hand is one
  skin (`clay`): a shoulder let into the dome as a piece of its own showed a hard edge all round, its picture at another scale.
  Its picture goes down a ring at a time: by each spoke's own length, its cracks met in a V down the steep side.
- `canopy.ts`, `curtains.ts`, `drapery.ts`: hung cloth stands still. What stirs is `banner` in `fittings.ts`, and `check` keeps
  it out of the walls.
- `climbs.ts`: the two turrets' spiral stairs and the two timber flights. A turret he's in is a ghost round him (`cutaway.ts`),
  its rope with it: from the owner, "I'm inside the tower on the staircase", with nothing of him to be seen, then "this seems
  broken", the wall gone and the stair hung in the air. The post at a flight's head is no taller than its rail, or it
  stands across the climber, and a flight's landing is a body's room to turn in: at 1.2 m its end rail held him for 7 s.
  What stops him there is no thicker than it's drawn, and a turret door's stops stand a hand wider than its jambs, or a run held him there.
  `lab castleclimbs` orders him up and down each, clicked, held and over the shoulder: that he comes there, never stands,
  never turns back and forth, and that nothing of the castle goes at a stroke or blinks. `--film` films one.
- `clothes.worker.ts`: one job per distinct outfit and post. The bare rig has the same hierarchy on the
  page and in the worker. Keep the order of named joints when fitting the headwear, since the transferred
  skin indices refer to that order. The page dresses any late or missing body itself. The count in the
  opening marks includes repeated uses of one uniform.
- `comforts.ts`: what fills a plain room: a wall's shelf, the long glass, the bath's canopy. A wall bare for more than two metres reads as
  unfinished (the pages' two were). What's added to a room's middle leaves a body's way past: `check` after each.
- `company.ts` staggers idle samples for fixed wall guards outside 14 m of both hero and camera.
  Guards on the wall use 12 Hz in view and 4 Hz outside the padded view.
  In the yard, keep routes, duties and speaker locations current. Sample distant limbs at
  20 Hz beyond 20 m in view, 8 Hz beyond 10 m outside it. Measure from both hero and camera.
  Hammers and tethers need their attachments updated every frame.
  Carry elapsed time to the next sample. Keep the first pose and any close view immediate.
- `company.ts`: whoever is walking or working in one place; `FOLK_NOW` is where each speaker stands now, so talking to
  one who has walked on goes to them. Heads are made by workers, waited on a body at a time.
- `company.ts`: a post is stood clear of what's furnished after it. `check` looks for anything in one (from the owner: "why is
  this guard stuck in geometry", in a bed's edge).
- `company.ts` uses `setAloft` in the keep, ending on the hero's floor. A temporary `onStorey` leaves the leg
  solver's cached relief unchanged. Four folk downstairs took no steps under the gallery. The page and guard belong under
  `shell.storey`, so they disappear with the bridge. The walls' watch stands on the walk, a floor he comes up to.
- `company.ts` keeps the sentries and Joss quiet at their stops. A glance follows a nearby hero in front,
  in sight and at their height. The road patrol still walks its round. The signal drills run only when
  requested in the studio. Running one every six seconds made the guard seem to talk to nobody.
- `company.ts` takes a stop's optional `via` corners on leaving it. Give the route both ways where needed.
  The expanded records room puts the sorting table across the straight walk back from the east shelf,
  and Bram's old second stop was inside the mending table. Leave tasks and their indices on the stops.
- `company.ts` uses `data/castleHours.ts` for the watches, supper and sleep. Quartering happens offstage.
  The nine riders' beds and the Marshal's stay empty. Keep talks, solids, the stablehand's horse and the
  wall cut in step with attendance. Run both castle studio motion checks through midnight and morning.
  Use `wayTo` for the route and its validity in one search. Keep the live circles of the ward guards marked
  `moves`: changing the attendance baked into the walking grid rebuilt it for over 300 ms at a shift change.
- `councilRoom.ts`, `smallRooms.ts`, `ridersRooms.ts`, `householdRooms.ts`, `chapelRoom.ts`, `castellanChamber.ts`,
  `guestRoom.ts`, `musicians.ts`: a room's furnishing is a function of the room's faces in `KEEP_ROOMS`, below on
  `shell.inner`, above on `shell.above`. What moves over the whole place (the sparks of a fire upstairs) runs only while the
  upper floor is drawn, or it hangs in the air over the hall.
- `curtain.ts`, `raising.ts`, `cutaway.ts`: a stretch of wall, a tower or a turret is a node in a frame of its own, so the one
  between the eye and him thins alone, to a ghost of its nearest face as the village's houses do (`core/cutFade.ts`), never
  away (from the owner: "this roof should be thinned according to our village rules, but it just disappears"). It's held
  thin a moment after it's clear, or it came and went as he turned. The studio holds the fades whole (`holdCutFades`). How much is left
  is each part's own (`Cut.left`): the keep, over half the view, was a veil at a tower's 0.3, and the slates at it were no roof. Where two
  stretches meet each is mitred to the corner's half angle: butted, a wedge of sky stood between them.
- `dress.ts`, `tailoring.ts`, `limbwear.ts`, `headwear.ts`, `looks.ts`: one skinned mesh a material a body. Who wears what is
  data in `looks.ts`. The archers go light (`Look.light`: a quilted jack, leather bracers, a coif), plate is the gates' and the
  walls' (from the owner: "archers on towers are unlikely to wear heavy body armor, logically").
  Both mail and long cloth sleeves have separate upper and lower sections meeting at the rounded elbow. At 480×300 the detail ladder reduced one tapered tube to a sheet from the
  shoulder to the wrist. Check `watch cuff archer` at 480×300, and `--task "Admit the provisioner" doer`
  for the bent arm. The mail closes over the glove and elbow and the plates overlap above it.
- `earthworks.ts`, `groundwork.ts`, `turf.ts`, `gardenGround.ts`: the ground is one sheet tinted by what happens on it, and
  turf ends in blades: sheets narrow and upright, thinning to nothing. Laid flat they read as paint. One sheet every 15 cm
  read from standing as combs set on green earth: by the cook's fire up to ten stand at a spot (`Sward.sheets`), narrower each, 2 elsewhere,
  dealt evenly over it: drawn round one point they stood in clumps, however many. Every third lies low where they close, or
  the earth shows between them from above. The blades are rooted at heights of their own in their picture: all on one line, a
  sheet leaning at the edge ended in a cut bar.
  The earth is green only where they close over it (`tintOf`): green under the thin of it, it read as paint.
- `earthworks.ts`: the earth goes under what's paved over it (`pavedByOne`), or both lie in one plane.
- `eased.ts` winds one sample for both board layouts. Copy its index and normals per board, as the
  joinery mutates and transfers them. `board.test.ts` checks the original grain, patches and winding.
- `eased.ts`, `joinery.ts`: `Laid` (faces laid corner by corner), `sawnOut` (an outline cut from a board), `moulded` runs.
  `fine(mesh)` is for detail that casts nothing.
- `fingertips.ts` brings the pads of thumb and index finger together. The linen pin and the baker's pinch
  use the same point in the hand's frame, mirrored for the right hand.
- `fist.ts` sets the whistle pinch in Wren's head frame. Use the face normal for the palm here. Allow
  room to draw breath between notes. During the glove work the free hand takes the brass ring on the
  end of the leather strap. The other end stays at the cuff even when she turns to a visitor.
- `floorPlace.ts`: a floor that's a place of its own (`castleHigh`, `castleCellars`), built whole from its plan: say what its
  walls, windows, lamps and rooms are, and its shell, lights, culls and cutaway come with it. Such a place has one floor: what
  is asked of the hall's galleries (`Relief.upper`, `aloft`) isn't asked of it.
- `floorWall.ts`: how far a place's walk grid reaches is said, not read off its walls: a wall's own reach is the first thing met from
  the middle. In the garden Alder at x=47.9 m had no route to supper, and in the keep the grid ended 12.4 m out of 16: in
  every room along the outer walls he was sent straight at what he'd asked for, whatever stood between.
- `flour.ts` releases the grains from the actual grip, one instanced draw while falling. Leave the sieve in
  reach of the left hand. The small room's other bench and its mound stay where they were.
- `folk.ts` uses the village's FolkGait with Hollis's CalmLegs and the velocity goal that Odo and
  Bertram give the solver. Fit the hips to the 34 mm soles. Copying Odo's starting height left
  too little leg reach. Keep the baker's standing room in front of the roller when changing this.
- `folk.ts` limits wrist travel before solving the elbow, with a faster reach for a strike. Both arms of
  a sparring recruit already follow the paired strike. Shade the eyes relative to the head after it turns,
  with the elbow out and the back of the hand up. Wren uses the bare hand so the glove stays free.
- `fruitTrees.ts`: the trees he can stand under. Their boughs start over his head.
- `furniture.ts` (and `casework.ts`, `hallPieces.ts`, `kitchenPieces.ts`, `chamberPieces.ts`, `solarPieces.ts`,
  `starPieces.ts`, `roomPieces.ts`), `place.ts`, `dressing.ts`, `upperRooms.ts`: the pieces, how one is stood or hung,
  and what fills the rooms below and above. `stood` keeps a body off what's drawn, `passed` is walked over or past,
  `hungOn` hides with its wall. Rugs' borders are straw, never `gold`: gilt flat on the floor glared under each lamp.
- `galleryService.ts` keeps the jug under the upper floor while the page walks his round. Close the hand
  from above the shelf, lift clear of the newel's cap, then extend the arm. The landing needs the shelf's
  collision on the upper floor only. The server downstairs still carries his own jug and napkin.
  After the jug goes down he scans for a refill and checks both hall tables. Use a head turn for
  looking or listening indoors. Leave shading the eyes to the outdoor watch and falconer. A hand
  held up at the ear until he walked away left a 17 cm jump into the next walk.
- `garden.ts`, `greenery.ts`, `butterflies.ts`: the royal garden east of the ward, through the postern (from the owner: "we need
  a royal garden, butterflies, gardener etc, make it fancy... yard is fine, just expand the area around the castle"). Its
  flowers are an instanced mesh a kind, its leaves laid into plain ones (`Planting`), its hedges one mesh. A place has ten lights and the ward has
  them all, so four of its lamps' lights stand by the garden's lanterns while he's out there (`lightGarden` in `room.ts`), and
  only the east wall is ever cut away for him there. The sun's shadow box takes in both (`Room.sun`). A white flower in the
  sun blooms: the white ones are a grey cream. Its plan (`data/castleGarden.ts`) was a square of square beds first ("can we not
  have rectangular regions? it looks boring"): the edge is a smooth line through `EDGE`'s points, shut by a slab a stretch,
  and a bed's keep-off is `bedPieces`, convex pieces, as an outlined solid has to be.
- `gardenMaps.ts`, `turf.ts`, `surfaceMaps.ts` use readCtx2d because the engine reads their pixels for upload.
  With GPU canvases a 165 ms cold gap followed the first garden uploads even with the counted pipeline precompiled.
- `gardenStone.ts` `fluted` cuts the rotunda's columns and the hall's alike.
- `gate.ts`: the portcullis comes down into a stone sill. Its bars ended in the air over the cobbles before. The garden gate's
  passage is under 3 m wide: a body brakes only for a wall in front of it (`faceAhead`, `../wall.ts`). Braked by a ray to the
  side, he shuffled through at a crawl (from the owner: "weird leg motion"). `lab castlecamera --walks` runs it six ways.
- `glass.ts` and `keepRoom.ts` share an atlas across the stained windows. Keep the day glow at 0.4 so the leading
  survives the bloom. The softer lanterns sit above head height, with reflected light filling the stacks.
  Paint `lancets.ts` with the other surfaces. Keep its 768 by 1536 size and clamped edges. The market
  needs both valley and wine in that same batch or it paints them synchronously during restore.
- `glazing.ts`, `glass.ts`: an emblem is picked by its number on the sheet, one a room.
- `greatDoor.ts`: keep each moving leaf merged under its own hinge. The front wall leaves a recess
  (`FRONT.passage`) behind the arch. Extend the landing floor through it or a walking guard drops
  1.6 m as soon as he passes the wall. The ordinary player entrance still leads to the separate hall.
- `greatStair.ts`: one flight to a landing (the Marshal's seat stands there), a sweep either side of it to the galleries.
  The landing is the lower floor's (`Storey.from` is over it), and the cursor's ray meets it by `Storey.landings`. A sweep's
  line, its steps, its balustrade and what holds a body to it are all read from `onSweep`; the floor's height is
  `stairHeight`'s, which the relief is baked from: change `SWEEP` and all of them follow. Two straight flights by the door
  stood here first (from the owner: "this is very lame stairs", "like a king's place").
- `groom.ts` works back from the horse to the wrist with `fistReach`. Keep the brush's handle and the fist on the
  same axis when seating it after the arm moves. `npm run castle -- grooming` measures both stops against the meshes.
  During cleaning, solve both hands from the pad's face before posing, then seat both props after the elbows bend.
  The palm's outward direction is local -Z. A fixed pad under the wrist used to turn edge-on through the arm.
  Keep both props parented to their wrists. For the walk convert the satchel and cord on the hips into wrist
  space each frame. The working hand stays closed until the handle reaches the satchel. Reserve a second
  each way for the draw and return. Keep the other palm up against the lower lip. While talking, pause
  the work with the horse still facing the hands until he releases it.
- `handwork.ts` uses the horse head's current transform. `poseHand` squares a hand to its forearm, so a wrist turned
  before it is lost. A hand to the brow keeps its wrist by the temple: over the brow, it hid the face from before. Set
  the wrist before solving the arm, then place the fingers on the tangent to the cheek or blaze. The final grip on a carried object belongs to `acts.ts`.
- `handwork.ts` also eases the bend of a signal without removing the palm's roll. Measure both the wrist joint
  and the visible hand together. Measuring just the joint missed a 120 degree bend when calling the east scout.
- `hearths.ts`: a chimney that rises through the floor above leaves with that floor's wall (`breast`'s `over`): on the hall's own
  wall alone, a bare slab stood in the gallery from above.
- `hearths.ts`: a hearth has something behind its fire (`firebrick` in the kitchen's, a cast back in the hall's): black alone
  was a hole in the wall. Its stone goes on behind the iron, or from above, the wall cut away, a black slit ran by the mantel.
- `horse.ts`: a horse looks away while its groom talks. Let go as he turned to the hero, it looked round at the hero too, its
  head across the groom's face a second after the camera had found a clear side. `npm run talk -- stablehand --rounds`.
- `horse.ts`, `horseMuscle.ts`, `houndShape.ts`: an animal is sections along its body with its muscle pushed in or out and shaded
  by as much. Look at one from the side and from before: a section too few shows as a crease at the joint.
- `highRooms.ts`, `highWatch.ts`, `marshalRooms.ts`, `highLibrary.ts`, `starRoom.ts`, `solarRoom.ts`: the second floor. A chair
  at a table is turned on its node, never on it (`chair(node, mats, 0, 0, 0)`), or he can't draw it out. A bed someone sleeps
  in is `kept`, and isn't offered him: the maids', the pages', the castellan's.
- `hills.ts`, `land.ts`: what's seen over the walls and the balustrade, pictured from the garden's edge and the gate.
- `ink.ts` cuts each letter into millimetre strokes on the seven facets of the right page. The same sequence drives the nib and the ink mesh’s draw range. Keep the ink out of the static merge. Lift between strokes, keep completed words through a conversation, and clear the range only once the moving sheet covers them. `papers.ts` reserves two blank lines on the working ledgers alone.
- `innerCut.ts`, `innerWalls.ts`, `keep.ts`, `keepCut.ts`, `keepLamps.ts`, `keepOutside.ts`, `overhead.ts`, `roomSight.ts`,
  `roseGlass.ts`, `rugPainting.ts`: the keep's shell, what goes for the camera, its lamps, its outside: read
  [`docs/agents/highwarden-keep.md`](../../../docs/agents/highwarden-keep.md) before changing one.
- `keepRoom.ts` reports both floors under the opening bar. The upstairs folk attach below an existing
  storey. Upload scenery alongside seating, then list both floors again for the additions.
  `decorWorker.ts` builds detached furnishings for the lower rooms, riders, pages, guests,
  linen storage and galleries. For new rooms separate static placements from live lights,
  animation and games. Replay the same generator in the worker and page with a unique section.
  Match by section, placement order and name. Project fixed collision hulls on the worker in
  floor coordinates and reject mismatched placements. Keep moving seats on the page and register fixed seats
  against the live collision circles. A late worker must never hold the door open.
  Send small batches of whole props. A shared vertex buffer alone still left thousands of
  node records for one message callback to unpack. Start indoor workers after the garden batch.
  Take available batches before hall placement and again before dressing. Check both counts.
  A late hall batch left 40 ms of work on one walking frame. Use shelveAsOneSteps for large
  bookcases. Wrap only static geometry, e.g. the linen table before Nell's moving sheet.
  Transfer interactive assemblies together when they share object references. The chessboard
  uses roomPack to keep its pieces, sliding chairs and obstacles linked. Lab castle checks
  those identities, and --canary exercises the fallback without the board worker.
  `roomsAhead.ts` steps the same build from arrival in the ward and remembers when all uploads
  and pipeline compiles are done. Rechecking the global queue on entry cost 5 s after a ready walk.
  Keep it resident until the player leaves the ward.
  Beyond 30 m from the keep door, pause between speculative slices until the door is selected.
  In 00MG-8H8E and 7P92-WN1M the same first five seconds after arrival averaged about 21 ms
  of CPU per frame. Compare the lab's First walk line as well as gaps and press to first frame.
  Inspect Walk # for each spike. If keep work dominates, split the named generator at prop
  boundaries and check both worker and fallback paths. If tick dominates, inspect player,
  arena and render separately. A faster average alone can hide a missed frame.
  Indoor positions are local. Check village portal proximity only outside. The ward walk could trigger
  a fight build, costing 48 ms in a single tick (`lab castle --entry --key`).
  `lab castle --cold` walks straight to the keep before visiting the ward speakers on the way out.
  It measures the press through the first indoor frame on the browser clock. Use `--entry` for that leg alone.
  One task queue builds ahead during the walk and hold. A second pass on input costs a frame.
  Yield between windows, pieces of furniture and groups of bounds checks. The knight's surface comes
  from wardPrep.worker, the pieces are carved one at a time with the active table restored between them.
- `keepRooms.ts`: a place takes ten lights, two of them casting (`arena.ts`' check), so the candles are lit pieces and one
  light stands for a table's or a ring's. A light within half a metre of a wall or a body burns it white: the hearth's
  stands 1.7 m out, and the cook's over the pot (at his belly it was a glare by night).
- `kettle.ts` works from the soup back to the wrist in both kitchens. Each ladle stays on its own rim between jobs. Ease the palm into its grip before moving the scoop, and unwind the palm as the fingers open. In the yard the bail runs across the middle, so stir on its near side.
  The ward's tripod and ladle are separate. At the old stop 1.30 m from the keep pot the spoon never
  reached the soup. The right hand comes back to the belt when the other reaches for salt.
- `keys.ts`: Nell and Isolde pinch left, Joss right. Rotate about the pinch from hook to return.
  Inspect one item per stop, free arm down. `PalmTurn` eases wrist rolls across tasks.
- `lighter.ts`: a hand is sculpted for a hero's own eyes, 12,500 triangles; the folk's are thinned to about a fifth, once,
  and shared (the ward went from 1,017,000 triangles to 728,000, the keep from 555,000 to 427,000).
- `linen.ts` takes the hands to the turning hem in the linen passage. Leave the near edge hanging over the rim
  so the fingers can reach under it. The underside becomes the top as the cloth folds. Keep it shut after the
  crease until Nell returns, then let her lift it back herself.
- `linenPin.ts` moves the centre pin by its head between the pads of the thumb and index finger. The sewing kit
  must sit close to the near edge. At the back of the table, even a leaning reach fell 79 mm short. A talk
  pauses the job, with the pin still in her hand. Finish the transfer before leaving for supper or bed.
- `mapsRedrawn.ts`, `marble.ts`: the game's maps redrawn once for the castle (its carvings as stone, its boards quieter) and
  one marble shared by all that's cut of it. Never a map a piece.
- `mats.ts`: a light has no walls to stop it, so one in the next room, behind a shelf, glints along whatever is polished on it:
  shelves are `beams` and painted boxes have no roughness map. What's turned on a lathe has its grain run out from the middle:
  a cask's head is boards (`boardedHead`, `stores.ts`), a stool's seat has its picture laid across.
- `mats.ts`: a material that wants a picture of its own is a getter, so the picture is painted as something first wears it.
  A material nothing wears goes, and its picture in `surfaces.ts` with it. Only what a place wears is made for it: maps
  made on the page for a place that never wore them were once the longest step of the ward's opening (1.65 s).
- `orders.ts` keeps Isolde's quill and signet in the ward so both stay on the desk when she leaves.
  Seat the working tool in her right fist after posing. Pause the task when spoken to and keep her
  facing the desk while her eyes and head turn. The wax takes the Marshal's star on the upstroke.
  For the pointer use the same 18 spans as `bent` draws. Move the grip along the length of the
  pointer to keep its brass tip on the ink. Lift the shaft clear before turning it over the chart.
- `pailWater.ts` follows the moving bucket openings beneath the pipes and the liquid plane against the tilted staves. `WATER_STOP` places the wash trough and the carrier together. The bail hangs on the rope while the pail rotates about its pins. Driving the entire handle round sent the pail through the cord. Keep the hands on the sliding grips and the beam on his shoulders.
- `panelling.ts`, `roomWalls.ts`, `hallRoof.ts`: walls and ceilings are a mesh a stretch. What hangs over the panelling
  starts at `INNER`, not at the wall.
- `paving.ts`: a way is laid along a line with `from` and `to`. A line whose end is given twice has no direction there and its
  corners come out NaN.
- `plots.ts`: the ground asked about a blade of grass at a time, some 100,000 times a visit, from plain numbers sorted
  once. Index the circles by cell with 2 m of overlap. For a nearest edge beyond that, check the whole list
  (the weeds use an unbounded distance). `tools/castle/test/plots.test.ts` compares both queries across cell edges.
- `portrait.worker.ts`: make the paint before the mesh and install it in the worker so both use one ray
  grid where their detail matches. Cache the pair together. Read it on the page against the hashed worker
  pathname before starting a worker. A failed worker uses the individual loaders. In the stalls house walk
  add `&openMap=1` to press M and click as soon as the map lies flat. Expect eight portrait hits on return.
  Marks before the click are negative. Without that option the direct click gets no unfolding time.
- `provisions.ts`: what dresses the ward: the traders' stalls (`stalls.ts`) and flower tubs use its solids. The planting
  uses the garden's materials in a separate batch so butterflies stay in the garden.
- `quill.ts` places the index and thumb on opposite sides of the shaft, with the middle finger below.
  Isolde releases the pen once its tip settles in the ink. Perrin carries his with him. Rotate the grip
  with the body on the walk and check the plume as well as the nib on the way to the window.
- `register.ts` fits Perrin's nib and left palm to the curve shared with `openBook`. Measure his pen at
  local Y 0.16. The register opens toward +Z and its reader faces north, so the loose sheet starts at
  angle π. Reverse its bow through vertical and leave the spine fixed while carrying its near edge.
- `rest.ts` registers the chairs and beds with the same seat system as Homestead. A seat keeps the actual obstacle
  references for its approach. Keep the floor in world units and hip height relative to that floor. What's stood by a
  chair or by a bed leaves the spot he steps in from clear (a stool at their heads had shut two of the
  riders' beds). `check` has the game's own planner send him to every seat from its floor's door: a way in is 1.2 m wide,
  so beds stand in pairs, a pew two metres from the next, and a table never before a settle. A chair carved anew
  says its new height. A bed's `side` is the drawn one he sits down on. `lab castleseats` asks for every seat as a click does, from around it, and has him sat: he walked up to
  the gallery's settle and stood, the outer wall's reach pushing him back in every room beyond the hall (`steerClear`).
  The riders' room has the shared chess table and two chairs. Exercise it with `lab chessdemo --reactions --venue castleKeep --cold`.
- `roofing.ts`: a slate's tail is lit half as its roof is. Lit as it faces, down the slope, each course was a dark line by a light
  one, and across the yard the lines closed up into broad bands.
- `roofHatch.ts` (`HATCH`, `data/castleRoof.ts`): the watch's stair at the roof is an opening with a flight going down it. Three
  boards over a black sheet read as no stairs at all. Its flight is gentler than the look down it from above, or its risers hide it.
- `room.ts`, `keepRoom.ts`, `garden.ts`, `yard.ts`: a build is a generator and yields between its pieces, the longest
  under half a second. Keep both upload paths (the walk and the opening) behind the painting promise.
  The ward bakes indexed casters. Clear receiveShadow on their originals too or Bulwark casts them twice.
  Upload the hidden caster runs after trimming, while visible geometry merges. They stay out of that merge.
  Keep proximity-only room preparation off during the walk and opening. Passing the tavern asked for
  Bertram's face and its shaders even though the hero was bound for Highwarden.
  Keep background battle compiles out of the walk and opening (`game/battleShaders.ts`). The two blended
  battle pipelines started 6.83 s after a click and kept a finished ward waiting a further 3.14 s.
  `lab rust --village --room castle --cold` says where an opening's time went, phase by phase.
- `room.ts`: the third-person camera is held by `room.camera`, a wall of its own: the ring, the keep, the roofs and the forge's
  hood are `'beyond'` parts there, which stop the camera and nothing else. Without them it went into the keep's shell and
  looked out through its door. After a change to what's built, run `lab castlecamera` (42 stands, 11 of them on the roof, 168 views).
- `room.ts`, `shellShown.ts`: the grade takes the light through the eyes as it does over the shoulder (`BiomeLook.eyes`), in the lit keep at any hour. Up on the roof
  the bright sky filled the first person's frame and a grey veil lay over it. `lab light --eye` reads both.
- `room.ts`: the air is clearer here than in the hollow (`CLEAR_TO`), or the hills over the walls are one pale shape on the sky.
  Give new detail levels a millisecond in play. Even unsuccessful ribbon reductions take time.
  The first view can already draw the full meshes. Leave optional planting and uploads for subsequent frames.
  Let scenery uploads and seating share the same paint deadline in `game/rooms.ts`. Otherwise a 25 ms
  upload slice can run alongside the seating slice before a paint.
- `roomGroups.ts`: what stands away from a room's walls. Keep a doorway's 1.2 m clear and the folk's stops in
  `data/castleKeep.ts` too: `check` names what shuts either.
- `routine.ts` divides each worker's stop among the actions in `jobs.ts`. Each watch in `watch.ts` belongs to
  one of the eight posts assigned in `company.ts`. Keep the task clock paused during a conversation, and use
  the same local time for the tool, material and hands. The studio records the tasks actually reached
  in each room, including separate copies of each livery.
- `rushMat.ts`: a mat is one plait wound round, its seams dark in its vertices. In squares it read as tiles, in strips as decking.
- `scenery.worker.ts`, `sceneryData.ts`: start three workers alongside the room chunk on six or more logical cores.
  Reset the worker inactivity timer on each batch. The court lane can take over 12 s to return all five.
  Build the stores and bread oven before the mews in both paths. Use coals.ts for logs in workers, as
  hearths.ts imports the live fire. The six bunches of herbs alone once took 26 ms on the page.
  The court starts with the watch fire and well. Leave the flame, smoke and light on the page.
  Walls then garden masonry share one, court, towers, market, mews and woods another, terrain then gates then quarters the third.
  Pack the keep exterior with quarters and restore its root for the swinging door and banners built on the page.
  Glazing UVs are pure geometry. Resolve the leaded glass material on the page so the windows still light at dusk.
  Build the stacked supplies and woodpile with the market, preserving obstacle order.
  Bake indexed shadows and merge static pieces before packing. Keep cutaway ties and ivy anchors, even empty.
  Gates carry the stairs in SPIRALS order. Restore the upper turn separately from its shell, and add newel
  obstacles before yard furniture so both floors can identify them.
  Restore caster-only meshes outside the garden's culling at court height. Check each material's face direction
  against the painted one before registering the casters. Keep the forge light and stall lettering on the page.
  Worker batches contain no instances. Grass at the foot of the walls needs its transforms, so build it separately.
  The garden batch carries the paving, rotunda, rail, statues, collision slabs and fountain stone.
  Restore obstacles after the rose arches, in recipe order. Build the seats and moving water on the page.
  The fountain's carved tiers use the fine recipe. Transfer their shapes separately in the same buffer
  so the water keeps its live light and materials and the village's plain tiers stay separate.
  Keep `wardStone.ts` independent of the renderer and preserve the order of cuts and perches when attaching each batch.
  Keep each static batch under a fixed key in `core/kept` (worker URL hash).
  Only single-material static meshes with plain metadata belong here. Keep the page recipes for the studio and
  failures. Rejoin in recipe order before collision, shadows and merging. The full room serializer took 1.5 s
  just to meet and unpack the ring in a busy Chrome run. Flat parts share shape indices and bind page materials.
  `tools/castle/test/scenery.test.ts` checks both transferred and cloned buffers and the node references.
  `wardSight.ts` keeps the postern sightline and skyline in the first upload. From the arch, 58 of 139
  garden meshes could wait after moving the planting out of the opening. The lawn, leaves, flowers and butterflies
  have no collisions or shadows. Finish them together in live frames and register their subtree with the distance
  ladder. Keep the original footprints before adding the fountain. The studio and overhead view still build it
  all in order. The Highwarden stalls walk checks that queued planting finishes. Add `&batches=10` to reject
  a local fallback. Check all ten cache hits on return. Turret solids carry a corner number because a closure
  over a winding prevents the whole gate batch from crossing the worker boundary.
- `seam.ts` gathers three pairs of folds by lifting the loaf's own vertices. Only the part within reach
  of the pinch changes. The press restores each starting height, so no ridge accumulates on later visits.
- `sentry.ts`: the inner gate relieves alternate landing posts by day. Keep the route west of the fire
  and descend on the outside of the stair. Cutting diagonally from the post to the door clips the pier.
  Advance on arrival, including the turn, so a blocked guard waits. At two
  the old watch waits for its relief before returning to the door. Wait for the crossing to finish before
  closing either leaf and change visibility only behind the closed doors. The walls keep their own hours.
  Staff use the same passage for bed and rising. Take one at a time between handoffs. Compute the next
  route from the landing, not the holding spot inside the arch, and restore talk only after a morning exit.
- `serving.ts` seats the pitcher by the handle and aims from the pinched lip. The cup levels follow
  their inner profiles. Leave both full on subsequent rounds and keep the spout up while checking them.
  Pour across the left palm. With the spout facing directly forward the wrist folded 132 degrees.
  When checking the handle the right fingers support the foot from below, before the handle turns.
- `smithTools.ts`, `yoke.ts`, `serving.ts`: a thing held in two hands is solved in the frame it's drawn in: the arms first,
  the hands on it next, what hangs from it last (the pails' ropes stay plumb). `guide`'s palm direction is the way to the
  elbow. Maud's shoe stays in the jaws even at impact. Lower the arm to the face and finish a whole
  blow before she lifts it. Snapping the shoe down on its own left it 37 cm from the tongs on return.
- `solarWork.ts`, `starWork.ts`, `gardenWork.ts`: work left half done says who was here more than another chair does.
- `spar.ts`: pose both shields before targeting either blade. Check the ten hits with the studio's `motion`
  after changing the spacing, grips, gait or armour. Keep the orbit still until recovery.
  Carry the palm's roll forward when the blade and arm line up. The previous fixed reference bent the
  wrist 175 degrees while every strike still met its mark. Keep the guard in the blade's cutting plane.
- `sprinkle.ts` stops lateral motion on landing. Letting salt travel for the whole gesture took it
  423 mm from the centre of a pot with a 285 mm opening radius.
- `stairFade.ts` reveals the gallery through the landing independently of the collision floor. Swap materials only
  during the reveal. The actors, seats and chess pieces keep their positions.
- `stalls.ts`, `roofing.ts`, `thatch.ts`: an awning's cloth, a slate and a coat of straw each lap the one below, as a step
  does the next: met edge to edge, a line of light shows through. A slate's
  thickness is seen at the eave. A piece added to the thatch draws from its own stream (`more`): a moved straw can lie on another.
- `stoneVaults.ts`, `cellarRooms.ts`, `cellarStores.ts`, `cellarWorks.ts`: the cellars. A vault springs from columns and corbels,
  and each side of a bay is open to its full height in its middle, where the doorways are. The cells hold nobody: a bed for
  whoever the ale has beaten, onions, brooms. Friendly, not a dungeon. No window anywhere: the lanterns are all its light.
- `storey.ts`: the upper floor (`UPPER`), its galleries and its bridge; the stair up to them is `greatStair.ts`'. The room tells the ground which
  floor he's on each frame (`standAt`), or the walls and obstacles are the other floor's; an obstacle or a wall says
  whose it is by `aloft`. From above, the upper floor is left out while he's under it, and `showUpper` says so to the
  cursor.
- `suits.ts`, `warden.ts`: one harness in two stuffs: the wardens' marble and the suits' steel (`inSteel` swaps the materials).
- `stonework.ts`, `wallwork.ts`, `towers.ts`: a moulding is run along an `archLine`, a wall's stones are one size
  whichever way it's long.
- `surfaces.ts`: the cloth, grain, rugs, illuminated sheets and charts are shared repeatable maps.
  Paint the chair velvet with the other ward maps. Its grain needs a pixel readback, expensive at the desk's first appearance.
  A sheet needs the whole UV square, so use a box directly (the kit's block repeats by metre). A cut-out picture keeps
  clear of its square's edges, or it wraps and a line stands along the far side.
- `swordWork.ts` seats the hilt before posing the right hand. The blade runs along +Y from the grip and
  its upper face is +Z. Keep the point clear of the knee on the walk. By the brazier stand off to one side
  of the light, which is at face height. Keep the tip at least 20 cm below the hilt when oiling.
  Unfold the cloth before lifting it, then return it to the belt between passes.
  Aim the index from its knuckle to `riderPeg` in the keep frame. Keeping the palm normal vertical left
  every finger pointing along the horizontal, below all nine places.
- `tableService.ts` uses the open planks beside the runner. Keep the red cup back from the end.
  The one napkin travels from the pitcher arm to the working palm and back. Fold its ends underneath
  before it touches the oak. Check both the lowest hem and the fingertip contact throughout each wipe.
  Straighten the trencher once per visit to the keep, then feel along its edge on following rounds.
- `tailoring.ts`: share gown folds and trim across both knees. Check the hem on `staffstairs` at dawn.
- `talking.ts`: a talk has the camera fly to them (`game/talkCam.ts`). They've no shot of their own in `data/talkShots.ts`, being
  met on their rounds: each has the one Hollis has away from his table, from before them on the hero's side, and is followed by
  `castleBodies`, his face's height taken from `castleHeads` (`headOf`): from the floor's, one on the court or the walk was
  framed at his legs. They look into `G.talkEye`. `npm run talk -- gardener smith chronicler` pictures them.
- `terrace.ts`: the wall between the courts, the steps and the carts' ramp. What stands by its foot keeps off the ramp's gate.
- `towers.ts`: an open tower is stood on, from the steps on the walk outside it; a roofed one (`ROOFED`) is walked round.
- `treads.ts` fits the relief's steps to the actual stone edges. Keep the route straight until the foot
  of the flight. The yard grid interpolates between stones, leaving the outgoing guard standing in air.
  Night guards turn on the landing. Staff turn at STAIR_FOOT. Follow the pitch with the hips
  to avoid a 20 cm jump per riser.
  When blocked, lower the swinging boot onto its nearest stone before easing back into the stride.
  Let the boot rise before it moves across a tread. Keep the top landing on the original timing
  while weight transfers from the level walk, or the right boot slides back at 24 Hz.
  Check the actual boot shapes through the turn at each end. The walk may resume on either foot.
- `vaultStores.ts`: what stands on the great vault's floor, put by for a feast.
- `volume.ts` uses an upright book from the fourth shelf beneath the east window. `workingVolume` separates
  its existing matrix and colour before batching the row. The index draws it by the recessed paper, then
  the middle finger presses the rounded spine. The quill stays in his right hand throughout the visit.
- `walkPath.ts`: stamp obstacles first. Test walls on visited cells. `Wall.clearInterior` uses the shortest
  chord minus padded boxes. Close the outer row. Check both neighbours even on diagonal shortcuts.
  Compare costs at grid precision to avoid requeueing equivalent diagonals.
- `wardFloors.ts`, `wardPrep.worker.ts`: run the marble recipe near the arch, the two floors only when the ward
  is requested. Start the grids with the chunk and keep them by worker hash. Transfer their buffers. Keep the page recipes for a refused worker and the studio's synchronous build.
  Bake both slope grids before transfer, including on a cache hit. Deriving them on entry cost 15 ms in one frame.
  Adjacent squares share unrounded height samples. `castle:test` checks every cell against independent squares.
  Build leaves directly in each cell's buffers. Reuse a single tuft, restoring its indices before each crown
  turns the faces outwards. Skip building flowers and both rose shapes on trees and ivy that have none.
  Keep yields inside the earth sheets, turf rows, trees, ivy, flower beds and horses. The room budget only applies between generator
  steps. In CKQT-P4E1 one opening task took 1.4 s. The ward's grass alone used to run in a single step.
  `roomBuildShare` reports milestones. During a direct hold, `roomWhileHeld` steps only to the first
  yield after the zero mark, when workers are running. Attaching batches during E cost a 102 ms village update
  in AXK7-H6ZR. Keep that yield before materials. A map walk can keep building. `lab castle --cold --canary`
  checks the E strip against the hold and catches the old 24-step fill.
  The worker paints the ward's surfaces with the page's recipes. Wait for the pixels before upload, not before
  building with their materials. Faces here use their own 512 by 256 maps and at most the medium head mesh.
- `wardGround.worker.ts`: start earth first. Start sowing turf as yard furnishing begins so
  the same worker module needn't start twice in the first frame. Snapshot the footprints
  before the herb beds. Transfer the indexed meshes, leaving the materials and scene nodes on the page.
  Draw the extra blades only after exclusion to keep the same random stream. Signal when the worker begins.
  If the page needs earth or turf and its worker still hasn't begun after 250 ms, use the stepped
  recipe. Start heads and maps independently of the builder download in `roomLives/castle.ts`.
  `npm run stalls -- --scenario boot --boot-time --before @tools/stalls/walks/house.js --url "this?house=Highwarden" --variants qualityHigh --view third --scale 1.25`
  records the bar and the phases in `tools/stalls/out/read-1.before.json` (cold) and `read-2.before.json` (return).
- `wardSight.ts`, `roomSight.ts`, `leftOut.ts`: what no line from the eye reaches is left out, held to the frame drawn whole.
  Prepare bounds in slices after the ladder updates world matrices, before the first draw and again after planting.
  Keep the previous list until the new one is ready so the garden can finish during play.
  Split static candidates by side at that point. Keep mixed parents for their children,
  retest moving bounds and leave skyline, shadow and doorway checks to the current frame.
  `npm run castle -- culls` checks 118 views against the full draw.
  Merged all round, the woods were in every view: `mergeApart` them by the way they lie. A margin for what stirs pushed
  boxes into the wall and culled nothing: give it to what stirs alone.
- `wardWays.ts`: what the ward's ground is at a spot. A way's points are moved with what stands by it: the dyer's stall stood in
  the path to the arch.
- `wares.ts`, `bound.ts`, `stores.ts`, `food.ts`, `papers.ts`, `records.ts`, `woollens.ts`: the small things every room shares. Look here
  before making a jug.
- `woollens.ts`: linen hung up is the sheet's own (`HUNG_LINEN`, its blue border at either end). In `mats.canvas` its
  cloudy picture, a repeat a metre and a half across, read as stained plaster.
- `worked.ts`, `workedStag.ts`, `workedBeasts.ts`, `workedGround.ts`: the tapestries' pictures. The same picture doesn't hang
  twice within one view.
