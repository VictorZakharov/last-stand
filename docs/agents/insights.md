# Insights: studying foes in the library (#964)

Read before changing the study, its books, the reading pose or the Insights. Paths are `src/`'s.

## What it is

- **The table** is `data/insights.ts` (`INSIGHT_DEFS`, `INSIGHTS`): each foe's bonus (+5 to 10% damage against it
  alone, smaller for the big foes and the bosses), the fights it lasts (20 to 25), its first study's reading (s, all
  its books) and how many books, the bosses whose fall opens it (`beatenBy`), a twin it also counts against (`also`),
  and the facts its books tell (newly written for each foe). Every number to tune is there; from Victor's wariness of
  lasting power, the bonus is small and runs out.
- **The rules** are `game/insights.ts`, kept in the hero's profile (`Profile.insights`: a save from before it has none,
  and starts with the common foes of every battleground he's reached taken as met). A foe is met by striking it in a
  run (`insightStruck` from `combat/damage.ts` `hitEnemy`), a boss by seeing it fall. A learnt Insight is on at once,
  at most `INSIGHTS.mostOn` (5) on; a sixth learnt is left off and the menu's Insights tab asks which to swap for it. A wave
  uses one of its fights only if the hero struck that foe in it (`waveCleared`, and a wave he fell in, `playerDied`);
  off, it keeps them; run out, it's off until studied again. The bonus is `insightShare` in `hitEnemy`, the local
  hero's alone: each game judges its own hero's hits (`net/role.ts`), so each player's Insights are his own in co-op.
- **"Fights", never "waves left"** (from Kenneth's play: "25 waves left" read as 25 waves of play): what an Insight
  lasts is counted in fights, a fight being a wave he strikes that foe in. The list says "20 fights" and "12 fights
  left", the Insights tab's column is Fights left, the card says "lasts 20 fights", the guide's line "for 20 fights
  (waves you strike it in)", and each tab says in a line that the count only drops on those.
- **The study** is `game/study.ts`, its books `game/studyBooks.ts` (below): picked at the scroll shelf on the west
  wall by the front (`studyShelf`, `ui/screens/study`), it lights one book at a time (glowing, breathing at 2.2 s, a
  pooled light over it, motes rising, the overlay's marker "Book N of M" over it). From Kenneth: the player walks there
  himself. Within `ARRIVE.near` of its reading place he stops where his own steps stop him and turns to the book (never
  pulled onto the place: below), his weapon put away (`setGear` on his model alone, his gear unchanged), takes it up,
  reads it for its share of the reading while the tracker at the screen's top shows its fact, and puts it back; the
  next is lit somewhere else. The last read, the Insight is learnt. Studying a foe again takes `INSIGHTS.again` of the
  reading and a book fewer.
- **Leaving**: while he reads, any key, click (not on the UI) or touch raises "Leave your studies? F" at the screen's
  foot (`#study-leave`), kept up `INSIGHTS.prompt` s past the last input; F or a click or a tap on it leaves, keeping
  nothing; with no input it goes and he reads on. His keys move and cast nothing while he reads
  (`entities/heroReading.ts` `holds`), and E and a click are the study's (`takeKeyWhen`, `takeClickWhen`). The tracker's
  Stop leaves too, as does walking out of the library or a run beginning.
- **One menu at the scroll shelf, two tabs** (`ui/screens/study`; from Kenneth's play: the list and the Insights
  "combined into one menu"): **Study**, which it opens on, the list a foe is picked from, and **Insights**
  (`insightsTab.ts`), every foe learnt, a row each of fixed columns (name, bonus, fights left, a switch), the switches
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

- **A book is a table's or a shelf's** (`Source`): the six reading tables' (`world/studyBooks.ts`), and the shelves'
  own books at a hand's height (`SHELF_REACH`: 1.15 to 1.72 m, mostly at his eyes), each found with where he stands
  for it (`world/shelfSlots.ts`, shared with Hollis's rounds, which read the shelves the same way) and grouped into
  spots a body's width wide (`heroSpots`). A study's next book is a table's a fifth of the time, else a shelf's at a
  spot he hasn't read at this study, of the spots read longest ago (`leastRead`: picked at random, three studies of four
  books came back to five spots of eleven).
- **The very book**: the closed model in his hands is the shelves' own, its spine's map and colour the book's; its
  instance on the shelf is hidden from as it's drawn out until it's pushed back in (`showSlot`); opened, the open book
  sized and coloured to it.
- **Taken as Hollis takes one**: the hand on its side to its spine (`leftHand`: by the book's side of him as the take
  begins), drawn out of its gap, brought to his chest shut, opened into the reading hold; put back the same way
  reversed. Taken with his right hand always, a book on his left drew it across his body; and the hand that held
  nothing, eased in from an aim left over from an earlier book, came across his body as he put a book back (Kenneth:
  "arms cross"). It comes to its own side of the shut book now.
- **Nobody shares a place**: Hollis never goes where a hero is (`shelfClaims.heroes`, `heroNear` in his `pickSlot`), a
  hero is never sent within `CLAIM_NEAR` of where Hollis is or last went (`nearHollis`), tables included, and each
  book's own place is tested, not only its spot's middle (a spot's books stand up to its width from it). In a party
  each hero takes every n-th spot and table from his slot's (`spotsFor`), so no two are ever sent to one.
- **Only places a hero can walk to** (`reachable`, by `reaches` in `world/walkPath.ts` from the room's middle): the
  grid's half-metre cells and the village's 0.25 m margin closed the library's aisles, every east spot had no way to
  it and the scroll shelf sat in a pocket of its own, from which he walked straight into a table. A house's room now
  has a grid of quarter-metre cells and a 0.08 m margin (`ROOM_CELL`, `ROOM_MARGIN`), and a walk starts from the
  nearest open cell he steps to in a straight line, nothing between (`wayFrom`). 10 of the 11 spots are reachable; the
  one between the back wall's table and its case isn't. Two tables were moved for it (the one by the west cases now
  stands clear of the scroll shelf's way out, the one before the east cases out on the floor).
- **The tables stand by the room's sides** (from Kenneth's play of the preview: "have it be on the sides, not middle
  of room"): one stood between the rugs and the globe; it's by the front wall west of the door now, each table 0.6
  to 1.25 m off its nearest wall, the room's middle clear. Under the front's east window it walled off the floor
  between the reading desk and the corner table, two east shelf spots lost their way and the hero stood stuck there:
  a table's reading place is asked for a way to it as a spot's is (`tableReachable`), and `lab insights` holds each
  table by a wall with a way to it (`insightsTables.ts`, its canary one back in the middle), pictured from above.

## The study corner and the first visit

- **The scroll shelf** is `world/scrollShelf.ts` (from Kenneth's play: "plain octagonal tubes stuck in the cubbies"):
  rolled scrolls whose parts (the roll with its lip, its ends' spirals, wooden and brass knobs, ribbons, wax seals,
  tags on strings) are each one geometry drawn as one instanced mesh, every scroll lying on its cubby's floor or in
  the groove of two below it. Over the cabinet a carved board ("Of the Foes") and a framed anatomical plate of the Voidling in fine ink, its parts named by leader lines (`world/foePlate.ts`: the beast sketch before it read as a child's stick drawing, from Kenneth's play; `lab insights` holds it flat on the wall, 5 cm proud, facing the room); a lectern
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
  and the marker is what he sees; the glow shows from inside the room.
- **The lists' text has a floor once zoomed** (`readable` in `_study.scss` and `_insights.scss`): a phone's `--ui` of
  0.5 to 0.6 took 13 px to 7 ("small and dim"), so each size is at least its css px over `--ui`.
- **The lists fit the window at any scale**: their boxes are zoomed by `--ui`, so their widths and heights are the
  window's units over it (`calc(94vw / var(--ui))`), and every column may shrink (`minmax(0, ...)`): a column at its
  words' width ran the list past Kenneth's window, at a large UI scale ("...and you s", Leave cut off). Both lists
  scroll in the game's thin gold scrollbar (`_base.scss`'s), never the browser's white one.
- **A foe's card** (`ui/screens/study/foeCard.ts`): a row hovered, focused or held by a finger (420 ms) shows a card
  beside the list's box (the side with room, else above or under the row on a phone held sideways, always inside the window):
  the guide's own portrait of the foe, its name and battleground, three quick facts from the guide's words (its part,
  a strength, a weakness: written once, in `data/foes/`) and its Insight's terms; gone as the pointer leaves, the focus
  goes or the finger lifts.

## The reading pose

`entities/models/readPose.ts`, laid over the model's own pose after `animate` (`heroReading.pose` from
`Player.pose`): **Hollis's own hold** (`entities/models/bookHold.ts` `openBookHands`, which his `readHands` in
`world/scholarRounds.ts` calls too, on the same open book's model): the book up at his chest, near him (`READ_HOLD`),
tipped 35 degrees back from upright, his left palm behind the cover by the spine and his right behind the right half,
each palm to the cover's back and its fingers up it; a hand longer than Hollis's goes lower on the book, its palm under
its foot, so its fingertips stop inside the page (`TIPS_UP`, the hand's length read off it, `handLength`). His head
bows 25 degrees from his chest at most (`READ_HOLD.bow`), his eyes the rest of the way down to the page and running
along each line (`EYES`); he breathes (`BREATH`), and a page is turned every 7 s, the first half a round in. The arms
are solved within the body's ranges by `solveArm`, for every class. From Kenneth's play of the preview and his clip:
"That's not how Hollis reads his books", "Why are hands other way", "looking down too much", "frozen".

- **A quaternion eased into itself is its start**: `q.slerpQuaternions(a, q, t)` copies `a` into `q` before reading
  it, so the first overlay gave back the model's pose untouched, the book floating before him with his arms hanging
  (`ease`).
- **The hands were the other way round**: the hero's hand was turned by `handTurn(fingers, palm.negate())`, read as
  "the posed hand's palm is its joint's +z here". It's its -z, as Hollis's is (`handTurn` is the same function in
  `scholar.ts`): each hand was half round on its forearm, palm down beside the book and fingers pointing out past it,
  holding nothing. The lab's old read passed it, as it read the wrists against the cover, not the hand: `lab insights`
  reads each hand off its own joints now (`insightsHold.ts`: its palm by its knuckles' row and its thumb, within 30
  degrees of the cover's back, its fingers up the book), and the neck's bow as a clinician does (`measureBody`).
- **The camera shook as he took a book** (Kenneth): pulled onto his reading place each frame, his body's circle pushed
  him back off the table as often, and the camera following him with it. He stops where his steps stop him now.

## The take and the put-back

From Kenneth's clip: the staff swung across the camera on the walk, "the book floats up off the table" on his open palm
with his arm stretched flat, the camera came in on his face, "Leave your studies?" with no input.

- **Within reach** (`game/study.ts` `ARRIVE`): he took a book up within 0.6 m of his reading place, and up to 1.4 m
  from a table's book his arm fell short as the book rose by itself. He walks on to within 12 cm now (or 0.6 m, stood
  still by what's in his way), leans toward a book far along the floor as well as down to a low one (`BEND`, at most
  0.9 rad), and a table's book lies at its near edge (`TABLE_NEAR`). A shelf's reading place is where his body stays
  (`standFree` pushes a body there by `resolveWorld`). `lab insights` takes a book at every table and every shelf
  spot's furthest (`insightsReach.ts`), each hand holding the book read on its aim frame by frame while it's off its
  rest (`heldNow`, 4 cm at most), its canary the book rising as his hands still reach.
- **A table's book in both hands, uncrossed**: its +y is his left as it lies, and the left hand went to its -y end, so
  his arms crossed to take one (`gripAims`; the crossed-arms flake, 11 to 14 cm, was this).
- **His weapon is put away as the study begins** (`putWeaponAway`), not as he comes to the book.
- **The camera swings behind him** as he takes the book in the close views (`CAMERA_SWING`): turned to the book, he
  faced the camera, which came in on his face. The mouse is his again after.
- **The camera's keys ask nothing** (`CAMERA_KEYS`: V, the right and middle buttons, Alt): a change of view raised the
  leave prompt.
- **Films**: `lab insights --film --class <hero>` films a table's book's take, read and put-back every 0.25 s, over
  his shoulder and from his side framed on the book; `--film --hollis` films Hollis's browse alike (a run of its own:
  filmed after a hero's study the page reloaded itself some two minutes into the command, not yet looked into).

## Co-op

A hero reading says his book and beat in his state (`StateMsg.rd`, `net/reading.ts`, the protocol's part
`reading-1`: a table's id, or 100 and a shelf book's), and each partner's game poses its copy holding its own book
and claims his place at the shelves. Nothing of the Insights goes over the link.

## Measures

`npm run lab -- insights` (`tools/lab/page/insights.ts`, `insightsBooks.ts`, `insightsList.ts`): the bonus on real
foes, the countdown, the cap; the tables by the walls, the room from above; the books a few studies draw (how many spots, none by Hollis, no partner sharing),
Hollis going only to a spot no hero is at and laying a book on his stack with his wrists on their sides (and a strip of
him doing it); a study by real input to its end, each book walked to, the very book in his hands, the hold's tilt and
wrists, its shelf book hidden while out and back after, the camera's move and turn frame to frame through every take,
his wrists never crossing (a strip of him putting a book back); the leave prompt, a study left by F; the list inside
the window, its column heads over their cells, the card shown for the right foe on hover and a finger's hold, clear of
its row and gone after; the plate flat on its wall, the lectern clear of the walls and the cabinet, upright, its book
to the room; the menu opened on Study, its tabs by 2, a tap and the arrow key, its window one size on both, the
Insights tab's columns and a switch flipped off and on (`insightsMenu.ts`); and the guide page. `--canary` plants every fault, `--pose` a
shelf book's take and read alone (`--class` each hero). About 70 s a run on this PC.
