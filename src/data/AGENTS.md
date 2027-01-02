# `src/data`

Pure tuning data, typed against `types.ts`, with no behaviour: keep it so.

The rules across the game are the [root AGENTS.md](../../AGENTS.md); each directory under this one has an AGENTS.md of its own.

- `balance.ts`: the global knobs (the camera, the arena, the run, block, the damage numbers' colours).
- `classes/`: the playable classes. `foes/`: a file a foe (or a pair), its stats at wave 1 (`def`), the guide's note on it (`note`: the typecheck holds every foe a wave brings to one) and its trophy in the house of records (`trophy`: its name, its kind, the wall or the cabinet, and the place it takes; its model is `world/trophies/<id>.ts`), its id declared there (`declare module '../enemies'`), its own numbers beside it (the Twins' `TWINS`); a new foe is a file here and one in `entities/foes/`, and touches no list. `enemies.ts`: the foes read from it (`ai` picks a behaviour in `entities/enemyAI.ts`, `model` a builder in `entities/models/`, `evade` how a shooter gets out of a hero's attack, `entities/evade.ts`; `throws` what a slammer throws at a hero too far off to slam, `entities/throws.ts`; `heft` the weight it puts up as a hero's charge rams it, `combat/ram.ts`; stats at wave 1, `SCALING` for their growth).
- `contributors.ts`: the village's contributors' board (`places/contributors.ts`, `ui/screens/contributors/`), every entry in one list, the owner first and the rest by login: added only once the owner approves it, from what the person made public alone (their profile's links; no pictures kept: the window fetches their GitHub one live, the board draws a badge from their initials and hue). Its header says how to add one.
- `houses/`: a file a house of the village (its cottage, its room's size, the objects in it; its id declared there, `declare module '../houses'`), read by `houses.ts` (`HOUSES`, `ROOM_IDS` in the folder's order: on the wire, so a house added moves a protocol part, `net/protocol.ts`); its room's build is `world/houses/<id>.ts`. `places/`: a file a place of the village out of doors (`place()`: its object, read once the plan is made), `VILLAGE_OBJECTS` in `village.ts` made from them after the portals; their spots stay on the plan in `village.ts`. `npm run new -- house|place <id>` starts one (`tools/new/README.md`).
- `biomes.ts`: each biome's enemy pool, a ladder of bosses (`bosses`: each boss wave no exception holds takes its next rung, round again past its end, each time harder by `SCALING`; `bossOfWave` is what the run, the banner and the Continue button read; a rung may be an encounter, its boss with `guards`, lesser bosses rising with it each at its own spot, `BossRung.guards`), minimap, surfaces and music; a special boss wave (`bossWaves`: from a wave, every so many after, another boss in its boss's place, with a twin sharing its life where it has one: the Crypt's Ossuary Twins at 15, 35, 55...), `bossOfWave` what every place asks of a wave's boss (the run, its banner, the Continue button, the guide), `rungBoss` the boss a pair is counted under. `waves.ts`: how a wave is made from its budget, and the loot rules (`LOOT.rarityWeights`: a weight per rarity in `RARITIES`' order; Ascendant only from wave 8, whatever the wave's reward bonus, about 1 reward in 160 there and 1 in 70 by wave 15; Ultimate only from wave 12, about 1 in 590 there and 1 in 300 by wave 20).
- `whatsNew.ts`: the pause menu's What's new tab's lines (`ui/whatsNew.ts`), one a player-visible PR, each a file of `whatsNew/` (`YYYY-MM-DD-<PR>.txt` holding its words: a file an entry, so PRs adding theirs never conflict) collected by `import.meta.glob` as `'YYYY-MM-DD <PR> <words>'` and sorted by day then number (the root's Workflow says who adds one and how).
- `items.ts`: slots, rarities, stats and affixes. `quality.ts`: the graphics presets (none changes a shader). `tips.ts`: the loading screen's tips. `guide.ts`: the in-game guide's words, no figures (`src/ui/guide/AGENTS.md`). `music.ts`: where each track loops and how the music fades. `heroColours.ts`: the colours a player's hero can wear (`entities/models/dye.ts`): the twelve presets, and a colour wheel's held to the cloth's range (#732). `bugReport.ts`: the kinds of trouble the bug report's form offers and the form's limits (`docs/agents/ui-menus.md`), which the server holds a report to as well (`server/traces/reports.mjs`: its kinds a copy of these ids, its tests holding the two alike). `heroLooks.ts`: each class's looks (whose head it is, and the skin and hair it's told by; the first his own) and the hair colours a player picks, kept in the profile (`docs/agents/heads.md`).

How a wave comes in is `src/game/AGENTS.md`; the quality presets, `src/core/AGENTS.md`; adding a class or a biome, the root's Architecture.

## Notes by module

What's learned about one module here goes in this list, one bullet a note, led by the module's name in backticks,
in its alphabetical place (the root's Workflow).

- `decor.ts`: keep `SHOP_PACKING` clear of the shop chess chair approach as well as the entrance. At the old position the hero stopped 12 cm from the target, outside the 10 cm limit, and Odo went back to work. Check the walk from the board with `lab chessdemo --reactions --venue merchant`, and to it with `lab ui --states chessOdo`: once the crates and the chair were stood round as drawn (#1637) their circles closed the way between them, and nobody could sit down to Odo's board. They can't go much further from the chair: at a z under 1.2 they stand where he buys from the display table.
- `emotes.ts`: the heroes' emotes (#993), each a word, its place on the wheel and how long it plays by itself (none: till he moves); `EMOTE.key` is X, the key beside autopickup's Z, unbound before.
- `heroNotes.ts` holds the class advice, skill tips and combos shared by the two Heroes guides. `guide.ts` re-exports them for the game. Keep these notes independent of the foe registry so the homepage build can read them in Node.
- `joinery.ts`: the houses' plain furniture (stools, benches, tables, the square's settles), each a table of its parts (`world/propRows.ts`). A new one is held by `tools/lab/test/propFaults.test.mjs`.
- `moods.ts`: how the village's folk look as they say something, each a mood by name; a line of theirs carries its own
  (`"{worried}The wind tore ten pages… {warm}Bring them back."`), and nothing else is to be done for a new one. From the
  owner: "facial expressions should make sense in a moment, like if he's talking about something", "if characters
  always smile, its kinda retarded", "it should also be easy to implement new, when we add new dialog options". So a face
  is plain at rest and with an unmarked line, and only what's being said moves it. Mark where the line turns, not each
  sentence. The marks work in `talk.ts` and `game/hollisVoice.ts`; the recorded asides (doors, chess, orders) say theirs
  as the last word of each take (`audio/*/poses.ts`). Whatever shows a line shows `wordsOf` it. `npm run talk -- --faces`
  pictures every mood on all three; `npm run talk:test` fails on a mark that names none.
- `talk.ts`: Brother Hollis's talk is one conversation (round 25, Kenneth: "an actual branching conversation... not 2 or 3 separate buttons that all relate to the same quest"): his hub (where his talk opens, and `hub`, which Something else leads back to) offers a way into each thread, the lost pages, the ruins, himself, the village, what's strange; each answer offers the follow-ups that carry on what he just said (by his quests' state, the ruins seen with any hero among it, `ruinsSeen`), the quest's action where the talk reaches it (the hunt taken after what it is, the key after "And the key?"), and Something else. A node's `says` is his voice alone; what's plainly so (what a reward gives, how a quest stands) is its `fact` in gold under them, and a count to fill its `tally`, drawn as gems. No two replies on a card alike or to one node. `Speaker.askLabel` heads what can be asked; a thing offered beside others is a banner in the room, and `TalkReply.order` what the order button says of it. Odo's and Bertram's talks still answer with every choice up. `lab talkthreads` walks every thread (`lab folktalk` takes a threaded answer back by Something else); `lab quest` and `lab trials` walk theirs to the action.
- `talk.ts`: Hollis's offers are listed as their banners stand across his desk, left to right (`TALK_SHOTS`' pins):
  the number keys and the arrows take them as listed, and with the hunt listed before the ruins they went 2, 1 past wave
  15. The one chosen as he speaks is `TalkReply.first`, wherever it stands. `lab talk` holds the numbers as drawn.
- `talk.ts`: Odo's “Why the wait?” follows `nextHomeOrder()` and the shop clock. Keep it out of heard
  topics. A handoff or deadline can change the first case or remove the question while the card is open.
  `tools/castle/test/odoDelivery.test.ts` checks both, including another purchase during a visit.
- `tavern.ts`: `KEEPER_WELCOME` times the subtitles of a hero’s first talk with Bertram.
  The camera and his face in `ui/screens/talk/keeperWelcome.ts` follow the recording. The ordinary drink
  choices follow on their own or on Skip. `lab keeperwelcome` checks both paths and the return visit.
  `KEEPER_HEAD_SIZE` is his head's size: his model and the greeting's lens both read it, since the lens stands at
  fixed heights (his head made larger in the model alone, its top was off the screen as the lens came close).
- `villageGrown.ts`: the village grown to room its houses (from the owner: "will need to make a village larger to
  fit the expanded homestead, and be able to walk around all those houses normally + some extra (not too thin
  walkways)"): what lay past 8 m from the fountain is pushed out by a quarter of the rest (`GROWN`), the square,
  the terrace, the hall, the yard and its road where they were. It's a module of its own so the places' files
  (`places/contributors.ts`) grow theirs without a cycle through `village.ts`. Each place is laid where it was
  and grown (`grown`, `grownCottage`): the palisade, the gaps, the ways' roads, the cottages, the campfire, the
  notice board, the signposts' arms, Hollis's outdoor pages (but the one by the yard, which stayed: moved, it lay across its road's end) and the groves. Three cottages were nudged where the
  growth alone left a walkway under 3 m (the house of records' wing against cottage 1, cottage 4 against the hall's
  stair). `lab village --only walkwaysWide` holds the walkways. A street lamp keeps 0.7 m off a curb's middle
  (`STREET.curb` in world/village.ts): the grown Crypt road set one with its circle over the square's curb, and
  `grassNotThroughProps` found blades standing at its foot. One turned away by a curb alone is moved along its road
  by a quarter metre at a time (`STREET.shifts`), not dropped: dropped, the Thornwood road's next lamp stood 0.3 m
  off where it stood, and `village --only heroShadowBetweenLamps` read a pair of lamps with one shadow missing between
  them (moved a whole step, the stair's pair's middle had no paving left to read).
- `wagon.ts` controls the team and the ground together. The cart follows the slope and the donkey leans with the
  curvature, so match both derivatives where the first bend meets each straight. Interpolating just the line
  turned the loaded wagon on a 1.22 m radius. Keep the last curb, grit and grass together at `PAVED_APRON`,
  measured outward along the lane from the sill. Check the departure with `tools/castle/test/wagon.test.ts`
  and `tools/castle/test/villageGate.test.ts`.
