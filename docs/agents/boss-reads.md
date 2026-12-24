# What the first bosses read of a hero

The Hollow Colossus and the Elder Thornheart fight by the shared `boss` ai (`src/entities/enemyAI.ts`, its numbers
`BOSS_AI` in `src/data/enemies.ts`). They answer how a hero plays (`src/entities/bossReads.ts`, `BOSS_AI.reads`), their
damage, Health and warnings as they were. The later bosses read him in modules of their own.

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

`npm run lab -- bosshabits` holds all of it (`tools/lab/commands/bosshabits.md`).
