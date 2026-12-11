# The Deepstone Guardian's model and its Sentinels'

`src/entities/models/deepstone.ts`, moved out of `src/entities/models/AGENTS.md` as that passed 60k characters. The
Guardian's behaviour is `src/entities/deepstone.ts` (`src/entities/AGENTS.md`), its fight `src/game/trialFight.ts`, and
`npm run lab -- trialfight` pictures and measures it (`tools/lab/page/TRIALS.md`).

The Deepstone Guardian and its Sentinels, after Kenneth's reference picture (a massive armoured
knight of carved slate edged in gold). Round 12 read as "stacked tubes with loose hoops floating round it",
round 13 (from Kenneth: "need a better model") as smooth, rounded and plain. Its armour is turned shells
(`shell`: a lathe's section moved by a rule, `oval`) with hard creases where a plate turns (a profile point
marked `1` is doubled; never at either end, where the doubled ring touches only the empty band and its normal is
zero, drawn black), each gold edge cut from its shell's own rule (`edge`) so it lies on the rim. Limbs are
banded in lames lipped over the next (`lames`), light and dark in turn so the forms part in the cave's light,
with no gold round them: a gold ring on every lame read as hoops again. A plate round part of a limb (a
pauldron's lames, the tassets) turns only part way and hugs it; turned whole round the shoulder, its front
floated over the chest as a gold bar. Flat plates with pointed tips (the tabards, the knee diamond, the
flanges, the brow, the crest) are bevelled outlines (`slab`), their extrusion's groups cleared (one material).
The swirls are one height drawn once (`carving`: five scrolls a tile, each a spiral with a tail curling off),
made a normal map and baked into the colour map as a carving lit from above over a mottle of stone
(`slateMaps`, 512² each: 1 MB apiece on the GPU, the glow map 256²); every shell's uvs are laid by its size
(`layUV`, `TILE`) with an offset of its own, so a swirl is one size everywhere and no two plates are stamped
alike. A square root of a share a hair under 0 made the mask's normals NaN, a black face under any light:
clamp it. Pink and blue crystals (the shard fan's colours) grow out of its back, pauldrons and vambraces, lit
so their facets show. The Guardian is 28.3k triangles in 72 meshes, a Sentinel 24.5k (`lab live eval`, by
geometry). The sculpt's cache is the page's: `lab live` keeps its first build through a change, so stop and
start it to see one. The crypt's moon lights the Guardian from behind in `lab live` (its face black there,
lit in the chamber): judge it in the chamber with `lab trialfight` (`trial-deepstone-whole`, `trial-deepstone-close`).
Both kneel asleep (`kneel`: down on one knee, bowed over the other) and wake on `WAKE`'s beats (the helm
lifting and the slit kindling, a shudder, rising off the knee, settled), their legs planted by the leg IK from
the rise on (`legW`). `GUARDIAN_WALK` brings the old walk back for the lab's canary (its cycle snapped, `ik` 0
the feet left to the cycle): `lab trialfight`'s walk reads both guardians' ankles (`trial-sentinel-wakes-N`).

Round 18 (Kenneth: "a more detailed model"): runes of its light cut into the plates (`runeShape`: three or four
straight strokes a rune, seeded, in `slit`) down the vambraces, the greaves and the gauntlets' backs, each finger's
two segments plated with a gold spike on each knuckle, a ring of runes in gold rims between the shoulder blades with
a spine of ridged plates below it, and on the Guardian two lanterns of its light hung on short chains from its belt
behind the tassets (`LANTERN_HANG`, a third larger than first drawn, swung by its stride). No material of their own
(nothing to compile). A Sentinel holds a stone in its right fist at no size but through its throw (`held`,
`userData.stone`: a slab of its slate crossed by three thin slabs of its light standing out of its faces; a glow
inside it was hidden), and what flies is drawn from its meshes. Its poses: `slash` (the gauntlet wound back and
across, swept out through the arc), `hurl` (bent to tear the stone up, drawn back over the shoulder, flung over),
and the Guardian's `smite` (fists locked over the helm, a tremor at the top, hammered down into a lunge; its carvings
traced and its lantern blazing, `GREAT`, `blaze`). The Sentinel's hits are read off `SENTINEL`
(`SENTINEL_HITS`): its own blows aren't the boss kit's. A tasset follows a thigh swung back by `TASSET_BACK`: held
still, it met the thigh by 1.5 cm in a walk's frame.

Round 16 (Kenneth's pictures from behind and below): a shell of one surface showed its inside from there, culled or
drawn black, so the gold rims floated round the limbs as hoops and the part-turned lames read as black flaps. Every
shell has a wall now (`WALL`, 7% of its radius: its profile runs back down inside and closes across its foot), the
the Deep over his shoulder, its four Sentinels in view, 734k triangles to 791k (`lab trialfight`). The relief swirls lie half sunk in the plate along its normal (`SUNK`): lifted
2% of the radius off it, they stood off as loose tubes. The sabatons' toes are rounded and broad ("very pointy
toes"). The guardians stood in a crouch: the rig's hips are its legs' length over the floor, and the sabatons lift
the ankles some 0.16 (rig units) off it, so the IK bent the knees 55 degrees on a planted foot; the hips stand
`STAND_UP` (0.13) higher, which `kneel` takes back off (the IK caps how high they go: 0.17 read the same).
