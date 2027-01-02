# The Ember & Oak

The two-storey exterior (`tavernHouse.ts`) uses the tavern's existing cottage, path and door. `tavernYard.ts` and the village mask worker share the layout in `src/data/tavernYard.ts` so the ground under the tables and barrels stays clear without importing the renderer in the worker. Check the approach and windows with `npm run lab -- houselook --houses tavern --views front,eyes --hours 11,0`.

From `src/world/AGENTS.md`, moved as that file passed 60k characters: the tavern's room as it's dressed and kept (`tavernBar.ts`, `tavernDressing.ts`, `bottleLabels.ts`, `tavernKeeper.ts`, `tavernNav.ts`): its counter, the bottles behind it and their labels, the keeper's work at the bar and his ways round the room. The room's build, its sign and its shelf's pottery are `village-rooms.md`'s, the keeper's body, his mugs and his day `folk.md`'s; its measures are `npm run lab -- tavern` ([`tools/lab/commands/tavern.md`](../../tools/lab/commands/tavern.md)). Paths are under `src/world/` unless they're given whole.

The rules across the game are the [root AGENTS.md](../../AGENTS.md).

- `candleKit.ts` and `candleFlames.ts` shape the tavern’s flames as three layers in one mesh. Keep them on the same bend at each height so the bright centre never leaves the amber edge. All candles in a room must use the same flame shape because `gather` reads only the first. On the table and mantel the wax runs share the body’s surface. Keep the foot round inside the socket and the table light steady. `lab dressing --candles --ab` follows the chess candle for six seconds. `--canary` freezes the tip reading.

## Notes by module

The serving mugs share the oak maps and turned parts in `src/entities/models/mugDetail.ts`.
Their signs face -X at the bar. Keep the grip, foot and rim fixed for the drinking pose. Check
`lab keeperwelcome` for the close-ups. The handled tankards are separate props in `world/rooms.ts`.

What's learned about one of the tavern's modules goes in this list, one bullet a note, led by the module's name in
backticks, in its alphabetical place, never at the end (`npm run check:sorted` holds the order; the root's
Workflow).

**While changing how he moves, iterate with `npm run lab -- keeperday --parts <part>`**: a part of his day in Node, read
by `lab tavern`'s own watch, 5 to 70 s where the whole `lab tavern` takes 6 to 12 minutes. Then the whole for each hero.
A fault of his hands comes with what led up to it (`keeperTrail.ts`: his last steps, and where each hand was and was sent
for 24 frames): read that before a guess.

<!-- sorted -->
- `bottleLabels.ts`: the tavern's bottles' labels, eight painted once into a 1024 by 512 atlas (2 MB on the GPU, 2.7 with its levels: at 128 a label they read blurred, from play), on papers of several stocks, dark and coloured among them ("not all labels need to be white"), a band round a bottle's body or a card on a case bottle's face, all one mesh. The labels (the tavern's and Odo's shop's) are laid out four ways (`LAYOUTS`, by a label's cell): a double rule round it, a band of ink with its word reversed out, an oval cartouche, bars at its head and foot; one layout for all of them read as one label in eight colours (#1003).
- `finchCage.ts`, `finchPlumage.ts`, `hearthfinch.ts` and `core/sounds/hearthfinch.ts`: Pip hangs over the barrel by the party board. The cage merges with the east wall. Keep each live joint merged within itself or the wall will take its feathers too. The hero's distance controls level and the camera's right axis controls stereo, sampled at the start of each short sound. `lab dressing` follows bill, wing and perch changes. `lab dressing --film` records the room and renders the bird's own stereo calls at their frame times. Use precise bounds for the enamel band. The square box of the turned tray reaches through the posts when rotated. `lab sound hearthfinch --canary` checks the two channels, falloff and silence at seven metres.
- `flask.ts`: through the eyes the mug starts up into the view as it comes into the hand (`ALE_EYES_RISING`). The arm was
  given to that hold only from the lift to the lips, at a tenth of the drink, so till then the mug lay on the frame's
  foot, and the warrior's was in view or out of it by a frame. Where it's held is a place on the screen
  (`fromScreen`), as his arms are drawn through a narrower lens than the others': at their metres his mug was held 1.6
  times as far down the frame. `lab tavern --parts eyes` (#1689).
- `flask.ts`: sat at a table, a hero's hand keeps the arm's last turn about the mug from frame to frame
  (`SEATED_TAKE`): the solve left free each frame, the ranger's wrist found another turn for one frame as he took it,
  94° round and back, his fingers 5 cm through the table in 2 of 56 takes on `main`. `lab keeperday --parts takes`
  (`seatedTakes.ts`) takes it up 56 times; `lab wordwatch --service` met it one run in some (#1689).
- `folkGait.ts`: round a bend his steps are paced by the ground going by under his planted foot (`FOLK_BENDS`), not by
  his own speed: at 0.75 m/s round the bar's end the outer foot's ground passed at 1.4, its stride came late, and he
  sank 10 to 17 cm at the hips with the foot 60 cm behind. Only a figure that says its way is paced so. `lab keeperday
  --parts seen` (#1750).
- `heldRoll.ts`: his broom's and his poker's turn about their own sticks is their hold's, worked out against him and
  eased as the hold changes. Taken from the way the stick leant, a broom carried near upright had its flat head turned
  up to half round in a frame. Worked out against the room, it was steady from frame to frame and still went a full
  circle in his hand in 0.7 s as he turned: `lab keeperday --parts tasks,sweepoff` (`keeperToolRoll.ts`) reads a
  frame's turn, half a second's, and how far each stick swings (#1689). It turns no faster than `ROLL_MOST`: his fist
  now changes its slant on a stick as he brings it round, and at 7 rad/s the poker spun 105° in half a second.
- `keeper.ts`: a fist's wrist is found by passes, and where his forearm lies along what he holds (the poker at the fire,
  a mug low before him) the fist could turn either way round it and they land nowhere: some 8 frames at a time, up to
  20 cm off, the hand jumping 5 cm wherever the last pass fell. Such a solve turns back on itself, where a grip out of
  his reach never does, which tells them apart (`GRIP_PASSES`): the wrist then goes along with its grip as it last
  landed and eases back once it lands again. `lab keeperday`'s speed snap finds it, in some orders of the parts alone:
  run `tasks,quiet,sweepoff,turnback,inway,round` and `tasks,tables,inway` both (#1689).
- `keeper.ts`: his hands keep off his hips by a solid of their own (`hipsSolid`; the heroes' solids have a belly and
  thighs with nothing between), his fingers as well as his wrist (`fingersOffHips`, after the arm is posed: on a wrist
  kept clear his fingers still pointed in 2.4 cm). Coming down from a table's edge to hang, his left hand went 7 cm
  through them. `lab keeperday --parts tasks` (#1689).
- `keeper.ts`: his rag in a hand sent somewhere with no hold on it of its own (put away, or opening to lay it) hangs from
  his closed fist or from under his palm (`hangRag`): left as it was in the hand, it swung round his wrist up to 22 cm off
  his fingers. His wipe over, it stays spread till his palm lifts off it (`RAG_LAY.lifts`): bunched at once, 58% of it
  hung into the bar. It goes into his belt and comes out as his hand gets there (`RAG_NEAR`), no longer from 25 cm off.
  `lab keeperday --parts tasks` (#1689).
- `keeper.ts`: his elbow is turned out only as far as clears him (`keepOffBody` halves the last try), and let back only while
  that's clear: let back whether it was or not, it went into his body and out again five times a second and shook the mug
  in his hand 0.9 cm (#1689).
- `keeper.ts`: set down somewhere at once (`placed`) (a hero walks in on him, or he's put back at his stand), what is
  eased from frame to frame begins afresh: his wrists' turn, his hold's kind, his rag. Eased on from where they were,
  a wrist came round through half a turn. Out of his reach, a hold's passes each sent his wrist further on, 3 m in all,
  and the next hold was eased from there: it stays within `ARM_LONGEST` of his arm. A flat hand out of reach hangs over
  its top (1.7 cm at the ends of his strokes at the bar): lean him in further (`ATTEND_STROKE.bend`). `lab keeperday --parts seen`,
  `npm run pose -- ... --unseen 200` (#1750).
- `keeper.ts`: a palm lying on a top stays where it lies as his chest turns (`lies`, `laidAt`): his hands' goals are
  followed in his chest's frame, and the table doesn't turn with him, so each hand hung 4 cm over the long table he
  leant on and wiped. Every reading kept hands out of tops, none on them: `FlatHands` does (#1750).
- `keeperCloses.ts`: a fist is brought onto what it holds after the arm is posed (`BroughtOnto`). An arm sent to a
  mug or a handle ends up to 2 cm off it, and a hand closed there had the thing sunk in its fingers or standing off
  them. Its last centimetres go over in `takes` (0.2 s: at 0.25 his fingers were shut 12.7 mm into the mug for 12
  frames before it came to the middle of his fist), and his fingers shut by how far off it still is. The open hand is
  opened by the width of what it takes. `lab keeperday --parts serve,slides` (#1750).
- `keeperEdge.ts`: his hand crosses a top's edge over it (`overEdge`): up beside it, straight in, then across, and
  flat as it lifts off. Sent straight between a wipe and the rag's place at his hip, its fingers went up to 13.7 cm
  through the bar's edge, and to a mug at the bar's far side 15. Onto a mug's handle it comes down from over it
  (`downOnto`): led in level with its fingers still opening, they went 4.5 cm into the counter. The rag spread under his
  palm is in his hand (`wipes` in `keepRag`): read as put away, he went down to his hip for it halfway along the bar.
  A mug he carries stays up till his fist is past the edge too (`mugOffTop`): with the hero gone before an ale was slid,
  he turned from the bar with it and his fingertip went 2.6 cm through the edge (`--parts inway,calledback` run
  together). By a table his free hands come in off its rim (`besideTable`), their swing counted. A hand leant on a table is sent
  well inside its edge: sent to the edge itself, a rounding of where he stood said whether he was reaching onto it at
  all. What stands on the long table bounds his lean over it (`TABLE_LEAN`: a tankard 20 cm to his left at its far end).
  His hands are read against every top, at work and hanging free (`keeperHandsClear.ts`, 2 cm in at most), and a
  fault says where he stood and where the hand was sent: read it before guessing (#1689).
- `keeperEdge.ts`: the gap behind the bar is 81 cm, bar edge to back counter. It was 55, and he takes 58 with his hands
  at his sides: they hung up to 20 cm in the back counter, his apron 17, his seat 10. He was first made to carry his hands
  before him there (a day's work, every number passing), and he still went through the counters by the owner's eye: "he
  still clips thru furniture". Where he doesn't fit, make room: no pose does. The bar and its stools stand 23 cm further
  out into the room, the back counter's front 3 cm back (`BAR`, `BACK` in `data/tavern.ts`), over a recessed foot for his
  toes (`BACK_FOOT`), the bottles' shelf 23 cm deep for his elbow (#1689).
- `keeperEdge.ts`: his free hands there are his walk's own (`inAisle` in tavernKeeper.ts), but for three things. The swing
  is held in as far as it would reach a counter (`swingHeld`: ahead of him it went 12.8 cm into the bar as he walked up),
  and the arm hangs a little closer with a counter beside him (`heldIn`). A hand still up as he lets go is brought down
  beside him, over the edge, round his belly and then in (`downBetween`, `roundBelly`, `HandGoal.comesDown`): left to fall,
  it came down through the bar as he turned. And his turn waits on it a little (`HAND_DOWN`): he turns in half a second,
  about what the arm takes. Once down it's the walk's again and stays so: asked by its height alone, it changed over 15
  times a second and shook (#1689).
- `keeperEdge.ts`: a hand is past an edge by how near it's sent (`pastBy`), not at 17 cm always: his belt behind the bar is
  that near it, so his hand never came down to it, and was pressed back into his chest as he walked on. And a
  hand hanging outside a top and below it has no edge to clear: lifted over it, it went up beside the bar while his rag
  was at his belt. His rag waits for his hand now, never the clock (`RAG_DOWN.most` a way out alone). At such a
  threshold his hold can flip between flat and closed every frame: each change began its ease again and the hand stood
  still in the air, so a change moves on that same frame, and from where the hand was on him, not in the room
  (`comesOn` in keeper.ts). `lab keeperday --parts brokenoff,brokenoffmore` breaks each task off at moments all through it: after a
  change to his hands run it first, it found in a minute what whole `lab tavern` runs gave up one or two at a time (#1689).
- `keeperEdge.ts`: his clothes are measured as they're drawn, not by points in his bones: `page/keeperDrawn.ts` reads the
  points of the clothes and boots his own body wears (`page/drawnClothes.ts`) against the room's own triangles, 2 cm in
  at most, on each eighth frame of every `lab keeperday` part. The checks by his joints passed while his apron went 17 cm into the back counter. A hand's
  way frame by frame is `lab keeperday --parts <part> --trail left` (or `right`), and his boots' is `--trail feet` (#1689).
- `keeperEdge.ts`: at the tables the same reading found his boots 11 cm in the west wall and his apron 10 in the benches:
  the long table now stands east of the stair (`LONG_TABLE`) (#1689).
- `keeperEdge.ts`: a part of his day broken off is chance: each run times it a little differently, so one pass isn't a
  proof. His second boot landing beside one still turning on its ball (`STEP_BESIDE`) passed three rounds and failed the
  next, and wider it swung his knee into the counter, so he eases back off that as he turns (`offCounter`) (#1689).
- `keeperEdge.ts`: between the counters he makes a half turn away from the hand he has just put something down with
  (`offHandWay`), so it comes down past the counter he leaves. Turned towards it, it came down by the bar he was going
  to, 0.1 cm in one round, 3.4 in another, by nothing but timing: neither a slower turn nor letting the hand go later
  moved it (six tries at once). A number that creeps from round to round says the place is too tight, not the last
  tweak wrong (#1689).
- `keeperEdge.ts`: up over an edge a hand drifts along it as it goes in (`EDGE_ACROSS`). Straight in and only then
  across, it had 58 cm to go sideways to the cask's lever, and he stood a second at the tap waiting for it (#1750).
- `keeperSidle.ts`: working his way along the bar he steps sideways with his leading foot and closes with the other
  (`sidleSpots`). Left to the legs' own re-steps the trailing foot landed beside the leading one, their ankles 7.6 cm
  apart. `lab tavern` (`KEEPER_STEPS.sidle`), `--film sidle`.
- `keeperWrist.ts`: a fist held every handle square across its palm, so with his forearm along what he held (the poker at
  the fire, the broom at his side, a mug on a table he bent to) the wrist took the whole angle between them, up to 90°,
  in some 40 of his steps. What he holds now lies slantwise across his palm (`slantFor`), and one search turns his elbow
  out by what a turn costs (`ElbowSwing`: the wrist's fold past a hold's range, the turn, a move from last frame's, a
  rise of the elbow), kept off his body. A hand reaching for a handle turns to it in the last 20 cm alone, its elbow
  out sooner (`KEEPER_REACHES`), counted to the handle itself and not to a place on the way (`HandGoal.onWay`): turned
  to a mug as he set out for it, his fist folded at his hip. Its roll and its bend are eased apart (`easeHand`): as one
  turn, a fist rolling a quarter round bent 42° between two holds of 12° and 16°. No arm mends a hold where his forearm
  has nowhere to go: the poker at the fire, the broom carried and a mug taken from a table were moved instead
  (`POKER_HOLD`, `BROOM_CARRY`, `PICK_BEND.crouch`: a little in the knees). Putting the poker back his hand comes down
  with his knees (`POKER_OUT.above`): called off as he took it, it was at the grip already and folded 36° over straight
  legs. `lab keeperday` reads both wrists in every part (`tools/lab/page/keeperWrists.ts`); `--tune keeperWrists.on=0`
  is the old arm (#1689).
- `keeperWrist.ts`: **a wrist that reads straight can sit on a forearm wrung half round.** `hold` closes a fist with the
  thumb's side towards `dir`, and his tools' `dir` ran down to their feet: broom and poker hung from a fist thumb down,
  his forearm turned 180° where one ends at 90. The wrists' bends passed all the while; pictures close up showed it (a
  review: "palm outwards"). A stick that hangs is held the other way round now (`KEEPER_WRISTS.thumbUp`, the thing
  itself still laid along `dir`), `WristsSound` reads the turn beside the bends, and a hand never rolls through the half
  turn no forearm makes (`easeHand`). A bunched cloth gives to his arm (`turnWithin`), and a hand to be laid flat hangs
  open till it's `KEEPER_REACHES.flat` off (`comesFlat`, 0.7 m): opened flat as he set out, it was carried to the table
  cocked back 60°, and at half a metre it came down on the table fingertips first, 2.1 cm into it. How his hand comes
  down changes when the cloth may be laid under it (`RAG_LAY.lay`): run `keeperday --parts starts,inway` with either.
  A forearm hanging plumb doesn't say which way a flat hand's fingers go (`PLUMB`): steered by it, his hand on the cask
  swung round and wrung his forearm to 113°.
- `mugOnBar.ts`: where a mug stands on the bar and the way it slides over it, clear of the keg, the house's four cups
  (`BAR_CUPS`) and the other mugs, round them on a bend where they lie in its way. Slid straight, every ale to a hero
  at the tap went through the keg, 20 cm deep, and an empty set down there stood inside it. An ale is served, and an
  empty set down, only where the keeper reaches it with nothing between. It's shoved off from rest and goes 3.2 m/s at
  the most: it began at its top speed, 7.3 m/s to a hero at the bar's other end. His pushing hand never gets ahead of
  it. `lab keeperday --parts slides` slides one to seven places and has each empty drawn in (its canary flings them
  straight through); the whole `lab tavern` met it only when a hero stood far off (#1689). A thing added to the bar
  goes in its `THINGS`. A way is tried coarsely and confirmed at `WAY.fine` places: tried at 24 alone, a second ale
  went through the edge of a first still standing. To a hero at his right his pushing hand slows to 20 cm across him
  (`PUSH_ACROSS`): stopped at 8 it lay at his belly, and the mug seemed to go by itself.
- `stickGrip.ts`: how his hand closes round what it holds: each finger till it meets the handle or the palm, the thumb
  solved round the near side, once for each thickness at a few slants. The thumb is solved from the slant beside it, so
  it never flips between two answers as a handle turns in his fist. **A thumb's root turns 0.72 rad from rest at most
  (`STICK.root`).** With no limit the solve took it 150 to 178° round behind a mug: the tip lay where it should, every
  reading of the grip passed, and the skin beside it was a torn sheet, seen in a close-up of the open hand alone. It
  comes down over the fingers of a thin handle (`across`), its pad on them (`pad`): left beside the poker it stood off
  a hand that looked to be let go. An
  open hand is a mug wide for a poker (`WIDEST`), solved apart for a mug (`STICK.opened`, 3.7 cm). At 6.2 cm his thumb
  stood square off his fingers, a peg out of the side of his hand; at 4.3 to 4.6 the skin of his palm crossed itself in
  pale slits (two reviews); at 4.1 the solve gave another answer, his thumb turned back. 3.5 to 3.9 cm are all clean:
  look at the open palm (`npm run pose -- --keeper mug --near left`) after a change, as no reading sees it. The tests (`tools/lab/test/stickGrip.test.mjs`)
  close it on every handle at every slant, open it, and read the thumb's turn (#1750).
- `tavernBar.ts`: the tavern's counter, its footprint and top's height the old box's (the keeper's walks, the obstacles and the stools read `BAR` in data/tavern.ts): a plinth, a front of framed bays, each a raised field (its grain finer than the kit's box lays it: at 0.5 a metre its streaks read as "red pleated curtains", review), the end framed the same, a thick top in the tables' own wood (their worn top on their ruddy rim, from play, "can we make countertop of same material as table top nearby ?") with a rounded nosing, a brass foot rail on brackets.
- `tavernBread.ts`: the crust and score marks share one skin. Fit the oats to the risen surface after recomputing its normals. The long table's serving lane starts outside the platter.
- `tavernDoors.ts`, `tavernDoorsLive.ts`, `game/lodgerDoors.ts`: the lodgers' doors open and shut (E, a click or a tap, from either side; Victor's review of 1 Jan 2027: "should be able to close and open door"). Shut, a leaf is a wall to a body and to what's offered past it (`DIVIDER`, `docs/agents/village-rooms.md`).
  - A leaf goes through nobody. It sends this game's hero out of its way **as it starts**: left till it reached him, he was shut in between it and the desk's stool. It waits for a partner, whose own game does the same, and after 2.5 s goes back.
  - The walk grids take every door as standing open, and a hero walking of himself opens the one on his way. Walking out, he stands aside (`Player.standAside`) till it's past: it opens into the room and pinned him in the corner behind it. `walkTo` itself is never swapped for the step aside: what he goes to use is dropped when it changes.
  - In co-op the host has them (`ldoor`, `ldoors`); they stand as left till the page is loaded again. A guest asks as it comes in and as its host changes: joining from inside the hall leaves him where he stood, never entering, and he kept the doors he'd had alone. `lab tavernloft --parts doors` (`--film`, `--canary`), `lab coop --scenarios lodgers` and `--scenarios lodger-doors` (each alone).
  - From above, all over a metre is out of sight, and a door shut was a wall nobody saw: each leaf has a low part (`doorFoot`) with the floor's, turning with it.
- `tavernDressing.ts`: the tavern's bottles behind the bar (five forms, never one twice side by side, in two rows, turned a little, their labels toward the room, never one label twice side by side; glossy, matte or clear glass, a clear one its drink in it (its glass lightened a little and at 0.24 of its blend: lightened by 0.35 at 0.3 it read milky over its drink, #1003); a case bottle's drink turned with its square as its glass is: left as thrown, its corner stood out through the flat face and its label; some moulded, ribbed, quilted or with a glass seal, always glossy: matte, a fluted bottle read as plain; the stoneware in the pottery's clay, `CLAY`, between its two rows: on its glazed row it shone as glass), its herbs hung over the bar (dense bunches head down, stalks, leaves and flower spikes in dried colours, a bound neck: a cone a bunch read as "colored cones, not sure what those are"; each herb grown its own way, `HABITS`: broad soft leaves, many tiny ones, a spike or a flat head of flowers, its leaves where they grew along each stalk, hung on cords of uneven length at uneven gaps, shorter than they were so they hang clear of the shelf pottery: one habit, five leaves at even steps and even spacing read as "upside-down conifer sprigs, alike and evenly spaced", #1003), and its mantel (jugs, tankards, candles in the lectern's dishes, not a symmetric row: five tankards alike stood a centimetre over it). Each draws from a stream of its own, and the room's stream still draws the old bottles' numbers (`oldBottleDraws`), so the banner built after them stays. `lab dressing`.
- `tavernJoinery.ts`: all three table surfaces meet at 0.76 m. Keep the 96 divisions of the round tops in phase with the lathed rim. The old raised panel left a bright step under a grazing candle. Cut the inlay from neighbouring strips so no two surfaces compete at the same depth. `lab dressing` shows the tabletop joints, supper, hearth and shelves and measures the chambersticks. Keep the serving space in `TOP_THINGS` clear.
- `tavernKeeper.ts`: the sweep's broom has one length, so his top fist's height follows from how far its head is from
  him (`SWEEP_HOLD`): brought nearer each other, the broom stands up and its end goes into his head. Its end stays off
  his face by its head swept further out, his top hand out to his side with it and near the broom's end (`grip`): the
  hand brought lower alone folded his right wrist to 34°. His left elbow hangs by his side (`elbow`), not out level with his shoulder. At the
  cask's tap both elbows hang, a little out (`TAP_ELBOW`, `HandGoal.elbowLow`, `elbowOut`): straight down, his right
  forearm went 4 cm through his belly on the way there. The mug's elbow stays down till it's on the bar (`atTap`):
  raised between the two, his hand lagged and the mug went 2 cm in the frame he let it go (`--parts slides`).
- `tavernKeeper.ts`: he takes his cloth over the cask level with his shoulder (`WIPE_CROSSES`). Level with where the
  cloth had been, his arm ran out of length across him and his palm rode 2.8 cm over the bar beyond it (#1750).
- `tavernKeeper.ts`: called to a game of chess, his cloth goes to the board at his belt, its whole length
  (`clothGoesAlong`, run from `always` while he's off duty: his own day, which shows it otherwise, stands still). It
  stayed as it was when he was called: spread on the bar with nobody by, and none at his belt all game. Its length isn't
  `gatherRag`'s there: gathered as he walked past the back counter, it was gone from his belt for 26 frames. `lab
  keeperday --parts chesscloth` (`tools/lab/page/keeperClothAtChess.ts`) calls him at six moments, one as a partner's
  visitor; `lab coop --scenarios keeper-chess` does it on two games.
- `tavernKeeper.ts`: the sweep's lane is between two stools, the bar's at (2.72, -0.20) and the small table's at (0.92,
  0.22), so its place (`SWEEP`), its stroke (`across`) and his lean (`bend`) are one choice: moved off one stool, the
  head was in the other. His arm at 98% of its length couldn't bring his fist onto the handle as he readied the broom,
  and leaning in a little more could. Tried together with `lab keeperday --tasks sweep --tries` (#1750).
- `tavernKeeper.ts`: his hand comes to the cask's tap open, short of its lever, and is carried onto it (`toLever`):
  open at the lever itself it closed from inside it, and sent there at once as he stepped up it snapped 4.6 cm in a
  frame. `--parts inway` (#1750).
- `tavernKeeper.ts`: leaving the cask he draws his hand back beside its tap's lever as he turns (`OFF_CASK`,
  `offCask`). Turned at once, his forearm went through the lever, his sleeve 7 cm in. The lever stands 47 cm from him,
  so a hand no nearer him than that sweeps through it as he turns: his turn waits 0.12 s, then goes at 0.4 of its pace
  till his hand is 5 cm nearer. Tuned by its measures alone, his hand cleared all of it by going over the lever, and a
  reviewer of the pictures saw him scratch his beard: he straightened as it came, which took it up 14 cm (he leans in
  as far as his hands' goals ask), so he keeps his lean (`staysLeant`) and `--parts offcask` reads how high it goes.
  His gaze waits too, as his chest turns after it. From knocking to wiping his hand goes round the drum (`goesOver`):
  sent straight, it went 8 cm through it. `keeperday --parts offcask` calls him off it to each of his tasks at four
  moments (`tools/lab/page/keeperOffCask.ts`); `takes` met it by chance. A value here is tried with its neighbours over
  all nine tasks: one passed alone, each beside it failing.
- `tavernKeeper.ts`: drawing his rag back from the bar his elbow hangs (`comesDown` in `keepRag`). Kept out to his side
  as he wipes, it winged up to his shoulder's height as he turned from the bar, and his hand went 2.2 cm into his
  chest: `--parts brokenoffmore`, seen with `npm run pose -- --keeper bottles --from "tidy bottles" --after 93 --then
  talk` (#1750).
- `tavernKeeper.ts`: a mug is taken and shelved bent to it from the start, and he straightens as he turns. Bending only
  once his hand was there, the hand went down with him. Setting one on the round table his elbow is tucked in (#1750).
- `tavernKeeper.ts`: a broom goes down onto the floor after his arms are posed (`HeldFloor`), some 3 degrees off the way
  it was sent, so his lower fist, half a metre down it, closed 2.9 cm beside the handle, which ran out through his
  knuckles. `asLaid` (`keeper.ts`) has his arms reach along the way it was last laid: half a centimetre
  (`KEEPER_WRISTS.asLaid` 0 is the old seat). As he readied the broom it was shut 2 cm short of the handle too, sent
  further down than his arm goes (`LOWER_GRIP.reach`). The check allowed 4 cm and called 3 round the handle;
  `npm run pose -- --keeper sweep --near right` showed it, and says how far each fist is off the handle.
- `tavernKeeper.ts`: the chimney is stone drawn, no obstacle of his (`CHIMNEY` in `data/tavern.ts`, its front as
  `houses/tavern.ts` builds it). The poker's old corner was inside it: he stood before the chimney and put the poker,
  and 9 cm of his hand, through its face, and no check read stone. It leans on the face now, a step along from the fire,
  and he faces the stone there from half a metre back: stood beside it facing along it, he walked past his place and
  came back, "like a lost NPC" to a reviewer. He draws the poker out to his side before he turns from the fire, done or
  called off (`drawOutPoker`), and carries it hung near upright by the stone (`POKER_STEEP`), leant the less the nearer
  his hand is to it and always the same way: a near-upright stick whose lean swings round spins its hook in his fist.
  `lab keeperday --parts tasks,serve,inway` (#1689).
- `tavernKeeper.ts`: `keepOut` rounds a counter's corner as `TavernNav.room` does. Kept off a square one while his way
  was planned round it, he caught on the back counter's with a hero beside it, and his ankles came to 4.3 cm (#1689).
- `tavernKeeper.ts` keeps his rounds running during the local welcome. The speaking model takes its gaze from
  `keeperWelcome.ts`, which samples the hero's eyes before hiding the hero. He looks into the lens on the
  greeting and closing line, then back at the guest between phrases. Check both targets from the middle
  and either side with `lab keeperwelcome` (`--canary` looks into the lens on the drink offer).
- `tavernKeeper.ts`: the bar wiped standing (Kenneth's clip of round 7: "a flat white rectangle... a sheet of paper",
  "a clenched fist, on a straight stiff arm", "the hand barely travels"). The cloth spread under his hand is his own
  towel, its material and a bunched shape of its own (`towelPadGeometry`, `dressPad`: heaped under the palm, ridged,
  a rolled edge), his hand laid flat on it palm down (`HandGoal.flat`) from when it's laid and kept so while his hand
  is down, spread or not: shut again each time the towel let go, his goal jumped between a palm's place and a fist's,
  and the towel lay spread two frames in five. Waiting at the bar he wipes in strokes along it on his own clock
  (`ATTEND_STROKE`), one wait running on into the next at the tap with no walk of nothing between (`AT_TAP`), 0.64 m
  ahead of him: the towel's middle may lie no nearer the bar's edge than `PAD_INSIDE`, and at 0.44 his hand went over
  that edge of its room. Once laid it stays down within `RAG_LAY.edgeKeep` of the top's edge, an open hand's grip
  reaching past a fist's, and laid it stays down while his hand does (`RAG_LAY.held`), its edge aside: let go at a
  stroke's turn, the towel was gone a frame or two, its bunch a scrap in his hand ("the towel despawns for a moment",
  Kenneth's clip at 0.05 s a frame). Where the cask lies across the bar he keeps the towel to its foot and takes it up
  and over to its far side as he passes (`roundCask`: lifted straight up, across, down; straight across, his hand went
  through the drum), as his hand comes level with it and not he: his right hand leading, it waited 2.6 s in the air by
  his face (#1689), 0.7 now, and a dip of his palm as he starts to lift keeps the towel laid; at a wipe the bunch in his fist gathers no shorter than a third of it (`RAG_WIPING_LEAST`: a
  scrap as he took it up there). Round 8 also moved his sweep off the bar stools (data/tavern.ts `SWEEP`, 1.75 m along
  the room where 2.7 left his broom in them), his ways a stool's splayed feet off them (`BAR_STOOL_KEEP`: grown round
  every seat, his ways to the long and party tables closed and their mugs were never collected), his stand at the
  plates' shelf off the kegs on their rack (`PLATES_X`), the rack itself a quarter metre into its corner and his aisle
  spots short of it (`BEHIND_BAR_FROM`: his free hand hung into a keg), and his turn at a walk's end to begin at once
  as his body eases the last of the way, his feet settled after it and squared before a pivot for 0.12 s at most
  (`KEEPER_TURNS` and `KEEPER_ROUTES`, its canaries). A point of his way counts as passed only once the next is in sight, or he's at it
  (`AT_CORNER`): passed 25 cm short of the corner at the aisle's head behind the bar's end, he steered across the
  bar's keep-out and slid along its edge 3.7 s. Every stool keeps his middle 45 cm off its own wherever his steps take
  him (`keepOut`, `STOOL_BODY`), his ways keep stools 5 cm wider than their seats (`STOOL_FEET`), and he stands 36 cm
  off one at a table (`STOOL_STAND`, 40 cm since: below): set off at a pace as a serve broke his walk, his heading still coming round, he
  curved through a table's stool, his knee 10 cm into its legs (benches keep their 20 cm, his shins at them). Still
  open: his feet 2 to 4 cm crossed and his ankles 5 to 9 cm apart at a slow walk's first steps, the heroes' gait
  (`WALK_TRACK` in models/ik.ts: walked a little wider, the crossing moved to the step after a serve broke his walk,
  5.5 cm), and his left hand's speed changing 5 cm in a frame as he reaches for a mug on the shelf. `lab tavern --looks
  --moments barWipe,furniture` (`page/keeperWipe.ts`, `page/barWipe.ts`, `page/keeperFurniture.ts`, `page/keeperTurnWait.ts`).
- `tavernKeeper.ts`: Kenneth's round 9. Waiting at the bar he wipes in spells and rests between them, his hand still
  on the towel, looking round the room (`ATTEND_SPELLS` on his own clock, the strokes eased in and out over
  `ATTEND_EASE`; `doing().wiping`): he "wipes nonstop while standing at the counter". Stood at the counter, wiping it
  and waiting there, his strokes are slower (`WIPE_STROKE` 2.6 s a stroke, `ATTEND_STROKE` 3.0), and nothing else of
  his: Kenneth's correction, his walks, sweeps, reaches and turns kept at their speed. A table's wipe lasts 9 s
  (`TASK.wipeTable`, 6: "he finishes a table too quickly"). Sweeping, his lower hand holds the broom where his right
  shoulder reaches it (`lowerGripAlong`, `LOWER_GRIP`) and he crouches to it (`SWEEP_CROUCH` 0.2): sent 50 cm down the
  handle, past his reach, his arm hung at his side and his fist 25 to 30 cm off the handle. Taken up from his side, the
  broom's head is aimed straight ahead of his fist first and swung to its place as his fist comes before him (`sweepHold`'s
  `ready`): laid towards its place at once, its handle crossed his left thigh. A walk with his broom of 2.5 m or more is sent round one side or
  the other in turn (`WAY_ROUND`, `TavernNav.path`'s `side`): the same line every time, from play, "vary his route";
  where nothing stands between, asked round either side the planner gives the same line, and his walk back from
  sweeping has nothing. He sweeps up by the bar stools alone (`SWEPT_UP`) and walks back by set points
  (`ROUND_TABLE`, `Step.via`: each leg planned round everything, `wayThrough`), east of the small table one time
  and round its west side the next (`sweepsDone`, counted as the broom leaves his hand: counted as its put back
  began, one called off and begun again counted twice), clockwise round it and then counter-clockwise: swept down
  and back beside it, his broom's head went 26 to 29 cm into its stool and his ankle 11 to 20, and walked home the
  shortest way he threaded between that stool and the bar stools (Kenneth: "he stumbles on the chair walking back
  with the broom", "go round the table"; `lab tavern --parts broomback`, every frame, 33 cm at least now);
  his other walks keep their shortest ways, tuned at the tables' stools. The broom is carried a little further out
  (`BROOM_CARRY`: his thigh met it walking round a table). Collecting from a table, his right hand braces on its edge
  only where that lies out to his right (`BRACE_ASIDE`: at a round table his forearm crossed his belly to it).
  His way turned behind him as he walks (`STEER.back`, 1.9 rad: a serve called, his task changed), he brakes and
  turns on the spot: slowed only to his slowest bend's 0.42 m/s he looped out 0.3 m, and in one course of the day his
  hand jumped 6.2 cm a frame, his broom went 6.6 cm into his thigh and his ankle 5.7 cm into a stool (`lab tavern
  --parts turnback`). A bench is kept off by its footprint as drawn (`rooms.ts`'s `bench` names it and sets
  `footprint`; `benchFootprints`): his stand for a mug keeps 33 cm off it (`BENCH_STAND`), and his ways 25 cm
  (`BENCH_WALK`, a box of the way-finding's). Out of easy reach of a mug he leans on his right hand, laid flat on the
  table's edge out to his right (`BRACE_OUT`), never within 45 cm of the mug (`BRACE_FROM_MUG`: round a round table
  it came beside the reaching hand, and both read as going to the mug together), bent by how far out it's laid as
  well as by the mug's reach (`BRACE_BEND`, up to some 70 degrees across a bench's middle). Stood 38 cm off the bench
  his planted hand came 11 to 14 cm short of the table there; at 27, his knee touched the bench turning to walk off. Kept off by the one 20 cm circle round its 2 m middle, he stood in its
  length to take up a mug, his ankle 20 cm into it, and his way back cut its end (Kenneth's round 9: "he still goes
  through the bench to pick up the dirty cup"). Stepping in to reach a mug, he keeps 33 cm off a stool's seat
  (`STOOL_KEEP`), and his stand 40 cm (`STOOL_STAND`): turned on the spot to walk off from the party table, his
  knee went 0.9 cm into one (`lab tavern --parts pickups`). A near half turn on the spot goes the way round that
  keeps his front off the seats (`HALF_TURN`, `roomierWay`), and by a seat he eases his middle off it as he turns
  (`shuffleOff`, `KNEE_SWING`): either way round his knees sweep the same circle, and run on from the touch part his
  knee went 2.9 cm into the long table's bench turning to walk off its east side, the shorter way. Even at 29.5 cm
  his ankle could catch the east bench by 1.1 cm on the last step.
  `lab tavern --parts broomback` waits for a mug a part before left in his hand to be shelved
  before it asks its first sweep. Canaries: `KEEPER_BAR_WIPE.nonstop`, `KEEPER_BROOM.lowerFloats`, `KEEPER_ROUTES.oneWay`,
  `KEEPER_TURNS`' `arcBack` and `shortTurn`, `KEEPER_PICKUP`'s `benchMiddles` and `braceFist`, and keeper.ts's
  `KEEPER_FIST_SEAT`. `lab tavern` (`page/barWipe.ts`, `page/keeperChoreHands.ts`, `page/keeperGait.ts`).
- `tavernKeeper.ts`: for the long table's far mug he shifts his weight onto the bracing hand (`BENCH_REACH`).
  `keeper.ts`'s `braceOverFeet` keeps the gait's ankle positions and lets the hip over the nearer foot rise.
  Holding the pelvis level pushed one knee 8.6 cm into the bench. `lab tavern --looks --moments carry`
  reads the reach from his hips (72 cm) and reports his stance separately (106 cm). Let his knees open as
  he braces. With a staggered last step one knee brushed 6 mm into the seat. Check contact at
  `fistAxisLocal` for the mug. The back of his fist stays
  outside `HAND_AT` and he used to wait for the 2.5 s timeout. `lab tavern --film carry` shows the full
  pickup and `--film barWipe` a wipe from rest to rest. Let his weight settle before the grip. With the shift still finishing, his
  palm was 11 cm off target at `longTable-east-middle`. Keep the last bar or table coordinates through the lift. The mug ledger
  has no position once he takes it. The free arm rests closer to his side only in `attendStep`.
- `tavernKeeper.ts`: `drawMug` caches each mug's brew/fill parts (`flask.ts` `userData.mugParts`), hides inactive
  brew trims and empty ale/foam (`visible = false` instead of scaling 100 hidden meshes to `0.0001`: 120 mug meshes /
  96.7k tris down to 20 / 25.9k tris in the tavern, 0 pipelines compiled on brew switch since all three brews share
  the same lit pipeline variants), and dirty-checks transforms so stationary mugs on the back shelf don't dirty the
  engine's stage every frame. Keep `mesh.scale` at `0.0001` alongside `mesh.visible = false` when a mug is hidden on
  a hero's hand so `lab tavern`'s `getWorldScale().x > 0.5` check still reads it.
- `tavernKeeper.ts`: finish a pivot before settling his feet. Testing the remaining angle again mid-turn
  sent him into `squareFeet` five frames before the end and froze him there. Use the signed arc chosen by
  `roomierWay` for his gaze and feet too. Wrapping it to the shorter arc sent both the other way at first.
  Count the time both feet have stayed down since landing. Remembering a step for the whole settle left him
  waiting 28 frames on planted feet after a 1 m walk. Check `lab tavern --parts hops` and `--film turn`.
  For a reversal ease out the old bend as he brakes and tell the legs where to stand before he pivots.
  On arrival ask the legs for a stop at `HOLD_HEADING`. A slow walking goal still plans another stride and
  he stopped with his feet crossed putting the poker back. Keep the swinging boot clear of the planted one
  in `stanceAt` (6.8 cm apart at the small table before, at least 12.5 cm in `--parts ways` after).
- `tavernKeeper.ts`: tidying the bottles (#960, "the bartender's bottle-cleaning animation"), he wipes real ones: the
  front row's on the bottom shelf within his reach before his right shoulder (`BOTTLE_REACH`, 6 cm to his left to 20
  to his right of where he stands; there are two there, wiped in turn), his rag's place at the side of each towards
  him, its widest radius and 2.3 cm out, up its body (`BOTTLE_RAG`: three fifths of its height, never under 17 cm over
  the shelf, the bunch hanging 13 to 16 cm under his fist), his hand taken 4 cm off the shelf going from one to the
  next. Where each bottle stands comes from the dressing as it places them (`bottles`' `standing` in
  tavernDressing.ts, no number drawn for it, so the shelves stay as they were) through the tavern's build. Wiped at
  set points along the shelf (where he stood plus 6, 14, -2 and 10 cm, 1.53 m up, 6 cm off the shelf's line of
  bottles: the shelf taken for 1.42 where it's 1.35), stood just at his spot three came within a centimetre of a
  bottle and one 3.3 cm off a bottle's edge, in the gap before the back row, a squat flask wiped at its stopper (its
  top 1.54 m up), and a few centimetres off his spot each moved with him, not with the bottles. `lab tavern`'s quiet
  tasks (`page/keeperQuietTasks.ts`) read his rag against them, not yet run.
- `tavernKeeper.ts`: called off his sweep, the broom's foot stays where it's carried by his boot while his hand is
  still on its way there (`broomAside`, eased by how far the hand has to go). Stood upright under the hand at once, it
  went through his thigh as the hand crossed him, by as much as the stroke had left the hand across. It goes round his
  bent knees too (`BROOM_ROUND`): brought straight across them its head went through his apron. A hand holding a
  thing keeps 10 cm off him, an empty one 6 (`HELD_OFF_BODY` in keeper.ts). He sets off on the foot `LegIK.setOff`
  picks and both feet hold till it leaves (`FOLK_SETS_OFF` in folkGait.ts, Odo too; for a figure that says the way it
  means to go, which Hollis doesn't: his set-off read 91 cuts of his hips on it, 2 without): without it a boot stayed
  70 cm behind and his hips sank 10 to 18 cm. `lab tavern --parts sweepoff` calls him off at six moments, since each
  hero's day had found only the fault of its own (#1689).
- `tavernKeeper.ts`: his place by a counter is nearer it than the planner's grid lets him, so his way is walked on
  to it (`STAND_SHORT`). Ended at the grid's last cell he was slid the rest as his work began, 4.6 cm in a frame. The
  kegs' rack and the bottles' shelves keep him off by their footprints (`KEG_RACK`, `BOTTLE_SHELVES` in data/tavern.ts):
  by the circles that hold a hero off them, his lane behind the bar stopped 33 cm short of the last mugs, and those
  never came back to the shelf (#1689).
- `tavernKeeper.ts`: he waits for his hand to reach a mug before it's his (`reachFor`: within `HAND_AT`, for
  `REACH_LONGEST` at most). By the back of his fist, 6 cm off what his fingers close round, it never got there, so
  every clean mug taken and every washed one stood back cost the whole 2.5 s stood still, on `main` too, and an ale
  came that much late. It's by the fist's axis now, and `page/keeperReachWait.ts` holds the wait to 1 s. A mug low and
  close by asks for a bend (`PICK_BEND.least`), or his hand hangs 4 cm over it as long. `lab keeperday --parts tables`
  (#1689).
- `tavernKeeper.ts`: called to a mug as he curved off to the bar, he swung right and at once left (`lab keeperday`'s
  turn-and-turn-again count). A small turn one way straight after a quick one the other way, walking, is made gently
  (`TURN_AGAIN`, #1689).
- `tavernKeeper.ts`: with nobody in the room he works on unposed, and the frame a hero walks in his body began cold
  wherever he was: his fingers 5 cm in the wash tub, his hips sunk 3 cm in mid-stride (the mage's whole run met it, the
  others' never). He lives his next second and a half before he's drawn (`SEEN_AGAIN`, `liveOn`), his work and his body
  together, 20 to 50 ms once in Node; stood still for it instead, he was brought on into the tables. In co-op with a partner in
  the room before the host he still begins cold. `lab keeperday --parts seen` walks in on him 60 times (#1689).
  Set down there as he walks, his feet let go of the stance he was last given (`FolkGait.advance`, `FOLK_PLACED`): last seen half way round a turn, one stepped slowly off that stance as he already walked, landed 43 cm
  behind him, and round the bar's end his hips sank to 0.80 m. `seen` walks in on him 5 times so (#1821).
- `tavernKeeper.ts`: what one hero alone at a steady rate never meets, found by reading and held by `lab keeperday
  --parts awry`. A party's late frame is stepped undrawn, and only a room not shown (`unseen`) counts as nobody there:
  by the time gone alone, a hitch threw him 1.5 s ahead. Put back at his stand, a tool is let go of before it's leant
  in its corner, and his feet are set on two frames (`putBack`). An ale asked for with every mug out waits: it broke
  his work off afresh every frame. How his feet catch up with the late frame itself isn't read (#1689). Past a second
  undrawn (`SEEN_AGAIN.hitch`: a host's tab hidden and shown again) nobody saw him, in the room or not, and he lives on
  before he's drawn: begun cold in mid-pivot or mid-sweep, he stood 25 cm to a side of both feet, his hips 15 cm low and
  the broom through them. `awry` draws him again at 60 moments (#1821).
- `tavernKeeper.ts`: through a pivot his feet's places are turned ahead of his hips (`KEEPER_PIVOT.feetAhead`), but a
  planted foot's no further from the foot than his legs let it lag (`stepsAhead`). His legs keep a foot turned as a
  walk's end left it till its place moves in his own frame (`keepSplit` in ik.ts): half way round, and the planted foot
  then swung 33 degrees in a frame, its ankle to 9.8 cm from the other. The place falls back a little as the foot does
  (`LAGS.behind`), so the kept turn is let go of at once: level, it was kept till his hips had left it 57 degrees
  behind. `lab keeperday --parts hops` turns him off at the end
  of 20 walks (`keeperTurnedOff.ts`), and his walk's watch reads a planted foot's turn all his day (#1821).
- `tavernKeeper.ts`: a window open over the room has E (`ePointedElsewhere` asks `dialogOpen`). With a mug in hand
  the open card lay under the pointer, so E was the drink's again: one press opened Bertram's talk and drank the ale,
  and the next drank behind the card and left it up. `lab tavern --parts talke` (#1689).
- `tavernKeeper.ts`: a task begun from another place, or on another beat of his work, isn't the task his day shows.
  `lab keeperday --parts starts` sends him to the bar and to the fire from eight others each. The towel went 2 cm into
  the cask's stand from most (his walk carries his hand 3 to 5 cm on past where it's sent: `CASK.keep`). His wrist went
  2 to 3 cm into the bar as his weight dipped on a step, since his hand is eased in his chest's frame: a palm come down
  onto a top stays on it now (`onTop` in keeper.ts). The poker was asked for 4 cm past the end of a straight arm, so his
  fist lay round it any way and its end was in his thigh one time in eight: a carry is kept within 53 cm of his shoulder.
  And he had half a second less to reach for it than his hand needs (`POKER_OUT.fetches`), so it was pulled back 5 cm in
  a frame as it closed (#1689).
- `tavernKeeper.ts`: his hand goes down to the rag at his hip past his side (`RAG_DOWN` in `keepRag`): sent straight
  there from the bottles' shelf it went 2 to 5 cm through his belly, and the rag was tucked with the hand still before
  his chest. `lab keeperday --parts quiet` (#1689).
- `tavernKeeper.ts`: his watch gives a walk up after `KEEPER_STUCK.resetAfter` and the time his way takes to walk. It
  counts how near he is in a straight line, and from the plates' shelf round to the clean mugs (1.6 m off, 12 m by his
  way) he's no nearer for over 10 s: he was put back at the tap as he walked. `lab keeperday --parts round` (#1689).
- `tavernKeeper.ts`: what he costs a frame is his own body's cloth first (`lab folkheads --cost`), then the way ahead of
  him (`TavernNav.sees`, every step of the line each frame), then his arms' passes. `sees` asks `roomier`, a yes or no by
  squared distances, never `room`'s whole distance to everything (#1689).
- `tavernLodgings.ts`, `tavernLoft.ts`, `tavernLoftLive.ts`: the lodgers' floor over the whole room (`TAVERN_LOFT`, data/houses/tavern.ts): a stair up the west wall, a corridor from the west window to the east
  one, five rooms off it, each with a window where the house has one outside (Victor's review of #1692: "I think we need a full second floor here. Nobody would build a tavern's second floor to add 1/4 of a
  floor"). It's the Homestead's loft lent its parts (`homeLoft.ts`): a change there is checked in both (`lab loft`, `lab tavernloft`). What stands on the ground floor says `floor: 0`, or its prompt shows upstairs.
  - The room has ten lights, whatever its floors: seven of the lower one's go up with the hero (`LAMPS`, `userData.upstairs`), down on one floor and up on the other in half a second. The lamps drawn upstairs have none.
  - Seen from below with the eye over it, it fades and is left out of the frame; up there its walls and beds open round him as a room's furniture does, its boards and rugs never (`TAVERN_DECK`).
  - The floor over it lowers what hung from the hall's ceiling: the chandelier's light is under its wheel, the bar's lanterns and herbs under the joists, the sign on the chimney's breast.
  - A partner says which floor he's on (`StateMsg ku`, protocol `castle-storeys-2`): by the hero's own floor alone, one upstairs was drawn standing on the ground floor. From under it he's hidden with the floor.
  - The supper table (`LONG_TABLE`, data/tavern.ts) has a bench on its open side alone, and the post under the beam stands by the hearth. It's 1.02 m off the stair: 80 cm let the keeper by and stuck a hero, who needs 0.9 (from play, Kenneth's: "having trouble sometimes going through here"). It's 72 cm across, since moved out at 84 the keeper's round with his broom brushed a stool and his apron went into the bench. The stair narrowed for him instead, no hero got up it. Move any of them and run `lab keeperday` for `tasks`, `tables`, `ways` and `starts` (each takes a minute or two: side by side) and `lab tavernloft --parts walks`.
  - Names and prompts: an object is named and offered only on the hero's own floor (`here` in game/village.ts), so Bertram's name no longer shows upstairs. `lab tavernloft --parts labels` points at each of the hall's things from upstairs, and from the hall, where each must be named.
  - Its beds are lain on as the furniture's are (`Seat.bed`), its stools and window seat sat on: `lab tavernloft --parts seats` uses every one (`--parts beds` asks for each bed from the next room, his longest way to it), and reads him lain against the bed as drawn (`page/lainOnBed.ts`: head in the pillow, crown off the headboard, legs on the cover). Each in all he can have on his head: at 2.05 m long the Warrior's crown and a ranger's brim went through the headboard, so the beds are 2.3 m and he lies 1.22 m from the wall (`BED`); a thick blanket at its foot his calves, and the wide front window's curtain, full length, hung through a pillow. A stool with its back to its room's one light leaves him black: he faces it, or the light goes over his table (`LAMPS`).
  - Each seat is offered from every side and never through a wall: `lab tavernloft --parts offers`. Merging the room took most beds' frames into the floor's batches, which left the blanket alone to point at and to outline: each seat's outline root is kept apart (`keepApart`, `world/roomPrepare.ts`).
  - What hangs on a wall goes in a holder named for it (`hung`, `tavernPictures.ts`), clear of posts, rails and shelves: `lab roomsketch tavern --hung` looks straight on at each for what stands out through it (a post ran through Victor's ship).
  - Its props are modelled in `tavernBedding.ts`, `tavernBooks.ts`, `tavernCloth.ts`, `tavernFlora.ts`, `tavernFood.ts`, `tavernThings.ts` and `tavernWear.ts` on `tavernSculpt.ts`'s skins. **A skin wound the wrong way is invisible in the game**, its back culled, and looks right in any sketch that draws both sides: `lab roomsketch tavern --eyes ...` draws a back in magenta and fails on it.
  - The lodgers' furniture hangs under one node (`TAVERN_ROOMS`), left out while the hero and the eye are both downstairs.
  - `lab roomsketch tavern --faults lodgers` finds what hangs in the air and what lies in one plane upstairs, `--doors` what a door would swing into. A new prop up there runs both. (Kenneth's: "Fix floating thingy", "flickering issue with object overlap", "door goes through lantern".)
  - Keep the stair turns clear. The 1.35 m at the foot and 1 m at the head let the planner through but felt tight in play. With the deeper hall the turns have 2.1 m and 1.65 m, the same tread depth, and the potted bay off the landing. The poker and keeper's work positions follow the back wall. The Wordwatch table stays at `TABLES.partyTable`.
  - Keep both halves of every partition separate in the worker with `keepApart(..., true)` after furnishing. Merging the plaster into the deck left empty groups for the camera to fade. `lab tavernloft --parts clearance,walks` checks the merged walls from a bedroom and the corridor, both turns and the paths in both directions.
- `tavernNav.ts`: a straight stretch of his way keeps `PULLED_ROOM` (15 cm) from everything wherever the floor gives it,
  its ends left out (`ENDS_LEFT`), and the cells' path where it doesn't (a narrow way): pulled straight between cells
  that barely saw each other, his way grazed a stool, and his steering cut the corner into its keep-out, which shoved
  him (from play: "he stumbles on a chair"). `path`'s `side` sends a way round one side of the straight line or the
  other, a step on the other side costing `SIDE.cost` times more: of his 22 ways between his places of 2.5 m or more,
  7 go round each side (`lab tavern`'s planned ways).
- `toolLeaning.ts`, `tavernKeeper.ts`: his broom and poker are leant in their corners by his hand and let go there, the
  top falling the last hand's width (`leant`, `ToolLeaning`). Held at his side till half the step was gone, each leapt
  to its corner in one frame and his empty hand reached after it. He stands with the broom's corner at his left
  hand, which holds it (`PLACES.broom`): with it 10 cm to his right, the stick crossed his face and its head his shins,
  whatever the swing. A tool leans turned as his hand holds it, or that turn is kept through all he does with it. Look
  with `npm run pose -- --keeper sweep --from "put back broom"`, read with `npm run lab -- keeperday --tasks sweep,stoke`.
  His grip slides along the broom from a quarter of its pace (`slidFor`): at 2.5 m/s at once it swung 16° in a frame.
  A tool let go of is no longer eased into his fist (`drop` in keeper.ts): swept with nobody in the room, his body is
  never posed, and the broom back in its corner was drawn 36 cm into the floor as a hero came in, till his next sweep.
  `lab keeperday --parts awry` uses both tools unseen; `keeperToolRoll.ts` reads their feet against the floor all his day.
- `wordwatch.ts` (the lab's): what he does as an ale is ordered decides the way he comes to the table, so one run of
  `lab wordwatch --service` reads one way of many: his knee came to the party table's rim in one run of twelve.
  `--late <frames>` orders it that much later in his day, and the reading names the part of him nearest (#1689).
