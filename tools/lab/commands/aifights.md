# `lab aifights`

`lab aiheroes`' rounds with no browser: the same heroes, brains, foes, rounds and ranking (`page/aiHeroFight.ts`,
`page/aiHeroRank.ts`), played in Node on the fight the Patch server runs (`server/patch`), nothing drawn. All three
heroes at every level, three deals of eight rounds each, take 50 to 75 s on two halves of four threads, where the
browser takes 100 to 480 s for one hero and one deal. Tune a brain here, then hold it with `aiheroes` in the browser:
here a cast leaves a hero from his body's table (`server/patch/heroBodies.ts`) and a shot meets a foe's circle and
height, there his drawn hand and the foe's drawn body.

`npm run lab -- aifights` (`headless/aiFights.ts`, built whole by `aiFightsBuild.mjs` into a folder of its run's own,
its jobs shared among worker threads by `aiFightsShared.mjs`):

- `--classes`, `--levels`: some alone. `--deals n`, `--deal n`: how many deals and the first; what was tuned on deals 0
  to 2 is trusted once it holds on 3 to 5. `--workers n`: 8 at most (this PC is shared: run halves, 4 each).
- `--set "miss=0.1,keeps=12"`: a level's setting or one of `AI_HERO`'s changed for every brain.
- `--try "miss=0.1|keeps=12,tooNear=6"`: each change against the levels as they are, its gain a round and that gain's
  spread. One gain under its spread is a coin's toss: ask it of more deals.
- `--parts hard` (`--without`, `--settings a,b`): what each of a level's settings is worth, as `aiheroes --parts`.
- `--detail`: what each hero cast, struck, walked, and what each thing he did dealt and lost a second.

Problems: what `aiheroes` holds a level to (over fewer than three deals, only that no level stands clearly under the one
below), and, with more than one hero, a hero who trades under a third of what the
strongest does at his level (`LEAST_OF_STRONGEST` in `page/aiHeroRank.ts`). `--canary` plays every level with Medium's
brain, which the ranking must catch.

**Each job loads the built fight afresh** (`?load=n` in `aiFightsWorker.mjs`): played one after another on one load, a
fight followed from the one before it (a module's own state kept), and the same question had another answer whenever
the jobs were dealt to another number of workers. Now four, three and one give the same number to the last digit.
