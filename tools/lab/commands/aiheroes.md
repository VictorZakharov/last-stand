# `lab aiheroes`

A Versus room's AI heroes (`src/entities/heroBrain.ts`, the levels in `src/data/aiHeroes.ts`) played at each level
against the same foes on the same clock, and ranked: `npm run lab -- aiheroes --class ranger|mage|warrior`
(`--levels hard,expert` for some alone, `--canary`). The measure is `page/aiHeroes.ts`.

Each level plays three rounds (`ROUNDS`: the brain's seed and how far the ring is turned), round by round so no
level's fights come one after another. In each the hero is set up afresh where the crowd measure stands him, driven
by his brain alone (`Player.driveBy`), his Energy filled, and a ring of eight foes of wave 30 rises 12 m round him,
husks and voidlings in turn (the voidlings small and quick, which test the aim). The page's random numbers start
again from the round's seed once the ring has risen. The fight is 1200 frames (20 s), the lab holding his Health.

Each level's line says what he dealt (life the foes lost, a felled foe's whole), the foes felled, the blows that
reached him and the Health they took (`HitResult.taken`: after his block and his ward), his casts by skill, the shots
he loosed and how far drawn, how far he walked, and his trade: what he dealt less the Health he lost.

Problems:

- a level that dealt or cast nothing;
- a level whose trade doesn't pass the one under it by 3% of what that one dealt (`RANK_MARGIN`), but Expert, which
  may trade as Hard does within 5% of what Hard dealt (`TOP_TIE`);
- a level above Easy that dealt under 0.6 of Easy's (`DEALS_OF_EASY`): keeping away alone is no play.

`--canary` plays every level with Medium's brain: the ranking must fail.

What it read as the brain was written: Easy stands among the foes (a ranger or a mage loses about twice what he deals);
Medium steps out of a crowd and keeps its distance; Hard and Expert keep their foe, use an area skill only where it
takes three foes, hold a channel past its opening and guard only a blow they see coming once hurt. Ranger: Easy
-10919, Medium 5232, Hard 7814, Expert 8307. Mage: -13170, 3670, 9715, 21194.
Warrior: 20761, 35518, 37810, 36117. About 105 to 150 s a class with the lab's server up.

What it found in the brain, each a fault fixed in it:

- **A key let go and pressed again in one frame was never seen let go**: a drawn shot was held on and never loosed.
- **A key pressed while the hero is busy waits in his queue** (`Player.queuedKey`): its hold ran meanwhile, and
  Lancewood Shot was loosed at under half its draw. The hold runs from its cast's start now.
- **A skill pressed over a drawn shot** set both going: one skill at a time, pressed between shots and blows.
- **Ranked by the damage dealt, nothing ranked**: a bow's damage is capped by how fast it shoots, and the better
  levels showed as Health kept (Easy took 132 blows, Expert 2). A ratio of dealt to lost ranked a hero who keeps
  away over one who wins the exchange: the trade is the difference.
- **Counted as blows, a guard bought nothing**: a blocked or warded blow is counted by the Health it took.
- **One fight of 20 s was noise**: a small change to the brain reordered the levels, and one brain at four levels
  read 12% apart. Three rounds, the page reseeded each: the same fight reads within 1% from run to run.

Fair play (from the owner: "AI should be fair tho.... they should not dodge projectiles they cannot see"): no level
steps out of a shot or reads a foe it couldn't see; a guard is raised only for a blow wound up before him, within
60 degrees of where he faces (`AI_HERO.sight`), and a shooter's attack is never one.

## The bosses' attacks on an AI hero (`--blows`)

`npm run lab -- aiheroes --blows` (`page/aiHeroBlows.ts`): an AI hero stood 14 m from this game's own hero
(`APART`), driven by a brain's keys, and seven boss attacks played at his feet one after another, each given 90
frames: the Deepstone's smite, the Rootmother's eruption and thorns, the root cage's crush, the Twins' chain, the
Stag's fire and an ember. Each must take Health from him and none from the own hero. These attacks each judged
`G.player` alone until the bosses judged every hero driven here (`heroesJudgedHere` in `src/net/role.ts`): an AI
hero walked through them unhurt. Its canary leaves the AI hero undriven, so every attack must pass him by. About 3 s
with the lab's server up. Read: smite 163.5, eruption 9.4, thorns 5.4, crush 34.8, chain 20.7, fire 10.6, ember 5.5,
the own hero 0 each.
