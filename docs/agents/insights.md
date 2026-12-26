# Insights: studying foes in the library (#964)

Read before changing the study, its books, the reading pose or the Insights. Paths are `src/`'s.

## What it is

- **The table** is `data/insights.ts` (`INSIGHT_DEFS`, `INSIGHTS`): each foe's bonus (+5 to 10% damage against it
  alone, smaller for the big foes and the bosses), the damage it lasts for (`budget`, below), its first study's reading (s, all
  its books) and how many books, the bosses whose fall opens it (`beatenBy`), a twin it also counts against (`also`),
  and the facts its books tell (newly written for each foe). Every number to tune is there; from Victor's wariness of
  lasting power, the bonus is small and runs out.
- **The rules** are `game/insights.ts`, kept in the hero's profile (`Profile.insights`: a save from before it has none,
  and starts with the common foes of every battleground he's reached taken as met). A foe is met by striking it in a
  run (`insightStruck` from `combat/damage.ts` `hitEnemy`), a boss by seeing it fall. A learnt Insight is on at once,
  at most `INSIGHTS.mostOn` (5) on; a sixth learnt is left off and the menu's Insights tab asks which to swap for it.
  The bonus is `insightShare` in `hitEnemy`, the local hero's alone: each game judges its own hero's hits
  (`net/role.ts`), so each player's Insights are his own in co-op.
- **An Insight lasts for an amount of damage dealt to its foe** (from Kenneth: "not waves and not kills"; it counted
  fights, a wave he struck that foe in, and before that waves): `InsightDef.budget`, used up by what the hero's own
  hits take off that foe's kind (and `also`) while it's on (`insightStruck(by, enemy, dealt)` from `hitEnemy`, the
  damage the foe really took: overkill counts nothing), a partner's hits never (`by.local`). At the budget it's off and
  run out until studied again; off, it keeps what's left. `Known.used` is saved as a wave clears or he falls, and at
  once as one runs out. The budgets are the foe's life at wave 10 (`SCALING.life(10)`, x4.6) times how many of it an
  Insight lasts for: a common foe's about three a fight over the fights it lasted (the imp's 19,500, the husk's
  39,500), a big foe's (brute, Barkhide Hulk) 1.2 a fight, a boss's three of its lives. Higher waves' foes have more
  life, so it drains faster there (at wave 20 in some 40% of the time), and a party's foes more again. A save from
  the fights' time is read once (`fromFights`: any fights left, the budget whole; none, run out).
- **A bar, never a count** (from Kenneth: "a slider/bar showing how much of the Insight is left. No numbers on the bar
  itself", no "fights", "waves" or "kills" anywhere): `ui/screens/study/budgetBar.ts`, its fill by its transform
  alone, one size whatever it holds, orange under a fifth; its figure ("19,750 / 39,500 damage used") is shown
  alone on hover or a tap, on a card of the menu's own over the bar (`#study-tip`; a tap on the Study tab's bar picks no
  row): the game's tooltip is drawn by the engine, under the page, and this menu is the page's, so shown through it the
  figure lay under the menu's box, unseen in every picture while the lab read its words as shown (`lab insights` holds
  the card within the window and on a card, `tipFault`; its canary shows it bare). The Insights tab's column is Left, the Study
  tab's Yours shows it for a learnt foe, the card and "Insight learnt" say it wears off as you strike, the guide says
  most of it, about half or little left.
- **The study** is `game/study.ts`, its books `game/studyBooks.ts` (below), a partner's as this game shows it
  `game/studyPartners.ts`, the view through the eyes at a book `game/studyEyes.ts`: picked at the scroll shelf on the west
  wall by the front (`studyShelf`, `ui/screens/study`), it marks one book at a time: the game's object outline round it
  (`outline`, `ui/overlay/outline.ts`, white as a seat's) and the overlay's marker "Book N of M" over it, no glow,
  light or emissive on it or its neighbours (from Kenneth: "too much glowing, just highlight book instead", "highlight
  meaning outline"; it glowed, breathing at 2.2 s, under a pooled light with motes rising, which lit the books beside it). From Kenneth: the player walks there
  himself. Within `READ.reach` (1.1 m) of its reading place E Read is offered (the marker over the book says it, in
  the village's objects' own prompt; on touch the Use button and the tracker's Read; from Victor's play: "reading a
  book should be an (E) Read and not automatic"): taken up by itself, the book came as he walked by. E walks him the
  rest of the way (`walkToBook`), where he stops where his own steps stop him and turns to the book (never pulled
  onto the place: below), his weapon put away (`setGear` on his model alone, his gear unchanged), takes it up, reads
  it for its share of the reading while the tracker at the screen's top shows its passage and a bar of how far
  through the study he is, a part a book, each filled as that book is read (`studyPartShare`, `barParts` in
  `ui/screens/study/study.ts`; "we need to display study progress while reading", then "break down the line of
  progress into parts, equal to how many parts there are"). A book's passage (`facts` in `data/insights.ts`) is as
  long as its reading time reads at an easy pace, some 3 words a second (25 to 38 words; "consistent with how much a
  human can read in this time frame"), and the tracker keeps three lines' room for it. Read through, he holds the
  book open, its passage still shown, till E (`readThrough`; the tracker's button and the touch Use button say
  Finish reading, `studyActionSaid`): "let user press E to put away the book when THEY finished reading the text,
  maybe they're slow readers"; it then counts read and is put back, the next lit somewhere else. E sooner, while
  the button says Interrupt ("lets change put back to interrupt"), puts it back unread (`putBack`; "it should be
  possible to interrupt reading and put it back"): the study goes on, the same book lit again, the bar back where it
  stood. A partner's copy reads so too: held open till his game says he put it back. The marks (the outline, the marker, E Read, the shelf pointed out) are
  `game/studyMarks.ts`. The last read, the Insight is learnt as he begins to put that book back (`learnNow`), and "Insight learnt" slides
  down against the screen's right edge (from Kenneth: "right up against the right edge"), under the tracker and the
  top right corner's minimap and buttons (`ui/screens/study/learnt.ts`: the foe's picture as the hover card has it, its name, its bonus
  and that it wears off as he strikes, whether it's on or left off with five on, a chime; held `LEARNT_FOR`, 6.5 s of the game's clock, its time
  along its foot, a click or a tap puts it away; from Kenneth: "should be more clear when fully learned, maybe pop up
  saying completed"). `lab insights` reads it shown once for a study done and never for one left by F, and pictures
  it (`insights-learnt`); its canary shows it at every book's put-back. Studying a foe again takes `INSIGHTS.again` of the
  reading and a book fewer.
- **Leaving**: while he reads, any key, click (not on the UI) or touch raises "Leave your studies? F" at the screen's
  foot (`#study-leave`), kept up `INSIGHTS.prompt` s past the last input; F or a click or a tap on it leaves, keeping
  nothing; with no input it goes and he reads on. His keys move and cast nothing while he reads
  (`entities/heroReading.ts` `holds`), and E and a click are the study's (`takeKeyWhen`, `takeClickWhen`). The tracker's
  Stop leaves too, as does walking out of the library or a run beginning.
- **The cards that come by themselves stand under the tracker** (`ui/topMiddle.ts`: the slow game's report prompt, an
  update's, the cloud save's, a duel's ask, the profiler's, the way back to the full screen): all of them come at the
  top's middle too, and on a slow PC the prompt came over the tracker, a press on Read or Stop going to it. A card
  new there joins `TOP_CARDS` and takes its top from `underOthers`, which keeps the cards off each other too. `lab ui
  --states studyCards,cardsTogether` shows each over a study, and every two at once.
- **The tracker clear of the corners** (`ui/screens/study/trackPlace.ts`; from Kenneth's play on a phone: at 844x390
  and 832x384 it ran under the touch row's Bag and Map): from its sheet's place, the top's middle, it's narrowed and
  slid to stay left of the minimap's column and right of the partners' frames (each read where the engine draws it:
  the column's own panel is seen indoors with nothing in it, and slid it 51 px off the middle on an upright tablet),
  then dropped under any corner control it would lie over. The village's touch row counts as reaching the screen's
  left edge wherever the tracker stands, as Use comes and goes at its left with words of any length: it never moves
  for it. On a phone it stands 45 to 48 px lower, 62 to 67 on a tablet or a desktop in touch mode; with the mouse
  nothing is there and it stays at its sheet's place. Written as offsets (`margin`) and a width, only as they change.
  `lab ui --states studyTrackTouch` begins a real study on touch at any `--screen` and reads it inside the window,
  over no touch button, corner control, minimap or leave prompt, and in the same place with Use showing "Hold · Enter
  the House of Records" and 30 frames on; its canary leaves it at its sheet's place (Use shown), caught at all ten of
  `src/ui/AGENTS.md`'s sizes. The crest isn't judged: the lab's boot keeps it, the game blows it away in 8 s.
- **One menu at the scroll shelf, two tabs** (`ui/screens/study`; from Kenneth's play: the list and the Insights
  "combined into one menu"): **Study**, which it opens on, the list a foe is picked from, and **Insights**
  (`insightsTab.ts`), every foe learnt, a row each of fixed columns (name, bonus, its bar, a switch), the switches
  still off greyed with five on. The Insights were a menu of their own at the reading desk's notebook (`insightsDesk`,
  gone: the desk is the room's furniture again, as it was before #964). Both panels stand in one grid cell, the one
  not shown hidden but laid out (`.sd-panel.off`: visibility, never `display: none`), so the window is the larger's
  size on either tab. The tabs by a click, a tap, the arrow keys, Home and End on the focused tab (a roving tab stop),
  or 1 and 2 (the dialog's `keys`); a study ended with five on opens the menu on Insights, asking. **The switch
  is a real one** (from Kenneth's play): off, its knob at the left of a dark track, its word on the right; on, the knob
  at the right of a green track, its word on the left where the knob left room; one size both ways. The row is drawn
  again as it's flipped, so the knob slides by an animation from the other end (`.just`), none with reduced motion.
- **The guide**: a tip page (`ui/guide/insights.ts`, its figures read from the table) and, on each foe's page, its
  Insight's line and, once studied, what its books told.

## Where the books come from

From Kenneth's play: "many more reading spots", "books from the library's real shelves", "take each book like
Hollis". `game/studyBooks.ts`:

- **A book is a shelf's, at Hollis's heights** (`Source`): the shelves' books Hollis himself takes (his rounds'
  `slots`, read by `world/shelfSlots.ts`: at his eyes' height, never a low shelf's) where a hero's body stands too
  (`heroSlots`, `standFree`), each with Hollis's own stand before it, grouped into spots a body's width wide
  (`heroSpots`). A study's next book is at a spot he hasn't read at this study, of the spots read longest ago
  (`leastRead`: picked at random, three studies of four books came back to five spots of eleven). The reading
  tables' books are gone (from Kenneth: "Have him take books on eye level only, like Hollis"): Hollis takes none.
- **The very book**: the closed model in his hands is the shelves' own, its spine's map and colour the book's; its
  instance on the shelf is hidden from as it's drawn out until it's pushed back in (`showSlot`); opened, the open book
  sized and coloured to it.
- **Taken as Hollis takes one, by Hollis's own code** (from Kenneth's play: "I want EXACT animation from Hollis, not
  similar"): each hero has a reader (`readerOf`), a copy of Hollis's rounds (`world/scholarRounds.ts`, run with
  `RoundsAs.reader` on a stand-in for the hero), told to read his book (`readBook`) as he arrives, and its act
  (`ScholarAct`) posed on the hero's rig each frame by `entities/models/actPose.ts`, Hollis's `standing` ported to a
  hero (his stoop, his look, his arms' IK, his hands' turns and grips; the hero's own legs). The beats are Hollis's
  to the word: looking for a book, taking it from the shelf, looking it over, opening it, reading it standing,
  putting it back (`beatOf` maps them to the study's take, read and put). Hollis is untouched by it but for the
  reader's hooks. Ported piece by piece, a pose of the hero's own (the hand to its spine, the book to his chest)
  read nothing like Hollis's ("Horrid, 0/10").
- **Hollis's pace**: some 14 s pass from the look along the shelf to the read (his scan, a 4 s take, the turn, a
  2.6 s look-over, the opening), each book's share of the reading after it.
- **Nobody shares a place**: Hollis never goes where a hero is (`shelfClaims.heroes`, `heroNear` in his `pickSlot`,
  asked of each book's own place: asked of its spot's middle, he took one 0.72 m from a hero reading), a hero is never sent within `CLAIM_NEAR` of where Hollis is or last went (`nearHollis`), and each
  book's own place is tested, not only its spot's middle (a spot's books stand up to its width from it). In a party
  each hero takes every n-th spot from his slot's (`spotsFor`), so no two are ever sent to one.
- **Only places a hero can walk to** (`reachable`, by `reaches` in `world/walkPath.ts` from the room's middle): the
  grid's half-metre cells and the village's 0.25 m margin closed the library's aisles, every east spot had no way to
  it and the scroll shelf sat in a pocket of its own, from which he walked straight into a table. A house's room now
  has a grid of quarter-metre cells and a 0.08 m margin (`ROOM_CELL`, `ROOM_MARGIN`), and a walk starts from the
  nearest open cell he steps to in a straight line, nothing between (`wayFrom`). 10 of the 11 spots are reachable; the
  one between the back wall's table and its case isn't. Two tables were moved for it (the one by the west cases now
  stands clear of the scroll shelf's way out, the one before the east cases out on the floor).
- **Only books he steps back from** (`wayTo` in `game/studyBooks.ts`): each book's own stand is asked, not its spot's,
  for a straight step of 0.8 m back into the room with nothing but the cases in its way, to a place the walk's grid
  reaches within 0.35 m. `reaches` alone counts a place reached with an open cell up to a metre off it, which can be
  on a table's far side: he walked there, was eased onto the stand through the table (`ARRIVE` in `game/study.ts`)
  and stood stuck behind it walking to his next book (behind the west back table, and in the pocket between the east
  table, the globe and the back case). Moving the tables instead made new pockets or cut the east spots off, so they
  stand as before. A walk away from the stand must find its way too (`reaches` from the stand to the room's middle),
  a step away from the case he stands against counting as clear (`stepClear` in `world/walkPath.ts`): with none, a
  walk off the east case's stand went straight at the next book, past the hearth, into a gap 0.8 m wide. His walk
  turns onto its next point only once his whole body sees it (`routeStep` in `entities/player.ts`): turned at a
  stride whatever stood between, he cut the corner of the back table and stood against it.
- **A reader's hands let go as he's stood** (`stand` in `world/scholarRounds.ts`), not at `standing`'s first step: a
  book begun before that step (the lab's takes at every place, then the study) was looked for with the last book's
  cradle in his hands, holding nothing, his right wrist 15 cm across his chest (the take's failure line says each
  hand's aim, `aimsSaid`).
- **The tables stand by the room's sides** (from Kenneth's play of the preview: "have it be on the sides, not middle
  of room"): one stood between the rugs and the globe; it's by the front wall west of the door now, each table 0.6
  to 1.25 m off its nearest wall, the room's middle clear. Under the front's east window it walled off the floor
  between the reading desk and the corner table, two east shelf spots lost their way and the hero stood stuck there:
  the tables are furniture now, none a book's place, and `lab insights` holds each
  by a wall (`insightsTables.ts`, its canary one back in the middle), pictured from above.
- **A way between Hollis's table and the ladder** (from Kenneth: "The hero can't walk between Hollis's table and the
  ladder... Check click-to-walk as well as the move keys"): the ladder's footprint reached 1.45 m out from its case,
  its last circle round its foot, and left 0.73 m to Hollis's chair, where a hero needs 1.06 and a cell of the room's
  walk grid more; south of it the reading table by the west cases met Hollis's table's circles. The ladder's foot
  stands 1.0 m out now (`LADDER_OUT`, a lean of 10 degrees), its footprint 0.85 m out, where it stands at a hip's
  height (`LADDER_IN`), and that table stands into the cases' corner (`TABLES` in `world/studyBooks.ts`): 1.31 m.
  Hollis's table, chair and rounds are as they were. `lab insights --gap` walks it by a click and by a key held
  (its canary puts back the old footprint), with a map of where a body stands round it.

## The study corner and the first visit

- **The scroll shelf** is `world/scrollShelf.ts` (from Kenneth's play: "plain octagonal tubes stuck in the cubbies"):
  rolled scrolls whose parts (the roll with its lip, its ends' spirals, wooden and brass knobs, ribbons, wax seals,
  tags on strings) are each one geometry drawn as one instanced mesh, every scroll lying on its cubby's floor or in
  the groove of two below it. Over the cabinet a carved board ("Of the Foes") and a framed bestiary plate of the foe being studied, engraved from its own model, its parts named by short level leader lines (`world/foePlate.ts`, `foeEngraving.ts`, `plateShown.ts`, the words `data/foePlates.ts`: a hand-drawn Voidling before it, blurry and crude from Victor's picture; `lab foeplates` judges every foe's plate and reads the hung one's sharpness and words where the player stands, `lab insights` holds it flat on the wall, 5 cm proud, facing the room); a lectern
  with an open bestiary and an unlit candle before the cabinet's front end, a candle stand on the other side. **The
  lectern stands free** (`LECTERN`): jammed into the corner between the cabinet and the front wall, its book turned to
  the wall and its candle's ledge against the cabinet's side, it read as put away (Kenneth: "position of the stand in
  the corner needs to be fixed"). It stands 43 cm off the front wall, 70 off the west and 31 clear of the cabinet's
  front, its book to the room's middle, its candle at its back on the side away from the cabinet, and the shelf's
  stand is 25 cm toward the cabinet's other end so the two never meet; `lab insights` reads its parts as the room
  stands built (`lecternStands`: the merge's kept boxes, `mergedParts`), the canary at its old place. No light of its own:
  the room keeps its ten. It draws from a stream of its own, and the room's stream still draws the old rack's numbers
  (`oldRackDraws` in `world/houses/library.ts`), so nothing else in the room moved.
- **A first visit points it out** (`shelfLit` in `game/study.ts`): until the hero has used the shelf once
  (`Profile.insights.shelfSeen`, set as its list opens), in the library its scrolls glow warm, breathing at 2.6 s, and
  a marker over it says "Scrolls of Foes: study here". From the top view as he walks in, the west wall is cut away
  and the marker is what he sees; the glow shows from inside the room. The marker stands over the shelf alone and goes off
  screen with it, never held at the screen's edge as the tutorial's markers are: looking elsewhere it stood pinned at
  the edge over the room (from play, the owner: "make this hidden while looking elsewhere"; `lab insights`, its
  canary `studyPlant.markerClamps`).
- **The lists' text has a floor once zoomed** (`readable` in `_study.scss` and `_insights.scss`): a phone's `--ui` of
  0.5 to 0.6 took 13 px to 7 ("small and dim"), so each size is at least its css px over `--ui`.
- **The lists fit the window at any scale**: their boxes are zoomed by `--ui`, so their widths and heights are the
  window's units over it (`calc(94vw / var(--ui))`), and every column may shrink (`minmax(0, ...)`): a column at its
  words' width ran the list past Kenneth's window, at a large UI scale ("...and you s", Leave cut off).
- **The Study tab's foes are cards** (from Victor: "move tabs to the right of title", "instead of Leave at the bottom
  lets add an X like our other dialogs", "remove the gap between [Study] and the list", "display the list as cards...
  then we might not need scroll at all, on desktop anyway"): two across (one on a narrow screen), each its name and
  what's left of it over its bonus and its time; the tabs beside the title, the red X in the top right corner, Study
  under the list with what it says beside it. At 1920x1080 every foe shows without a scroll (`lab insights` holds it;
  its canary lays the cards one across, `studyListPlant.oneAcross`). Both lists
  scroll in the game's thin gold scrollbar (`_base.scss`'s), never the browser's white one.
- **A foe's card** (`ui/screens/study/foeCard.ts`): a row hovered, focused or held by a finger (420 ms) shows a card
  beside the list's box (the side with room, else above or under the row on a phone held sideways, always inside the window):
  the guide's own portrait of the foe, its name and battleground, three quick facts from the guide's words (its part,
  a strength, a weakness: written once, in `data/foes/`) and its Insight's terms; gone as the pointer leaves, the focus
  goes or the finger lifts. A finger that brought a card up picks nothing as it lifts (`cardJustRead`): the browser
  sends its click all the same, and reading a card set that foe as the one to study.
- **The cards stand by battleground** (`studyColumns` in `ui/screens/study/study.ts`, #1400; from Kenneth: "lets
  organize Foes by Env and Bosses vs non bosses. Currently its a mix of everything in a pile"): a column a
  battleground (`.sd-col`), its foes and then its bosses each under a heading (`.sd-group`, "Crypt: foes"), in the
  guide's order (`foes()`: where each is met first). Side by side, the list is as tall as its longest battleground:
  laid one under another, the four headings and each group's odd last card made a 1500x780 window's list scroll. On a
  narrow screen the columns stack.
- **Every listed foe's picture is made as the menu opens** (`queueStudyPictures`, `studyPicturesWaiting` in
  `foeCard.ts`, stepped from `main.ts` as the guide's are while it's open; #1400, from Kenneth: "Pictures for Foes take
  too long too load"): asked for only as a row was hovered, each was made behind the lobby at its pace, and its card
  spun for seconds. A hovered row's still goes first (`hurryPortrait`).
- **Under the pause menu** (#1400, from Kenneth: "pause menu should be in front of Insights UI"): the tracker, the
  leave prompt and "Insight learnt" are drawn at layers 37 to 39, under the modals' 40; at 40 to 42 they were in the
  modals' own layer and over it, over the pause menu. The menu itself is hidden under the pause menu opened by its
  button (`covered` in `ui/dialogs.ts`, as a table is): both are modals, and the study, made later, was drawn over it.

## The reading pose

The read is Hollis's `reading a book standing` on the hero (`actPose.ts`, above). `entities/models/readPose.ts` is
the hold it took over from, laid over the model's own pose after `animate` (`heroReading.pose` from `Player.pose`),
now lending its eyes and hand length alone; what it learnt stands below. Hollis's neck bows 37 to 38 degrees from
his chest reading standing (`measureBody`), and a hero's, by his code, 39: `lab insights` holds it to 42. From
Kenneth's play of the preview and his clip: "That's not how Hollis reads his books", "Why are hands other way",
"looking down too much", "frozen".

- **A hero holds the open book further out and higher than Hollis** (`HERO_READ` in `game/studyBooks.ts`, the
  reader's `read` offset in `world/scholarRounds.ts`; Hollis's own is none): by Hollis's hold his neck bowed 40
  degrees, his chin on his chest from the side (from Kenneth: "He should hold the open book slightly further from his
  body, so his neck bends less"). 12 cm further out and 5 cm higher, it bows 21 (`lab insights --pose`, its
  `insights-pose-neck` picture from his side).

- **A quaternion eased into itself is its start**: `q.slerpQuaternions(a, q, t)` copies `a` into `q` before reading
  it, so the first overlay gave back the model's pose untouched, the book floating before him with his arms hanging
  (`ease`).
- **The hands were the other way round**: the hero's hand was turned by `handTurn(fingers, palm.negate())`, read as
  "the posed hand's palm is its joint's +z here". It's its -z, as Hollis's is (`handTurn` is the same function in
  `scholar.ts`): each hand was half round on its forearm, palm down beside the book and fingers pointing out past it,
  holding nothing. The lab's old read passed it, as it read the wrists against the cover, not the hand: `lab insights`
  reads each hand off its own joints now (`insightsHold.ts`: its palm by its knuckles' row and its thumb, within 30
  degrees of the cover's back, its fingers up the book), and the neck's bow as a clinician does (`measureBody`).
- **The hands sit centred on the covers**, each palm behind the middle of its own half, one either side of the spine
  and mirrored (`HANDS` in `entities/models/bookHold.ts`, Hollis's and the hero's one rule; from Kenneth, k7: "Right
  now they are shifted to one side"): his left palm sat 0.2 of its half from the spine and his right 1.2, past its
  outer edge. `lab insights --hands` reads each palm off its drawn joints in the open book's frame (`insightsHands.ts`:
  0.55 and 0.55 of a half on the hero, 0.54 and 0.54 on Hollis, 0.5 the half's middle), pictured from the front,
  through the eyes and on Hollis; its canary puts the old places back (`holdPlant.offCentre`). The arms' solve glides
  to a new aim: a plant reads as the old places for some 45 frames (`EASE`).
- **His eyes run along the lines** while both hands hold the open book (`EYES` in `actPose.ts`, `ActState.reading`):
  they followed his look alone and stood fixed on the page, and `lab insights`'s still read (the eyes' turn as he
  reads, over 0.05 rad) passed only by the luck of the book drawn.
- **The camera shook as he took a book** (Kenneth): pulled onto his reading place each frame, his body's circle pushed
  him back off the table as often, and the camera following him with it. He stops where his steps stop him now.

## The take and the put-back

From Kenneth's clip: the staff swung across the camera on the walk, "the book floats up off the table" on his open palm
with his arm stretched flat, the camera came in on his face, "Leave your studies?" with no input.

- **Within reach** (`game/study.ts` `ARRIVE`): he walks on to within 12 cm of Hollis's stand before the book (or
  0.6 m, stood still by what's in his way), and stands as near the case as Hollis does (`relaxedFor`: the cases'
  fronts nearer than his body's room). `lab insights` takes the furthest book at every shelf spot
  (`insightsReach.ts`), the shut book's middle held within 20 cm of his nearer hand while it's off its shelf.
- **His weapon is put away as the study begins** (`putWeaponAway`), not as he comes to the book.
- **The camera swings behind him** as he takes the book in the close views (`CAMERA_SWING`): turned to the book, he
  faced the camera, which came in on his face. The swing runs once, as he comes to the book, and ends at its end or as
  the player turns the camera (`Study.swingLeft`): pulled behind him every frame of the take, the camera couldn't be
  orbited round him at the case, the reach and the grip (from Kenneth: "Make the whole animation orbit as freely as
  the reading part already does"). `lab insights --eyes` turns it by the mouse at each and holds it there.
- **Through the eyes he watches his hands** (`eyesAtBook` in `game/studyEyes.ts`, given to the renderer by
  `holdEyesBy` in `core/renderer.ts`): from his arrival at the book the first person view is his head's eyes, eased
  following his work roughly and smoothly (`EYES_FOLLOW`): it looks at the hands at work and the book in them
  (each hand by its reach, `AT_WORK`), at his head's own look while none is, the aim eased over 0.15 s and then
  come onto by critically damped springs (`settleOn`, stable at any frame rate) for its turn and its place, the
  aim lowered or raised to keep each in 0.7 of the view's half height (`EYES_KEEP`), and its heading following the
  work only as far as the work lies out from under his eyes: read off a look tipped near straight down, a hair's
  sway of it swung the view round and rolled it 110 to 180 deg/s. It was kept at once on the hands' edge of the
  view and on his head's look, and through his eyes the view shook some 4 times a second, its turn changing by up
  to 24 thousand deg/s² (Kenneth's k8: "camera starts to shake very aggressively, should be smooth... Cam should
  follow hands roughly"); now it turns 110 deg/s at most, its turn changing 590 deg/s² at most, never swinging
  back, at 60 and at 30 frames a second, a hand or the book out of view in under 1% of the looks. Its pitch goes
  down to 1.3 rad (`lowest`): at 1.2, once the mouse no longer turned him (below), a reach to a low shelf left his
  hand under the view in 5% of the looks at 30 frames a second. The arms of first person are left as his model has them (`eyesHeld`,
  `viewArms`). The view was the camera's own, the arms put under it, and the book stayed in the world: his hands
  showed as he gripped the book, then went (Kenneth's k2). They show at every look from his first reach to the
  book put back; not while he scans the shelf, his hands at his sides. His head's own pose snaps 38 degrees in
  0.05 s at the turn to the case, Hollis's beat: the view's turn is held to 3 rad/s over that.
- **The mouse looks round from his eyes and never moves him** (the free look in `core/renderer.ts`: `lookFreely`,
  `lookedFreely`, `FREE_LOOK`; `heroReading.keepsFacing`; #964, from play: "when moving the mouse, you can still
  mess up the animation, should be disabled completely, you should be able to move camera around (not locked),
  instead of moving the body of the character... Could look up down mostly, and a bit to the side"). Through the
  eyes `lookFacing` is the camera's turn, and the player's update set his facing to it every frame, reading too:
  the study's pose then put his facing back, a frame late, so a mouse's move turned his root for a frame and his
  legs stepped under the pose; left alone, the held view's own turn fed his facing the same way, turning him
  towards his work as the view followed it (the reading pose's facing is Hollis's). While his eyes are held the
  mouse and a drag (`ui/touch.ts`, through the same `lookBy`) go to an offset on the held look instead: up to
  about 67 degrees up and 39 down, 31 to either side, each held softly at its limit (`tanh`, its given turn run
  no further than 1.5 times the limit past it, so moving back answers at once), and left alone 1.2 s it eases back
  to none by a critically damped spring, the view settling where the follow has it. The game reads no gamepad.
  `lab insights --look` throws the mouse every way through a read and holds every bone of his to a read left
  alone, frame by frame (its canary, `studyPlant.lookTurnsBody` with the free look off, turned his root by up to
  0.96 of a quaternion's part).
- **The camera's keys ask nothing** (`CAMERA_KEYS`: V, the right and middle buttons, Alt): a change of view raised the
  leave prompt.
- **Films**: `lab insights --film --class <hero>` films a hero's first book and Hollis's browse, both from his look along
  the shelf (`FROM_BEAT`) to his put-back, every 0.25 s from over his shoulder, his left and his right, aimed at his
  hands' place (`handsOf`: aimed at the book, the camera went into the case with it), Hollis turned from his case the
  same way as the hero (`roundsPlant.turnSide`). Three views a picture, a page runs out of memory at some 125
  pictures and reloads: a film ends at the first book's put-back, its read shortened to 6 s.

## Co-op

A hero reading says his book and beat in his state (`StateMsg.rd`, `net/reading.ts`, the protocol's part
`reading-1`: 100 and a shelf book's), and each partner's game poses its copy holding its own book
and claims his place at the shelves. Nothing of the Insights goes over the link.

## The library's pictures

The two big pictures the library hangs, each kept on the GPU only while the room is shown.

- `foeEngraving.ts`, `foePlate.ts`, `plateShown.ts`: the library's bestiary plate (#964), one for every foe that can be studied, shown for the study picked (`studyChanged`) on the plate over the scroll shelf. Each figure is engraved from the guide's picture of the foe's own model (`portraitAlone`): an outline placed by the matte's distance from its half, inner edges from the tone's thinned Sobel, three sets of hatching bent by the tone and a faint wash, all drawn per pixel at the plate's scale (from Victor's picture of the old one: "blurry", labels unreadable, "flat blobs, a plain stroke tail"). The picture's alpha is graded, 0.3 to 0.7 inside dark bodies, so it's remapped (`MATTE`) before the cut: cut at 0.5 the stag's legs and antlers went. Pieces under 4% of the largest are stray particles and dropped (`keepTheBody`), and the matte is smoothed once (twice lost the claws). Each part's line starts at the figure's outermost edge on its row (`nearestEdge`) and runs level to its words, its column laid out so none overlap (`laidParts`); the words are `data/foePlates.ts`. The canvas is 896 by 1040: 3.6 MB on the GPU, 4.7 MB with its mips, one plate drawn again for each foe, on the GPU
- `foePlate.ts`: a part's name stands in the margin, or beside its part where the line to the margin would run past 200 px and nothing of the figure is in the way (`PART.longest`). The bosses' new models (#1690) hold an arm or a chain far out, which left the Cantor's crown and the Twins' helm 270 px from their names.
  only while the library is shown (`letPlateGo`, after the warm-up's draw and as the room is left; `lab foeplates`
  reads it let go). Its figure is engraved a slice of rows a task (`engraveInSlices`): in one task it held the page
  100 to 300 ms as a study began. It shows the foe last studied (`Profile.insights.last`) as the library is walked
  into: hung before any picture was asked for, its first plate had no figure until a study began (the old hand-drawn 600 by 700 was 1.7 MB and read 0.82 texels a pixel at 2160 px). Until a foe's picture is made the old plate stays up. `lab foeplates` judges every plate flat and the plate on the wall where it's read.
- `knownLands.ts`: the chart of the Known Lands over the library's mantel is Kenneth's own map, a picture shipped
  as it is (`pictures/known-lands.webp`, the owner's exception to "everything is procedural": `pictures/AGENTS.md`),
  fetched as its module loads and written onto the chart as it comes, the boot never waiting for it.
  It's a `writing` plane, so the engine draws it at the screen's pixels as other lettered things, framed to its own
  shape (0.785 by 1 m, 1024 by 1304: no stretch). Its material is a little lit (0.15) and mostly its own glow (0.95,
  its picture as the glow map): lit by the room alone the hearth drew it dark and orange. Through the eyes it still
  reads warmer and dimmer than the picture with no room light at all (the grade and the eye adapting to a frame it
  fills); the room's light itself moves it 1 to 3%. `lab knownlands` measures it.

## The walk in a room

- `walkPath.ts`: a house's room has a grid of quarter-metre cells and keeps a body 0.08 m off what stands in it
  (`ROOM_CELL`, `ROOM_MARGIN`), the village half-metre cells and its 0.25 m: in the library the village's closed every
  aisle by its east shelves and sealed the scroll shelf into a pocket of its own. A walk starts from the nearest open
  cell the body steps to straight, nothing between (`wayFrom`): from where no cell was open (close by a desk), the
  nearest one on the desk's far side saw the spot, and he walked straight into the desk. A step away from what the
  body already stands against counts as clear (`stepClear`): asked as `lineClear` asks, a hero at a shelf book's stand,
  nearer the case than the margin, stepped nowhere, found no way and walked straight at his next book, past the
  library's hearth into a gap narrower than he is. A body that walks (`Obstacle.moves`: Brother Hollis up from his
  table) is left out of the grid and the first step: in it, Hollis stood in the aisle as a study's walk began closed
  the only way to the east shelves, and the hero walked straight along the case into the stool by it (`lab insights`,
  its fourth book every run). `reaches` says whether a spot has a way to it (the study's shelf
  spots, `game/studyBooks.ts`). A walk to a spot with no way to it searches from each start round him once at most: the
  cells a search that found no way reached are passed by (`wayFrom`), where each of up to 81 starts searched the
  whole part of the floor he stood in. A room's walk that finds no way looks again on a grid of 12 cm cells with 2 cm
  to spare before it goes straight at the spot (`CLOSER`, made the first time it's needed, about 1 ms a walk): the
  way between Odo's crates and the chess chair by them is 13 cm wider than a body and lies slantwise, the first grid
  had no cell in it, and a player sitting down to Odo's board walked into the crates, stood there and lost his seat
  (`lab ui --states chessOdo`, its canary the second look off). `reaches` asks the first grid alone: what the game
  places for him to walk to keeps its room.

## Measures

`npm run lab -- insights` (`tools/lab/page/insights.ts`, `insightsBooks.ts`, `insightsList.ts`): the bonus on real
foes, the budget (`insightsBudget.ts`: a hit by the game's `hitEnemy` on spawned imps uses what it dealt of the imp's
alone, the husk's on and unstruck untouched, and drained to its budget the imp's ends there exactly, its bonus gone),
the cap; the tables by the walls, the room from above; the books a few studies draw (how many spots, none by Hollis, no partner sharing),
Hollis going only to a spot no hero is at and laying a book on his stack with his wrists on their sides (and a strip of
him doing it); a study by real input to its end, each book walked to, its beats Hollis's in his order (`judgeBeats`), the very
book in his hands, the hold's tilt and wrists, his neck's bow against Hollis's, its shelf book hidden while out and back after, the camera's move and turn frame to frame through every take,
his wrists never crossing (a strip of him putting a book back); E Read at a book (never taken up without it), the
study's bar rising as he reads, E putting it back unread and the tracker's Read taking it up again
(`insightsReadKey.ts`; `lab insights --read` runs that part alone, in half a minute), that book held open read through with nothing pressed, its passage shown, Finish reading
said and the bar drawn a part a book, E then counting it read (`insightsReadThrough.ts`; its canaries the book put
back by itself, `studyPlant.endsItself`, and the bar one part, `studyBarPlant.whole`; the rest of the run has E
pressed for him as each book is read through, `studyLab.putWhenRead`); the leave prompt, a study left by F; the list inside the window, its cards two across and
every card's words inside it, no scroll on a desktop, the card shown for the right foe on hover and a finger's hold, clear of
its row and gone after; the plate flat on its wall, the lectern clear of the walls and the cabinet, upright, its book
to the room; the menu opened on Study, its tabs by 2, a tap and the arrow key, its window one size on both, the
Insights tab's columns and a switch flipped off and on (`insightsMenu.ts`), its bars set full, half used and nearly
gone, each fill as drawn its share, no digit on one, all one size, the figure under the mouse alone and under a
finger's tap on the Study tab (`insightsBars.ts`); and the guide page. A walk that never reaches its book says where
it started and the way he took (`trail`). `--canary` plants every fault, `--pose` a
shelf book's take and read alone (`--class` each hero). About 70 s a run on this PC. `--eyes` watches a shelf
book's take through the eyes (his hands and the book on the screen at 95% of the looks, the view's turn between looks
held to 15 degrees) and over the shoulder turned by the mouse (`insightsEyes.ts`; its canary leaves the eyes off and
the swing on), `--shake` reads the view through the eyes frame by frame for shake as a shelf book is taken, read and put back,
at 60 and 30 frames a second (its turn, the turn's change, its swings back, its place's jolts, the work roughly in
view; a film of the read: `insightsShake.ts`, its canary the follow before, `insightsShakyEyes.ts`), `--look` throws the mouse
right, left, up, down and round through a shelf book's read and holds every bone of his (each node's place, turn and
size) to a read left alone, frame by frame (`insightsLook.ts`: a first read thrown away, then two left alone that
must agree, then the mouse's; each read put back to one start, his own values, his pose, the camera, the seed and
his reader, Hollis held at his table, the book the first one took given to the rest; the free look's reach each
way, held softly, settled back; its canary the mouse turning him as before), `--gap` walks
the way by the ladder (`insightsGap.ts`), `--hands` reads the hands across the open
book (above), the full run presses Study with no foe picked by a click ("Select a foe to study" over the button, in
the window, not cut short, nothing in the menu moved, cleared by a pick: `insightsNone.ts`, its canary the old
disabled button, which said nothing), and `lab ui --states
studyLearnt,studyLearntTouch` holds "Insight learnt" against the right edge over nothing at every screen
(`uiLearnt.ts`, its canary back in the middle).
