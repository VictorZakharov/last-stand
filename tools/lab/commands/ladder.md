# `lab ladder`

The hero as the ladder of detail draws him (`src/entities/models/heroLadder.ts`), at the heights a crowd of partners
stands on the screen (`--heights`, by default 400, 200, 100 and 50 px). At each height he's framed from the front by
the game's own camera, stood 4 m off with its lens narrowed to make him that tall (stood the whole distance off, past
7 m the camera was behind the crypt's wall), and drawn whole, whole again (the noise), and on each rung forced
(`HERO_LADDER.force`). Each rung's pixels apart from whole by more than 12 levels are counted as a share of him, and
the rung the ladder picks at that height at the game's own lens is held to 3%. Its canary: the coarsest rung at the
largest height must read past 3%. The sheet (`out/ladder/sheet.png`) shows each rung beside whole and where it's
apart, in red.

It also reads each painted merged slot's map as drawn on each rung (`page/rungSlide.ts`): at each kept triangle's
middle, the map's place it interpolates against the whole surface's at the nearest point on its triangles. Weighted by
its shape alone, a fifth of the warrior's face slid more than 2% of its map from rung 2 (1 cm): his eyes and brows
moved and a beard grew. Weighted by normals, colours and map places (`LOOK_WEIGHTS` in `simplifyIndex.ts`), a
twentieth. A slot whose map repeats or overlaps itself (some of the mage's and the ranger's small pieces) reads large
slides on rung 1 too: the measure can't tell its layers apart, so it's said, never judged.

`--tune heroLadder.forced=1` forces the merged slots alone, `2` his own pieces alone: the merged slots (the face, the
studs, the axe's edge) are what changes him.

What it read (the warrior, the 4070 Ti): rung 1 (main's far detail, 4 mm) 1.9 to 3.6% of his pixels apart at
400 to 50 px, the picked rungs 4.7% at 100 px (rung 2) and 7.2% at 50 (rung 3), so it fails its 3%: at those sizes his
face is 12 px and an eye a pixel, and the sheets show no difference to the eye. The limit is to be settled against
the pictures, not met by tuning the rungs.
