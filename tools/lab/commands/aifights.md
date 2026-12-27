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
- `--set "miss=0.1,keeps=12"`: a level's setting or one of `AI_HERO`'s changed for every brain, one of a
  group's by both names (`dodge.ahead=2`).
- `--foes husk,witch,imp,brute`: the ring's foes in turn. The usual husks and voidlings mark nothing on the floor and
  shoot nothing, so what dodging is worth in a wave is read with these: `--try dodges=false` (800 a round less for
  the Expert ranger, 500 for the mage; in the forest's, mossback,sporecaller,thornling,barkhulk, within the spread).
- `--try "miss=0.1|keeps=12,tooNear=6"`: each change against the levels as they are, its gain a round and that gain's
  spread. One gain under its spread is a coin's toss: ask it of more deals.
- `--parts hard` (`--without`, `--settings a,b`): what each of a level's settings is worth, as `aiheroes --parts`.
- `--detail`: what each hero cast, struck, walked, and what each thing he did dealt and lost a second.

**`--mortal`: his Health really lost** (`headless/aiStand.ts`). The ranked fights hold it at its most, so what a hero
does once low is never seen there, and none noticed that every level fought where it stood till it fell (from the owner:
"AI as character fights to death, he's supposed to retreat and heal up when low on health"). Each level stands against
the ring as of wave 20 for 60 s at most, beside the same brain with `heals` 0, which never minds his Health. A line each:
the stands outlived, how long he lived, the times he fell under his level's share of Health, the draughts he drank, and
how far the nearest foe was while low and the share of that time one was within 2.5 m. Over a hero's levels together he
must outlive more stands than the one who fights to the death, have the foes on him less while low, and drink.
One deal by default. `--canary` plays both sides to the death, which must be caught.

**`--cover`: a foe behind a prop** (`headless/aiCover.ts`; from the owner: "they shoot into obstacles, until broken").
In each battleground a husk is held still behind a prop taller than 1.6 m and the hero stands on its other side for 12 s,
eight stands a level. A line each: his shots that ended in a prop short of the foe, the props broken (a mage's bolts
splash; a slam breaks what it stands by), when the foe was first hurt and what he dealt. More than one shot a stand into
props fails (three for Easy, whose aim strays), and so does a foe unhurt after 8 s (for Easy, no shot past the prop).
`--detail` says where he stood each half second from his start (along the line, off it), what he had in hand and where
each shot ended. `--canary` has him never look what's in the way, as he was. The foe's speed is held at none as well as
its place: led by a walk it never took, half the arrows passed beside it.

Problems: what `aiheroes` holds a level to (over fewer than three deals, only that no level stands clearly under the one
below), and, with more than one hero, a hero who trades under a third of what the
strongest does at his level (`LEAST_OF_STRONGEST` in `page/aiHeroRank.ts`). `--canary` plays every level with Medium's
brain, which the ranking must catch.

**Each job loads the built fight afresh** (`?load=n` in `aiFightsWorker.mjs`): played one after another on one load, a
fight followed from the one before it (a module's own state kept), and the same question had another answer whenever
the jobs were dealt to another number of workers. Now four, three and one give the same number to the last digit.

`--bosses` (`headless/aiBosses.ts`) plays each hero alone against each boss at the wave it first comes, with its
guards or twin and what it brings, 180 s at most, his Health lost and in the gear a Versus run gives his level. It says
how many he felled, fell to, and the share of the boss's Health he took. It's a reading, never judged: a boss is a
party's fight. `--rounds` is the bouts of each (4), each in gear
rolled anew, `--deals n` as many times that (four bouts tell nothing of a change: ask 20). `--detail` says what he dealt a second by skill, what he lost a second by foe and attack, and how far off
he stood; `--set` changes a setting there too. Its first run found the Expert ranger, who aims at heads, taking 4%
of Thornheart and 10% of the Colossus where Medium took 25 and 59%: with nothing drawn a body was a column cut at its
data's height, their heads 1 m over it (`strikesBody` in `src/combat/strikes.ts`). A boss takes no headshot either, so
he aims at its body now (`HeroAim.markOn`).
