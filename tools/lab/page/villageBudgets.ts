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

/** draws, triangles, materials switched, programs switched */
export type Budget = [number, number, number, number];

/** each reading's budget, by its view, stand and hour */
// sorted
export const BUDGETS: Readonly<Record<string, Budget>> = {
  'high third at the way out to the crypt 0:00': [149, 1327881, 0, 0],
  'high third at the way out to the crypt 12:00': [149, 1327881, 0, 0],
  'high third at the way out to the forest 0:00': [162, 1367277, 0, 0],
  'high third at the way out to the forest 12:00': [162, 1367277, 0, 0],
  'high third before cottage 0 0:00': [302, 1076951, 0, 0],
  'high third before cottage 0 12:00': [304, 1079229, 0, 0],
  'high third before cottage 1 0:00': [129, 953049, 0, 0],
  'high third before cottage 1 12:00': [129, 953049, 0, 0],
  'high third before cottage 2 0:00': [181, 1378143, 0, 0],
  'high third before cottage 2 12:00': [181, 1378143, 0, 0],
  'high third before cottage 3 0:00': [208, 1344245, 0, 0],
  'high third before cottage 3 12:00': [207, 1344245, 0, 0],
  'high third before cottage 4 0:00': [217, 1175637, 0, 0],
  'high third before cottage 4 12:00': [214, 1177915, 0, 0],
  'high third before cottage 5 0:00': [237, 1201169, 0, 0],
  'high third before cottage 5 12:00': [233, 1203447, 0, 0],
  'high third before cottage 6 0:00': [188, 1184631, 0, 0],
  'high third before cottage 6 12:00': [188, 1186909, 0, 0],
  'high third before cottage 7 0:00': [198, 1233680, 0, 0],
  'high third before cottage 7 12:00': [208, 1250226, 0, 0],
  'high third come back from the crypt 0:00': [388, 1320138, 0, 0],
  'high third come back from the crypt 12:00': [386, 1322416, 0, 0],
  'high third come back from the forest 0:00': [407, 1254801, 0, 0],
  'high third come back from the forest 12:00': [407, 1257079, 0, 0],
  'high third in the hall facing out 0:00': [339, 810448, 0, 0],
  'high third in the hall facing out 12:00': [334, 812726, 0, 0],
  'high third in the hall facing the dais 0:00': [333, 417853, 0, 0],
  'high third in the hall facing the dais 12:00': [333, 417853, 0, 0],
  'high third in the library facing in 0:00': [203, 279137, 0, 0],
  'high third in the library facing in 12:00': [203, 279137, 0, 0],
  'high third in the library facing its door 0:00': [222, 289515, 0, 0],
  'high third in the library facing its door 12:00': [226, 290423, 0, 0],
  'high third in the merchant facing in 0:00': [320, 372754, 0, 0],
  'high third in the merchant facing in 12:00': [320, 372754, 0, 0],
  'high third in the merchant facing its door 0:00': [205, 322511, 0, 0],
  'high third in the merchant facing its door 12:00': [207, 323143, 0, 0],
  'high third in the records facing in 0:00': [126, 186293, 0, 0],
  'high third in the records facing in 12:00': [126, 186293, 0, 0],
  'high third in the records facing its door 0:00': [141, 193067, 0, 0],
  'high third in the records facing its door 12:00': [141, 193175, 0, 0],
  'high third in the tavern facing in 0:00': [304, 335710, 0, 0],
  'high third in the tavern facing in 12:00': [304, 335710, 0, 0],
  'high third in the tavern facing its door 0:00': [139, 232999, 0, 0],
  'high third in the tavern facing its door 12:00': [172, 246127, 0, 0],
  'high third square facing 0 0:00': [222, 1224965, 0, 0],
  'high third square facing 0 12:00': [220, 1212475, 0, 0],
  'high third square facing 135 0:00': [344, 1295570, 0, 0],
  'high third square facing 135 12:00': [344, 1297848, 0, 0],
  'high third square facing 180 0:00': [434, 1446080, 0, 0],
  'high third square facing 180 12:00': [434, 1448358, 0, 0],
  'high third square facing 225 0:00': [428, 1324210, 0, 0],
  'high third square facing 225 12:00': [431, 1326488, 0, 0],
  'high third square facing 270 0:00': [231, 1299947, 0, 0],
  'high third square facing 270 12:00': [232, 1302225, 0, 0],
  'high third square facing 315 0:00': [228, 1172957, 0, 0],
  'high third square facing 315 12:00': [227, 1175235, 0, 0],
  'high third square facing 45 0:00': [228, 1364782, 0, 0],
  'high third square facing 45 12:00': [226, 1367770, 0, 0],
  'high third square facing 90 0:00': [247, 1352897, 0, 0],
  'high third square facing 90 12:00': [245, 1355175, 0, 0],
  'high top before cottage 0 0:00': [204, 278271, 0, 0],
  'high top before cottage 0 12:00': [204, 280549, 0, 0],
  'high top before cottage 1 0:00': [123, 293515, 0, 0],
  'high top before cottage 1 12:00': [123, 293515, 0, 0],
  'high top before cottage 2 0:00': [201, 281807, 0, 0],
  'high top before cottage 2 12:00': [201, 281807, 0, 0],
  'high top before cottage 3 0:00': [197, 314542, 0, 0],
  'high top before cottage 3 12:00': [197, 316820, 0, 0],
  'high top before cottage 4 0:00': [190, 296613, 0, 0],
  'high top before cottage 4 12:00': [190, 304103, 0, 0],
  'high top before cottage 5 0:00': [184, 298145, 0, 0],
  'high top before cottage 5 12:00': [186, 301585, 0, 0],
  'high top before cottage 6 0:00': [197, 321789, 0, 0],
  'high top before cottage 6 12:00': [197, 324067, 0, 0],
  'high top before cottage 7 0:00': [210, 293865, 0, 0],
  'high top before cottage 7 12:00': [209, 301807, 0, 0],
  'high top come back from the crypt 0:00': [230, 297327, 0, 0],
  'high top come back from the crypt 12:00': [231, 299621, 0, 0],
  'high top come back from the forest 0:00': [198, 311693, 0, 0],
  'high top come back from the forest 12:00': [196, 315327, 0, 0],
  'high top in the library facing in 0:00': [253, 270137, 0, 0],
  'high top in the library facing in 12:00': [253, 270137, 0, 0],
  'high top in the merchant facing in 0:00': [363, 305198, 0, 0],
  'high top in the merchant facing in 12:00': [363, 305198, 0, 0],
  'high top in the records facing in 0:00': [149, 97233, 0, 0],
  'high top in the records facing in 12:00': [149, 97233, 0, 0],
  'high top in the tavern facing in 0:00': [328, 247721, 0, 0],
  'high top in the tavern facing in 12:00': [328, 247721, 0, 0],
  'high top square facing 0 0:00': [240, 337646, 0, 0],
  'high top square facing 0 12:00': [242, 340008, 0, 0],
  'verylow third at the way out to the crypt 0:00': [147, 576177, 0, 0],
  'verylow third at the way out to the crypt 12:00': [147, 576177, 0, 0],
  'verylow third at the way out to the forest 0:00': [159, 596015, 0, 0],
  'verylow third at the way out to the forest 12:00': [159, 596015, 0, 0],
  'verylow third before cottage 0 0:00': [305, 675107, 0, 0],
  'verylow third before cottage 0 12:00': [305, 677385, 0, 0],
  'verylow third before cottage 1 0:00': [105, 496203, 0, 0],
  'verylow third before cottage 1 12:00': [105, 496203, 0, 0],
  'verylow third before cottage 2 0:00': [181, 538905, 0, 0],
  'verylow third before cottage 2 12:00': [181, 538905, 0, 0],
  'verylow third before cottage 3 0:00': [196, 599301, 0, 0],
  'verylow third before cottage 3 12:00': [194, 599301, 0, 0],
  'verylow third before cottage 4 0:00': [217, 606429, 0, 0],
  'verylow third before cottage 4 12:00': [215, 608707, 0, 0],
  'verylow third before cottage 5 0:00': [237, 615137, 0, 0],
  'verylow third before cottage 5 12:00': [233, 617415, 0, 0],
  'verylow third before cottage 6 0:00': [187, 552601, 0, 0],
  'verylow third before cottage 6 12:00': [187, 554879, 0, 0],
  'verylow third before cottage 7 0:00': [200, 563444, 0, 0],
  'verylow third before cottage 7 12:00': [210, 579990, 0, 0],
  'verylow third come back from the crypt 0:00': [385, 714626, 0, 0],
  'verylow third come back from the crypt 12:00': [381, 716904, 0, 0],
  'verylow third come back from the forest 0:00': [407, 712467, 0, 0],
  'verylow third come back from the forest 12:00': [407, 714745, 0, 0],
  'verylow third in the hall facing out 0:00': [337, 476200, 0, 0],
  'verylow third in the hall facing out 12:00': [331, 478478, 0, 0],
  'verylow third in the hall facing the dais 0:00': [333, 370413, 0, 0],
  'verylow third in the hall facing the dais 12:00': [333, 370413, 0, 0],
  'verylow third in the library facing in 0:00': [203, 279137, 0, 0],
  'verylow third in the library facing in 12:00': [203, 279137, 0, 0],
  'verylow third in the library facing its door 0:00': [222, 289515, 0, 0],
  'verylow third in the library facing its door 12:00': [226, 290423, 0, 0],
  'verylow third in the merchant facing in 0:00': [321, 372754, 0, 0],
  'verylow third in the merchant facing in 12:00': [321, 372754, 0, 0],
  'verylow third in the merchant facing its door 0:00': [206, 322511, 0, 0],
  'verylow third in the merchant facing its door 12:00': [208, 323143, 0, 0],
  'verylow third in the records facing in 0:00': [126, 186293, 0, 0],
  'verylow third in the records facing in 12:00': [126, 186293, 0, 0],
  'verylow third in the records facing its door 0:00': [141, 193067, 0, 0],
  'verylow third in the records facing its door 12:00': [141, 193175, 0, 0],
  'verylow third in the tavern facing in 0:00': [304, 335710, 0, 0],
  'verylow third in the tavern facing in 12:00': [304, 335710, 0, 0],
  'verylow third in the tavern facing its door 0:00': [192, 315495, 0, 0],
  'verylow third in the tavern facing its door 12:00': [197, 316543, 0, 0],
  'verylow third square facing 0 0:00': [221, 600169, 0, 0],
  'verylow third square facing 0 12:00': [217, 599279, 0, 0],
  'verylow third square facing 135 0:00': [344, 665854, 0, 0],
  'verylow third square facing 135 12:00': [344, 668132, 0, 0],
  'verylow third square facing 180 0:00': [436, 818932, 0, 0],
  'verylow third square facing 180 12:00': [436, 821210, 0, 0],
  'verylow third square facing 225 0:00': [431, 778592, 0, 0],
  'verylow third square facing 225 12:00': [431, 780870, 0, 0],
  'verylow third square facing 270 0:00': [232, 575231, 0, 0],
  'verylow third square facing 270 12:00': [230, 577509, 0, 0],
  'verylow third square facing 315 0:00': [226, 574645, 0, 0],
  'verylow third square facing 315 12:00': [224, 576923, 0, 0],
  'verylow third square facing 45 0:00': [228, 569869, 0, 0],
  'verylow third square facing 45 12:00': [227, 573507, 0, 0],
  'verylow third square facing 90 0:00': [247, 579339, 0, 0],
  'verylow third square facing 90 12:00': [245, 581617, 0, 0],
  'verylow top before cottage 0 0:00': [206, 236541, 0, 0],
  'verylow top before cottage 0 12:00': [206, 239182, 0, 0],
  'verylow top before cottage 1 0:00': [81, 231668, 0, 0],
  'verylow top before cottage 1 12:00': [81, 232200, 0, 0],
  'verylow top before cottage 2 0:00': [202, 221343, 0, 0],
  'verylow top before cottage 2 12:00': [202, 221318, 0, 0],
  'verylow top before cottage 3 0:00': [189, 257067, 0, 0],
  'verylow top before cottage 3 12:00': [189, 259747, 0, 0],
  'verylow top before cottage 4 0:00': [191, 252439, 0, 0],
  'verylow top before cottage 4 12:00': [191, 254304, 0, 0],
  'verylow top before cottage 5 0:00': [184, 250898, 0, 0],
  'verylow top before cottage 5 12:00': [185, 253156, 0, 0],
  'verylow top before cottage 6 0:00': [196, 258992, 0, 0],
  'verylow top before cottage 6 12:00': [196, 260907, 0, 0],
  'verylow top before cottage 7 0:00': [212, 241453, 0, 0],
  'verylow top before cottage 7 12:00': [211, 242008, 0, 0],
  'verylow top come back from the crypt 0:00': [232, 251933, 0, 0],
  'verylow top come back from the crypt 12:00': [233, 254590, 0, 0],
  'verylow top come back from the forest 0:00': [193, 260076, 0, 0],
  'verylow top come back from the forest 12:00': [191, 263504, 0, 0],
  'verylow top in the library facing in 0:00': [253, 270137, 0, 0],
  'verylow top in the library facing in 12:00': [253, 270137, 0, 0],
  'verylow top in the merchant facing in 0:00': [364, 305198, 0, 0],
  'verylow top in the merchant facing in 12:00': [364, 305198, 0, 0],
  'verylow top in the records facing in 0:00': [149, 97233, 0, 0],
  'verylow top in the records facing in 12:00': [149, 97233, 0, 0],
  'verylow top in the tavern facing in 0:00': [328, 247721, 0, 0],
  'verylow top in the tavern facing in 12:00': [328, 247721, 0, 0],
  'verylow top square facing 0 0:00': [242, 286110, 0, 0],
  'verylow top square facing 0 12:00': [244, 287383, 0, 0],
};
