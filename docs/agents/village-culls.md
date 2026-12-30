# What the village's frame leaves out

From `docs/agents/village.md` and `src/world/AGENTS.md`: what is left out of the village's frame as it can't be seen,
and the check that holds the frame's cost to a budget from every stand. Paths are under `src/world/` unless they're
given whole. The rules across the game are the [root AGENTS.md](../../AGENTS.md).

## The sweep and its budgets

- **What the frame costs is held to a budget from every stand, and every cull to the frame drawn whole** (`lab village
  --only sweepWithinBudgets`, `tools/lab/page/villageSweep.ts`, its budgets `villageBudgets.ts`; from the owner, after
  the hall's culls each had a check of their own: "every future change to the village will need to rework everything,
  its not sustainable"). Its stands are laid out from the village's data: the square looking 8 ways, before each
  cottage's door, at each way out and back from it, in the hall facing out and the dais, in each house's room facing in
  and facing its door (gone into as the door's E takes him). Each is read over the shoulder and from above, at midnight
  and noon, at the boot's level and at Very low: 248 readings. (Switched live as a player switches it, the heroes held
  at the boot's detail: switched with it, the hall's heroes were built again on the lab's page, where the game builds
  them in its worker, and the next check in the suite, `heroLeftStands`, met a frame of 189 to 683 ms.)
- A reading is taken once its moment stands still (the culled frame drawn twice alike: by night a lamp's shadow handed
  on as he's put on a stand fades in over frames, and the first stand at Very low read 0.33% changed with no cull to
  blame). Its draws and triangles may read at most `OVER` past their budget, and its frame with every cull registered in
  `culls.ts` against the frame with none may change at most 0.002% of its pixels. One that changes more is drawn whole
  again: a frame that holds more than any before it is drawn once without its haze and contact shade (the engine's, not
  a cull's). One that still changes says what each cull changes alone, and is pictured: culled, whole and how they're
  apart. `--census <n>` says it of one stand in two minutes.
- A new cottage or way out is swept without a word there: its budget is missing, and the check prints every entry as
  read, to paste. A change that lowers a count lowers its budget in the same PR, and one that raises it says why there.
- **A new cull or merge that can be held off live registers itself** (`registerCull`), or nothing checks that it hides
  only what isn't seen.
- It runs on every change to the village's source (`ALWAYS` in `villageSince.mjs`). Its canary draws the frame whole
  and the culls hiding all they may: the hall's stands go over budget and the frame changes.
- **A cull is held under a low sun too** (`lab village --only cullsUnderLowSun`, `tools/lab/page/villageLowSun.ts`):
  what a cull leaves out casts no sun shadow in that frame, and the village is lit by the player's own clock, so each
  morning and evening a thing hidden behind a building may throw its shadow out past it. The sweep's midnight and noon
  have short shadows and can't show it. Every stand out of doors is read at 7:30, 9:00, 17:00 and 18:30, no budgets.
- **A stand over its budget is asked what it draws unseen** (`--census 3,8,t15`: the stands by their number, `t` from
  above; `tools/lab/page/drawnUnseen.ts`): each mesh drawn, its triangles, the pixels it shows and whether its box is in
  the view at all. A run with `--census` lists and judges nothing: it ends well whatever is over. With 49
  readings over on main it named the ruins behind the cottages, the hoards under shut lids, the Deep's roof and the
  chess sets, none of which a player saw.

## What leaves a thing out

- **The engine** culls each record by the sphere round its node, in the camera's view and the sun's. So a mesh is worth
  cutting where it's wide: a merge as wide as its place is in every view.
- **Merged in cells** (`stillMerge.ts`: `userData.mergeCell`, m): the Trials' ruins in 6 m cells, which the hall and the
  cottages hide one by one. A cell is a draw, so cells of a few triangles cost more than they save: the training yard's
  dressing in 9 m cells was 31 draws for 5, and looking over it the square went past its budget of draws.
  `userData.mergeCellLeast` joins a material's cells under so many triangles into one: 8 draws.
- **One geometry cut in cells** (`cellCut.ts`, `cutInCells`): the Guardian's Deep's roof, one mesh over the whole
  cavern, in 30 m cells.
- **A doorway** (`doorways.ts`, `doorwayShape.ts`): for every building walked into whose walls stand whole round it,
  what stands outside is drawn from inside only where the doorway or a window shows it, and what's inside from outside
  the same way. Each declares its doorway as data (`Doorway`: its sill, the way out, its width, height and the wall's
  depth, the building's box, its room and what's inside; `whole()`, whether its walls and roof are drawn whole now) and
  adds it (`addDoorway`); the hall of heroes' is `hallPortal.ts`. A new building walked into is culled with no code of
  its own. It runs round the engine's frame (`cullForEngine`).
- **A building hides what's behind it** (`behindWalls.ts`; the hall's walls, and each cottage's walls and roof,
  `cottageSolids.ts`, while no house is thinned: never from above). A building is a convex solid, and what one hides
  from a point is convex, so a part is behind where the lines to its box's eight corners all go through the solid. The
  box is read from the ground up. Only closed cottages count. A forge on an open cottage plot incorrectly hid the
  ruins and the cart as the eye passed its posts (`cottageSolids.test.mjs`). The hall's roof opens as he sees in
  through the door, and the doorway's own cull doesn't run then. Only parts below the walls are tested against them,
  and a part stays if a line may leave by one of the openings.
- **A line may leave a building by the openings facing away from the eye alone** (`doorCones.ts`, `conesOut`). However
  it comes in, it goes on away from the eye. An opening facing the eye is a way in: its cone runs on past the wall
  behind it, and taken, everything straight behind the hall read as seen, through its doorway from the square and
  through its west windows from the cottages west of it.
- **What moves says so** (`onTheMove` as it sets off, never left out till `standsElsewhere`): each part's box is read
  once and kept, and judged by it after. The smith's donkey, cart, lead and the group carrying the swords register
  once on assembly, so their first positions by the forge never hide them on the road or at Odo's.
  Register the smith's hand tools after building their parts too (`employ` in `game/smith.ts`). His blade and
  tang travelled up to 1.51 m beyond their first boxes as he worked between the fire and the anvil. The bellows
  also move while the smith pumps them. Their lid and pull reached 15 cm past their boxes in `cullBoxesHold`.
  As the ruins wake, the stair's rubble lifts off and the gate's fifteen lost
  stones fly into its arch: with the rubble alone said, 19 parts stood up to 9.4 m out of their boxes. The hall's chest
  says so as its lid opens and once it's shut. Only what's told is read again (`whenMoved`): a box asks for every corner
  under it, and the whole village's at once would hold a frame up. `lab village --only cullBoxesHold` has the ruins
  sleep, wake and sleep again and the chest open, and holds every part to its kept box.
- **The ground hides what's under it** (`underGround.ts`): the sunken stair's stones lying wholly 0.8 m down or deeper
  are merges of their own (`userData.mergeDeep`), drawn only while a line from the eye reaches them through the
  stair's hole and the hole is in the view. Judged together, as a stone left out casts no shadow and theirs fall on each
  other. Stone as deep added to the ruins is taken by itself.
- **A place's own cull** (`addFrameCull` in `doorways.ts`): the castle's keep leaves out the rooms no doorway shows
  (`world/castle/roomSight.ts`), run round each frame beside the village's. `npm run castle -- --keep culls` holds it to the
  frame drawn whole; and the ward leaves out what's across its
  east wall (`wardSight.ts`, `-- culls`). The sweep stands at the doors of both.
- **A place's own ladder of fewer triangles** (`roomLadder.ts`): the castle's pieces and folk, each on a rung picked by
  how many of the screen's pixels its error covers, as the heroes are. It's found under the opening bar (`yield*
  ladder.find()`), or its boxes take 60 to 85 ms of the first frame. The rungs are made in the simplifier's worker after he
  arrives. A mesh with no index has none (merge its points first), and one a rung takes nothing from is remembered, or
  it's asked again each frame. `npm run castle -- fewer <views>` pairs it with every triangle drawn.
- **A hoard under a shut lid** (`hoardShown.ts`): 12 to 13 thousand triangles a chest.
- **A chess set from across its room** (`chessFar.ts`): from fewer triangles while what's left out covers less than
  0.35 of a pixel, [`chess.md`](chess.md).
- **What the frame leaves out casts no sun shadow in that frame either** (`shadowFall.ts`): the engine's one walk makes
  the frame's list and the sun's. So a part goes only where what it shades is out of sight with it: the hull of its box,
  from the ground up, and its top corners' shadows on the ground. Behind a building that is four lines more. Looking
  out of the hall, a part whose shadow falls on the hall (in through its windows) or where the door shows is drawn. A
  low sun's shadows are long, so more is drawn then than at noon. Taken out, it saved 0.1% of the sweep's triangles, and
  of 83 frames read about the village at six hours one changed by more than the culls may (0.0024%).

## What it cost before

The rooms drew more than any stand outside, at every level alike, until they were merged (`mergeRoom`): from above the
merchant's 853 draws to 351, the library's 717 to 245, the tavern's 456 to 173, the house of records' 366 to 138 (the
village's most, the square facing the hall, 375).
