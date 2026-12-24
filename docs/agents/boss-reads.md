# What the bosses read of a hero

The Hollow Colossus and the Elder Thornheart fight by the shared `boss` ai (`src/entities/enemyAI.ts`, its numbers
`BOSS_AI` in `src/data/enemies.ts`). They answer how a hero plays (`src/entities/bossReads.ts`, `BOSS_AI.reads`), their
damage, Health and warnings as they were. The later bosses aim by the same reads (below).

- **The slam's ring goes ahead of the boss**, to where he'll be, 2.5 m at most: skirting its edge was safe for good. It is
  never put where a hero walking at the slowest class's pace couldn't leave it 0.65 s after it shows, from where he
  stands and from where he'll be by then. Judged by one of them alone, a hero walking in (or turning back) was too
  deep: 26 of 27 slams landed on one who walked out of each.
- **The second fan is aimed where he'll be as its bolts arrive**, round his turn (0.9 m off a hero running round it; the
  old lead, 0.35 s whatever the distance, 2.8 m behind him). The first is still aimed at where he stands.
- **It throws no fan at a hero within its slam's reach**: holding its slam back from one walking in, it threw instead,
  and seven bolts landed at once.
- **It walks straight at him.** Walking to where he'd be, to cut him off, let a runner go: 30 bolts a minute on him, 42
  walking at him. More haste against one who stands still did nothing: every slam lands on him already.
- **His pace is read from where he stands frame to frame**, as the Rootmother's is: a dedicated server's copy of a hero
  (`src/headless/heroCopy.ts`) is placed by his reports alone, its `vel` always 0 and no `moveSpeed` among its stats.
  Read by those, everyone there stood still and the slam had no limit. `lab bosshabits` reads such a copy too.

## The later bosses

Each reads every hero's pace (`readHeroes`) and aims by `meetHero`: where he'll be as the blow lands. Aimed at where he
stood as it began, a hero who ran met almost nothing (hits a minute, main to this: the Cantor 0.3 to 5.8, the Rootmother
raging 5.7 to 19.2).

- **One who runs to and fro is looked for in the middle of it** (`toAndFro`, over the last `reads.habit` s): led on along
  his way, a hero who turned back every 0.9 s was safer than before (the Cantor's hands 6.7 to 0.7 a minute; 9.8 now).
  Never for a slam's ring round the boss: a hero who steps out and back in is to and fro too, and a ring put on the
  middle of that couldn't be left (25 of 25 slams landed).
- **The Cantor**: each hero's hands where he'll be as they burst; the dirge's line to where he'll be as the ring at his
  distance bursts. Its rings are noted in `DANGERS`, so an AI hero sees them as a player does.
- **The Twins**: the slam turned to where he'll be halfway through its warning, the charge, the volley and the belt's
  skulls led by their own flight; Slab charges a hero on his way out of his slam's reach instead of slamming.
- **The Twins as a pair**: led alone, they gained nothing on a runner (17 hits a minute before and after; 26 as a
  pair, and with one left 15 to 30). Slab's charge fell short of him (9 m at a meeting point 10 to 12 m off): it
  runs 12 m now and begins only where it gets there (`chargeMeets`). Reliquary walks round to his far side from Slab (`roundBehind`), and with him about to stand on the
  chain they haul it (`haul`), striking the lane marked. Marked by a row of rings instead, 17 of 30 landed on one who walked
  out: between two rings the mark dipped inside what the chain struck, and walking apart they snapped it at its reach before the warning's end. A bomb is thrown to where he'll be as it
  bursts, not as it lands. A belt skull that met no one gives its turn in the fight back (`freeBeat`): the pair's hits
  land one at a time (`claimBeat`), and the skulls that missed held the volley and the charge off for half of a
  runner's first minute. No volley from past 18 m: from 26 it landed 13 m off him.
- **The Stag**: its charge led by position (by `vel` it never led on a dedicated server), its breath begun on the side he
  runs to, its embers falling round where he'll be.
- **The Guardian**: its fan's middle lane and its lights led whole (the lights' lead was cut at 8 m, well short of a
  runner), its beam's aim `beam.ahead` s in front of him till it locks.
- **The Rootmother** has her own reads (`rootVolleys.ts`), and threw at no hero nearer than 8 m: one who ran round her
  closer was never aimed at. She throws from 4 m now, her thorns kept for one nearer; raging, the first and third of her
  eruptions are led and the second is where he stands.
- A foe a Versus player plays aims where he aims, as before.

`npm run lab -- bosshabits` holds all of it (`tools/lab/commands/bosshabits.md`).
