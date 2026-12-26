# The village's life, the same for the whole party

Read before adding or changing anyone who lives in the village: a villager, an animal, anything that moves by itself or answers a hero. From Kenneth: "sent to partner too ... its good to watch same scenery on both ... player can block odo", "Make sure all NPC's follow this rule", "ensure everything in synced for all people in party". Paths are from `src/`.

`net/placeLife.ts` (`placeLife`) is the one way: `world/arena.ts` steps it each game step for the place the hero stands in (a house's scene, `home`, or `village`), `net/session.ts` gives it its link.

**How it works.** One game leads a place: the first whose hero stands in it, then the lowest slot of those left. Every game runs the same life from the same seeds on the place's clock; over the link go only the lead's decisions about heroes (cues), a check word as each beat begins, and everything once to one who comes in. A follower lives it at the moment the lead's hero is shown at (`peer.shownAt`), so the villager and the hero beside him are both as the lead saw them.

**Which way for what:**

- **Heeds no one** (a finch on its perch, a caged bird's idle, smoke, a grazing herd on a set round): make it a function of `placeLife.time` and `seedOfBeat(seed, stretch)`. Nothing is sent. `world/hearthfinch.ts`, `furniture/world/joinery/joinery.ts`.
- **Heeds heroes** (a customer, a hero in the way, a talk): `placeLife.lives(place, id, thing)`. `world/roomLives/merchant.ts` (Odo) and `library.ts` (Hollis) are the examples.
- **Bertram** stays the host's: his ledger of mugs and orders must be one game's wherever the heroes stand. Both his hands and what they hold go to those in the tavern (`world/keeperTold.ts`), ten times a second while he moves, once a second while he doesn't.
- **A visit to one hero's chess board**: `net/chessVisitors.ts` (`cgv`), told by the game he visits.
- **A scene of one hero's own** (the medallion, the hearth's key): `placeLife.aside(true)` while it plays; the others see him talk to that hero.

**Making a villager one of them:**

1. Cut his day into beats. Each draws from `mulberry(seedOfBeat(seed, n))` alone, never `Math.random()`, and calls `placeLife.beat(id)` as it begins, before it draws.
2. `whole()` is him at a beat's beginning as plain data; `take(whole)` puts him there whatever he was at. What he changes in the room (books, jars) is in it.
3. What depends on heroes is read only `if (placeLife.leads)`, off `heroesHere()` (`world/heroesHere.ts`: `nearestHero`, `Talks`), and told by `placeLife.cue(id, what)` as it changes. Everyone else goes by the cue. A wait whose end depends on the frame (a pose come to rest) is a cue too (`gate` in `world/scholarRounds.ts`).
4. He goes on by `placeLife.livedBy(id)`, never the frame's `dt`. `live(dt)` is the same life with nothing drawn (a late joiner catching up): keep it cheap.
5. Within a long beat, `placeLife.pass(id)` marks each step (a walk begun, a walk done), so a follower a little behind or ahead makes it up by living 12% faster or slower, never by a jump.
6. What a hero does to him from any game is `placeLife.tell(id, what)`; it reaches the lead's `said`.

**What goes wrong:** randomness drawn in a pose or a sound shifts every later draw (use another generator); a test of `G.player` alone (use `heroesHere()`); a beat that never ends (cues pile up in what a late joiner is sent); a spring or a pose stepped whole by a long frame (at ten frames a second Bertram's lean swung wider each time until he folded in half: `spring` in `entities/models/keeper.ts` goes in short steps); a villager who works while his room isn't shown anywhere (a place nobody stands in stands still).

**A tool that stages a room without the arena steps the clock itself:** `placeLife.enter(place)` before its folk are seated, then `placeLife.step(dt)` each frame before `room.update`. Unstepped, no time goes by for them: Hollis sat "getting up from his table" for all 6,000 frames of each of `lab scholarday`'s rounds and of the pose studio's `--scholar`, from the day his rounds went onto this clock (#1791). `lab scholarday` says so as "not back at his table in 6000 frames", and its canary finds none of its faults.

`npm run net:test` plays four games over links of 30 to 210 ms at their own frame rates (`net/placeLife.test.ts`): one place on every screen, a block, a late joiner, the lead leaving, the cost.
