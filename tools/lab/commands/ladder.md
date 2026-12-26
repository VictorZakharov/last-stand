# `lab ladder`

The hero as the ladder of detail draws him (`src/entities/models/heroLadder.ts`), at the heights a crowd of partners
stands on the screen (`--heights`, by default 400, 200, 100 and 50 px). At each height he's framed from the front by the
game's own camera, stood 4 m off with its lens narrowed to make him that tall (stood the whole distance off, past 7 m
the camera was behind the crypt's wall), and drawn as the game draws him there, once he's settled
(`page/heroSettled.ts`), whole, whole again (the noise), and on each rung forced (`HERO_LADDER.force`). As he's played
the engine's pool draws all his slots at levels of its own, and a slot it draws takes no rung, so whole and the rungs
are drawn with the pool off: with it on, whole was the pool's level there and a rung forced reached the few slots it
leaves. Each frame's pixels apart from whole by more than 12 levels are counted as a share of him, and both he as played
and the rung the ladder picks at that height at the game's own lens are held to a limit for his height
(`page/ladderLimits.ts`): 3% at 400 px and over, 7% from 200, 10% from 100, 13% below. Its canaries: at every height him
whole but for the two parts of his merged body that show most (taken out of the scene) must read past that height's
limit, and the coarsest rung at the largest height past 3%. The sheet (`out/ladder/sheet.png`) shows each beside whole
and where it's apart, in red, and his face in a row of its own.

It also reads each painted merged slot's map as drawn on each rung (`page/rungSlide.ts`): at each kept triangle's
middle, the map's place it interpolates against the whole surface's at the nearest point on its triangles. Weighted by
its shape alone, a fifth of the warrior's face slid more than 2% of its map from rung 2 (1 cm): his eyes and brows
moved and a beard grew. Weighted by normals, colours and map places (`LOOK_WEIGHTS` in `simplifyIndex.ts`), a
twentieth. A slot whose map repeats or overlaps itself (some of the mage's and the ranger's small pieces) reads large
slides on rung 1 too: the measure can't tell its layers apart, so it's said, never judged.

`--tune heroLadder.forced=1` forces the merged slots alone, `2` his own pieces alone: the merged slots (the face, the
studs, the axe's edge) are what changes him.

What it read (December 2026, the lent 3060), each hero as played, then on the rung picked (rung 1 at 400 px, 2 at 200,
3 at 100 and 50):

| His height | Limit | Warrior | Mage | Ranger | The warrior's finest rung (4 mm) |
| --- | --- | --- | --- | --- | --- |
| 400 px | 3% | 2.3%, 2.3% | 2.7%, 2.7% | 2.8%, 2.8% | 2.3% |
| 200 px | 7% | 5.6%, 5.6% | 6.3%, 6.3% | 5.6%, 5.6% | 2.3% |
| 100 px | 10% | 8.3%, 9.2% | 8.5%, 8.5% | 8.2%, 8.2% | 2.7% |
| 50 px | 13% | 11.6%, 9.2% | 11.6%, 10.0% | 9.9%, 8.5% | 3.3% |

At 200 px the limit is the mage's: he loses there what the warrior does, his mouth and brows, and the owner, shown him
too (#1845), chose to leave him as he is. A rung coarser than the one picked still fails there on each of them (8.6% on
the warrior, 8.3 to 9.4% on the mage, 7.4% on the ranger).

**The mage's rungs aren't the same on every boot**: three runs drew him from 36,492, 22,417, 17,896 and 16,790
triangles on them, a fourth of the same code from 37,080, 23,061, 18,568 and 17,464 (whole, 135,808 each time), reading
6.1% at 200 px where the others read 6.3%. Both pass. The warrior and the ranger read alike on every run. Not found yet:
the difference is as large as a piece of some 700 triangles simplified less or not at all.

The warrior is 164,788 triangles whole and 50,766, 34,232, 25,286 and 15,986 on the rungs, which each line says. One
limit of 3% for every height failed at 200 px and under, and the limits by height were set from the pictures (#1842),
not met by tuning the rungs. A rung too coarse still fails at 400, 200 and 100 px (5.4, 8.6 and 11.5%); at 50 px the
coarsest reads 12.0% and passes, so what's caught there is a hero drawn worse than the ladder can, as with parts of him
gone (the canary's two: 34 to 36% on the warrior, 19 to 24% on the mage and the ranger; one alone read 10.9% on the
ranger at 50 px). A blind review of the pictures passed him at 400, 100 and 50 px and failed his face at 200 px as the
game draws it (his lip line gone, his shaded eye a dark block), where the finest rung passed; the owner, shown them,
chose to leave him as he is. Tried and not taken: his face held on rung 2 as closely as on rung 1 (`NEAR_FACE` in
`shadowDetail.ts`) brings his brows, eyes and lip line back at 200 px, 5.6% to 4.6%, for 2,500 triangles more a hero on
that rung; the other heights read the same. The rungs are made as the game boots, so `--tune` can't reach that one.
