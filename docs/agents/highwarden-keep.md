# Highwarden's keep: its shell, its cutaways and its lamps

Notes of [`src/world/castle`](../../src/world/castle/AGENTS.md), a bullet a module, in their alphabetical place.

- `castleRoof.ts` (`data/`), `roofWalk.ts`, `keepRoof.ts`: the roof is a walk all round the slates, not a deck: the slates are
  leaned on, never climbed. What stands over the parapet (gable, slates, roofed turrets) is a cut of its own (`risen`,
  `keepOutside.ts`), so the walk under his feet stays while they go. The beacon there is laid and never lit: the watch-fire
  in the court is the one kept for her. Seen from above the slates go to a ghost, and under them stand the loft's
  boards, its rafters (`rafters`) and each chimney's foot (`STUB`): boards alone read as a floor left bare. The walk, all that's on
  it and the slates go whole when the keep does (`Cut.goes`): the ghost of its paving lay over the court's grass as more paving. Its
  watch isn't stood while he's below and looked down on (`showGuards`, `life.ts`): hidden as the keep opened, they went at a stroke. The course under the slates' foot is tucked in below them: at the wall's top it came up through. All of it is built in the scenery's worker with the
  keep's outside: nothing there may burn, wave or shine by a light of its own.
- `greatStair.ts`: one flight to a landing (the Marshal's seat stands there), a sweep either side of it to the galleries.
  The landing is the lower floor's (`Storey.from` is over it), and the cursor's ray meets it by `Storey.landings`. A sweep's
  line, its steps, its balustrade and what holds a body to it are all read from `onSweep`; the floor's height is
  `stairHeight`'s, which the relief is baked from: change `SWEEP` and all of them follow. Two straight flights by the door
  stood here first (from the owner: "this is very lame stairs", "like a king's place").
- `innerCut.ts`: over the shoulder, the inner wall between the camera and him fades away over its lowest courses, with what
  hangs on it, and a tall piece against a wall with it (`tallPieces`, `roomed.ts`). The camera never stops at these walls: the
  rooms are 4.5 m across, less than the boom at most turns, and it would come in at every one (from the owner, of the
  cottages: "camera should be see through, not zoom/in constantly.. its annoying"). In a doorway he stands in the wall's own
  thickness, and is seen past its jamb or not at all. A piece hung between two rooms goes on the wall it's nearest.
  A turret's arch goes the same way: he comes out of a stair with the camera in it, and its stones hung in the air before him.
  So does a column told to (`hidesNobody`, the cellars' vaults): the camera stood inside one and saw two bright rings.
  `lab castlecamera --keep`, `--high` and `--cellars` look from every room and doorway (252, 140 and 172 views), and the
  canary holds the walls still.
- `drapery.ts` (`inFolds`, `foldShade`, `DYES` in `mats.ts`): cloth in folds is laid in one of two white materials, its dye and the shade
  of its hollows in its vertices: every colour of cloak, curtain and gown is two draws a room. Undarkened a cloak was a flat board. The
  dye is told by the material's name, as the worker's materials have no colour. A leaf stretched in pleats is `pleatedPanel`.
- `comforts.ts` (`mirror`): a looking glass is deep and pale with two sheens slanting over it, in its vertices. Polished steel's own
  picture read as clouds.
- `innerWalls.ts`, `outerWalls.ts`, `turretStair.ts`, `shellShown.ts`, `roomCeilings.ts`: any floor's shell, off its plan. A
  corner's arch belongs to the two outer walls it stands across, and is left out with either.
- `keep.ts`: a wall inside a room is added with its hull's planes (`hullOf`), or it shuts the floor behind it: a wall's
  bounds are read by rays from the middle of the place, and half of every room was shut.
- `keep.ts`: an inner wall is two pieces, its lowest metre always drawn and the rest hidden from above with the ceiling and
  all that hangs on it. Put what hangs on a wall on that wall's node, or it's left in the air.
- `keep.ts`: a doorway's own faces are in smaller stones than the wall's (`REVEAL`): a stone is longer than a wall is deep, and one
  with no joint to it read as a smear.
- `keepCut.ts`, `keepCutRooms.ts`: what's seen of the keep through its ghost from above, its ground floor cut a metre over the
  boards: walls, doorways, the towers' steps, and a few boards for each room's own things. Paved flat it "looks like leveled
  foundation" (the owner), and with bare walls alone it still did.
- `keepLamps.ts`: four of the ten lights are the rooms' lamps, for seventeen rooms: they burn where he is (the hall's side, the
  rooms west, those east, upstairs) and ease over as he comes by a door. A room lit from two of those has the same light in both,
  so none goes out as he looks into it. The second floor and the cellars have ten of their own each, a lantern a room.
- `keepOutside.ts`, `keepWindows.ts`, `keepFeatures.ts`, `keepRoof.ts`: the keep from outside. Each side is composed: a kind of
  window a storey, and something built out of each long wall (turrets on corbels, an oriel, a gallery, a chimney's breast).
  One lancet seven across and three up read as a stamp (from the owner: "need to make facade more interesting and less
  repetitive"). A window sits where the plan has one: the bakery and the guard room have none.
- `openedRound.ts` (`Cut.opens`): the keep's ghost from above, next to none of it left within 7 m of him and a third past 17, by a
  see-through kind of its own. Thinned alike all over it was a veil at a third and nothing at a sixth: one share can't show both
  him and a building. Its walls, parapet and towers alone are left (`bulk`, `mats.ts`), never its floors:
  its pale courses, sills and window frames lay over the yard as kerbs. Picture it with `npm run castle -- --him topkeepfront`: without a figure
  in it the view can't be judged.
- `overhead.ts`: what a piece carries over itself (a canopy, a bookcase's top and back, a stove's pipe) leaves with the ceiling:
  from above a bed was a blank board.
- `readingPress.ts`, `highLibrary.ts`: the library's middle is a press to read at from either side, its books in the cases' own mesh
  (`shelveAsOne` comes after the last book). What fills the gap between two cases is as wide as the gap, and what's under the rings of
  candles is `beams`: a polished board there was a white streak.
- `roofFlags.ts`: the roof walk's slabs lie in bays between stone bands, each bay's picture begun elsewhere and turned from the next's, the
  weather in its vertices. As one sheet the picture came round forty times in a look from above. The hatch's opening is cut out of
  each piece as it's laid (`roundHatch`); `topMoved` opens the shell's own top under them, and lays it with the walk.
- `roofHatch.ts` (`HATCH`, `data/castleRoof.ts`): the watch's stair at the roof is an opening with a flight going down it. Three
  boards over a black sheet read as no stairs at all. Its flight is gentler than the look down it from above, or its risers hide it.
  Its rails are thin iron and its shaft dark: railed in braced oak it was a cart's bed.
- `roomSight.ts`: from the hall only the rooms its doorways show are drawn. It's closed only while the walls stand solid: seen
  from above, every room is drawn. A room the camera's near plane reaches into, half a metre past a wall it stands by, is seen too.
  `npm run castle -- --keep culls` (`--high`, `--cellars`) compares it with the frame drawn whole.
- `roseGlass.ts`: the rose is one leaded picture held in thin bars that follow its lines. As counters of colour let into a plate
  of stone it read as a painted shield.
- `rugPainting.ts`, `rugs.ts`: a runner is woven of panels dealt in turn, never one over and over (from the owner: "we need a
  less repeating carpet pattern").
- `stairFade.ts` reveals the gallery through the landing independently of the collision floor. Swap materials only
  during the reveal. The actors, seats and chess pieces keep their positions.
- `storey.ts`: the upper floor (`UPPER`), its galleries and its bridge; the stair up to them is `greatStair.ts`'. The room tells the ground which
  floor he's on each frame (`standAt`), or the walls and obstacles are the other floor's; an obstacle or a wall says
  whose it is by `aloft`. From above, the upper floor is left out while he's under it, and `showUpper` says so to the
  cursor.
