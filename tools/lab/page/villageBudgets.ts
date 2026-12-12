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

/** draws, triangles, materials switched, programs switched */
export type Budget = [number, number, number, number];

/** each reading's budget, by its view, stand and hour */
// sorted
export const BUDGETS: Readonly<Record<string, Budget>> = {
  'high third at the way out to the crypt 0:00': [106, 723127, 0, 0],
  'high third at the way out to the crypt 12:00': [106, 723127, 0, 0],
  'high third at the way out to the forest 0:00': [115, 776273, 0, 0],
  'high third at the way out to the forest 12:00': [112, 776273, 0, 0],
  'high third before cottage 0 0:00': [230, 620642, 0, 0],
  'high third before cottage 0 12:00': [241, 637188, 0, 0],
  'high third before cottage 1 0:00': [114, 732067, 0, 0],
  'high third before cottage 1 12:00': [114, 732067, 0, 0],
  'high third before cottage 2 0:00': [112, 761141, 0, 0],
  'high third before cottage 2 12:00': [111, 761141, 0, 0],
  'high third before cottage 3 0:00': [136, 707641, 0, 0],
  'high third before cottage 3 12:00': [135, 714503, 0, 0],
  'high third before cottage 4 0:00': [162, 691829, 0, 0],
  'high third before cottage 4 12:00': [162, 694079, 0, 0],
  'high third before cottage 5 0:00': [209, 725582, 0, 0],
  'high third before cottage 5 12:00': [209, 727860, 0, 0],
  'high third before cottage 6 0:00': [124, 653994, 0, 0],
  'high third before cottage 6 12:00': [123, 653994, 0, 0],
  'high third before cottage 7 0:00': [139, 732267, 0, 0],
  'high third before cottage 7 12:00': [137, 728457, 0, 0],
  'high third before cottage 8 0:00': [189, 475646, 0, 0],
  'high third before cottage 8 12:00': [190, 475646, 0, 0],
  'high third come back from the crypt 0:00': [370, 740389, 0, 0],
  'high third come back from the crypt 12:00': [368, 742667, 0, 0],
  'high third come back from the forest 0:00': [383, 711678, 0, 0],
  'high third come back from the forest 12:00': [383, 713956, 0, 0],
  'high third in the hall facing out 0:00': [288, 592925, 0, 0],
  'high third in the hall facing out 12:00': [285, 595203, 0, 0],
  'high third in the hall facing the dais 0:00': [223, 420950, 0, 0],
  'high third in the hall facing the dais 12:00': [223, 420950, 0, 0],
  'high third in the home facing in 0:00': [147, 209338, 0, 0],
  'high third in the home facing in 12:00': [147, 209338, 0, 0],
  'high third in the home facing its door 0:00': [146, 217635, 0, 0],
  'high third in the home facing its door 12:00': [146, 217635, 0, 0],
  'high third in the library facing in 0:00': [187, 287653, 0, 0],
  'high third in the library facing in 12:00': [187, 287653, 0, 0],
  'high third in the library facing its door 0:00': [85, 221191, 0, 0],
  'high third in the library facing its door 12:00': [85, 221191, 0, 0],
  'high third in the merchant facing in 0:00': [315, 417866, 0, 0],
  'high third in the merchant facing in 12:00': [315, 417866, 0, 0],
  'high third in the merchant facing its door 0:00': [80, 237467, 0, 0],
  'high third in the merchant facing its door 12:00': [80, 237467, 0, 0],
  'high third in the records facing in 0:00': [236, 251712, 0, 0],
  'high third in the records facing in 12:00': [236, 251712, 0, 0],
  'high third in the records facing its door 0:00': [64, 181964, 0, 0],
  'high third in the records facing its door 12:00': [64, 181964, 0, 0],
  'high third in the tavern facing in 0:00': [155, 228902, 0, 0],
  'high third in the tavern facing in 12:00': [155, 228902, 0, 0],
  'high third in the tavern facing its door 0:00': [73, 191685, 0, 0],
  'high third in the tavern facing its door 12:00': [73, 191685, 0, 0],
  'high third square facing 0 0:00': [189, 755260, 0, 0],
  'high third square facing 0 12:00': [189, 757486, 0, 0],
  'high third square facing 135 0:00': [306, 720417, 0, 0],
  'high third square facing 135 12:00': [305, 722695, 0, 0],
  'high third square facing 180 0:00': [382, 870014, 0, 0],
  'high third square facing 180 12:00': [384, 872292, 0, 0],
  'high third square facing 225 0:00': [381, 818745, 0, 0],
  'high third square facing 225 12:00': [387, 821023, 0, 0],
  'high third square facing 270 0:00': [187, 775538, 0, 0],
  'high third square facing 270 12:00': [188, 777816, 0, 0],
  'high third square facing 315 0:00': [192, 754196, 0, 0],
  'high third square facing 315 12:00': [189, 756474, 0, 0],
  'high third square facing 45 0:00': [202, 781096, 0, 0],
  'high third square facing 45 12:00': [202, 783374, 0, 0],
  'high third square facing 90 0:00': [211, 751222, 0, 0],
  'high third square facing 90 12:00': [210, 753500, 0, 0],
  'high top before cottage 0 0:00': [161, 177564, 0, 0],
  'high top before cottage 0 12:00': [163, 179862, 0, 0],
  'high top before cottage 1 0:00': [116, 195254, 0, 0],
  'high top before cottage 1 12:00': [116, 195310, 0, 0],
  'high top before cottage 2 0:00': [150, 184358, 0, 0],
  'high top before cottage 2 12:00': [150, 184046, 0, 0],
  'high top before cottage 3 0:00': [161, 207983, 0, 0],
  'high top before cottage 3 12:00': [163, 210273, 0, 0],
  'high top before cottage 4 0:00': [161, 199097, 0, 0],
  'high top before cottage 4 12:00': [163, 198707, 0, 0],
  'high top before cottage 5 0:00': [156, 199447, 0, 0],
  'high top before cottage 5 12:00': [158, 201653, 0, 0],
  'high top before cottage 6 0:00': [152, 221272, 0, 0],
  'high top before cottage 6 12:00': [154, 223558, 0, 0],
  'high top before cottage 7 0:00': [149, 166264, 0, 0],
  'high top before cottage 7 12:00': [149, 166424, 0, 0],
  'high top before cottage 8 0:00': [171, 167148, 0, 0],
  'high top before cottage 8 12:00': [181, 183978, 0, 0],
  'high top come back from the crypt 0:00': [190, 190345, 0, 0],
  'high top come back from the crypt 12:00': [192, 192607, 0, 0],
  'high top come back from the forest 0:00': [174, 212849, 0, 0],
  'high top come back from the forest 12:00': [176, 215123, 0, 0],
  'high top in the home facing in 0:00': [210, 148671, 0, 0],
  'high top in the home facing in 12:00': [210, 148671, 0, 0],
  'high top in the library facing in 0:00': [247, 329618, 0, 0],
  'high top in the library facing in 12:00': [247, 329618, 0, 0],
  'high top in the merchant facing in 0:00': [340, 343501, 0, 0],
  'high top in the merchant facing in 12:00': [340, 343501, 0, 0],
  'high top in the records facing in 0:00': [223, 151213, 0, 0],
  'high top in the records facing in 12:00': [223, 151213, 0, 0],
  'high top in the tavern facing in 0:00': [159, 130382, 0, 0],
  'high top in the tavern facing in 12:00': [159, 130382, 0, 0],
  'high top square facing 0 0:00': [185, 194544, 0, 0],
  'high top square facing 0 12:00': [187, 196838, 0, 0],
  'verylow third at the way out to the crypt 0:00': [100, 344070, 0, 0],
  'verylow third at the way out to the crypt 12:00': [100, 344070, 0, 0],
  'verylow third at the way out to the forest 0:00': [98, 369007, 0, 0],
  'verylow third at the way out to the forest 12:00': [97, 369007, 0, 0],
  'verylow third before cottage 0 0:00': [207, 349937, 0, 0],
  'verylow third before cottage 0 12:00': [217, 366483, 0, 0],
  'verylow third before cottage 1 0:00': [94, 359417, 0, 0],
  'verylow third before cottage 1 12:00': [94, 359417, 0, 0],
  'verylow third before cottage 2 0:00': [96, 373120, 0, 0],
  'verylow third before cottage 2 12:00': [95, 373120, 0, 0],
  'verylow third before cottage 3 0:00': [111, 338676, 0, 0],
  'verylow third before cottage 3 12:00': [111, 338547, 0, 0],
  'verylow third before cottage 4 0:00': [145, 360562, 0, 0],
  'verylow third before cottage 4 12:00': [146, 362839, 0, 0],
  'verylow third before cottage 5 0:00': [190, 376125, 0, 0],
  'verylow third before cottage 5 12:00': [191, 378403, 0, 0],
  'verylow third before cottage 6 0:00': [108, 359076, 0, 0],
  'verylow third before cottage 6 12:00': [107, 359076, 0, 0],
  'verylow third before cottage 7 0:00': [123, 373462, 0, 0],
  'verylow third before cottage 7 12:00': [121, 374057, 0, 0],
  'verylow third before cottage 8 0:00': [165, 319732, 0, 0],
  'verylow third before cottage 8 12:00': [165, 319732, 0, 0],
  'verylow third come back from the crypt 0:00': [348, 434492, 0, 0],
  'verylow third come back from the crypt 12:00': [346, 436770, 0, 0],
  'verylow third come back from the forest 0:00': [363, 442177, 0, 0],
  'verylow third come back from the forest 12:00': [363, 444455, 0, 0],
  'verylow third in the hall facing out 0:00': [265, 365006, 0, 0],
  'verylow third in the hall facing out 12:00': [265, 367284, 0, 0],
  'verylow third in the hall facing the dais 0:00': [201, 376216, 0, 0],
  'verylow third in the hall facing the dais 12:00': [201, 376216, 0, 0],
  'verylow third in the home facing in 0:00': [147, 209338, 0, 0],
  'verylow third in the home facing in 12:00': [147, 209338, 0, 0],
  'verylow third in the home facing its door 0:00': [154, 217635, 0, 0],
  'verylow third in the home facing its door 12:00': [154, 217635, 0, 0],
  'verylow third in the library facing in 0:00': [195, 287653, 0, 0],
  'verylow third in the library facing in 12:00': [195, 287653, 0, 0],
  'verylow third in the library facing its door 0:00': [85, 221191, 0, 0],
  'verylow third in the library facing its door 12:00': [85, 221191, 0, 0],
  'verylow third in the merchant facing in 0:00': [326, 417866, 0, 0],
  'verylow third in the merchant facing in 12:00': [326, 417866, 0, 0],
  'verylow third in the merchant facing its door 0:00': [80, 237467, 0, 0],
  'verylow third in the merchant facing its door 12:00': [80, 237467, 0, 0],
  'verylow third in the records facing in 0:00': [242, 251712, 0, 0],
  'verylow third in the records facing in 12:00': [242, 251712, 0, 0],
  'verylow third in the records facing its door 0:00': [65, 181964, 0, 0],
  'verylow third in the records facing its door 12:00': [65, 181964, 0, 0],
  'verylow third in the tavern facing in 0:00': [158, 228902, 0, 0],
  'verylow third in the tavern facing in 12:00': [158, 228902, 0, 0],
  'verylow third in the tavern facing its door 0:00': [73, 191685, 0, 0],
  'verylow third in the tavern facing its door 12:00': [73, 191685, 0, 0],
  'verylow third square facing 0 0:00': [172, 343912, 0, 0],
  'verylow third square facing 0 12:00': [173, 345998, 0, 0],
  'verylow third square facing 135 0:00': [286, 373913, 0, 0],
  'verylow third square facing 135 12:00': [286, 376191, 0, 0],
  'verylow third square facing 180 0:00': [363, 516985, 0, 0],
  'verylow third square facing 180 12:00': [364, 519263, 0, 0],
  'verylow third square facing 225 0:00': [357, 511694, 0, 0],
  'verylow third square facing 225 12:00': [360, 513972, 0, 0],
  'verylow third square facing 270 0:00': [165, 350357, 0, 0],
  'verylow third square facing 270 12:00': [166, 352635, 0, 0],
  'verylow third square facing 315 0:00': [168, 342833, 0, 0],
  'verylow third square facing 315 12:00': [168, 345111, 0, 0],
  'verylow third square facing 45 0:00': [182, 346324, 0, 0],
  'verylow third square facing 45 12:00': [183, 348602, 0, 0],
  'verylow third square facing 90 0:00': [195, 340813, 0, 0],
  'verylow third square facing 90 12:00': [196, 343091, 0, 0],
  'verylow top before cottage 0 0:00': [106, 136174, 0, 0],
  'verylow top before cottage 0 12:00': [108, 138454, 0, 0],
  'verylow top before cottage 1 0:00': [73, 131645, 0, 0],
  'verylow top before cottage 1 12:00': [73, 131649, 0, 0],
  'verylow top before cottage 2 0:00': [89, 125564, 0, 0],
  'verylow top before cottage 2 12:00': [89, 125575, 0, 0],
  'verylow top before cottage 3 0:00': [104, 136454, 0, 0],
  'verylow top before cottage 3 12:00': [114, 153004, 0, 0],
  'verylow top before cottage 4 0:00': [115, 156312, 0, 0],
  'verylow top before cottage 4 12:00': [117, 158456, 0, 0],
  'verylow top before cottage 5 0:00': [112, 148336, 0, 0],
  'verylow top before cottage 5 12:00': [114, 150601, 0, 0],
  'verylow top before cottage 6 0:00': [104, 155215, 0, 0],
  'verylow top before cottage 6 12:00': [106, 157517, 0, 0],
  'verylow top before cottage 7 0:00': [88, 126484, 0, 0],
  'verylow top before cottage 7 12:00': [88, 126695, 0, 0],
  'verylow top before cottage 8 0:00': [101, 121630, 0, 0],
  'verylow top before cottage 8 12:00': [111, 138492, 0, 0],
  'verylow top come back from the crypt 0:00': [125, 146555, 0, 0],
  'verylow top come back from the crypt 12:00': [127, 148810, 0, 0],
  'verylow top come back from the forest 0:00': [122, 160199, 0, 0],
  'verylow top come back from the forest 12:00': [124, 162463, 0, 0],
  'verylow top in the home facing in 0:00': [215, 148671, 0, 0],
  'verylow top in the home facing in 12:00': [215, 148671, 0, 0],
  'verylow top in the library facing in 0:00': [262, 329618, 0, 0],
  'verylow top in the library facing in 12:00': [262, 329618, 0, 0],
  'verylow top in the merchant facing in 0:00': [352, 343501, 0, 0],
  'verylow top in the merchant facing in 12:00': [352, 343501, 0, 0],
  'verylow top in the records facing in 0:00': [235, 151213, 0, 0],
  'verylow top in the records facing in 12:00': [235, 151213, 0, 0],
  'verylow top in the tavern facing in 0:00': [163, 130382, 0, 0],
  'verylow top in the tavern facing in 12:00': [163, 130382, 0, 0],
  'verylow top square facing 0 0:00': [147, 164288, 0, 0],
  'verylow top square facing 0 12:00': [149, 166584, 0, 0],
};
