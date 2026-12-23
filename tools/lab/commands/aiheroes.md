# `lab aiheroes`

A Versus room's AI heroes (`src/entities/heroBrain.ts`, the levels in `src/data/aiHeroes.ts`) played at each level
against the same foes on the same clock, and ranked: `npm run lab -- aiheroes --class ranger|mage|warrior`
(`--levels hard,expert` for some alone, `--canary`). The measure is `page/aiHeroes.ts`.

Each level plays eight rounds (`ROUNDS`: the brain's seed and how far the ring is turned), undrawn, round by round
so no level's fights come one after another. `--deal n` plays eight others: a level tuned on the usual eight may
only have learnt those, so an order is trusted once it holds on a deal nothing was tuned on. In each the hero is set
up afresh where the crowd measure stands him, driven by his brain alone (`Player.driveBy`), his Energy filled, and a
ring of eight foes of wave 30 rises 12 m round him, husks and voidlings in turn (the voidlings small and quick,
which test the aim). The page's random numbers start again from the round's seed once the ring has risen. The fight
is 1200 frames (20 s), the lab holding his Health.

Each level's line says what he dealt (life the foes lost, a felled foe's whole), the foes felled, the blows that
reached him and the Health they took (`HitResult.taken`: after his block and his ward), his casts by skill, the shots
he loosed and how far drawn, how far he walked, and his trade: what he dealt less the Health he lost. A second line
says what each thing he did earned: its seconds, what the foes lost a second meanwhile (a shot's as it lands) and what
he did, so a skill that trades worse than his first is named. Then each level over the
one under it: what it gained a round, over the same rounds, and that mean's own spread (its standard error).

Problems:

- a level that dealt or cast nothing;
- a level that doesn't gain on the one under it by more than its gain's own spread (`TOLD_APART`), but Expert, which
  may trade as Hard does, down to two spreads under it (`TOP_TIE`: two levels alike come out a spread apart one time
  in six, two one in forty; the faults it found stood 2.6 to 4.5 under);
- a level above Easy that dealt under 0.6 of Easy's (`DEALS_OF_EASY`): keeping away alone is no play.

`--canary` plays every level with Medium's brain: the ranking must fail.

`--twice` plays every fight again, the last first, so each comes after another than it did before, and holds the two
playings to each other frame by frame: the props standing as it began, where he stood, his Energy, what he cast, each
foe's place and life, and what drew each random number. A fight that parts is a problem, with the first frame, what
moved and what drew there (`node/fightTapes.mjs`). With `--canary` one random number more is drawn in each second
playing, which must be seen. `--tape` keeps the fights in `out/aiheroes/<class>.json` and lays them beside the run before
instead, for what differs from one boot to the next. **Lay runs beside each other from one PC alone:** on the two lent
ones (an Intel laptop in Chrome, an AMD one in Edge; which of the two does it wasn't looked into) places part in their
sixteenth digit some seconds into two fights in three of the warrior's, and what he traded came out up to 0.5% apart.

`--parts medium|hard|expert` says what each of a level's settings is worth (`page/aiHeroParts.ts`): the level under it
plays the rounds as it is, then with one of the settings at a time, then the level itself (`--without`: the level, one
setting at a time put back; `--settings a,b`: those alone). A gain under its spread wasn't measured. It keeps no fight
frame by frame, nor does `--blows`: either with `--tape` or `--twice` is refused.

What it reads: Easy stands among the foes (a mage loses about what he deals, a ranger over twice that);
Medium steps out of a crowd and keeps its distance; Hard and Expert keep their foe, use an area skill only where it
takes three foes, hold a channel past its opening and guard only a blow they see coming once hurt. Traded over
the eight rounds, Easy to Expert: the ranger -34493, 19335, 37645, 35851; the mage 4173, 69292, 81339, 77194; the
warrior 38621, 109998, 120508, 118769. Expert trades as Hard does, within the spread. A class takes 190 s on a lent PC,
the mage longest, and about twice that with `--twice`: give it a level a job there (`--levels easy --twice`, 195 to
370 s), as the whole of the mage's ran past every limit it was given.

What it found in the brain, each a fault fixed in it:

- **A key let go and pressed again in one frame was never seen let go**: a drawn shot was held on and never loosed.
- **A key pressed while the hero is busy waits in his queue** (`Player.queuedKey`): its hold ran meanwhile, and
  Lancewood Shot was loosed at under half its draw. The hold runs from its cast's start now.
- **A skill pressed over a drawn shot** set both going: one skill at a time, pressed between shots and blows.
- **Ranked by the damage dealt, nothing ranked**: a bow's damage is capped by how fast it shoots, and the better
  levels showed as Health kept (Easy took 132 blows, Expert 2). A ratio of dealt to lost ranked a hero who keeps
  away over one who wins the exchange: the trade is the difference.
- **Counted as blows, a guard bought nothing**: a blocked or warded blow is counted by the Health it took.
- **One fight of 20 s was noise**, and three rounds a coin's toss: a small change to the brain reordered the levels, and
  one brain at four levels read 12% apart. Eight rounds' mean still wanders by 400 to 1300 a round, so a gain is held
  to its own spread, never to a share of the damage. The same fight is the same from run to run, frame for frame
  (`tools/lab/WRITING.md` says what kept it from that); the mage's read up to 14% apart before.
- **Backed off from the foe he aims at alone, a ranged hero walked into those nearer him**: one who picks goes for the
  weakest, not the nearest. He takes the way that leaves him the most room now (`clearestWay`), and strafes only while
  a foe who shoots has him in reach.
- **A beam for two foes lost to the first skill**: it's for as many as an area attack now.
- **The quicker level spun more, and a spin earned less than his blows**: the warrior's Expert, deciding twice as often
  as Hard, found twice as many moments to spin (41 spins to 22), and traded 1600 to 1900 a round less on each of two
  deals. A spin dealt 570 to 720 a second where his cleaves dealt 850: the brain counted what a blow strikes by its arc
  alone, and a cleave strikes every foe at his elbows too. Taken at first for the Energy a spin costs, and mended by
  saving it, which changed not one frame: the tape read his Energy at 308 of 320 all through. The line of what each
  skill earned a second was written then.
- **The steadier aim struck fewer foes**: with the spins mended Expert still traded 1270 to 1800 a round less. It held
  its sweep dead on the one foe it fought, where Hard's slower aim wandered over the crowd between foes and took in
  more by luck (`--parts expert`: the quicker aim and the better lead cost it the most). A melee hero who picks swings
  where his blow strikes the most foes now, his own among them, and keeps that way while no other strikes more: chosen
  afresh at each decision, the quick level's blows landed between two ways (1454 a round less than Hard, 349 kept).
- **Every attack was led as an arrow is**: the mage's seeking bolt goes for the foe whose body the aim is on, and aimed
  ahead of it by its flight it locked on none; a beam and a blow need no lead at all. So the better a level led and the
  quicker its aim followed, the less it dealt (Expert's bolts 247 a second to Hard's 383, whose slow aim lagged back
  onto the body). Only a shot that flies straight is led now.
- **A skill pressed while the last blow still swung was lost**, at every level and for every class: the cast refused,
  the key let go 0.12 s later, before he was free, and the skill let be for 2 s as one just tried. Hard's warrior
  landed 10 Power Strikes in 160 s where its cooldown allows some 24. It waits for the blow now.
- **A charge kept for foes out of his blows' reach** was tried and undone: he lost 9 m of ground through the crowd with
  each, yet stood in it otherwise, and took half as many blows again.
- **A charge went where his sweep would have**, turned from the foe to take in the most, and passed them all; and a foe
  alone who walked round him was fought from the edge of his blow, 63 degrees off, his own way of swinging kept
  (`test/blowReach.test.mjs`: the ring of eight never stands a foe alone). Only a blow is turned now, within 0.7 of
  half its arc (`AI_HERO.swing`), and a foe alone is faced straight. Both read in a review, before play.
- **A bow's hold ran while its arrow came from the quiver**, or while the same key's last shot ended: shots went at 0.80
  to 0.86 of their draw at every level, 0.95 to 1.00 now, by the level's `timing`.
- **A skill pressed while he was staggered** was lost as one pressed in a blow was, and let be for 2 s: `busy` asks it.
- Neither the charge nor the mage's blink was counted among the casts: a skill of no cast time is told as it fires
  alone.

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
