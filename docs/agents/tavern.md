# The tavern's room

From `src/world/AGENTS.md`, moved as that file passed 60k characters: the tavern's room as it's dressed and kept (`tavernBar.ts`, `tavernDressing.ts`, `bottleLabels.ts`, `tavernKeeper.ts`, `tavernNav.ts`): its counter, the bottles behind it and their labels, the keeper's work at the bar and his ways round the room. The room's build, its sign and its shelf's pottery are `village-rooms.md`'s, the keeper's body, his mugs and his day `folk.md`'s; its measures are `npm run lab -- tavern` ([`tools/lab/commands/tavern.md`](../../tools/lab/commands/tavern.md)). Paths are under `src/world/` unless they're given whole.

The rules across the game are the [root AGENTS.md](../../AGENTS.md).

## Notes by module

The serving mugs share the oak maps and turned parts in `src/entities/models/mugDetail.ts`.
Their signs face -X at the bar. Keep the grip, foot and rim fixed for the drinking pose. Check
`lab keeperwelcome` for the close-ups. The handled tankards are separate props in `world/rooms.ts`.

What's learned about one of the tavern's modules goes in this list, one bullet a note, led by the module's name in
backticks, in its alphabetical place, never at the end (`npm run check:sorted` holds the order; the root's
Workflow).

<!-- sorted -->
- `bottleLabels.ts`: the tavern's bottles' labels, eight painted once into a 1024 by 512 atlas (2 MB on the GPU, 2.7 with its levels: at 128 a label they read blurred, from play), on papers of several stocks, dark and coloured among them ("not all labels need to be white"), a band round a bottle's body or a card on a case bottle's face, all one mesh. The labels (the tavern's and Odo's shop's) are laid out four ways (`LAYOUTS`, by a label's cell): a double rule round it, a band of ink with its word reversed out, an oval cartouche, bars at its head and foot; one layout for all of them read as one label in eight colours (#1003).
- `finchCage.ts`, `finchPlumage.ts`, `hearthfinch.ts` and `core/sounds/hearthfinch.ts`: Pip hangs over the barrel by the party board. The cage merges with the east wall. Keep each live joint merged within itself or the wall will take its feathers too. The hero's distance controls level and the camera's right axis controls stereo, sampled at the start of each short sound. `lab dressing` follows bill, wing and perch changes. `lab dressing --film` records the room and renders the bird's own stereo calls at their frame times. Use precise bounds for the enamel band. The square box of the turned tray reaches through the posts when rotated. `lab sound hearthfinch --canary` checks the two channels, falloff and silence at seven metres.
- `tavernBar.ts`: the tavern's counter, its footprint and top's height the old box's (the keeper's walks, the obstacles and the stools read `BAR` in data/tavern.ts): a plinth, a front of framed bays, each a raised field (its grain finer than the kit's box lays it: at 0.5 a metre its streaks read as "red pleated curtains", review), the end framed the same, a thick top in the tables' own wood (their worn top on their ruddy rim, from play, "can we make countertop of same material as table top nearby ?") with a rounded nosing, a brass foot rail on brackets.
- `tavernBread.ts`: the crust and score marks share one skin. Fit the oats to the risen surface after recomputing its normals. The long table's serving lane starts outside the platter.
- `tavernDressing.ts`: the tavern's bottles behind the bar (five forms, never one twice side by side, in two rows, turned a little, their labels toward the room, never one label twice side by side; glossy, matte or clear glass, a clear one its drink in it (its glass lightened a little and at 0.24 of its blend: lightened by 0.35 at 0.3 it read milky over its drink, #1003); a case bottle's drink turned with its square as its glass is: left as thrown, its corner stood out through the flat face and its label; some moulded, ribbed, quilted or with a glass seal, always glossy: matte, a fluted bottle read as plain; the stoneware in the pottery's clay, `CLAY`, between its two rows: on its glazed row it shone as glass), its herbs hung over the bar (dense bunches head down, stalks, leaves and flower spikes in dried colours, a bound neck: a cone a bunch read as "colored cones, not sure what those are"; each herb grown its own way, `HABITS`: broad soft leaves, many tiny ones, a spike or a flat head of flowers, its leaves where they grew along each stalk, hung on cords of uneven length at uneven gaps, shorter than they were so they hang clear of the shelf pottery: one habit, five leaves at even steps and even spacing read as "upside-down conifer sprigs, alike and evenly spaced", #1003), and its mantel (jugs, tankards, candles in the lectern's dishes, not a symmetric row: five tankards alike stood a centimetre over it). Each draws from a stream of its own, and the room's stream still draws the old bottles' numbers (`oldBottleDraws`), so the banner built after them stays. `lab dressing`.
- `tavernJoinery.ts`: all three table surfaces meet at 0.76 m. Keep the 96 divisions of the round tops in phase with the lathed rim. The old raised panel left a bright step under a grazing candle. Cut the inlay from neighbouring strips so no two surfaces compete at the same depth. `lab dressing` shows the tabletop joints, supper, hearth and shelves and measures the chambersticks. Keep the serving space in `TOP_THINGS` clear.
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
  through the drum); at a wipe the bunch in his fist gathers no shorter than a third of it (`RAG_WIPING_LEAST`: a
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
- `tavernNav.ts`: a straight stretch of his way keeps `PULLED_ROOM` (15 cm) from everything wherever the floor gives it,
  its ends left out (`ENDS_LEFT`), and the cells' path where it doesn't (a narrow way): pulled straight between cells
  that barely saw each other, his way grazed a stool, and his steering cut the corner into its keep-out, which shoved
  him (from play: "he stumbles on a chair"). `path`'s `side` sends a way round one side of the straight line or the
  other, a step on the other side costing `SIDE.cost` times more: of his 22 ways between his places of 2.5 m or more,
  7 go round each side (`lab tavern`'s planned ways).
