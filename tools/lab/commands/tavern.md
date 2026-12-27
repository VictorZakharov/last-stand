# `tavern`

One command of the lab in full, moved here from [`COMMANDS.md`](../COMMANDS.md) (which lists every command, and the
options every command takes) for its size.

`tavern`: the tavern's keeper, his mugs and his ale (`page/tavern.ts`, `page/keeperWatch.ts`, `page/keeperGait.ts`,
`page/keeperBoost.ts`, `page/takeAle.ts`, `page/tavernEyes.ts`; `src/world/tavernKeeper.ts`,
`src/game/mugs.ts`, `src/game/aleBoost.ts`, `src/entities/models/keeper.ts`,
`src/entities/models/flask.ts`, `src/combat/skills/ale.ts`), any `--class`.

Run `npm run lab -- tavern --film barWipe --screen 1120x800@1` or replace `barWipe` with `carry` or `turn` to
record a review clip in `tools/lab/out/tavern/<action>.mp4` (requires ffmpeg on PATH). The fixed
camera sees him wipe in place from one rest to the next or collect the long table's mug and walk
away with it. For `turn` the camera follows him through a half turn, a 1.2 m walk and a quarter turn.
The lab captures every other 60 Hz game frame for normal playback at 30 fps. Every recorded frame
checks the apron against both legs, including the first step and the pivots. Look at the shin in
`--film turn` around 2.2 s. It cut through the leather between mesh points on the way across the room.
`--finest` films him in his finest, as close to on High: without it he's in the coarsest, the lab's own (`GROWING` in
`src/entities/models/person/growing.ts`).
Run the matching `--looks --moments barWipe,carry` separately for the contact and clearance checks.

`--film aisle`, `sweepOff`, `sidle`, `bottles`, `setOff`, `poker`, `takeMug`, `shelveMug` and `slideMug`
(`page/keeperWorkFilm.ts`) record his walk behind the bar and out round its end, his sweep broken off and the broom
carried away, his step along the bar as he wipes it, the bottles looked over, a walk begun from the small table, the
poker carried from the fire, a clean mug taken from the back counter for an ale, a washed one stood back there and an
ale slid to the bar's far end, each from its own start, so a clip of the game before a change lies beside one after it frame for frame. `--film eyesDrink` (`page/heroAleFilm.ts`) is the hero's ale through his own eyes, from
the mug taken off the bar till it's set down.

The whole says how far it is every 30 s (`lab: so far ...`, `page/progressSaid.ts`): the seconds, the frames, his step
and the last line read. It steps some 60 thousand frames, and with `--canary` 90 thousand: 5 to 6 minutes and 14 on a lent
laptop that's free, twice that on a busy one. Two runs stopped by their limit had said nothing, and read as hung.

Use `--parts eyes,seated,talke,touch,cost,boost,ways,turnback,pickups,broomback,hops,sweepoff,tasks` to run a subset without the full tavern sequence:

- `broomback` (`page/keeperBroomBack.ts`, about 1 min) sends him to sweep four times running (a sweep he begins
  on his own after a round is taken as the next) and reads each round with the broom every frame, from taking it up
  to leaning it in its corner: walking out, sweeping and walking back, the least room between his body or his broom's
  head and any stool or bench (at least 5 cm); never between a stool and its table, or a bar stool and the bar (a
  frame's step crossing the line from a stool's middle to its table's, or to the bar's face); never pushed off a stool
  by his steering (his middle within `STOOL_BODY` of one); and his walk back round the small table the other way
  from the last, by how far it turns round the table's middle seen from above (at least 0.5 rad; his whole round's
  loop said nothing, his ways out and back crossing). Kenneth's round 9: "when he walks back with the broom, he
  stumbles on a chair"; "go round the table". Swept down and back past the small table's stool and walked straight
  home, his broom's head went 26 to 29 cm into the stool at 0.92, 0.22 on the stroke along it and his left ankle 11
  to 20 cm on the stroke back, and his walk home threaded between that stool and the bar stools. He sweeps up by the
  bar stools alone now, his broom's head swung away from the table, and walks back by set points (`ROUND_TABLE` in
  tavernKeeper.ts, `Step.via`): east of the table (clockwise round it, 78 degrees) one time, round its west side
  (counter-clockwise, 282 degrees) the next, both coming home along z 1.95 past the bar stools' end. Least room read:
  walking back 33 to 49 cm, sweeping 40 to 41. Pictured: a plan of the room a pair of rounds, red and blue,
  arrowheads the way he went, the walk back thicker, the seats outlined; and him at a player's distance passing the
  seat he came nearest walking back and sweeping. Its canary is the old route (`KEEPER_ROUTES.oneWay`) and must catch
  both every round going the same way and him in the small table's stool. Each round is read by the day's furniture
  watch too (sweeping, 30 cm from every stool).
- `eyes` runs the first-person serving and drink. It must reach each recorded beat, starting at 10% before the
  choice is answered. Its canary hides the mug at 10%, and the later beats must still pass.
- `hops` (`page/keeperHops.ts`) runs six short walks and turns from rest. It checks how long he waits
  once both feet are planted comfortably apart (at most 12 frames at 60 Hz), and catches a halt of
  more than two frames inside a quarter or half turn. `--canary` reinstates the mid-turn pause.
  Then his longest way round (`page/keeperRoundBar.ts`), from the plates' shelf to the clean mugs, 1.5 m off past the
  bar's end and 13 m by his way: he must walk it whole. Its canary judges him by the straight line, as his watch on his
  walks did, which put him back at his stand after 10 s (#1689).
- `pickups` (`page/keeperPickups.ts`) leaves a dirty mug at 16 spots in turn: three along each of the long
  table's sides by its benches, its two ends, and four round each round table by its stools. Each is collected,
  washed and shelved before the next. Every frame of each round, his hips, spine, chest, head, shoulders, elbows,
  hands, thighs, knees and ankles (as balls round their joints) are read against every bench (its parts' box in its
  own frame) and every stool as drawn. Any part touching a seat fails it (`INTO_SEAT_MOST`, 0: at 1 cm his knee
  touched the long table's bench 0.9 cm in, and passed). Where his right hand is planted on the table it must lie flat,
  within 3.5 cm of where it's laid, or 8 cm where that's 0.8 m or more out from his middle (`PLANTED_OFF_MOST`,
  `PLANTED_OFF_FAR`: beyond a bench's middle his arm comes 6 to 8 cm short at his deepest lean, and reads as leaning
  on the table from where the player stands), his hands at least 45 cm apart (`HANDS_APART_LEAST`: a fist a forearm's
  width beside the reaching hand read as both going to the mug together). Each take-up is pictured from above, 45
  degrees down from whichever side of him has the more room (`leftHigh`, `rightHigh`, 2.4 m off, a wide crop: his
  feet, the bench and the table's edge in one frame), and from his sides, each camera as far off as the room lets it
  stand (2.4 to 5 m). Its canary keeps a bench off his stands and ways by the one circle round its middle again
  (`KEEPER_PICKUP.benchMiddles`: his ankle went 20 to 21 cm into a bench at all six side spots) and braces his hand
  as a fist a forearm's width beside the reaching one (`braceFist`): both must be caught. `--scenarios` runs only
  the spots it names (`longTable-east-middle`, `partyTable-90`...: `lab tavern --help`), about 25 s a spot after
  the boot, for tuning one; the whole is about 4 min.
- `seated` drinks on a bar stool in all three views (its ale given the 25 s one asked for in the middle of the keeper's
  work may take, `ALE_WAITS_MOST`, held by `lab keeperday --parts alewaits`: up to 20 s from his sweep or the fire, where
  15 s failed the runs that asked then), verifies the reached swallows and keeps the hero seated
  through the drink. The mug reaches the lips in the two external views and stays visible at each swallow
  through the eyes. Its canary rests the drinking hand on the thigh. Run both `eyes,seated` for each class.
- `sweepoff` (`page/keeperSweepOff.ts`, about 1 min) sends him to sweep six times and calls him off 30 to 300 frames
  into his stroke, reading him every frame as he brings the broom to his side, turns and walks off with it: his arms and
  the broom off his body, his fist round it and the broom within 25 degrees of upright, its stick swung and its flat head
  turned about it by 15 degrees a frame at most (`keeperToolRoll.ts`, read all his day), his feet, and his hips never
  under 88 cm as he walks, 86 at his fastest (`HIPS_LEAST`). His day leaves a sweep at 1.5 s and no other time, and what goes wrong depends on
  where his hands and feet stand then: three heroes' runs each found another fault (#1689). Its canary stands the broom
  upright under his hand at once (12 cm into his thigh), holds it as near him as an empty hand (his forearm 3 cm into his
  chest), starts his walk from wherever its cycle stood (his hips at 77 to 80 cm) and turns the broom about its stick by
  the way it leans (176 degrees in a frame): each must be caught.
- `tasks` (`page/keeperTasksWhole.ts`, about 1 min) has him do each of his eleven tasks whole, one after another, read
  by the day's watch. The whole day does so too: what it read of him was what his own day came to, and on `main` no run
  ever saw him look over the plates' shelf (#1689). Its canary plants three faults in the task that shows each: the
  shelf looked at from beside the kegs, the bar wiped under the cask, and his lean eased by a share of what's left
  (`page/keeperLean.ts`: its speed changed 6.8 degrees in a frame, 1.3 as he moves, 2.5 allowed).
- `talke` (`page/heroTalkE.ts`) puts a full mug in the hero's hand with the pointer on Bertram: E opens his talk and
  drinks nothing, E again puts it away with the mug still held, and E with the pointer off him drinks. Its canary leaves E
  the drink's behind an open window (`KEEPER_TAKE.behindDialog`), as it was: one press did both. It starts as a return
  visit, for the first talk is a 21 s welcome that E leaves playing.
- `touch` taps a served mug on the canvas, taps Put down and takes the same full mug again, then taps Drink and
  verifies the same mug returns dirty. Both rendered buttons must fit and be hittable, and the pending boost's
  notice must fit. Its canary disables pickup for the first tap and then re-enables it for the full sequence.
- `cost` samples draws and triangles from inside the tavern with the keeper in frame, subtracting the frames
  with the mugs and then the keeper hidden. A sample must draw both the keeper and mugs.
- `boost` drinks two ales and checks the lobby notice. Entering and clearing a training wave keeps the boost
  waiting. Entering a normal run applies it once, and using Continue shows one fewer HUD wave per real clear
  until it expires. The fixture empties the wave's queue before enemies spawn and lets the production run update
  clear it. Further runs cover early Bank and death with waves remaining, via the summary's Return button.
  Its canary stacks the two ales and verifies the wrong max health arrives through the normal portal.
- `turnback` (`page/keeperTurnBack.ts`, run in the day too, before the hero at the bar) sends the keeper to the
  hearth and, once he has walked 3 m at 0.8 m/s or more, puts a hero at the bar with no frame stepped, so his way
  turns behind him mid-walk: he may go on at most 15 cm along his old heading before he comes back (braked and
  turned on the spot he goes on 9 cm; walked round in an arc, 21 cm). Its gait, hands and furniture are read every
  frame. Its canary walks the arc again (`KEEPER_TURNS.arcBack`), as he did when in one course of the day (5 of 12
  runs) his hand jumped 6.2 cm a frame at the pivot by the bar, the broom went 6.6 cm into his thigh and his ankle
  5.7 cm into a stool. About 5 s. Run before `ways`: after it, the hero at the bar had been served there already
  and never called him back. Neither part asks him to sweep by the stools, as his day does (`sweepAsked` in
  `page/keeperFurniture.ts`): a part's minute need not hold a sweep. Still open: `ways` fails on his feet striking
  each other (4 to 5 cm apart) at a pivot by the small table, on 9ef9fc521 too, the gait's crossing at a slow walk's
  first steps (`docs/agents/tavern.md`).

For a landscape phone viewport, run `npm run lab -- tavern --parts touch --screen 844x390@3`.
The other layout sizes are `1024x700@1`, `1920x1080@1`, `1180x820@2`, and `820x1180@2`.

**His day.** Into the Ember & Oak by its door, the hero by the door while the keeper's tasks are set and run to their
work in turn (the bar wiped in passes along its length, sweeping, the fire stoked, the small table wiped), each
pictured, his hands against their goals (`handsOff`: a held thing's own place against its goal). Then the hero at the
bar: he must come to the tap.

**The ale.** E: the talk card must open within the window, its first reply a free beer. Picked (1): the card closes
and he takes a clean mug off the back counter (it must be empty as he takes it), fills it and slides it across; within
his serving's time the mug must wait on the bar, 2 s on still not drunk; taken up by E with the pointer on it
(`takeAle.ts`, stepped through the watch), the choice must show and hold the drink at 16%; put down (F), the mug must be
back on the bar full and clean; taken up again and drunk (E), the drink goes on from there. The drink must last its 5 s (whatever his casting speed),
with W held over its first 40 frames he must move under 2 cm, the mug must be in his hand in the flask's place from 12%
to 92% of it, the rim's nearest point within 1.5 cm of his lower lip (the head's `mouth` point, 6 mm under it) at each
swallow's middle, the mug tipped no more than 70 degrees from upright in the world from 20% to 75% of it and further
at each swallow than the last, the mug on the bar gone once his hand has it; after it he must walk.

**His mugs** (the ledger every mug is in: the back counter's slots, his hand, the bar, a table, a hero's hand, the
tub): at the drink's end the hero sets the mug down on the bar, and the keeper must collect it (a mug at the bar's far
side drawn in across its top first), wash, dry and shelve it, in that order. Two fixtures: every mug left dirty on the
bar and one asked for, he must wash one first and serve it; every mug out in heroes' hands, he serves none until one
comes back (and he must never take one up from a hero's hand: a job whose mug has gone is given up). The last waits
for six dirty mugs washed one after another (about 15 s each).

**Through the eyes** (`tavernEyes.ts`; from Victor's review, "no mug in 1st person"): every mug not in his hand stood
back on the shelf, the hero at the bar, the view brought through the eyes and held on the keeper before every frame
(the lab's own aiming turned it away). The talk card by E within the window; the beer's mug in the world's view at some
frame of its slide; at 10, 25, 45, 60, 75 and 85% of the drink the mug in the hero's hand shown (it and every parent),
on a layer the camera the hands are seen through draws (`armsCamera`), inside that camera's view (its screen place
said) and its nearest point past the near plane; once drunk, the mug set down on the bar. Each beat pictured as the
player sees it. Before the fix the warrior's and the mage's drink was left out through the eyes (no mug at all), and
the ranger's mug was held at his mouth, inside the camera.

**Every frame** (watched; `forget` after the lab's own stands, presses and fixtures, and when he's been put somewhere
at once, `placings`):

- the mugs must add up to `MUG_COUNT`; none may move more than 12 cm in a frame (a slide is about 3 m/s) or go from
  sight but into a hero's hand; every mug must be held, standing on the bar, the back counter or a table, or in the
  tub, never in the air (`MugsHeld`);
- a planted foot may not slip more than 1.5 cm, read at the sole as `feet` reads the heroes' (`slipOf`: the least any
  point on the floor moved, so rolling or turning on the ball isn't a slip);
- his body may not move more than 3 cm in a 60th of a second (scaled by the frame's own time: now and then the game
  is stepped two frames' time in one, and his hands' moves are read a frame's share of it too);
- his hands, in his chest's frame (`HandsSmooth`): no hand moving more than 5 cm in a frame (3 m/s, a quick hand's),
  its move changing by no more than 4.5 cm from the frame before (a snap), no elbow bending more than 15 degrees in a
  frame; the frames before and after the worst jump said with it. Before the keeper's hands followed their goals on a
  spring, they read 87 cm, 118 cm and 115 degrees ("Hand glitching when wiping table");
- his trunk, head and elbows (balls round their joints) no more than 2 cm into the bar, the back counter or a table,
  walking or leaning (`BodyClear`; from Victor's review, "him walking inside the counter sometimes");
- his forearms and hands no more than 2 cm into his own trunk, neck and head, nor into his hips, which are said
  apart (`LimbsClear`; `hipsSolid` in `keeper.ts`: none of the heroes' solids is there, and his left hand came down from
  a table's edge 7 cm through his hip unread);
- his hands at work, each wrist, knuckle and fingertip as posed, no more than 2 cm into a top or into the chimney's
  stone (`HandsClear`, `page/keeperHandsClear.ts`: a mug reached for past the bar's edge took his fingers 15 cm down
  through it), and neither the poker nor the broom more than 1 cm into stone, in his hand or put away. A hand
  hanging free is judged alike and said apart: in the 55 cm way behind the bar his hands hung up to 20 cm in the back
  counter. The wash tub and the row of clean mugs are read as solids of their own (`WASH_TUB`, `CLEAN_MUGS`), but for
  the hand working in one, and for 24 frames as it leaves (`COMES_OUT`). Wiping the long table, every joint of both
  hands is read against its tankards, their handles and the supper's plate too (`page/keeperTableware.ts`, 4 mm at
  most): his free palm lay 1 cm in a tankard, and 3 with his lean moved on, seen by nothing. Its canary lays it there;
- his wrists as drawn, bent no more than 8° past what a wrist gives for more than 6 frames on end (`WristsSound`,
  `page/keeperWrists.ts`: 30° to the little finger's side, 20° to the thumb's, a fist's bends narrower than an open
  hand's, a palm planted flat 85° back; #1689), and his forearms turned no more than 12° past theirs (`WRUNG_MOST`: 90°
  either way of the thumb up). Its canaries hold his fists square to all they hold, and thumb down on what he carries;
- his hands round what he holds, off his joints as drawn (`GripsSound`, `page/keeperGrips.ts`): a finger no more than
  3 mm into the handle, a finger or his thumb no more than 6 mm off it, his forearm's skin no more than 1.5 mm from his
  hand's at the wrist, each for more than 10 frames on end. Read once the handle is within 12 mm of his fist's middle;
  a hand still open on its way and one with only his rag in it are passed over (a bunched cloth gives). His thumb's own
  turn isn't read here: `lab:test` holds it (`stickGrip.test.mjs`), as a thumb turned right round passed every reading
  of this. Its canaries close his hands as the heroes' close, and leave his forearms behind his hands;
- his hands laid flat on a top (`FlatHands`, `page/keeperFlatHands.ts`: the hand he leans on, his palm on his cloth), once
  they've lain there 24 frames: the palm no more than 1.3 cm over it and the nearest fingertip 1.4 (his cloth is 5 to
  8 mm thick), for more than 10 frames on end. The readings above keep his hands out of the tops alone: both hung 4 cm
  over the long table. Its canary lays them 3 cm off it;
- his cloth's turn in his hand (`page/keeperCloth.ts`), 17° a frame at most, by the 60ths of a second the game's time went
  on since the last reading: on a lent PC two frames' time read as one was a cloth spun 22°;
- nothing of his body once the hero is out of the door (`Watch`'s `out`, said beside the frames read): his work goes on
  there and his body isn't posed, and 21 frames of it read as a hand off its mug;
- the broom's head never in his apron as he brings it across him (`BroomOffApron`, `page/keeperBroomApron.ts`);
- his waits for his own hand to reach what he takes or stands back, 1 s at most (`ReachWait`,
  `page/keeperReachWait.ts`): it was 2.5 s for every clean mug, which no reading of where his hands are can see.

The engine's pipeline counter starts before the room opens. Frames drawn during the check must request no new
pipelines.

**Pictures**: the tasks, the talk card, each step of a mug's round once (taken, filled, slid, collected, washed, dried,
shelved: from the keeper's sides along the aisle behind the bar, the hero hidden), frame strips of the table wiped,
a mug taken, a mug washed and a stretch of his walk (four frames each), the drink at its beats from his side and
before him, the set-down, and the first person's. The sheet comes in pages (`sheet.png`, `sheet-2.png`...).

`--canary` makes the ale a cast he may walk through, which must be caught. In co-op, `coop --scenarios tavern`
(`commands/coop.md`).

`coop --scenarios keeper-chess` (alone, a pair) has him called to a game of chess in the middle of a wipe, his cloth
spread on the bar, by the host's hero and then by the guest's. From the frame he's away till he's home the cloth must be
at his belt on both games and none left on the bar, and once home he must wipe again with it. `--pictures` takes both
games as he wipes and as he sits at the board (`out/coop/keeper-chess-*.png`); `--canary` leaves the cloth where it was
as he was called (`KEEPER_RAG.leftBehind`), which must be found on both.

`coop --scenarios tavern-recovery` checks the guest who joins with a mug already held and the holder who disconnects.

**Round 3's additions.** Sat on the bar stool nearest the tap (as `lab sit` lets him sit idle), ale asked from it, its
mug taken up and drunk: he must stay sat from the ask to the drink's end. The ale's boost read after the drinks
(`keeperBoost.ts`): waiting, x1 in the village, x1.05 as a run begins and through 4 waves, x1 after the 5th, x1.05 again
after a fresh ale once that run is over. His walk (`keeperGait.ts`) and his arms and tools against his body (`keeperWatch.ts`'s `LimbsClear`).
`--canary` adds a second ale stacked on the first; each of its plants must be caught.

**Round 4's follow-ups.** Sat on the bar stool, his ale is drunk three times: from above (the screen as the player sees
it at two-thirds of the drink, `sat-at-the-bar`, and close from either side), over the shoulder and through the eyes;
in the first two the rim must be within 1.5 cm of his lower lip at each swallow, as stood. Every hero's sat pose laid
his drinking hand on his thigh over the drink's (`restHands` in `models/sit.ts`, its `free`), and he drank from a mug
in his lap: 85 cm from his lips, which nothing read. `--canary` plants that again (`SIT_FREE.drink`). The eyes' case
aims at his serving spot, not where he stands as it begins (off clearing a mug, the view was 35 degrees off the bar).
The mug put back on the bar as the hero leaves the tavern is forgotten by the watch, as a fixture's move is.
`--looks` adds his bent elbow as he wipes the small table and the tub as he washes, each as the player sees it from
above and over the shoulder, and the tub close, him and the hero hidden. Still flaky: his feet at a walk's end
(crossed by up to 10 cm, ankles under 10 cm apart, a different walk each run).

**Round 5** (every frame `page/keeperChoreHands.ts`; the fixtures `page/tubSeen.ts`, `page/keeperTableCollect.ts`,
`page/heroPutDown.ts`, `page/heroStoolE.ts` and `page/keeperStuck.ts`). Every frame: sweeping, his hands at least
33 cm apart along the handle at the median and never under 20, the handle at least 20 degrees from upright and across him (his top hand
and its head 15 cm apart across him), past the hands' blend between holds (0.7 s); carried, the handle within 25
degrees of upright, his other hand 10 cm off it, never the sweep's hold before his first stroke (the old way); his
rag spread on a top only with his grip down on it (within 8 cm across and 6 cm over its middle) and never in his fist
at the same time; wiping the cask, his free hand never over his hips; waiting at the bar, his rag spread under his
palm at least 60% of the frames. His body against the tables as their tops are drawn (`world/tavernTables.ts`: a round
top a drum, the long one a box), his thighs against each top's slab: the tables were squares of their `reach` round
their middles, and he stood in the long table from the hips down unread. Then fixtures: the tub's water from above,
at least 1.6 times as bright as the wood round it and its suds 5% of it; a mug left at the sides of every table,
collected with his middle at least 15 cm past the top's edge all the while; a hero putting his mug down (F) by every
table's sides and the bar, on the nearest top, its edge on his side, a hand's width in; E with a mug in hand and the
pointer on a bar stool (he sits, nothing drunk), and sat with the pointer off the seats (he drinks), never two E
prompts in a frame (from above alone: over the shoulder and through the eyes the crosshair is, which the lab doesn't
turn); his day with a hero stood in each of his narrow ways (the bar's end both sides, between the tables, by the door,
on each bar stool's spot) and his tasks broken into at seeded random frames, the longest he got no nearer along his way
on a walk under 3 s, and never put back at his stand. `--canary` adds a plant for each, set for its own part alone:
the old sweep, the old carry, the rag spread before his hand was down, his free hand on the cask, his rag bunched at
the bar, a mug collected from inside the table, the mug put back on the counter, E both sat him and drank, the tub's
water dark, and a wall across his way in behind the bar, which must read as stuck and put him back at his stand once
(his watch's last resort: `KEEPER_STUCK`). `--looks --moments chores` pictures these moments alone as the player sees them
(from above, over the shoulder, and close in the room's light); with `--canary` too, as they were before it.

Round 6 (Kenneth's notes after playing it): his rag is read every frame (`page/ragSeen.ts`): its bunch's top within 6 cm
of his fingertips or his palm's middle while it's in his hand (#1689; a reviewer saw it hang under his open hand), spread under his palm or
in his fist, never nowhere, its bunch never hung down into a top it's held over (it went into the bar once a circle as
his hand fell behind its goal), and wiping the bar standing his other hand at his side; E on a bar stool with a mug in
hand must leave the mug held, undrunk, every frame till he's sat (read by the drink's share alone, it passed while E
drank in play: the hero's update reads E first and lets the seat's outline go); drinking with W held, his fastest pace
is half his own (out and back, so he sets it down at the bar); and the hops' fixture says how long each pivot took (a
quarter turn about 0.42 s, a half about 0.68 s, his feet's places turned a little ahead of his hips so they step round under it). `--canary` adds the rag let go
mid-wipe, E read after the sit, and his free hand on the bar; the canary's wall now drops with him sent out
before the bar first, and the dark water is judged against 2.5 times the wood (the water reads 3.4, the dark canary 1.6
to 1.9). `--looks --moments heroDrink` fails where E on a stool with a mug in hand leaves the mug other than held and undrunk.

Round 7 (`page/keeperQuietTasks.ts`, `page/keeperBarCall.ts`): tidying the bottles, his hands at least 8 cm apart across him (crossed, his left
was to the right of his right) and his free hand no higher over his hips than 15 cm, and his rag (the grip's place in his
fist) at the side of a front-row bottle on the bottom shelf, as the dressing placed it, at least half those frames (2 cm
into its glass to 5 cm off it, its fist between the bottle's foot and 6 cm over its top) and never more than 2 cm into
any bottle (#960, not yet run: wiped at set points along the shelf, they moved with where he stood, not with the
bottles); the bar's call once he's served
the hero (`barCalls`): stood at the bar 6 s, he must not come to it, and a talk opened off at his work must have
him stop where he is (within 0.6 m) and turn to the hero within 3 s (#1760; a talk called him to the bar before). `--canary` adds the
bottles tidied with both hands crossed, a served hero at the bar calling him, and a talk he doesn't hear.
`--looks --moments quiet` pictures a strip of each quiet task (the bottles looked over, the mugs counted, the shelf under the
back counter checked, the plates studied) and of the bottles tidied, from behind his right shoulder and his left, and
`--moments barCall` the bar's call from above; it fails where a quiet task never comes. The clear's line lists his steps with when each
began, so a slow clear says where its time went.

Kenneth's clip of round 7, the bar wiped standing as he stood at it (`page/keeperWipe.ts`, `page/barWipe.ts`,
`--looks --moments barWipe`): the hero stood at the bar before his stand, him called to it (`keeperTalk.toBar`), so he comes and wipes it
as he waits, pictured from the bar's front, in a strip from before him close on his hand, and the same frames from
straight over it (level with the bar the towel is edge on). Read every frame he's at it, from 0.7 s into each step:
the cloth spread under his hand is his own towel (its material) and at least 1 cm thick; his palm within some 37
degrees of straight down (cosine 0.8: an open hand left to his forearm stood on its edge); his hand at least 30 cm a second along the bar on the average (circles a
hand's width round went some 10); and the towel spread under his hand all but 5% of the frames (shut again each time
the towel let go, his hand jumped between a palm's place and a fist's, 1.1 m a second, the towel down two frames in
five); his middle finger curled at most 1.2 rad in all (a fist's some 4: its tip's reach from his wrist told the two
apart by a centimetre, and the fist's canary went unseen); and his hand at least 30 cm along the bar and back in each
2.5 s of it (the old circles some 22). `--canary` adds the cloth a pale sheet of its own, his hand a fist, his open
hand left on its edge, and the old small circles. The rag's watch (`page/ragSeen.ts`) counts the towel gone, wiping,
where its bunch is gathered to under a third of its length, a scrap in his hand (Kenneth's clip at 0.05 s a frame:
"the towel despawns for a moment"; read as in his fist, round 6's check passed it), and `--canary` hides the towel two
frames in each second of a wipe.

Kenneth's round 8 pictures (`page/keeperFurniture.ts`, every frame of his day; pictured by `page/keeperFurnitureLooks.ts`,
`--looks --moments furniture`): sweeping, his body (balls on his joints, his head to his ankles) and his
broom's straw at least 30 cm from every stool as drawn (its box: round its legs below its seat, round its seat's edge
over it); at the plates' shelf, his body at least 25 cm from every barrel by its own profile along its axis
(`barrelRadiusAt`) and 8 cm from the wall's posts; wiping the bar, no point of his right hand or of his towel (its
corners spread, its bunch) inside the cask's drum or its stands; and nothing of him ever 2 cm into a barrel or a stool.
`page/keeperTurnWait.ts`: standing, from the frame the heading he's asked to take (`doing().asked`) is 0.3 rad or more
off his facing to his first turning frame, at most 0.15 s (his feet settled first, up to 0.7 s, and squared again
before the pivot). `--canary` adds the sweep along the stools, the bar wiped under the cask, the shelf from beside the
kegs, and his feet settled before he turns. `--parts ways` runs his walks with a hero in his way alone, in about a
minute, read by the day's watch (his gait, his hands, the furniture); a stall says his trail over its last 5 s, and a
part of him in a barrel or a stool his trail over its last 3; a hand's sharpest change of speed says the frames round
it (each hand's place, its wrist's, its elbow's bend, his chest's place and his facing), and a feet reading where he
stood, how fast his body went and each ankle across and along him. `--canary` adds his lean and bend eased as a share
a frame. The canary's wall (`page/keeperStuck.ts`) sends him out before the bar
by its end, clear of the stools, once every mug's cleared and the talk is shut: sent between bar stools 3 and 4, with
a mug left about or a talk open, he never went, and the wall was caught only where a later walk of his day happened to
cross it. The ways of taking it begin once he's back at his stand and standing (a frame between two steps passed for
it, and he was still out by the bar's end as the mug was asked for). Wiping the cask, his free hand is read once it has
come from the hold before (0.7 s), as the standing wipe's is.

Kenneth's round 9 (every frame of his day): waiting at the bar, his wipe without a rest at most 10 s, and once he's
waited there 20 s, a rest at least, and his spells' clock (`attendSpell`) read whole over two minutes to the same
bounds, whatever his day keeps him at the bar (the canary's other plants kept him there 2 s) (`page/barWipe.ts`, its
strokes and travel read while he wipes in full alone, and his travel over wipes seen a stroke's time or more: the last
second of ten wipes a hero walks in on read 18 cm a second where he wipes at 32);
sweeping, each fist's own axis (`fistAxisLocal`) at most 1.5 cm off the broom's handle, and carrying it, his fist's
(`page/keeperChoreHands.ts`: the lower hand sent past his reach was 10 cm and more off it; its hands' spacing along the
handle is read at those axes too); of his ways between his places 2.5 m or more apart, every one with something
between and the floor open on both sides of it planned round both, each going 15 cm off the straight line on its own
side, at least 6 such ways (`page/keeperWays.ts`: the floor is searched cell by cell for a way on each side. It asked
for 30% of all 24, and 18 of them lie across the bar, which the wall closes, or have nothing to go round, so 6 is all
the room allows, #1689), and every way (the shortest, round its left and round its right) clear of the stools and
tables by `PLANNED_CLEAR`. `--canary` adds his
wipe at the counter without a rest, his lower hand sent a fixed way down the handle and seated by its fist's back (`KEEPER_FIST_SEAT`: round 5's fists
together, planted with it, keep the lower hand within reach), and every walk the same line. The
looks (`--looks`) picture his fists round the handle sweeping and carrying it, close (`64-grip-sweep`,
`65-grip-standing`).

Victor's review of #1062 (`page/keeperCarry.ts`, `page/carrySeen.ts`, `page/keeperPickReach.ts`, `--looks --moments carry`,
and the carry measure every frame of his day too): a mug left on the long table by its bench, collected and carried to the tub,
pictured from behind his left shoulder (Victor's angle) and his sides, and in strips from before and beside him as he
walks; his left hand no further than 75 cm from his body across the floor as it takes a mug from a table (from beyond
the bench it was some 90 cm, bent right over it); the apron's vertices, edge midpoints and triangle centres
outside each trouser leg (8 mm of slack); and, walking with a mug, each hand turning back on its way at most 3 times a second in his chest's
frame (a stride's two turns: shaking, it was 9 to 14). Its nearest point on a leg is `page/segment.ts`'s, unit tested:
written in place, it read a point 11 cm before his knee as 2 cm from his shin. `--canary` adds the apron left as built
and his carried hand shaken a centimetre either way. The pick-up's own canary is in the fixture: the long table's mug
collected again where he stood before (`KEEPER_PICKUP.pickBentOver`), which must read past 75 cm (his day collects no
mug from behind a bench, so the day's reading can't tell the two). `--looks --moments turn,barWipeAbove,heroDrink`
pictures round 6's moments alone (`page/keeperTurnLooks.ts`, `page/keeperWipe.ts`, `page/heroDrinkLooks.ts`): his
half turn from rest as a strip of frames from his side, his feet in every frame, beside
the turn main had before round 5 (`KEEPER_PIVOT.on` 0, `--tune keeperPivot.on=0` for the day), the bar wiped through
its circles from the hero's side, a stool sat by E with a mug, and walking as he drinks. `--looks --moments a,b`
takes any of the moments together, each run in `page/keeperMoments.ts`'s order (`MOMENTS`).
