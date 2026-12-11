# The bottom bar's look

The run's bottom bar (`src/ui/bottomBar.ts`, its skills' row `hotbarPanel.ts`): the health's orb and bar, the
skills' slots joined in one frame (the potion's tied to it by a wire), the energy's bar and orb, one piece of dark
iron and gold from end to
end. Read this before changing how it looks or what it's made of. The UI's rules are
[`src/ui/AGENTS.md`](../../src/ui/AGENTS.md); the sculpting kit's are
[`src/ui/sculpt/AGENTS.md`](../../src/ui/sculpt/AGENTS.md).

## What the owner asked for

The UI redesign's first step ("lets redesign our UI, skillbar only for now"), to a reference of an ornate dark-metal
bar, a style reference alone: nothing of it is copied, the emblems and shapes are our own, and the skill icons stay
the painted ones ("style reference only, skill images stay as they were"). Decisions since, each still standing:

- "lets remove this element it pushes too high": a gem crest stood high over the skills. Nothing stands over
  them now.
- "lets make energy drain to right, left to right": the health fills from the left and the energy from the right,
  each from its orb.
- "on small screens lets collapse to just orbs, no bars, and current value inside orb, no max": a window that leaves
  a bar under `NARROW.pill` draws each orb alone with its value in it (no emblem), a short neck to the skills.
- "this divider between energy bar ( and health bar on the other side) makes no sense, lets remove it": a bar's
  inner end runs flat under the first skill's frame, nothing standing where they meet.
- "try procedural, but understand what you're building first... because you spent many hours and built slop": five
  passes painted with canvas gradients were each flat beside the reference. The bar is sculpted and lit now
  (`src/ui/sculpt`).
- "I like this more than the latest one, more coherent": of the first sculpted orb against three rounds changed to
  answer a reviewer. Few, bold parts of one family: one fan of creased leaves, one twin-bead moulding, one jewel.
- "can you make sure that all decorative elements are centered where they're supposed to be centered ?": the jewel
  at an orb's foot was sculpted 2 px left of its middle. Every ornament that stands on a middle is held on it (below).
- "the level is lame, right ?": the liquid's level in an orb was a flat strip of light laid across the glass. It is
  the liquid's top seen from a little above now: a shaded ellipse as wide as the glass is at that height
  (`liquidSurface`, `followSurface`), its far half over the empty glass behind, its near edge lit.
- "it looks good, but its too big, can we remove double border, like skill border and container border, and just
  have one, skills, it should make it not as tall = smaller, adjust orb sizes accordingly": the slots stood in a
  tray framed by the orbs' own moulding, a pair of leaves along its top and a jewel at its foot: a border round the
  slots' borders. The tray's frame, plate, leaves and jewel are gone (their forms are in the history, `traySculpt.ts`
  at `5ea0e41e5`); the row is 90 px of the HUD tall for 104, and the orbs, the rails and the tubes are sized to it.
- "this is great, but join them together, ensure no double border between skills": each slot had a frame of its
  own, 4 px from the next, so two mouldings stood between every two skills. The skills are in one frame now, a
  single moulding between each two (`sculptSlotStrip`).
- "lets connect these two with a wire, in same style": the potion's slot stands apart from the skills' in a frame
  of its own (the page's `.slot.sep`), and a slim rod of the same gold (the moulding's broad bead alone) crosses the
  gap at half height.
- "wire overflowing to each of its neighbor cells .. few pixels, but visible, need to fix... it should seamlessly
  connect, not look like a patch", and of the energy's rails at the potion's frame, "also here": the wire's ends
  were round, on the sides' middle lines, and stood over each side's groove and slim bead; the rails, which run on
  under the potion's slot for the chevron, showed as specks in the hairline between the moulding and the slot's
  face. The wire is cut square 1 px under each frame's outer edge, where the side's broad bead stands over it
  (`sculptWire`), and is a half-round rod: as a twin bead its slim bead and its body ended at different depths in a
  side, a step at each end that a reviewer failed at 4K, and ends swelled to the frame's own moulding read as knobs;
  and each group's frame has a black ground under it (`GROUND` in `hotbarPanel.ts`).

Touch keeps main's two pills in the top left corner with a gloss (`barFrames.ts`), no orbs.

## How it's made

- **Forms** (px of the art, `barSculpt.ts` and `slotSculpt.ts`): an orb's piece is its fan of leaves, its twin-bead
  moulding round the glass and out along the bar as two rails, the iron they're set in, a jewel at the glass's foot
  and a drop under the lower rail; the slots' frame is a small moulding of the same family round a group of
  slots, its corners rounded, the same moulding once between each two, and a wire from one group to the next. The
  energy's pieces are the health's mirrored as forms (`mirrored`), then lit: mirrored as
  pictures, their light came from the upper right.
- **Pieces** (`barPieces.ts`, no DOM): each form lit and shrunk to a picture at the screen's own pixels, and each
  orb's glass in three layers (`sculpt/glass.ts`: the empty glass, the liquid with its emblem sunk in it, what lies
  on the glass), so the game cuts the liquid alone to the value. `SCULPT` is the px of the HUD to a px of the art.
  The forms were drawn for an orb's box of 104 px of the HUD: every measure of an orb, a rail and a tube goes through
  `sized()`, so `ORB` alone resizes them, and the slots' frame keeps its own (`SLOT_SCULPT`, `SLOT_FRAME` 76, a slot
  every
  `SLOT_PITCH` 69, `SLOT_GAP` 10 between two groups).
- **Made in a worker, once a scale** (`barSculpt.worker.ts`, kept by `barPieceStore.ts`, painted by
  `barSculptArt.ts`): some 130 ms for an orb's
  piece at 2 pixels a px, off the main thread. They're asked for as the game loads on a mouse's screen
  (`piecesAhead`); a paint at a scale with no set draws another scale's piece stretched and asks for its own once
  the scale has stood 200 ms (a window dragged by its edge); a piece not yet made paints nothing. Each panel showing
  one is painted again as the piece it draws changes (`SculptedPictures.follow`, each frame: a compare of two keys a
  picture). The lab waits for them (`waitsFor` in `kit/svgArt.ts`).
- **A set is kept for each scale the bar's been drawn at, three at the most, and the full screen's is made ahead**
  (`barPieceStore.ts`, `barPiecesAhead.ts`): a window that goes full screen and back, or is maximized and
  restored, paints with pieces made for its pixels in the frame its size changes. With one set, every such change
  drew the orbs, rails and tubes (a tenth of the bar's pixels) from the other size's pieces, stretched, for 12 to 15
  frames and then swapped them (from play: "it still visibly redraws on full screen toggle", "full screen toggle
  definitely needs to be more smooth"). The bar's tick tells the store the scale drawn and the full screen's each
  frame: foreseen from the screen's size (`scalesFor` in `scale.ts`) until the page has been full screen, the one
  it had there after (the browser's zoom isn't known: at another zoom than 100% the set foreseen is the wrong one,
  and the right one is made as the window first gets there). The set made ahead is asked for a piece at a time,
  after the drawn scale's, and the loading screen doesn't wait for it: a player full screen within half a second of
  the lobby gets the stretched pieces once. The sets past three go, the one used longest ago first, never the
  drawn scale's or the one made ahead. A picture's key is its piece's making (`pieceKey`), so a change to a kept
  set paints from it in the same frame the atlas is emptied.
- **The bar has a scale of its own** (`uiScales.bar`, `barFitIs` in `scale.ts`; a kit panel's `scaled` `'bar'`): the
  HUD's, times a fit of less than 1 in a row too narrow for its keys and both orbs (`barFit` in `barRoom.ts`: a
  window under some 450 css px, 621 with the inventory open between waves, 640 for the lobby's key bar beside the
  bag; from the owner, of the orbs left out there: "just make the skills bar smaller"). The fit goes in steps of
  0.05, as each scale is a set of pieces, and under 0.5 the orbs go instead (`NARROW.bare`). What is said of the
  bar in the HUD's px (`statusRowOver`'s reach, the book's height over it) is turned by the fit. The bag opened
  between waves in such a window changes the bar's scale, so its pieces are drawn stretched for the moment a new
  scale's take (`SETTLE_MS` and their making), then its own. `lab ui --states gearBetween` holds the row narrow at
  every screen (`BAR_ASIDE.rowHeld`; `--canary`: `fitOff`).
- **Pieces wanted at a scale the bar has left are let go, and whoever waits for every piece is told** (`ask`,
  `allCome` in `barPieceStore.ts`): a scale left before it had stood its moment had its pieces dropped with none
  being made, and no piece then came to end the wait for "every piece made" (the lab's, between a state's check
  and its pictures): `lab ui` hung for good after a narrow row and back. **While the window's size moves they're
  asked one at a time** (`ask(false)` from `take`, the scale drawn first; whole once it stands, by `want`'s timer):
  asked whole as each piece came, a drag queued a set for every scale it passed, and the worker takes its jobs in
  order and can't cancel one, so the last size's came last (#1236, `docs/agents/ui-resize.md`). **One held back
  so is asked for once the scale has stood its moment** (`askOnceStood`, `SETTLE_MS`): left to `want`'s timer
  alone, a piece that came while the size moved, its scale wanted already, stranded the rest for good, none being
  made and no wait set, and the lab's wait for every piece never ended. In the lab it was likelier: `sizeMoving`
  reads the page's clock, which stands still between the lab's frames, so it said moving the whole of
  `lab.screen`'s wait (VictorZakharov/last-stand#1268; `tools/lab/test/barPieceStore.test.mjs`). The wait says
  what it still waits for (`piecesComing`: the pieces wanted and being made, a wait set or none, the size).
- **The bag's room is held through a change of the window** (`roomNow` in `bottomBar.ts`): the bar with the bag
  open stands in the room the bag's panel leaves, read off the panel's box as last laid out, which for the frames
  after the window's size or the bag changes is the window before's. The bar was made for that room, drawn a
  frame 15 px narrower (44% of its pixels elsewhere), and made again: on every change to full screen and back with
  the bag open, and where a visit's first key was I (the page goes full screen at the first gesture). For three
  frames after a change the room is the panel's last settled width at the scale it has now.
- **A bar shown anew paints all its pictures in that frame** (`wasShown` in `bottomBar.ts`, `paintWhole`): out of
  sight they give their places in the atlas back.
- **The pieces are shown as a set, in one frame** (`showSet` in `barPieceStore.ts`): those come from the worker
  wait (`coming`) until none is still asked for, then all take their place at once, and the frame that paints them
  paints every picture asked for (`paintWhole`, `kit/kitCounts.ts`). Shown as each came, the bar stood in pieces
  for a second as the lobby first showed and after every change of the window's size, an orb's ring here at the new
  size and its glass there at the old, stretched (from play: "when it first appears, it shows in pieces, rather
  than whole"). Until the set comes the old size's pieces stay, all stretched alike. The loading screen waits for
  the first set (`barPiecesReady` after `sceneReady` in `main.ts`, 1.5 s at the most; asked for since `initHud`,
  seconds before, so the wait is none on this PC), and the bar's tick asks for a new size's pieces as the HUD's
  pixels change, shown or not (`piecesAhead`).
- **Runs**: a bar's rails past its orb's piece are a moulding that is the same all along, so each is the rows of
  its piece's last column drawn along the length (`SculptedPictures.run`).
  A mirrored piece's column is read 8 px in: its first columns are short of the shadows thrown from past its edge.
- **The bars** are a glass tube (`paintTube`: `tubeColumn`, a column of the tube drawn along it), the well an empty
  one of its hue. Each starts a little past its orb's middle under the orb's iron, which hides its first 27 px
  (`BAR_TUCKED`): fills start there, and its words are centred in what shows. Its far end, glass and rails, runs
  3 px under the first or last skill's frame (`KEYS_OVER`): the row keeps the skills that much less room than they
  take, and they are laid over it.

## What went wrong, and what holds it now

- **A picture is drawn stretched over its panel's box.** A piece's pixels are its box rounded up to whole pixels; in
  a panel of the box's size they were squeezed back by part of a pixel, which blurred every row and its last rows by
  half a pixel, and a run cut from those rows stepped where it left its piece. A piece's panel and picture are as
  large as its pixels (`wholeSize`), and a run is laid on its piece's own pixel rows (`wholeRows`: its top from the
  piece's a whole count of pixels). The HUD's scale is a share of the screen, almost never whole (1.28 at 1920 by
  1080): check a join at such a scale, never only at 1.
- **The skills' row is as tall as the bars'** (`HOTBAR_HEIGHT` throws if it isn't `ORB`): the slots' frame on its
  middle, the keys' tabs hung 7 px under it and as much kept over it. Pieces that share a moulding share a row grid:
  the tray's ends, while it had a frame, stood 2 px above the bars' row, and their rail stubs lay a part of a pixel
  off the bars' rails at most scales.
- **Two pictures never meet end to end, and never lie on each other for long**: a picture's end row blends with the
  empty atlas beside it, so a run laps its piece by 3 px (`LAP`), over the same pixels; and both carry soft
  shadows, which drawn twice are a dark tick under the moulding (plain at 4K). So a run's lapped end is cleared but
  a pixel (`LAP_KEPT` in `barSculptArt.ts`: 1.5 still ticked, 0.5 left a faint line down the rail), and that
  pixel only on its solid rows (`softRows`: a shadow's row kept there was a 1 px notch under each rail), and nothing
  is sculpted twice: a bar's rails end under the first skill's frame, whose own moulding lies over their ends, with
  no end piece between (the tray's ends once had stubs of the bars' rails, which lay on the rails' own runs).
- **A run is a whole count of pixels long** (`wholeLength`): its picture squeezed into a box of less, its far end
  moved by up to a pixel, which ate the lap there: a hairline down both of the energy's rails at 1920 by 1080 (its
  lapped end is the far one; the health's, at its start, never showed it). A run laid from its end says so
  (`Run.fromEnd`), and the part of a pixel it grows by is at its start.
- **An empty orb is dark glass in its hue, not a black hole** (`emptySphere`): at a quarter of the health a reviewer
  and the owner's own pictures showed a void with a lone glint.
- **The liquid's top is one small picture stretched** (a side's `surface` piece, 62 by 12 px of the HUD): the value
  moving sets its panel's box, as wide as the glass at that height and `SURFACE_TILT` of that tall, and nothing is
  painted. Its middle is on the level, where the liquid's picture is cut straight: the ellipse's near half covers
  the cut.
- **The slots' frame is one picture under them all** (`slots6-1`: its groups in its name, made for the slots the
  page has), as large as its pixels, the slots laid over its openings by the layout's own numbers. A picture a slot
  can't be joined: two frames laid side by side are two mouldings, and laid over each other their rounded corners
  notch the outline and their soft edges are drawn twice. (A frame a slot, sized by its pixels as its bevel, also
  grew each slot by part of a pixel and the row with them.)
- **A black ground lies under each group's frame**, from under its moulding's middle: the frame's inner edge is
  soft and a slot's face has round corners, so whatever lies under the row shows there (the energy's rails, which
  run on under the potion's slot). `lab ui`'s `skillBar` holds a ground under the whole of every slot's face, and
  its canary hides them.
- **A piece that meets another ends under it, cut square, where the other stands higher**: a swept path's ends are
  round (`sweep`), and a round end laid on a moulding's middle stands over its groove. The wire is stamped as a
  straight length with square ends (`sculptWire`), 1 px under each frame's outer edge.
- **Ornaments stand on their middles**: `tools/lab/test/barOrnaments.test.mjs` measures the forms (an orb's jewel on
  its orb's middle, mirrored too; each emblem on its glass's; a slot's frame even round it; joined slots' openings
  each as wide and one moulding between two; the wire on the frame's middle, and on neither frame's side; the
  liquid's top even either side), and `lab ui --states skillBar` reads where the game lays them (`barOrnaments`: each
  orb's glass in
  its ring both ways; `--canary` lays the health's glass 4 px off).
- **The owner's eye leads over a reviewer's** (`src/ui/sculpt/AGENTS.md`).

## Its room and its cost

- The row is 90 px of the HUD tall (`ORB`; 80 on main, 104 while the skills stood in a framed tray) and stands 15
  up, so the status row over the health stands at 114 (`#buffs`, `_hud.scss`), and each orb's room is taken from
  the bars' width (`ORB_ROOM` in `barWidth`; with the bag open `BAG_BAR.less`, or the health's fan ran off the
  window and the energy's into the bag's panel: `lab ui --states bagBar` holds both). The fan reaches 22 px past an
  orb's box and its lowest leaves 14 under it (`FAN_OUT`, `FAN_UNDER`).
- With the bag open the chevron stands on the energy's rails, which run on under it over a dark plate. An orb alone
  has that plate between its neck's rails too, from under its ring (`NECK_PLATE`): the neck's piece is rails alone,
  and the ground showed between them, plain beside the chevron's plate.
- **Pictures, a desktop's bar at 300 px bars** (px of the HUD, squared): the two orbs' pieces 36 thousand, their
  glass's six layers and two tops 25, the tubes' six (a well, a fill and its brighter pulse a side) 75, the rails'
  runs 23, the slots' frame (one picture, 507 by 76) 39: some 198 thousand (217 with the framed tray and the row at
  104; 165 with a frame a slot, one picture of 76 by 76 for them all), in the label atlas (16 MB at the least):
  1.3 MB of it at a HUD ratio of 1.28 (1920 by 1080), 5.2 MB at 2.56 (4K). The grounds are two plain panels. None new
  each frame, no new texture and no pipeline (the kit's panels). Kept beside the atlas, in the page's memory: each
  piece's canvas, the same pixels again less the tubes and the runs (by the areas above some 0.7 MB a set at
  1920 by 1080, 2.6 MB at 4K), a set for the window's scale and one for the full screen's, a third only once the window has had a third
  size (`SETS_KEPT`); one set before. The second set is the worker's time over again as the game loads, off the
  main thread. Touch draws none of it.
- **Nothing is read back off a canvas as the bar is painted.** A run's soft rows (`softRows`) are read from the
  opacity down its piece's two run columns, kept with the piece as the worker's pixels are taken (`Made.edges`,
  `runColumn` in `barPieceStore.ts`: two columns a piece, a few hundred bytes), and the pieces' canvases are kept in
  memory (`willReadFrequently`: they are only ever copied into the atlas's rows, which are in memory too). Each run
  read its column off the piece's canvas (`getImageData`), four reads in the frame a set is first painted, of a
  canvas the browser keeps on the GPU: each waits for the GPU process, behind whatever it is compiling. The owner's
  report from a lobby's first seconds (SJ7N-P529) had 132 ms of one frame painting the panels' texts as the bar
  first showed; on the lent 4080, alone, the two frames that first paint a set went from 35 to 41 ms to 24 to 26
  (`lab barshow --ab`, a warm boot and a cold one), the others as before (15 to 18 ms a change of the window with
  the bag open, 27 the first full screen). What is left of such a frame is not the bar's: over a whole run the
  panels' paints are some 5 ms an event and their rows sent 2, the rest the bag's own opening (the page's layout
  held, its sheets followed) and the frame's draw. The 132 ms was not reproduced, in the lab or on the 4080.
- **Showing the bar makes and paints nothing** (from the owner: "our goal is not more than 1ms to show this... I
  dont know how it can be more than that"). It is made ahead of its first show and kept painted while out of sight
  (`Panel.paintedUnshown` on its root, each bar and the chevron: a panel not shown gives its pictures' slots back
  otherwise, `src/ui/kit/AGENTS.md`), and on a desktop its bars are kept as a pair at each width they stand at, the
  window's own and beside the open bag (`Pair`, `keepPairs`, `widthsKept` in `bottomBar.ts`: the bag's room is known
  with the bag shut, its panel laid out stowed in the village, `roomNow` in `barRoom.ts`), each in the sides' rooms of
  one row, one shown: opening the bag changes which. The other width's pair is made once that width has stood 6
  frames (`AHEAD_AFTER`: a window dragged to a new size makes the shown bars alone a frame), and a pair's pictures
  are followed every frame, shown or not, so a piece that comes late is painted before it's needed. Before, the bag's
  opening removed the bar and made it again at the other width (over 100 changes sent, 16 to 46 pictures painted
  in that frame); now the bar's tick sends 1 to 9 changes and none of its pictures is painted (`lab barshow`
  holds both). On the lent 4080, alone, the frame the bar first shows in went from 25.6 ms to 13.4 (painting 7.0
  to 0.9, sending 5.0 to 1.0) and the frame the bag opens in where it narrows the bars (the yard, full screen) from
  20.2 to 8.4, and against the same frame with the bar frozen the bar adds 0.5 ms at most (-0.2 to 0.5 over the bag
  opened and shut on the square, in the yard, and in the yard in full screen, where the bars change width); what is
  left of that frame is the bag's own panel opening, the page's styles after it and the frame's own draw (4.2 to
  5.0 ms a frame there with nothing happening). Its
  cost: a second pair's panels (some 100) and pictures kept (the tubes and runs of the other width, about 100
  thousand px of the HUD squared more in the atlas), nothing drawn of them.
- **The bar's tick is the first to ask the page whether its bar shows after the bag opens** (`pageShows`,
  `shownOnPage`: the HUD's class changes over it), so it pays for the page's styles after the bag's menu is
  rewritten, 2 to 4 ms of its tick on the shared PC, 2 to 3 on the 4080. That time is the page's, whoever asks: with
  the bar frozen nobody asked in that frame and the browser paid the same after it. `lab barshow`'s share counts the
  page's styles on both sides (`stylesSettled` in `tools/lab/page/barShare.ts`); counted on one, the bar read 3.7
  to 4.9 ms dearer in the yard for work that isn't its.
- **A change of the window's size still paints the bar again**, with every other panel: the HUD's scale changes, so
  every picture's pixels do (39 to 49 of the bar's own of the 54 to 64 painted in that frame; 14 to 22 ms the frame
  on the 4080, painting 4 to 12 and sending 3 to 8), and where the bag-width pair for the new window isn't made yet
  it is made in that frame (123 changes: full screen entered in the frame the bag opens). Kept ahead it would need
  the atlas to hold a second painting of each picture at the other window's ratio, and the bars' pairs at the other
  window's widths: not built. It is one frame under the browser's own change to full screen.
- The worker's script is 16 kB of the build.

## Checking it

- `npm run lab -- barshow` reads the bar's own pixels off the frame, frame by frame, after each thing that shows
  it anew, each held to the frame it settles on (within 1% of the bar's pixels): the bag opened on the square (the
  bar's first show on the page) and again, the window gone full screen in the frame the bag opens and back and
  forth with it open, the bag opened and shut in the yard, and the window gone full screen and back with it shut,
  cold and again, and last the bag opened and shut in the yard in full screen: there the bars' two widths differ
  (300 and 251 px of the HUD) and the bag changes which pair shows, where in the reported window, short and wide
  (1536 by 730 at 1.25), both are 300 and the yard's events changed no bar, so the first reading of the pair's
  switch read nothing switched. It starts as a window on a larger screen (`BAR_SCREEN`), on a slow device's clock. Every one is
  whole from its first frame. `--canary` plants each old way over its own events: a few paints a frame (the first
  show 73% apart, whole after 5 frames), the bar made only as it shows (shut and opened again on the square: 215
  changes sent; the first show finds it made before the plant) and kept at one width alone (the bag shut in full
  screen makes the wide bars again: 97 changes), the bag's room read stale (44% for a frame), one set
  kept and none made ahead (10% for 12 to 15 frames, every time), a canvas read back each frame. The bar's own work
  in each event's frame is counted apart (`barWork.ts`: the changes its tick sent, which of its pictures were
  painted): where the window keeps its size none may be painted and at most 30 changes sent. Last it says what the
  bar adds to the frame it shows in, the same frame timed with the bar following and frozen in turns
  (`barShare.ts`: a reading for a quiet machine, never held). Each event's own frame and the frames
  after it say what they painted (52 to 56 pictures, 367 to 691 thousand pixels, at a first show or a change of the
  window; 1 to 8 for the bag in the yard) and the canvases read back, none allowed, then their times by the
  browser's clock: the counts are the same every run, the times are not (one frame read 45 and 81 ms on the shared
  PC), so time a change on a lent PC, exclusive. It counts what is drawn, where `resize --hud` counts what is
  painted: a stretched old piece is painted, and that check passed while the owner saw the redraw.
- `npm run lab -- resize --hud` watches the HUD frame by frame through leaving full screen and coming back: no
  frame with a text or a picture unpainted, the bar's pieces changed in one frame, and made before the lobby first
  showed. `--hud --canary` holds the paints to a few a frame and shows each piece as it comes, as before: 6 frames
  with up to 50 texts and pictures unpainted (22 of them the skill bar's), the pieces changed over 4 to 6 frames.

- `npm run bar-art` (`tools/barart`): a piece in Node in a second, beside a reference, in clay, or the game's own
  pieces side by side (`pieces=metalL,slots6-1 ratio=1.28`).
- `npm run lab -- ui --states skillBar` pictures the band along the foot and its ends and middle close up, and holds
  the ornaments on their middles; `run`, `status`, `barsBusy`, `barsFull`, `bagBar --class warrior` and
  `barsBusyTouch` hold its fit at each screen `src/ui/AGENTS.md` lists, with `--screen 628x545@1.25` for the orbs
  alone.
