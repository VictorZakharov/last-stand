# `lab ladder`

The hero as the ladder of detail draws him (`src/entities/models/heroLadder.ts`), at the heights a crowd of partners
stands on the screen (`--heights`, by default 400, 200, 100 and 50 px). At each height he's framed from the front by
the game's own camera, stood 4 m off with its lens narrowed to make him that tall (stood the whole distance off, past
7 m the camera was behind the crypt's wall), and drawn as the game draws him there, once he's settled
(`page/heroSettled.ts`), whole, whole again (the noise), and on each rung forced (`HERO_LADDER.force`). As he's
played the engine's pool draws all his slots at levels of its own, and a slot it draws takes no rung, so whole and the
rungs are drawn with the pool off: with it on, whole was the pool's level there and a rung forced reached the few
slots it leaves. Each frame's pixels apart from whole by more than 12 levels are counted as a share of him, and both
he as played and the rung the ladder picks at that height at the game's own lens are held to 3%. Its canary: the
coarsest rung at the largest height must read past 3%. The sheet (`out/ladder/sheet.png`) shows each beside whole and
where it's apart, in red, and his face in a row of its own.

It also reads each painted merged slot's map as drawn on each rung (`page/rungSlide.ts`): at each kept triangle's
middle, the map's place it interpolates against the whole surface's at the nearest point on its triangles. Weighted by
its shape alone, a fifth of the warrior's face slid more than 2% of its map from rung 2 (1 cm): his eyes and brows
moved and a beard grew. Weighted by normals, colours and map places (`LOOK_WEIGHTS` in `simplifyIndex.ts`), a
twentieth. A slot whose map repeats or overlaps itself (some of the mage's and the ranger's small pieces) reads large
slides on rung 1 too: the measure can't tell its layers apart, so it's said, never judged.

`--tune heroLadder.forced=1` forces the merged slots alone, `2` his own pieces alone: the merged slots (the face, the
studs, the axe's edge) are what changes him.

What it read (the warrior, December 2026, the lent 3060):

| His height | As played | The rung picked | The finest rung (4 mm) |
| --- | --- | --- | --- |
| 400 px | 2.3% | 2.3% (rung 1) | 2.3% |
| 200 px | 5.6% | 5.6% (rung 2) | 2.3% |
| 100 px | 8.3% | 9.2% (rung 3) | 2.7% |
| 50 px | 11.6% | 9.2% (rung 3) | 3.3% |

He's 164,788 triangles whole and 50,766, 34,232, 25,286 and 15,986 on the rungs, which each line says. So it fails its
3% at 200 px and under. The limit is to be settled against the pictures, not met by tuning the rungs. A blind review of
them passed him at 400, 100 and 50 px and failed his face at 200 px as the game draws it (his lip line gone, his shaded
eye a dark block), where the finest rung passed. Tried: his face held on rung 2 as closely as on rung 1 (`NEAR_FACE` in
`shadowDetail.ts`) brings his brows, eyes and lip line back at 200 px, 5.6% to 4.6%, for 2,500 triangles more a hero on
that rung; the other heights read the same. The rungs are made as the game boots, so `--tune` can't reach that one.
