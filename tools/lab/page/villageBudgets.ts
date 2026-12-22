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
// draws fewer: furniture/world/furnitureAsOne.ts, and the two rooms' entries read again.) The tavern 23 to 51 draws more (its finch, bread and joinery, #1505; the four-in-a-row
// board, #1534; the Wordwatch, #1504 and #1519; the stools kept apart, 0e406297d), the shop 8 to 26 (the curios'
// rotation, #1554 and #1617; the packing crates kept apart, #1463), the Trials from above 19 (the walls seen
// through, #1518), and out of doors on Very low up to 44 (the hall's front, #1541, the fountain's stone, #1511, the
// firefly lantern, #1543, the Trials' portal).
// With the training yard dressed (#1668), 50 outdoor readings updated against #1637 on 2026-12-21. The targets,
// posts, bales and banners (world/places/yard.ts) and the two lamps add up to 7 draws and about 24 thousand
// triangles in these views. These include the original twelve Very low readings and views that were already over
// budget before #1637 refreshed the village counts. Read with the yard's first dressing, 4 draws more and 262 triangles
// fewer than what stands there now.

// The outdoor stands that see the tavern raised on 2026-12-22 with its outside made its own (`world/tavernHouse.ts`,
// `world/tavernYard.ts`: an upper storey, a tile roof laid tile by tile, a stone chimney, a yard of benches and
// barrels): 3 to 16 draws and 20 to 35 thousand triangles over the shoulder, 28 to 35 draws and 10 to 14 thousand
// from above at High, whose roof and walls are see-through kinds of their own. The larger of the old and the new.

/** draws, triangles, materials switched, programs switched */
export type Budget = [number, number, number, number];

/** each reading's budget, by its view, stand and hour */
// sorted
export const BUDGETS: Readonly<Record<string, Budget>> = {
  'high third at the way out to the crypt 0:00': [101, 578269, 0, 0],
  'high third at the way out to the crypt 12:00': [101, 578269, 0, 0],
  'high third at the way out to the forest 0:00': [103, 607099, 0, 0],
  'high third at the way out to the forest 12:00': [102, 607099, 0, 0],
  'high third before cottage 0 0:00': [238, 487570, 0, 0],
  'high third before cottage 0 12:00': [239, 487570, 0, 0],
  'high third before cottage 1 0:00': [92, 559197, 0, 0],
  'high third before cottage 1 12:00': [92, 559197, 0, 0],
  'high third before cottage 2 0:00': [101, 670013, 0, 0],
  'high third before cottage 2 12:00': [100, 670013, 0, 0],
  'high third before cottage 3 0:00': [119, 541113, 0, 0],
  'high third before cottage 3 12:00': [122, 541181, 0, 0],
  'high third before cottage 4 0:00': [113, 506647, 0, 0],
  'high third before cottage 4 12:00': [112, 506647, 0, 0],
  'high third before cottage 5 0:00': [142, 544165, 0, 0],
  'high third before cottage 5 12:00': [141, 544165, 0, 0],
  'high third before cottage 6 0:00': [115, 534523, 0, 0],
  'high third before cottage 6 12:00': [115, 534523, 0, 0],
  'high third before cottage 7 0:00': [164, 613909, 0, 0],
  'high third before cottage 7 12:00': [164, 616241, 0, 0],
  'high third before cottage 8 0:00': [202, 356074, 0, 0],
  'high third before cottage 8 12:00': [203, 356074, 0, 0],
  'high third come back from the crypt 0:00': [308, 571534, 0, 0],
  'high third come back from the crypt 12:00': [308, 571534, 0, 0],
  'high third come back from the forest 0:00': [384, 628695, 0, 0],
  'high third come back from the forest 12:00': [385, 628695, 0, 0],
  'high third in the hall facing out 0:00': [246, 360826, 0, 0],
  'high third in the hall facing out 12:00': [244, 360826, 0, 0],
  'high third in the hall facing the dais 0:00': [209, 180117, 0, 0],
  'high third in the hall facing the dais 12:00': [210, 180117, 0, 0],
  'high third in the home facing in 0:00': [306, 356095, 0, 0],
  'high third in the home facing in 12:00': [306, 356095, 0, 0],
  'high third in the home facing its door 0:00': [253, 437252, 0, 0],
  'high third in the home facing its door 12:00': [253, 437252, 0, 0],
  'high third in the library facing in 0:00': [193, 251236, 0, 0],
  'high third in the library facing in 12:00': [193, 251236, 0, 0],
  'high third in the library facing its door 0:00': [79, 181670, 0, 0],
  'high third in the library facing its door 12:00': [79, 181670, 0, 0],
  'high third in the merchant facing in 0:00': [332, 469849, 0, 0],
  'high third in the merchant facing in 12:00': [336, 470161, 0, 0],
  'high third in the merchant facing its door 0:00': [117, 354500, 0, 0],
  'high third in the merchant facing its door 12:00': [117, 354500, 0, 0],
  'high third in the records facing in 0:00': [512, 624783, 0, 0],
  'high third in the records facing in 12:00': [512, 624783, 0, 0],
  'high third in the records facing its door 0:00': [57, 157505, 0, 0],
  'high third in the records facing its door 12:00': [57, 157505, 0, 0],
  'high third in the tavern facing in 0:00': [193, 385405, 0, 0],
  'high third in the tavern facing in 12:00': [193, 385405, 0, 0],
  'high third in the tavern facing its door 0:00': [72, 215282, 0, 0],
  'high third in the tavern facing its door 12:00': [72, 215282, 0, 0],
  'high third in the trials facing in 0:00': [73, 373916, 0, 0],
  'high third in the trials facing in 12:00': [73, 373916, 0, 0],
  'high third in the trials facing its door 0:00': [72, 333342, 0, 0],
  'high third in the trials facing its door 12:00': [72, 333342, 0, 0],
  'high third in the trialsDeep facing in 0:00': [94, 416201, 0, 0],
  'high third in the trialsDeep facing in 12:00': [94, 416201, 0, 0],
  'high third in the trialsDeep facing its door 0:00': [54, 346222, 0, 0],
  'high third in the trialsDeep facing its door 12:00': [54, 346222, 0, 0],
  'high third square facing 0 0:00': [132, 573352, 0, 0],
  'high third square facing 0 12:00': [131, 573220, 0, 0],
  'high third square facing 135 0:00': [292, 587141, 0, 0],
  'high third square facing 135 12:00': [292, 587141, 0, 0],
  'high third square facing 180 0:00': [375, 805419, 0, 0],
  'high third square facing 180 12:00': [376, 805419, 0, 0],
  'high third square facing 225 0:00': [355, 769368, 0, 0],
  'high third square facing 225 12:00': [357, 769368, 0, 0],
  'high third square facing 270 0:00': [156, 575032, 0, 0],
  'high third square facing 270 12:00': [157, 575032, 0, 0],
  'high third square facing 315 0:00': [155, 569058, 0, 0],
  'high third square facing 315 12:00': [154, 569058, 0, 0],
  'high third square facing 45 0:00': [129, 607018, 0, 0],
  'high third square facing 45 12:00': [128, 607018, 0, 0],
  'high third square facing 90 0:00': [168, 609627, 0, 0],
  'high third square facing 90 12:00': [167, 609627, 0, 0],
  'high top before cottage 0 0:00': [158, 135939, 0, 0],
  'high top before cottage 0 12:00': [158, 135959, 0, 0],
  'high top before cottage 1 0:00': [117, 145009, 0, 0],
  'high top before cottage 1 12:00': [117, 145373, 0, 0],
  'high top before cottage 2 0:00': [160, 153199, 0, 0],
  'high top before cottage 2 12:00': [160, 153219, 0, 0],
  'high top before cottage 3 0:00': [162, 157146, 0, 0],
  'high top before cottage 3 12:00': [162, 157146, 0, 0],
  'high top before cottage 4 0:00': [150, 164498, 0, 0],
  'high top before cottage 4 12:00': [151, 161826, 0, 0],
  'high top before cottage 5 0:00': [178, 179277, 0, 0],
  'high top before cottage 5 12:00': [178, 179201, 0, 0],
  'high top before cottage 6 0:00': [175, 197062, 0, 0],
  'high top before cottage 6 12:00': [175, 197082, 0, 0],
  'high top before cottage 7 0:00': [170, 147725, 0, 0],
  'high top before cottage 7 12:00': [170, 147769, 0, 0],
  'high top before cottage 8 0:00': [181, 143849, 0, 0],
  'high top before cottage 8 12:00': [181, 144125, 0, 0],
  'high top come back from the crypt 0:00': [218, 179225, 0, 0],
  'high top come back from the crypt 12:00': [218, 179209, 0, 0],
  'high top come back from the forest 0:00': [175, 180072, 0, 0],
  'high top come back from the forest 12:00': [175, 180068, 0, 0],
  'high top in the home facing in 0:00': [463, 493321, 0, 0],
  'high top in the home facing in 12:00': [463, 493321, 0, 0],
  'high top in the library facing in 0:00': [278, 489298, 0, 0],
  'high top in the library facing in 12:00': [278, 489298, 0, 0],
  'high top in the merchant facing in 0:00': [385, 488723, 0, 0],
  'high top in the merchant facing in 12:00': [385, 488723, 0, 0],
  'high top in the records facing in 0:00': [467, 486835, 0, 0],
  'high top in the records facing in 12:00': [467, 486835, 0, 0],
  'high top in the tavern facing in 0:00': [225, 292472, 0, 0],
  'high top in the tavern facing in 12:00': [225, 292472, 0, 0],
  'high top in the trials facing in 0:00': [61, 114364, 0, 0],
  'high top in the trials facing in 12:00': [39, 69100, 0, 0],
  'high top in the trialsDeep facing in 0:00': [77, 280490, 0, 0],
  'high top in the trialsDeep facing in 12:00': [77, 280490, 0, 0],
  'high top square facing 0 0:00': [165, 159883, 0, 0],
  'high top square facing 0 12:00': [165, 159891, 0, 0],
  'verylow third at the way out to the crypt 0:00': [103, 209467, 0, 0],
  'verylow third at the way out to the crypt 12:00': [103, 209467, 0, 0],
  'verylow third at the way out to the forest 0:00': [102, 231841, 0, 0],
  'verylow third at the way out to the forest 12:00': [101, 231841, 0, 0],
  'verylow third before cottage 0 0:00': [239, 274591, 0, 0],
  'verylow third before cottage 0 12:00': [239, 274591, 0, 0],
  'verylow third before cottage 1 0:00': [94, 218080, 0, 0],
  'verylow third before cottage 1 12:00': [94, 218080, 0, 0],
  'verylow third before cottage 2 0:00': [103, 243473, 0, 0],
  'verylow third before cottage 2 12:00': [102, 243473, 0, 0],
  'verylow third before cottage 3 0:00': [115, 204332, 0, 0],
  'verylow third before cottage 3 12:00': [115, 204265, 0, 0],
  'verylow third before cottage 4 0:00': [115, 229111, 0, 0],
  'verylow third before cottage 4 12:00': [114, 229107, 0, 0],
  'verylow third before cottage 5 0:00': [142, 243567, 0, 0],
  'verylow third before cottage 5 12:00': [140, 243567, 0, 0],
  'verylow third before cottage 6 0:00': [114, 264758, 0, 0],
  'verylow third before cottage 6 12:00': [112, 264758, 0, 0],
  'verylow third before cottage 7 0:00': [161, 295926, 0, 0],
  'verylow third before cottage 7 12:00': [159, 296530, 0, 0],
  'verylow third before cottage 8 0:00': [202, 245508, 0, 0],
  'verylow third before cottage 8 12:00': [202, 245508, 0, 0],
  'verylow third come back from the crypt 0:00': [308, 357962, 0, 0],
  'verylow third come back from the crypt 12:00': [304, 357962, 0, 0],
  'verylow third come back from the forest 0:00': [384, 432627, 0, 0],
  'verylow third come back from the forest 12:00': [382, 432627, 0, 0],
  'verylow third in the hall facing out 0:00': [244, 216119, 0, 0],
  'verylow third in the hall facing out 12:00': [242, 216119, 0, 0],
  'verylow third in the hall facing the dais 0:00': [206, 163083, 0, 0],
  'verylow third in the hall facing the dais 12:00': [206, 163083, 0, 0],
  'verylow third in the home facing in 0:00': [306, 250411, 0, 0],
  'verylow third in the home facing in 12:00': [306, 250411, 0, 0],
  'verylow third in the home facing its door 0:00': [272, 331568, 0, 0],
  'verylow third in the home facing its door 12:00': [272, 331568, 0, 0],
  'verylow third in the library facing in 0:00': [201, 145056, 0, 0],
  'verylow third in the library facing in 12:00': [201, 145056, 0, 0],
  'verylow third in the library facing its door 0:00': [79, 75986, 0, 0],
  'verylow third in the library facing its door 12:00': [79, 75986, 0, 0],
  'verylow third in the merchant facing in 0:00': [343, 364165, 0, 0],
  'verylow third in the merchant facing in 12:00': [347, 364477, 0, 0],
  'verylow third in the merchant facing its door 0:00': [117, 248816, 0, 0],
  'verylow third in the merchant facing its door 12:00': [117, 248816, 0, 0],
  'verylow third in the records facing in 0:00': [529, 519099, 0, 0],
  'verylow third in the records facing in 12:00': [529, 519099, 0, 0],
  'verylow third in the records facing its door 0:00': [58, 51821, 0, 0],
  'verylow third in the records facing its door 12:00': [58, 51821, 0, 0],
  'verylow third in the tavern facing in 0:00': [194, 279113, 0, 0],
  'verylow third in the tavern facing in 12:00': [194, 279113, 0, 0],
  'verylow third in the tavern facing its door 0:00': [72, 109598, 0, 0],
  'verylow third in the tavern facing its door 12:00': [72, 109598, 0, 0],
  'verylow third in the trials facing in 0:00': [73, 268232, 0, 0],
  'verylow third in the trials facing in 12:00': [73, 268232, 0, 0],
  'verylow third in the trials facing its door 0:00': [72, 227658, 0, 0],
  'verylow third in the trials facing its door 12:00': [72, 227658, 0, 0],
  'verylow third in the trialsDeep facing in 0:00': [94, 310517, 0, 0],
  'verylow third in the trialsDeep facing in 12:00': [94, 310517, 0, 0],
  'verylow third in the trialsDeep facing its door 0:00': [54, 240538, 0, 0],
  'verylow third in the trialsDeep facing its door 12:00': [54, 240538, 0, 0],
  'verylow third square facing 0 0:00': [136, 217737, 0, 0],
  'verylow third square facing 0 12:00': [135, 217675, 0, 0],
  'verylow third square facing 135 0:00': [292, 285765, 0, 0],
  'verylow third square facing 135 12:00': [290, 285765, 0, 0],
  'verylow third square facing 180 0:00': [378, 527266, 0, 0],
  'verylow third square facing 180 12:00': [377, 527266, 0, 0],
  'verylow third square facing 225 0:00': [356, 516893, 0, 0],
  'verylow third square facing 225 12:00': [357, 516893, 0, 0],
  'verylow third square facing 270 0:00': [155, 211656, 0, 0],
  'verylow third square facing 270 12:00': [154, 211656, 0, 0],
  'verylow third square facing 315 0:00': [157, 226222, 0, 0],
  'verylow third square facing 315 12:00': [155, 226222, 0, 0],
  'verylow third square facing 45 0:00': [130, 231368, 0, 0],
  'verylow third square facing 45 12:00': [128, 231362, 0, 0],
  'verylow third square facing 90 0:00': [168, 234951, 0, 0],
  'verylow third square facing 90 12:00': [166, 234951, 0, 0],
  'verylow top before cottage 0 0:00': [95, 94415, 0, 0],
  'verylow top before cottage 0 12:00': [95, 94428, 0, 0],
  'verylow top before cottage 1 0:00': [73, 87610, 0, 0],
  'verylow top before cottage 1 12:00': [73, 87628, 0, 0],
  'verylow top before cottage 2 0:00': [96, 98948, 0, 0],
  'verylow top before cottage 2 12:00': [96, 98954, 0, 0],
  'verylow top before cottage 3 0:00': [105, 101007, 0, 0],
  'verylow top before cottage 3 12:00': [105, 101012, 0, 0],
  'verylow top before cottage 4 0:00': [98, 123719, 0, 0],
  'verylow top before cottage 4 12:00': [98, 123593, 0, 0],
  'verylow top before cottage 5 0:00': [110, 129703, 0, 0],
  'verylow top before cottage 5 12:00': [110, 129884, 0, 0],
  'verylow top before cottage 6 0:00': [104, 134665, 0, 0],
  'verylow top before cottage 6 12:00': [104, 134686, 0, 0],
  'verylow top before cottage 7 0:00': [103, 109370, 0, 0],
  'verylow top before cottage 7 12:00': [103, 109403, 0, 0],
  'verylow top before cottage 8 0:00': [101, 97391, 0, 0],
  'verylow top before cottage 8 12:00': [101, 97381, 0, 0],
  'verylow top come back from the crypt 0:00': [131, 134845, 0, 0],
  'verylow top come back from the crypt 12:00': [131, 134570, 0, 0],
  'verylow top come back from the forest 0:00': [116, 134889, 0, 0],
  'verylow top come back from the forest 12:00': [116, 134886, 0, 0],
  'verylow top in the home facing in 0:00': [477, 491808, 0, 0],
  'verylow top in the home facing in 12:00': [477, 491808, 0, 0],
  'verylow top in the library facing in 0:00': [293, 486313, 0, 0],
  'verylow top in the library facing in 12:00': [293, 486313, 0, 0],
  'verylow top in the merchant facing in 0:00': [393, 485426, 0, 0],
  'verylow top in the merchant facing in 12:00': [397, 485738, 0, 0],
  'verylow top in the records facing in 0:00': [490, 485322, 0, 0],
  'verylow top in the records facing in 12:00': [490, 485322, 0, 0],
  'verylow top in the tavern facing in 0:00': [228, 290899, 0, 0],
  'verylow top in the tavern facing in 12:00': [228, 290899, 0, 0],
  'verylow top in the trials facing in 0:00': [58, 114364, 0, 0],
  'verylow top in the trials facing in 12:00': [36, 69100, 0, 0],
  'verylow top in the trialsDeep facing in 0:00': [77, 277775, 0, 0],
  'verylow top in the trialsDeep facing in 12:00': [77, 277775, 0, 0],
  'verylow top square facing 0 0:00': [119, 128735, 0, 0],
  'verylow top square facing 0 12:00': [119, 128754, 0, 0],
};
