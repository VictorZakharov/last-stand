// What the village's frame may cost from each of the sweep's stands (`villageSweep.ts`): its draws, triangles, and
// the materials and programs it switches between, read in the lab's boot (High, the lab's screen). The draws and
// triangles are the engine's own counts of its scene's pass (its triangles count the meadow's blades, which three's
// count of its draws left out); the switches are three's, none under the engine. A change that adds
// to a count past its budget fails `lab village --only sweepWithinBudgets`; one that lowers it lowers the budget
// here, in the same PR, and one that must add says why in its PR. The check prints these lines as it reads them
// wherever one is missing, over or well under: paste them over the old. Read again on 2026-11-25, after a day the
// suite failed on other checks and none was read: the house rule (#848) draws a house's covers apart from the rest,
// 40 to 60 draws more from above at the cottages and the square with the triangles the same (137 to 195 before
// cottage 0), and the library's rounds and Brother Hollis (#702 and before) 18% more triangles in it. The hall facing
// out read again with its windows seen through (#945): 8% more triangles at High, what's past its side windows drawn.
// The tavern's entries read again with #733's shelf pottery and named sign (#987): from where the shelves are seen,
// 10 thousand triangles more than main's same sweep (222 to 233 thousand facing in at High) and a draw fewer.
// The rooms' entries read again as their candles became the chronicle's lectern's, their flames wavering
// (`world/candleFlames.ts`, each flame part one mesh, its points moved: as an instanced mesh the engine drew each flame
// apart, a draw a candle) and the tavern dressed, its counter, barrels and stools rebuilt (#989): against main's same
// sweep the rooms draw as many or fewer (the tavern 249 facing in at High, main 256), with 1.6 to 3 thousand
// triangles more (their candles), and the tavern 20 thousand more (253 thousand, main 233: its bottles' labels and
// moulded glass, its barrels' staves, its stools' legs and stretchers, its counter). Odo's shop's entries read again
// with its arms made as the real things are (#992: the warrior's swords and axes, the ranger's bow, planked shields,
// a quiver of arrows, plate on its stands, `world/shopArms.ts`): against main's same sweep, 6 to 12 draws more and
// 40 to 48 thousand triangles more (facing in at High 319 and 351 thousand, main 313 and 311; from above 356 and
// 278, main 346 and 230), `lab shop` saying what each thing costs. Read again with review's fixes (#992: the rack's
// pegs, the shields' pegs, the scrolls piled, the potions' glass, corks and labels, the helm, the duster): on main of
// 30 Nov the shop's tree before them read 338, 195 to 199 and 374 draws (main's own moves, past these budgets), and
// with them 336, 197 to 200 and 372, 7 to 14 thousand triangles more (facing in 357 thousand, from above 285). The
// shelves behind Odo made again (#992, from play: their bottles' makes, corks, capsules and labels of made-up names,
// their boxes, their jars labelled, `world/shopShelves.ts`): 324, 204 to 207 and 360 draws (12 fewer facing in: a
// material a bottle and a jar before, a handful for them all now; 7 more facing the door), 14 to 16 thousand triangles
// more (facing in 372 thousand, from above 301). The showpiece sword and the table's helm made again (#992: the
// warrior's sword in gold on pegs, a nasal helm on a carved head): 324, 207 to 209 and 363 draws, up to 4 thousand
// triangles more (facing in 373 thousand, from above 305). On main of 1 Dec (three.js taken out of the game, #973)
// the same shop reads 320 to 321, 205 to 208 and 363 to 364 draws, its triangles as they were.
// Cottage 0 from behind him and the way back from the forest read again on 2026-11-30, their draws alone (their
// triangles under budget): they read the same at the commit that last read them (#989's merge, 293 and 446 there
// too), so their budgets were never what the sweep reads; the suite failed them on every PC since. The tavern is read
// with its keeper and his mugs hidden (`keeperHidden` in villageSweep.ts: where he stood followed the checks before).
// Read again on 2026-11-29 as the scene became Bulwark's own (#975): the yard's ghost and its three dummies are
// drawn again, 9 to 18 draws more wherever the yard is in view (main's aren't after their first hour: their pieces
// are left on a layer no camera draws, `leaveAsOne` in bodyAsOne.ts), and the engine culls a still mesh by its own
// sphere, a seat's or a merge's too (the tavern facing its door 125 draws with a warrior, main 138 with the ranger).
// The tavern over the shoulder is two readings, whichever level: facing in 249 draws and 253 thousand triangles, or
// 304 and 336 thousand, facing its door some 140 to 197 and 233 to 317 thousand, as its keeper and his work (his
// broom, his mugs) stand at the game's time the sweep comes in, which the checks before it in its shard move on.
// Each takes the larger of the two.
// The square facing 45 read again with the training yard half again larger each way (from the owner: "lets make
// training yard 50% larger on each axis"): it looks across the yard, and its longer fence and ground drew 108
// thousand triangles more at High (1.365 million, main's same sweep 1.256), 14 thousand at Very low (within its
// share), the draws fewer.
// Cottages 0 to 2 and the square facing 0 and 315 over the shoulder read again with the village grown (#1265: the
// houses past 8 m from the middle stand a quarter further out, the meadow and the palisade with them): the cottages'
// stands moved with their houses, and each draws 20 to 115 fewer, looking out over the grown meadow where it looked
// at the next house's walls; before cottage 1 over the shoulder 1.28 million triangles where 0.94 (its blades), up
// to 8% more from the others, and the square 0.09 to 0.11 million more at High (its farther houses and grass).
// Every stand read again on 2026-12-07, on main with the village grown (#1265) and the stash's coins drawn only
// where they show (below), each budget the largest of three runs (this PC alone, the lent 4080 alone and in the
// suite's shard: they agree but for the tavern's keeper, 161 to 166 draws). The sweep had failed 21 of its lines
// for two days. The Homestead (#1076) had no budgets: its living room's four stands and its wing's (cottage 8), 20
// readings. The house of records is drawn as one scene with the living room behind it (#1076, whose own table says
// so: from above 111 draws and 98 thousand triangles to 229 and 205): facing in 259 draws and 255 thousand
// triangles over the shoulder (126 and 186 before), 221 and 171 from above. The library facing in reads 238 draws
// and 358 thousand (203 and 279) and the shop 332 and 423 thousand (320 and 373), both as they read at #1076's
// merge already (c66d05a18) and not read between it and #1066's (2 Dec): which of the PRs between dressed them
// wasn't measured (today's lab doesn't load on a commit before #1076). Those three rooms' 20 budgets are the ones
// raised past the slack of what they were; 72 more rose within it, 70 came down and 18 stayed. In all 119 stood
// more than 15% over what their stand draws, by 46 draws at a way out (149, read 103) and 138 in the tavern (304
// and 336 thousand triangles, the larger of its keeper's two readings above; read 161 to 166 and 233 thousand in
// all three runs, the larger not met, so it would fail now if he stands so again): a budget well over its reading
// passes a change that adds as much.
// The Homestead's rooms drew 56 thousand triangles more till that day: the stash chest's coins, their draw range
// none under its shut lid, were drawn every one (`engine/draws.ts`: the house of records 312 thousand over the
// shoulder, 255 since).
// Very low's draws read again with what bears lettering drawn a second time at the screen's pixels over a scaled
// scene (`TUNE.sharpDrawn`: a draw a lettered face in view, at the levels whose scene is under the screen's
// pixels; High draws none): 84 of its 100 stands draw 1 to 21 more, the most where the lettering is (the square
// facing 180 326 draws where 310, the house of records 272 where 257, the shop 345 where 331, the library 249
// where 237), the triangles as they were. Each the larger of two runs on the lent 4080, in the suite and alone;
// High's budgets stand as they were.
// Read again on 2026-12-08 (60 of them, each the largest of eight runs on the lent 4080: the sweep beside seven of
// main's merges and in the suite's shard), each rise named by a sweep at the merge and just before it. The chimneys
// (#1288: their tops, flues and lead, three materials more) 9 to 12 draws more from above wherever cottages are in
// view (before each cottage, the square facing 0, back from the crypt and the forest), 3 over the shoulder (within
// the slack). The home from above 191 draws to 211 and 133 thousand triangles to 149: its chest kept apart and no
// longer merged within itself (#1287, 14 draws), the Homestead made one room (#1304, 6 draws and the triangles). The
// shop from above 326 thousand triangles to 365: so it read at the merge that last read these (05a55255c) already.
// What came down: the rooms facing their doors and the home and the library facing in, the camera standing nearer
// the door since #1301 (the library facing its door 189 draws to 84, the shop 168 to 80, the house of records 111 to
// 64, the tavern 97 to 70), and the house of records from above (#1304, 171 thousand triangles to 151). With a
// range, a group or an instance count told to the engine as it changes (#1275), every stand over the shoulder out of
// doors at High draws 3792 triangles more than main's same sweep (none from above, at Very low or in a room): the
// meadow's rings, whose instance counts are set as each is drawn, which main's engine kept at a count gone by.
// Every entry read again on 2026-12-12 (#1316), the meadow counted as each stand draws it: the engine's triangles
// are those it planned less the blades its GPU last said it dropped, a count that comes back only once the browser
// is let go, which the lab's steps never did, so every reading before counted the meadow by the boot's count, or
// after Very low's stands by none dropped (`fieldCounted` in villageSweep.ts brings it back now). Every reading out
// of doors comes down by the blades dropped: over the shoulder at High 500 to 600 thousand triangles (the square
// facing 0: 1.32M read, 755 thousand drawn), from above about 110 thousand, at Very low 90 to 270 thousand; in the
// rooms a few thousand. What went up is main's own since the last reading, read by the sweep before this too
// (rebased on main of 12 Dec): 30 to 40 draws more out of doors over the shoulder, and the library from above 60
// thousand triangles more.

// Every entry read again on 2026-12-15, after the sweep had failed since the Trials (#1286): the chamber shut till
// its quest opens it (the sweep opens it for its page now), and nothing read for the 55 merges between. The Trials'
// two rooms are 24 readings new. The draws are named by `--census n` (a stand alone, a place with no name by the
// meshes it holds) and the rooms by each part's triangles beside #1316's merge: the training yard's fence, whose
// posts took two caps each (#1431), was 143 boxes no batch could join, 95 draws of the square's frame (merged now:
// 5); the Homestead's war table (#1377, #1417: 191 thousand triangles, 42 meshes) and chess set (#1378: 93
// thousand) put the house of records and the home at up to 100 draws more and three times their triangles (over
// the shoulder facing in 573 thousand, 252 before; from above 481, 151), and the tavern's chess set 93 thousand more
// (344 thousand facing in, 229); the ruins (#1286) are 58 draws where they're in view (the square facing 180).
// Out of doors from above every stand draws 10 to 91% more triangles than #1316's reading, which no place named
// yet (hidden in turn, a merged place reads less than nothing: rustCensus.ts). One run on this PC, not the largest
// of several: a reading a run moves may stand past its slack.

// Every entry read again on 2026-12-16, the Trials' ruins (#1286, 117 thousand triangles behind the hall) merged
// apart from the village's stone in 6 m cells and hidden where the hall's walls stand between them and the eye
// (world/behindWalls.ts): merged into the village's ashlar and coping, they were drawn from every stand that saw any
// of it. Over all 224 readings 762 draws and 8.3 million triangles fewer: from above out of doors 15 to 41% fewer
// triangles, over the shoulder on the square 10 to 21% fewer and 33 to 47 draws fewer facing the hall, in the hall
// facing its dais 18% fewer triangles. Before cottage 7, where the ruins are in plain view, their cells are up to 25
// draws more (Very low over the shoulder, 146 to 171).

// Every entry read again on 2026-12-21 on the lent 4080 laptop (#1637), after the sweep had failed on main since
// the Homestead's furniture became movable: the chair field (#1537) is left out of the sweep (`NOT_SWEPT`), and
// the rest read as they stand. The home and the house of records are the most: facing in 321 draws (177) and 542
// (336), from above 490 (298 and 320), as #1463 made 27 pieces movable, each kept apart from the room's merge
// (`movable` in furniture/world/furnitureKit.ts): a piece merged within itself pays a draw a material, the chess
// set, the chest, the stools and an ordered piece a draw a mesh. (The still pieces are laid as one since, 12 to 30
// draws fewer: furniture/world/furnitureAsOne.ts, and the two rooms' entries read again.) The tavern 23 to 51
// draws more (its finch, bread and joinery, #1505; the four-in-a-row
// board, #1534; the Wordwatch, #1504 and #1519; the stools kept apart, 0e406297d), the shop 8 to 26 (the curios'
// rotation, #1554 and #1617; the packing crates kept apart, #1463), the Trials from above 19 (the walls seen
// through, #1518), and out of doors on Very low up to 44 (the hall's front, #1541, the fountain's stone, #1511, the
// firefly lantern, #1543, the Trials' portal).
// With the training yard dressed (#1668), 50 outdoor readings updated against #1637 on 2026-12-21. The targets,
// posts, bales and banners (world/places/yard.ts) and the two lamps add up to 7 draws and about 24 thousand
// triangles in these views. These include the original twelve Very low readings and views that were already over
// budget before #1637 refreshed the village counts. Read with the yard's first dressing, 4 draws more and 262 triangles
// fewer than what stands there now.
// With the hall's floor, side walls and room merged apart so they can
// leave the frame (#1670), the view from above reads
// 9 draws more before cottage 7 and on the way back from the crypt, and 20 to 45 fewer behind and beside the hall.

// Every entry read again on 2026-12-24, each the larger of two runs (the lent 4080 and 3060 laptops), after 49 stood
// over their budgets on main: the Trials' ruins behind the hall grown from 72 to 90 thousand triangles and the
// Guardian's Deep's floor, walls and altar (#1696), the yard's dressing (#1668), the hall's braziers and the finer
// chess sets (#1713). Most of what was over showed no pixel, and is left
// out now (docs/agents/village-culls.md): all 224
// readings together drew 71.0 million triangles by their budgets and 67.6 now, 73 of them 5% or more under theirs.
// Raised past 5%: the square facing 45, 7 draws (it looks over the training yard, whose dressing is drawn in cells: 8
// draws for 5). Before cottages 0, 2 and 8, 18 to 31 thousand triangles: the shrine's corner of the ruins, one cell of
// 17,563 by the hall's west edge, in the view by its sphere and showing nothing, and before cottage 0 another 14
// thousand of the ruins, hidden themselves and kept for the shadow they may throw into sight (world/shadowFall.ts; at
// midnight on the way back from the forest too, 27 thousand, under its old budget still). From above before cottage 7,
// 8 thousand: the upper cells of the ruins' stair, showing nothing there either. Those are drawn unseen still: cut in
// quarters, the ruins' six heaviest cells would be up to 18 draws more wherever the ruins are in plain view.
// Raised on 2026-12-26 for the Wayfarer's Arch on the green (#1771): 13 entries, 7 or 8 draws and 2 to 4 thousand
// triangles more where it's in view. Highwarden's ward and keep are read from then on (24 entries, `castle` and
// `castleKeep`), each once its ladder of fewer triangles has settled (`roomLadder.ts`): over the shoulder at High,
// facing in, the ward 619 to 672 draws and the keep 1,100 or so.

// Reread 38 entries on 2026-12-27 (#1833, against 1f0b48e). Keeping all tufts in the top view
// adds 15–46k triangles at High in the square, by cottages and back from a portal. The 14 shoulder
// views of the library, shop and house of records matched main exactly on both counts. Their
// recorded budgets predated the new villagers. The sweep's tolerances stay as they were.

// On 2026-12-28 (#1771, against 02222ffd) Highwarden's readings were taken again: its walls walked, its keep of five
// floors and the land round it doubled the ward's draws from its gate, and its cellars and upper floor are read now
// (24 entries more). In the village the hall facing out is 15 to 18 draws and 17 to 60 thousand triangles more: from
// well aside, a window's view had one side turned about and what it showed was left out (world/doorCones.ts), and at
// this stand a column hides it. The other five are the arch's again, 5 to 9 draws, in previews and with its beta on.
// (Since #1905 the arch stands there for every player: with the castle off it's dark, its swirl and motes not drawn.)
// The 132 outdoor stands read again on 2026-12-24 with the houses' new outsides, the kitchen garden, the props, the
// Homestead's yard and the animals drawn (docs/agents/village-life.md): 132 up, 0 down. The hall's too,
// which looks out on them by its door; the rooms' are main's.

// Those 140 read once more that day with the village grown and laid out roomier, the library's court and the well
// (docs/agents/village-life.md, The roomier village): 60 up, 80 down.

// Room interiors use the updated main sweep from d18b5ee (#1692). The outdoor and hall readings above
// are for the expanded village and predate the newest farm and household routines.

// 2026-12-30 (#1962), ranger on main 405f8d0 after the forge and the new hero models. Only counters beyond
// the existing limits in either direction were replaced. At High from the square facing 135°, the view of
// the smith and his delivery now takes 372 draws and 1,061,266 triangles. Facing 0° it takes 121 and 722,004.
// The Homestead from above takes 48 fewer draws. For the top view returning from the Crypt, use the higher
// draw counts measured with moving tools on the 3060 (314 and 319, against 297 and 299 on the 4080).
// Keep the same tolerances and the comparison with culling off.
// 2027-01-01, ranger on bc22c021c5. Recount the dressed hero and library gallery on main,
// including four counters within one percent of the limit that crossed it on a second tree.
// Use the full readings facing the hall at High. A boot with six fewer meshes gave 230,838
// fewer triangles. The second sweep and --census 4,5 agree on the higher counts at noon.
// Returning from the Crypt from above, keep the higher draw counts from #1962 and use main's
// 580,428 and 580,756 triangles. The moving tools reached 317 and 322 draws on the 4080 too.

/** draws, triangles, materials switched, programs switched */
export type Budget = [number, number, number, number];

/** each reading's budget, by its view, stand and hour */
// sorted
export const BUDGETS: Readonly<Record<string, Budget>> = {
  'high third at the way out to the crypt 0:00': [105, 577361, 0, 0],
  'high third at the way out to the crypt 12:00': [105, 577361, 0, 0],
  'high third at the way out to the forest 0:00': [110, 665255, 0, 0],
  'high third at the way out to the forest 12:00': [108, 665255, 0, 0],
  'high third before cottage 0 0:00': [256, 615787, 0, 0],
  'high third before cottage 0 12:00': [256, 615787, 0, 0],
  'high third before cottage 1 0:00': [103, 727152, 0, 0],
  'high third before cottage 1 12:00': [102, 727152, 0, 0],
  'high third before cottage 2 0:00': [114, 721112, 0, 0],
  'high third before cottage 2 12:00': [113, 721112, 0, 0],
  'high third before cottage 3 0:00': [155, 747215, 0, 0],
  'high third before cottage 3 12:00': [154, 747215, 0, 0],
  'high third before cottage 4 0:00': [136, 604136, 0, 0],
  'high third before cottage 4 12:00': [135, 604136, 0, 0],
  'high third before cottage 5 0:00': [190, 678824, 0, 0],
  'high third before cottage 5 12:00': [188, 678824, 0, 0],
  'high third before cottage 6 0:00': [108, 842825, 0, 0],
  'high third before cottage 6 12:00': [107, 842825, 0, 0],
  'high third before cottage 7 0:00': [166, 649095, 0, 0],
  'high third before cottage 7 12:00': [166, 649095, 0, 0],
  'high third before cottage 8 0:00': [202, 534163, 0, 0],
  'high third before cottage 8 12:00': [202, 534163, 0, 0],
  'high third come back from the crypt 0:00': [354, 758092, 0, 0],
  'high third come back from the crypt 12:00': [350, 756532, 0, 0],
  'high third come back from the forest 0:00': [399, 945269, 0, 0],
  'high third come back from the forest 12:00': [396, 918096, 0, 0],
  'high third in the castle facing in 0:00': [1143, 2042980, 0, 0],
  'high third in the castle facing in 12:00': [1218, 2168969, 0, 0],
  'high third in the castle facing its door 0:00': [278, 812079, 0, 0],
  'high third in the castle facing its door 12:00': [334, 936448, 0, 0],
  'high third in the castleCellars facing in 0:00': [333, 566920, 0, 0],
  'high third in the castleCellars facing in 12:00': [355, 586772, 0, 0],
  'high third in the castleCellars facing its door 0:00': [77, 345505, 0, 0],
  'high third in the castleCellars facing its door 12:00': [92, 361571, 0, 0],
  'high third in the castleHigh facing in 0:00': [660, 593280, 0, 0],
  'high third in the castleHigh facing in 12:00': [664, 603442, 0, 0],
  'high third in the castleHigh facing its door 0:00': [83, 236313, 0, 0],
  'high third in the castleHigh facing its door 12:00': [87, 246475, 0, 0],
  'high third in the castleKeep facing in 0:00': [1142, 1170105, 0, 0],
  'high third in the castleKeep facing in 12:00': [1167, 1208491, 0, 0],
  'high third in the castleKeep facing its door 0:00': [221, 563583, 0, 0],
  'high third in the castleKeep facing its door 12:00': [242, 608784, 0, 0],
  'high third in the hall facing out 0:00': [282, 498179, 0, 0],
  'high third in the hall facing out 12:00': [264, 455288, 0, 0],
  'high third in the hall facing the dais 0:00': [225, 218558, 0, 0],
  'high third in the hall facing the dais 12:00': [226, 218558, 0, 0],
  'high third in the home facing in 0:00': [293, 304261, 0, 0],
  'high third in the home facing in 12:00': [293, 304261, 0, 0],
  'high third in the home facing its door 0:00': [255, 468264, 0, 0],
  'high third in the home facing its door 12:00': [255, 468264, 0, 0],
  'high third in the library facing in 0:00': [253, 603250, 0, 0],
  'high third in the library facing in 12:00': [253, 603250, 0, 0],
  'high third in the library facing its door 0:00': [95, 284509, 0, 0],
  'high third in the library facing its door 12:00': [95, 284509, 0, 0],
  'high third in the merchant facing in 0:00': [245, 470161, 0, 0],
  'high third in the merchant facing in 12:00': [245, 469849, 0, 0],
  'high third in the merchant facing its door 0:00': [131, 367597, 0, 0],
  'high third in the merchant facing its door 12:00': [131, 367597, 0, 0],
  'high third in the records facing in 0:00': [499, 573361, 0, 0],
  'high third in the records facing in 12:00': [499, 573361, 0, 0],
  'high third in the records facing its door 0:00': [57, 188013, 0, 0],
  'high third in the records facing its door 12:00': [57, 188013, 0, 0],
  'high third in the tavern facing in 0:00': [316, 592605, 0, 0],
  'high third in the tavern facing in 12:00': [316, 592605, 0, 0],
  'high third in the tavern facing its door 0:00': [117, 385814, 0, 0],
  'high third in the tavern facing its door 12:00': [117, 385814, 0, 0],
  'high third in the trials facing in 0:00': [72, 379835, 0, 0],
  'high third in the trials facing in 12:00': [72, 379835, 0, 0],
  'high third in the trials facing its door 0:00': [71, 338982, 0, 0],
  'high third in the trials facing its door 12:00': [71, 338982, 0, 0],
  'high third in the trialsDeep facing in 0:00': [92, 455834, 0, 0],
  'high third in the trialsDeep facing in 12:00': [92, 455834, 0, 0],
  'high third in the trialsDeep facing its door 0:00': [53, 370321, 0, 0],
  'high third in the trialsDeep facing its door 12:00': [53, 370321, 0, 0],
  'high third square facing 0 0:00': [156, 800747, 0, 0],
  'high third square facing 0 12:00': [154, 800719, 0, 0],
  'high third square facing 135 0:00': [305, 651713, 0, 0],
  'high third square facing 135 12:00': [305, 651713, 0, 0],
  'high third square facing 180 0:00': [371, 919006, 0, 0],
  'high third square facing 180 12:00': [373, 919006, 0, 0],
  'high third square facing 225 0:00': [369, 920390, 0, 0],
  'high third square facing 225 12:00': [368, 920390, 0, 0],
  'high third square facing 270 0:00': [190, 805723, 0, 0],
  'high third square facing 270 12:00': [188, 805723, 0, 0],
  'high third square facing 315 0:00': [168, 763708, 0, 0],
  'high third square facing 315 12:00': [166, 763708, 0, 0],
  'high third square facing 45 0:00': [164, 797174, 0, 0],
  'high third square facing 45 12:00': [163, 797174, 0, 0],
  'high third square facing 90 0:00': [214, 805020, 0, 0],
  'high third square facing 90 12:00': [211, 804120, 0, 0],
  'high top before cottage 0 0:00': [226, 256754, 0, 0],
  'high top before cottage 0 12:00': [226, 256758, 0, 0],
  'high top before cottage 1 0:00': [172, 264652, 0, 0],
  'high top before cottage 1 12:00': [172, 264660, 0, 0],
  'high top before cottage 2 0:00': [145, 253660, 0, 0],
  'high top before cottage 2 12:00': [145, 253664, 0, 0],
  'high top before cottage 3 0:00': [215, 277526, 0, 0],
  'high top before cottage 3 12:00': [215, 277526, 0, 0],
  'high top before cottage 4 0:00': [181, 276079, 0, 0],
  'high top before cottage 4 12:00': [181, 276103, 0, 0],
  'high top before cottage 5 0:00': [234, 318660, 0, 0],
  'high top before cottage 5 12:00': [234, 318652, 0, 0],
  'high top before cottage 6 0:00': [144, 259928, 0, 0],
  'high top before cottage 6 12:00': [144, 259956, 0, 0],
  'high top before cottage 7 0:00': [180, 179172, 0, 0],
  'high top before cottage 7 12:00': [179, 179296, 0, 0],
  'high top before cottage 8 0:00': [231, 252050, 0, 0],
  'high top before cottage 8 12:00': [231, 252334, 0, 0],
  'high top come back from the crypt 0:00': [223, 236460, 0, 0],
  'high top come back from the crypt 12:00': [223, 236444, 0, 0],
  'high top come back from the forest 0:00': [213, 328896, 0, 0],
  'high top come back from the forest 12:00': [215, 328880, 0, 0],
  'high top in the castle facing in 0:00': [577, 977903, 0, 0],
  'high top in the castle facing in 12:00': [625, 1081407, 0, 0],
  'high top in the castleCellars facing in 0:00': [245, 321343, 0, 0],
  'high top in the castleCellars facing in 12:00': [276, 345094, 0, 0],
  'high top in the castleHigh facing in 0:00': [419, 399674, 0, 0],
  'high top in the castleHigh facing in 12:00': [426, 410383, 0, 0],
  'high top in the castleKeep facing in 0:00': [561, 743051, 0, 0],
  'high top in the castleKeep facing in 12:00': [575, 766270, 0, 0],
  'high top in the home facing in 0:00': [402, 410313, 0, 0],
  'high top in the home facing in 12:00': [402, 410313, 0, 0],
  'high top in the library facing in 0:00': [253, 330684, 0, 0],
  'high top in the library facing in 12:00': [253, 330684, 0, 0],
  'high top in the merchant facing in 0:00': [295, 418279, 0, 0],
  'high top in the merchant facing in 12:00': [295, 418279, 0, 0],
  'high top in the records facing in 0:00': [454, 403827, 0, 0],
  'high top in the records facing in 12:00': [454, 403827, 0, 0],
  'high top in the tavern facing in 0:00': [268, 377026, 0, 0],
  'high top in the tavern facing in 12:00': [268, 377026, 0, 0],
  'high top in the trials facing in 0:00': [33, 73213, 0, 0],
  'high top in the trials facing in 12:00': [33, 73213, 0, 0],
  'high top in the trialsDeep facing in 0:00': [75, 282569, 0, 0],
  'high top in the trialsDeep facing in 12:00': [75, 282569, 0, 0],
  'high top square facing 0 0:00': [187, 265944, 0, 0],
  'high top square facing 0 12:00': [187, 265936, 0, 0],
  'verylow third at the way out to the crypt 0:00': [107, 222683, 0, 0],
  'verylow third at the way out to the crypt 12:00': [107, 222683, 0, 0],
  'verylow third at the way out to the forest 0:00': [112, 309353, 0, 0],
  'verylow third at the way out to the forest 12:00': [110, 309353, 0, 0],
  'verylow third before cottage 0 0:00': [271, 414057, 0, 0],
  'verylow third before cottage 0 12:00': [271, 414057, 0, 0],
  'verylow third before cottage 1 0:00': [105, 347648, 0, 0],
  'verylow third before cottage 1 12:00': [103, 347648, 0, 0],
  'verylow third before cottage 2 0:00': [114, 395419, 0, 0],
  'verylow third before cottage 2 12:00': [113, 395419, 0, 0],
  'verylow third before cottage 3 0:00': [156, 449380, 0, 0],
  'verylow third before cottage 3 12:00': [155, 449380, 0, 0],
  'verylow third before cottage 4 0:00': [137, 323611, 0, 0],
  'verylow third before cottage 4 12:00': [135, 323611, 0, 0],
  'verylow third before cottage 5 0:00': [192, 402641, 0, 0],
  'verylow third before cottage 5 12:00': [188, 402641, 0, 0],
  'verylow third before cottage 6 0:00': [108, 527512, 0, 0],
  'verylow third before cottage 6 12:00': [107, 527512, 0, 0],
  'verylow third before cottage 7 0:00': [171, 349376, 0, 0],
  'verylow third before cottage 7 12:00': [169, 349376, 0, 0],
  'verylow third before cottage 8 0:00': [220, 433950, 0, 0],
  'verylow third before cottage 8 12:00': [218, 433916, 0, 0],
  'verylow third come back from the crypt 0:00': [355, 571232, 0, 0],
  'verylow third come back from the crypt 12:00': [350, 569672, 0, 0],
  'verylow third come back from the forest 0:00': [407, 749579, 0, 0],
  'verylow third come back from the forest 12:00': [398, 722058, 0, 0],
  'verylow third in the castle facing in 0:00': [1142, 1879251, 0, 0],
  'verylow third in the castle facing in 12:00': [1216, 2001751, 0, 0],
  'verylow third in the castle facing its door 0:00': [278, 735242, 0, 0],
  'verylow third in the castle facing its door 12:00': [334, 855715, 0, 0],
  'verylow third in the castleCellars facing in 0:00': [333, 482753, 0, 0],
  'verylow third in the castleCellars facing in 12:00': [355, 502605, 0, 0],
  'verylow third in the castleCellars facing its door 0:00': [77, 262533, 0, 0],
  'verylow third in the castleCellars facing its door 12:00': [92, 278599, 0, 0],
  'verylow third in the castleHigh facing in 0:00': [660, 509091, 0, 0],
  'verylow third in the castleHigh facing in 12:00': [664, 519253, 0, 0],
  'verylow third in the castleHigh facing its door 0:00': [83, 153341, 0, 0],
  'verylow third in the castleHigh facing its door 12:00': [87, 163503, 0, 0],
  'verylow third in the castleKeep facing in 0:00': [1141, 1067558, 0, 0],
  'verylow third in the castleKeep facing in 12:00': [1173, 1108051, 0, 0],
  'verylow third in the castleKeep facing its door 0:00': [221, 483718, 0, 0],
  'verylow third in the castleKeep facing its door 12:00': [242, 525812, 0, 0],
  'verylow third in the hall facing out 0:00': [282, 363637, 0, 0],
  'verylow third in the hall facing out 12:00': [262, 320746, 0, 0],
  'verylow third in the hall facing the dais 0:00': [225, 202566, 0, 0],
  'verylow third in the hall facing the dais 12:00': [224, 202566, 0, 0],
  'verylow third in the home facing in 0:00': [293, 221289, 0, 0],
  'verylow third in the home facing in 12:00': [293, 221289, 0, 0],
  'verylow third in the home facing its door 0:00': [274, 385292, 0, 0],
  'verylow third in the home facing its door 12:00': [274, 385292, 0, 0],
  'verylow third in the library facing in 0:00': [258, 507856, 0, 0],
  'verylow third in the library facing in 12:00': [258, 507856, 0, 0],
  'verylow third in the library facing its door 0:00': [92, 196878, 0, 0],
  'verylow third in the library facing its door 12:00': [92, 196878, 0, 0],
  'verylow third in the merchant facing in 0:00': [256, 395040, 0, 0],
  'verylow third in the merchant facing in 12:00': [256, 395040, 0, 0],
  'verylow third in the merchant facing its door 0:00': [129, 298571, 0, 0],
  'verylow third in the merchant facing its door 12:00': [129, 298571, 0, 0],
  'verylow third in the records facing in 0:00': [516, 490389, 0, 0],
  'verylow third in the records facing in 12:00': [516, 490389, 0, 0],
  'verylow third in the records facing its door 0:00': [53, 105041, 0, 0],
  'verylow third in the records facing its door 12:00': [53, 105041, 0, 0],
  'verylow third in the tavern facing in 0:00': [318, 509093, 0, 0],
  'verylow third in the tavern facing in 12:00': [318, 509093, 0, 0],
  'verylow third in the tavern facing its door 0:00': [117, 302842, 0, 0],
  'verylow third in the tavern facing its door 12:00': [117, 302842, 0, 0],
  'verylow third in the trials facing in 0:00': [72, 296863, 0, 0],
  'verylow third in the trials facing in 12:00': [72, 296863, 0, 0],
  'verylow third in the trials facing its door 0:00': [71, 256010, 0, 0],
  'verylow third in the trials facing its door 12:00': [71, 256010, 0, 0],
  'verylow third in the trialsDeep facing in 0:00': [92, 372862, 0, 0],
  'verylow third in the trialsDeep facing in 12:00': [92, 372862, 0, 0],
  'verylow third in the trialsDeep facing its door 0:00': [47, 287349, 0, 0],
  'verylow third in the trialsDeep facing its door 12:00': [47, 287349, 0, 0],
  'verylow third square facing 0 0:00': [158, 446303, 0, 0],
  'verylow third square facing 0 12:00': [155, 446129, 0, 0],
  'verylow third square facing 135 0:00': [306, 371881, 0, 0],
  'verylow third square facing 135 12:00': [303, 371881, 0, 0],
  'verylow third square facing 180 0:00': [373, 617863, 0, 0],
  'verylow third square facing 180 12:00': [371, 617863, 0, 0],
  'verylow third square facing 225 0:00': [371, 672842, 0, 0],
  'verylow third square facing 225 12:00': [369, 672842, 0, 0],
  'verylow third square facing 270 0:00': [191, 465194, 0, 0],
  'verylow third square facing 270 12:00': [188, 465194, 0, 0],
  'verylow third square facing 315 0:00': [168, 404502, 0, 0],
  'verylow third square facing 315 12:00': [165, 404502, 0, 0],
  'verylow third square facing 45 0:00': [164, 448762, 0, 0],
  'verylow third square facing 45 12:00': [163, 448762, 0, 0],
  'verylow third square facing 90 0:00': [214, 457576, 0, 0],
  'verylow third square facing 90 12:00': [210, 456676, 0, 0],
  'verylow top before cottage 0 0:00': [130, 221874, 0, 0],
  'verylow top before cottage 0 12:00': [130, 221878, 0, 0],
  'verylow top before cottage 1 0:00': [103, 202715, 0, 0],
  'verylow top before cottage 1 12:00': [103, 202718, 0, 0],
  'verylow top before cottage 2 0:00': [102, 199909, 0, 0],
  'verylow top before cottage 2 12:00': [102, 199892, 0, 0],
  'verylow top before cottage 3 0:00': [128, 230712, 0, 0],
  'verylow top before cottage 3 12:00': [128, 230708, 0, 0],
  'verylow top before cottage 4 0:00': [112, 230471, 0, 0],
  'verylow top before cottage 4 12:00': [112, 230480, 0, 0],
  'verylow top before cottage 5 0:00': [145, 271363, 0, 0],
  'verylow top before cottage 5 12:00': [145, 271356, 0, 0],
  'verylow top before cottage 6 0:00': [98, 208473, 0, 0],
  'verylow top before cottage 6 12:00': [98, 208477, 0, 0],
  'verylow top before cottage 7 0:00': [111, 141353, 0, 0],
  'verylow top before cottage 7 12:00': [111, 141358, 0, 0],
  'verylow top before cottage 8 0:00': [123, 209947, 0, 0],
  'verylow top before cottage 8 12:00': [123, 209942, 0, 0],
  'verylow top come back from the crypt 0:00': [144, 190080, 0, 0],
  'verylow top come back from the crypt 12:00': [144, 190081, 0, 0],
  'verylow top come back from the forest 0:00': [137, 280718, 0, 0],
  'verylow top come back from the forest 12:00': [137, 280708, 0, 0],
  'verylow top in the castle facing in 0:00': [574, 965203, 0, 0],
  'verylow top in the castle facing in 12:00': [622, 1068753, 0, 0],
  'verylow top in the castleCellars facing in 0:00': [245, 315787, 0, 0],
  'verylow top in the castleCellars facing in 12:00': [276, 339538, 0, 0],
  'verylow top in the castleHigh facing in 0:00': [420, 394342, 0, 0],
  'verylow top in the castleHigh facing in 12:00': [427, 405051, 0, 0],
  'verylow top in the castleKeep facing in 0:00': [563, 741917, 0, 0],
  'verylow top in the castleKeep facing in 12:00': [580, 766170, 0, 0],
  'verylow top in the home facing in 0:00': [416, 408800, 0, 0],
  'verylow top in the home facing in 12:00': [416, 408800, 0, 0],
  'verylow top in the library facing in 0:00': [265, 327699, 0, 0],
  'verylow top in the library facing in 12:00': [265, 327699, 0, 0],
  'verylow top in the merchant facing in 0:00': [307, 415294, 0, 0],
  'verylow top in the merchant facing in 12:00': [307, 415294, 0, 0],
  'verylow top in the records facing in 0:00': [477, 402314, 0, 0],
  'verylow top in the records facing in 12:00': [477, 402314, 0, 0],
  'verylow top in the tavern facing in 0:00': [271, 356355, 0, 0],
  'verylow top in the tavern facing in 12:00': [271, 356355, 0, 0],
  'verylow top in the trials facing in 0:00': [30, 69100, 0, 0],
  'verylow top in the trials facing in 12:00': [30, 69100, 0, 0],
  'verylow top in the trialsDeep facing in 0:00': [75, 279854, 0, 0],
  'verylow top in the trialsDeep facing in 12:00': [75, 279854, 0, 0],
  'verylow top square facing 0 0:00': [129, 237156, 0, 0],
  'verylow top square facing 0 12:00': [129, 237205, 0, 0],
};
