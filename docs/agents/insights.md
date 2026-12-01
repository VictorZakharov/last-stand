# Insights: studying foes in the library (#964)

Read before changing the study, its books, the reading pose or the Insights. Paths are `src/`'s.

## What it is

- **The table** is `data/insights.ts` (`INSIGHT_DEFS`, `INSIGHTS`): each foe's bonus (+5 to 10% damage against it
  alone, smaller for the big foes and the bosses), the waves it lasts (20 to 25), its first study's reading (s, all
  its books) and how many books, the bosses whose fall opens it (`beatenBy`), a twin it also counts against (`also`),
  and the facts its books tell (newly written for each foe). Every number to tune is there; from Victor's wariness of
  lasting power, the bonus is small and runs out.
- **The rules** are `game/insights.ts`, kept in the hero's profile (`Profile.insights`: a save from before it has none,
  and starts with the common foes of every battleground he's reached taken as met). A foe is met by striking it in a
  run (`insightStruck` from `combat/damage.ts` `hitEnemy`), a boss by seeing it fall. A learnt Insight is on at once,
  at most `INSIGHTS.mostOn` (5) on; a sixth learnt is left off and the knowledge menu asks which to swap for it. A wave
  uses one of its waves only if the hero struck that foe in it (`waveCleared`, and a wave he fell in, `playerDied`);
  off, it keeps them; run out, it's off until studied again. The bonus is `insightShare` in `hitEnemy`, the local
  hero's alone: each game judges its own hero's hits (`net/role.ts`), so each player's Insights are his own in co-op.
- **The study** is `game/study.ts`: picked at the scroll shelf on the west wall by the front (`studyShelf`,
  `ui/screens/study`), it lights a book on one of six round reading tables about the room at a time
  (`world/studyBooks.ts`: the book glows, breathes at 2.2 s, a pooled light held over it, motes rising, the overlay's
  marker "Book N of M" over it). From Kenneth: the player walks there himself. Within `ARRIVE.near` of its reading
  place he's eased onto it facing the table, his weapon put away (`setGear` on his model alone, his gear unchanged),
  takes the book up (`STUDY_BEATS`), reads it for its share of the reading while the tracker at the screen's top shows
  its fact, and lays it down; the next is lit at another table. The last read, the Insight is learnt. Studying a foe
  again takes `INSIGHTS.again` of the reading and a book fewer.
- **Leaving**: while he reads, any key, click (not on the UI) or touch raises "Leave your studies? F" at the screen's
  foot (`#study-leave`), kept up `INSIGHTS.prompt` s past the last input; F or a click or a tap on it leaves, keeping
  nothing; with no input it goes and he reads on. His keys move and cast nothing while he reads
  (`entities/heroReading.ts` `holds`), and E and a click are the study's (`takeKeyWhen`, `takeClickWhen`). The tracker's
  Stop leaves too, as does walking out of the library or a run beginning.
- **The knowledge menu** is the reading desk's notes (`insightsDesk`, `ui/screens/insights`): every foe learnt, a row
  each of fixed columns (name, bonus, waves left, a switch of one width whatever it says), the switches still off
  greyed with five on.
- **The guide**: a tip page (`ui/guide/insights.ts`, its figures read from the table) and, on each foe's page, its
  Insight's line and, once studied, what its books told.

## The study corner and the first visit

- **The scroll shelf** is `world/scrollShelf.ts` (from Kenneth's play: "plain octagonal tubes stuck in the cubbies"):
  rolled scrolls whose parts (the roll with its lip, its ends' spirals, wooden and brass knobs, ribbons, wax seals,
  tags on strings) are each one geometry drawn as one instanced mesh, every scroll lying on its cubby's floor or in
  the groove of two below it. Over the cabinet a carved board ("Of the Foes") and a framed beast sketch; a lectern
  with an open bestiary and an unlit candle by the front wall, a candle stand on the other side. No light of its own:
  the room keeps its ten. It draws from a stream of its own, and the room's stream still draws the old rack's numbers
  (`oldRackDraws` in `world/houses/library.ts`), so nothing else in the room moved.
- **A first visit points it out** (`shelfLit` in `game/study.ts`): until the hero has used the shelf once
  (`Profile.insights.shelfSeen`, set as its list opens), in the library its scrolls glow warm, breathing at 2.6 s, and
  a marker over it says "Scrolls of Foes: study here". From the top view as he walks in, the west wall is cut away
  and the marker is what he sees; the glow shows from inside the room.
- **The lists' text has a floor once zoomed** (`readable` in `_study.scss` and `_insights.scss`): a phone's `--ui` of
  0.5 to 0.6 took 13 px to 7 ("small and dim"), so each size is at least its css px over `--ui`.

## The reading pose

`entities/models/readPose.ts`, laid over the model's own pose after `animate` (`heroReading.pose` from
`Player.pose`): Hollis's standing read in his time (a line every 3.2 s, a page turned every 21 s), the arms solved
within the body's ranges by `solveArm`. Its hold is tunable (`--tune readPose.<field>=...`).

- **A quaternion eased into itself is its start**: `q.slerpQuaternions(a, q, t)` copies `a` into `q` before reading
  it, so the first overlay gave back the model's pose untouched, the book floating before him with his arms hanging
  (`ease`).
- **The posed hand's palm is its joint's +z here** (`handTurn(fingers, palm.negate())`): turned by Hollis's
  convention his palms faced out from the cover's back.
- **Hollis's grip (left palm under the spine) took a hero's forearm 105 to 109 degrees round**, past its 90; held by
  each board's outer edge, palms on the back of the cover, none of his joints is past its range as he reads.

## Co-op

A hero reading says his table and beat in his state (`StateMsg.rd`, `net/reading.ts`, the protocol's part
`reading-1`); each partner's game poses its copy holding its own open book (`bookOf`: one a slot) and reading. A
hero's books are his slot's tables (`spotsFor`: every n-th from his slot), so no two partners are ever sent to one
book; in a party of four, two players have one table each and read every book there. Nothing of the Insights goes
over the link.

## Measures

`npm run lab -- insights` (`tools/lab/page/insights.ts`): the bonus on real foes, the countdown, the cap, the
partners' tables, every reading place clear of the props, a study by real input to its end, the leave prompt, a study
left by F, the knowledge menu's columns and the guide page, pictured; `--canary` plants every fault, `--pose` his
reading pose alone. About 80 s a run on this PC.
