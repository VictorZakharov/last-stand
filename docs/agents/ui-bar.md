# The bottom bar's look

## The fern frame (C3)

Use the reference with two gold fern sprays outside **each** glass, open glass at the top,
a forked gold cradle below, one straight thin frame around all six skills, and the
draught joined by curved gold edges around a small diamond. `fernFrame.ts` sculpts one side. Mirror
the relief before lighting the other. Keep the ground, keys and faces at the same
offset from the strip (`HANG` in `hotbarPanel.ts`). The sprays count toward the width,
including beside the bag. Touch keeps its two compact meters.

The front stem runs from the fork of both fronds to the point under
the glass. In `fernFrame.ts` even its edges stand above the bronze and
the bead. The higher sample wins here, regardless of draw order.

`orbMotion.ts` carries displacement and velocity on two axes. Rotate both
into the current camera basis before adding the change in world velocity.
A push can reinforce a wave or cancel it. `sculpt/orbWater.ts` projects the
moving disc from its far edge to the near edge. Use the continuous slopes
and level. The old 11 by 5 sheet snapped between angles, most visibly in a
slow turn. Limit each column and its halo and bubbles to the sphere. The
rounded parent clips the last filtered pixels against the same glass.
Keep one private atlas slot and reuse its pixel buffer per moving surface.
The frame, glass and full orb's caustic are still made by the worker.

`lab barshow --liquid --film --class mage` records every frame at 60 fps
through a turn, stop, damage and refill, plus a live channel. Compare both
CPU tick and paint times with reduced motion on and off. These exclude GPU
time and sending the atlas. The pure tests in `orbMotion.test.mjs` check
the rendered lip and its bounds as well as the spring state.

Low and Very Low (including Auto) take the still path before reading motion.
The glass tracks the current value. No live surface or spring survives the switch.
`barshow --liquid` tests both levels between High and Medium, and records
the warrior's Power Strike or the mage's channel. The orbs show current values
at the same size. Keep the touch meters independent.

`slotSculpt.ts` sculpts the iron seat, mitred gold ridge and both fittings.
Draw the metal after the socket floor and before the cast light. The floor's
shadow used to cover the diagonal corners. Make each strip as one relief,
including the potion frame, and keep both widths in the atlas. Separate
pictures threw shadows on each other where the metal should be continuous.
The raised lips and the web underneath follow the same quarter ellipse.
`barSlide.ts` follows the inventory's 350 ms ease. Keep the same two
windows on the combat frame at rest and in motion (`barJoin.ts`). Swapping
in the book's full frame when the glide ended changed the Q bevel even though
the slot's box stayed put. Only the fitting between them stretches.
The layout scale follows the glide. The atlas and worker stay at HUD resolution
so a second set of pictures cannot arrive after the bar has settled. Check both directions and an interruption with `lab barshow --film`.
In the inventory, `bookArt.ts` paints the binding and skill wells. Only the trim
belongs in the outer picture. Its dimensions arrive after the child panels, so
an opaque background there covers the icons. The backing goes on the panel.
Check both at 1.28× with `npm run bar-art -- pieces=slots1-1,book1-1 ratio=1.28`.
Keep the binding clear during a cast. The edge light stays on through the cast
and fades for 320 ms after release. Instant skills use `skillUsed`.
Reduced motion skips the fade. The fern leaves belong only on the orbs.
Busy and out-of-energy icons keep a colour picture underneath the grey one.
Ease its opacity and the reflected light for 250 ms from the last shown mix,
so a short cast reverses smoothly without repainting the picture every frame.
The inventory clasp replaces the narrow fluted stud between 4 and Q.
Its shoulders extend past the button. Keep the hit box clear of both slots.
The socket on each glass runs under the rail. Reserve only the glass and fern
in the row (`ORB_ROOM`), since reserving the whole sculpture shifts the
energy glass away from its rim. The village signpost's square foot sometimes
lies behind the cut corner of 4 in `bagBarClosed`. Check the alpha in
`barOrnaments.test.mjs` and compare `skillBar` on the crypt floor.
`lab ui --states bagBar --class warrior` exercises both directions
and pictures both states of the clasp.

## Earlier rail and emblem design

The run's bottom bar (`src/ui/bottomBar.ts`, its skills' row `hotbarPanel.ts`): the health's orb and bar, the
skills' slots joined in one frame (the potion's tied to it by a wire), the energy's bar and orb, one piece of dark
iron and gold from end to
end. Read this before changing how it looks or what it's made of. The UI's rules are
[`src/ui/AGENTS.md`](../../src/ui/AGENTS.md); the sculpting kit's are
[`src/ui/sculpt/AGENTS.md`](../../src/ui/sculpt/AGENTS.md). What follows is the first sculpted bar's design, kept for
what it measured and how it went wrong: the fern frame above (b6422d809) changed its sizes (`ORB` 120, `FAN_OUT` 52,
`SLOT_GAP` 16, `KEYS_OVER` 2), so a px count below is that bar's unless a line says otherwise.

## What the owner asked for

The UI redesign's first step ("lets redesign our UI, skillbar only for now"), to a reference of an ornate dark-metal
bar, a style reference alone: nothing of it is copied, the emblems and shapes are our own, and the skill icons stay
the painted ones ("style reference only, skill images stay as they were"). Decisions since, each still standing:

- "lets remove this element it pushes too high": a gem crest stood high over the skills. Nothing stands over
  them now.
- "lets make energy drain to right, left to right": the health fills from the left and the energy from the right,
  each from its orb.
- "on small screens lets collapse to just orbs, no bars, and current value inside orb, no max": answered first by
  drawing each orb alone with its value in it (a bar under `NARROW.pill`, gone since the fern frame, b6422d809); the
  whole bar is drawn smaller now, and the orbs go only under a fit of 0.5 (below).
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
  An orb's box is `ORB`, 120 px of the HUD (room for the glass, its cradle and the tip below it, `FAN_OUT` 52 of fan
  beside it); the rails' and tubes' measures, drawn for 104, go through `sized()` to the older 90 px scale, and the
  slots' frame keeps its own (`SLOT_SCULPT`, `SLOT_FRAME` 76, a slot every `SLOT_PITCH` 69, `SLOT_GAP` 16 between two
  groups).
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
  narrow window, narrower still with the inventory open between waves or for the lobby's key bar beside the
  bag; from the owner, of the orbs left out there: "just make the skills bar smaller"). The fit goes in steps of
  0.05, as each scale is a set of pieces, and under 0.5 the orbs go instead (`FIT.least`). What is said of the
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
  order and can't cancel one, so the last size's came last (#1236, `docs/agents/ui-resize.md`).
- **A deferred piece needs a retry** (#1268). During a resize, `ask(false)` pauses the worker queue to avoid
  making a set for every passing size (#1236, `docs/agents/ui-resize.md`). When the last active job finishes,
  the queue can still contain work for another scale. Requesting the same piece again does nothing because
  it's already queued. If no timer is pending, `askOnceStood` schedules a retry after 200 ms. It uses browser
  time because the lab freezes the clock that `sizeMoving` reads between frames. The regression test in
  `tools/lab/test/barPieceStore.test.mjs` holds that clock still until the deferred work finishes.
- **The bag's room is held through a change of the window** (`roomNow` in `barRoom.ts`): the bar with the bag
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
  2 px under the first or last skill's frame (`KEYS_OVER`): the row keeps the skills that much less room than they
  take, and they are laid over it.

## What went wrong, and what holds it now

- **A picture is drawn stretched over its panel's box.** A piece's pixels are its box rounded up to whole pixels; in
  a panel of the box's size they were squeezed back by part of a pixel, which blurred every row and its last rows by
  half a pixel, and a run cut from those rows stepped where it left its piece. A piece's panel and picture are as
  large as its pixels (`wholeSize`), and a run is laid on its piece's own pixel rows (`wholeRows`: its top from the
  piece's a whole count of pixels). The HUD's scale is a share of the screen, almost never whole (1.28 at 1920 by
  1080): check a join at such a scale, never only at 1.
- **The skills' row is as tall as the bars'** (`HOTBAR_HEIGHT` is `ORB`): the slots' frame on its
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

- The row is `ORB` tall, 120 px of the HUD (it was 90, 80 on main, 104 while the skills stood in a framed tray), and
  stands 15 up (`BAR_FOOT`), so the status row over the health stands at 114 (`OVER_BAR` in `statusRowAt.ts`), and
  each orb's room is taken from the row (`ORB_ROOM` in `barMeter.ts`; with the bag open the row is fitted to the room
  the bag's panel leaves, or the health's fan ran off the window and the energy's into the panel: `lab ui --states
  bagBar` holds both). The fan reaches `FAN_OUT`, 52 px, past an orb's box and its lowest leaves 14 under it
  (`FAN_UNDER`).
- With the bag open the chevron stands on the energy's rails, which run on under it over a dark plate.
- **Pictures, a desktop's bar at 300 px bars** (of the first sculpted bar, its row 90 px tall: the fern frame's are
  larger; px of the HUD, squared): the two orbs' pieces 36 thousand, their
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
  otherwise, `src/ui/kit/AGENTS.md`), and on a desktop it is one pair of bars at every width (`Pair` in
  `bottomBar.ts`): beside the open bag the whole row is scaled to the room the bag's panel leaves (`barFit` and
  `roomNow` in `barRoom.ts`, eased by `barSlide.ts`; the room is known with the bag shut, its panel laid out stowed in
  the village), so opening the bag changes the row's scale and the pieces' at most, never which bars stand. The
  pair's pictures are followed every frame, shown or not, so a piece that comes late is painted before it's needed.
  Before, the bag's opening removed the bar and made it again at the other width (over 100 changes sent, 16 to 46
  pictures painted in that frame); the first fix kept a pair of bars at each width (`keepPairs`, `widthsKept`,
  `AHEAD_AFTER`: gone with the fern frame, b6422d809), and the bar's tick then sent 1 to 9 changes and none of its
  pictures was painted (`lab barshow` holds both). On the lent 4080, alone, with those pairs, the frame the bar first
  shows in went from 25.6 ms to 13.4 (painting 7.0 to 0.9, sending 5.0 to 1.0) and the frame the bag opens in where
  it narrows the bars from 20.2 to 8.4, and against the same frame with the bar frozen the bar added 0.5 ms at most;
  what was left of that frame is the bag's own panel opening, the page's styles after it and the frame's own draw
  (4.2 to 5.0 ms a frame there with nothing happening).
- **The bar's tick is the first to ask the page whether its bar shows after the bag opens** (`pageShows`,
  `shownOnPage`: the HUD's class changes over it), so it pays for the page's styles after the bag's menu is
  rewritten, 2 to 4 ms of its tick on the shared PC, 2 to 3 on the 4080. That time is the page's, whoever asks: with
  the bar frozen nobody asked in that frame and the browser paid the same after it. `lab barshow`'s share counts the
  page's styles on both sides (`stylesSettled` in `tools/lab/page/barShare.ts`); counted on one, the bar read 3.7
  to 4.9 ms dearer in the yard for work that isn't its.
- **A change of the window's size still paints the bar again**, with every other panel: the HUD's scale changes, so
  every picture's pixels do (39 to 49 of the bar's own of the 54 to 64 painted in that frame; 14 to 22 ms the frame
  on the 4080, painting 4 to 12 and sending 3 to 8). Kept ahead it would need the atlas to hold a second painting of
  each picture at the other window's ratio: not built. It is one frame under the browser's own change to full screen.
- The worker's script is 16 kB of the build.

## Checking it

- `npm run lab -- barshow` reads the bar's own pixels off the frame, frame by frame, after each thing that shows
  it anew, each held to the frame it settles on (within 1% of the bar's pixels): the bag opened on the square (the
  bar's first show on the page) and again, the window gone full screen in the frame the bag opens and back and
  forth with it open, the bag opened and shut in the yard, and the window gone full screen and back with it shut,
  cold and again, and last the bag opened and shut in the yard in full screen (where the bag narrows the
  row). It starts as a window on a larger screen (`BAR_SCREEN`), on a slow device's clock. Every one is
  whole from its first frame. `--canary` plants each old way over its own events: a few paints a frame (the first
  show 73% apart, whole after 5 frames), the bar made only as it shows (shut and opened again on the square: 215
  changes sent; the first show finds it made before the plant), the bag's room read stale (44% for a frame), one set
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

## By the bar

- `loadoutEditor.ts`: with the skill book open over the bag's key bar (`bookOpen`), the hero casts nothing (`Player.rebinding`, set each frame by `main.ts`), and with the bag open a press on the HUD is the page's, never the world's (`elementsPressIsWorlds` in `core/input.ts`): in the training yard, where skills are cast, a click on a key to change it cast its skill too (from play: "it triggers the ability instead of clicking which ability to switch"). `npm run lab -- ui --states bookClicks` clicks a key, a skill and the ground.
- `screens/drink/`: the waiting beer's notice is a small plate in three parts, its name, what it gives in green, when it counts (from play: "UI for beer could have a better look, and be slightly smaller"; before it, one gold line in a wide pill with an emoji mug).
