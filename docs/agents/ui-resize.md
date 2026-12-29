# A window resized

What a change of the window's size does, from `src/ui/AGENTS.md` (`scale.ts`): read it before changing what a
resize does. Measured by `npm run lab -- resize` ([`tools/lab/commands/resize.md`](../../tools/lab/commands/resize.md)).

From play (#1236): "doing live browser resize drops fps to <20", "should be butter smooth". A window dragged by its
corner is a new size every frame, and every new size did it all again: the UI's scales were fitted to it (the label
atlas emptied and every text painted again, the bottom bar's pieces made again), the engine made its scene's targets
again at the size, and none of the targets made at the sizes before was let go.

## Live, every size

The scales are fitted to every size as it comes (`resized` in `scale.ts`), a drag's too, so every frame is laid out
for the window it's drawn in. A first fix had the scales wait for a drag's size to stand (300 ms) and drew the UI at
the scale it had meanwhile; the owner turned it down: "having a live resize rather than a debounced, gives a AAA game
feeling, and we definitely want that". So nothing waits: what a new size costs is made small where it's paid.

- **Texts are kept** (`restartAtlas` in `ui/overlay/layer.ts`, `mayRestale` in `ui/kit/kitCounts.ts`): the label
  atlas is no longer emptied at a new ratio. A text painted at another scale is drawn stretched while the size moves
  (`sizeMoving`: changed within `SHARPENED.afterMs`, 150 ms), then painted again sharp, 12 a frame within the frame's
  paints. A text with nothing painted, one broken again at its new width, has no picture to stretch: it's painted at
  once in the 3 frames after a fit (`REFITTED_FRAMES`), whatever the frame's paints, or it was a hole in the HUD for
  a frame after leaving full screen (`lab resize --hud`).
- **The scene's targets are held** (`engine/heldScene.ts`): while the size moves, the scene keeps the targets it has
  as long as they hold what's wanted, drawn at their size and laid onto the screen's exact pixels by the grade (as a
  level's scene under 100% is); grown past, they're made again with 15% to grow on. Once the size has stood 250 ms the
  scene is fitted exactly, one making. Made at every size, they were 37 textures and 9 M texels, and the GPU waited 30
  to 40 ms a frame for them on the lent laptops. Drawn straight onto the screen (Very low at 100%) there's no grade
  to lay them on: there the scene follows every size, as before.
- **The engine lets go what it replaces** (Bulwark, on its main): every target made again (`let_go` in
  `gpu/layouts.rs`, f3748c5) and the air's summed grid (`gpu/volume.rs`, 4d2fc87), which wgpu's web backend never
  destroys when dropped (none was let go through a drag, and the drag after a drag waited 80 to 100 ms a frame on the
  4080); and a screen that moves apart from the scene keeps the grade's passes, a replaced label atlas let go
  (ee5c252).
- **The bottom bar's pieces** of another scale are drawn stretched till their own are made (`pieceAt` in
  `barPieceStore.ts`), asked of the worker one at a time while the size moves, the scale drawn first: asked whole as
  each piece came, a drag queued a set for every scale it passed, and the worker can't cancel one.
- **What's unseen waits**: a stowed lobby's panels are unstyled by the page while the size moves
  (`html[data-kit-resizing]`, `content-visibility: hidden` in `styles/_lobby.scss`),
  and the kit leaves a shut panel's children unfollowed till
  it stands (`followKidsOf` in `kit/sheet.ts`): the inventory and the stash, unseen, sent 90 changes a frame of the
  village's drag.
- **What waited is followed whole** (`wholeAgain` in `followKidsOf`, `kit/sheet.ts`): the frame after the size
  stands follows only what isn't settled, so a closed menu's rows kept the size before's spacing. A part hidden
  as a whole pass goes by is followed whole when it shows (`followOwn`): its switch wakes it alone. The pause
  menu opened scrolled at 820x1180 after 1280x720 (`lab ui --states pausePerformance,pauseSettings --resize
  1280x720@1,820x1180@2`: a state on two sizes in turn is the check, one size alone never meets it).
- **No read of a style in the frame**: the accent is read again only as the body's classes change (`accent` in
  `diagFrame.ts`), the root's style holding the scales alone (its read restyled the page in the middle of the frame,
  30 ms of a village's frame on the 3060); the bag's room is read after layout by a `ResizeObserver` (`fitBagBar` in
  `hud.ts`), not in the window's `resize`.

## Drawn as it will stand

From play on the first push: "its not even remotely smooth, cause its flickering", "inventory tries to relayout
itself in 4 columns", "skill bar flickers". The frames were fast and drawn wrong: each dragged frame against the same
size once it has stood (`lab resize --drag --bag --film`, `tools/lab/page/resizeFlicker.ts`) found two faults, each
in every frame of a drag.

- **Boxes read in the frame's ticks were the scale before's** (`rescaleAhead` in `ui/kit/panel.ts`): the panels were
  written at a new scale in `refreshTree`, after the ticks had read boxes laid out at the old one and divided them
  by the new `uiScales`. The stash's cells are sized from their grid's width (`widthOf` in `savesGrid.ts`): a window
  dragged smaller drew the inventory's first row 4 cells wide in 30 of 60 frames, 74 to 117 of the lobby's panels
  150 to 212 px off; larger, its title some 20 px off. Now, where the scales moved, every panel is written at its
  scale and the tree laid out before the ticks: one layout more in such a frame, none off.
- **The UI was laid out at the canvas's ratio before the frame's resize** (`pixelsWide` in `ui/kit/panel.ts`,
  `canvasWidthNext` in `engine/index.ts`): the panels are refreshed before `drawRust`, which resizes the canvas, so
  the ratio told to the engine was the old canvas's width over the new window's, a few percent off in every frame of
  a drag. Every box read right, and the whole UI was drawn scaled and moved for that frame: the bottom bar 10 px off,
  its numbers cut at their top. Now the ratio is the width the canvas will have as the frame is drawn.

What's left between a dragged frame and its size stood is a shade of softness: texts and the bar's pieces painted at
the ratio before and drawn stretched till the size stands (above). The watch looks for a pixel's like within 1 px of
it in the stood frame, so that softness passes and a frame moved, scaled or blank doesn't. Painting the bar's new
pair of bars whole in the frame it's shown (its well and fill new pictures at each width beside the bag) was tried
first: it painted every frame of a drag with the bag open, 25 ms to 41 a frame, and changed nothing the watch read.

## One change of size, the pause menu open

From play, of Breeze (the owner's own browser): full screen entered or left from the pause menu's button "drops FPS
to like 5" for 2 to 3 seconds. The menu is some 1,400 nodes and 250 texts, and a change of size did more with them
than the size asked. Each is counted by `lab resize --hud`, which leaves full screen with the menu open too:

- **The mark of a moving size is an attribute no sheet reads** (`data-kit-resizing`, `UNDRAWN` in
  `kit/sheetReads.ts`), not a class. `<html>`'s classes are part of the key every node is matched by (`ownKey` in
  `kit/sheetRules.ts`), so putting `size-moving` on, and taking it off 150 ms later, matched every node of every
  screen against its rules anew, twice: 2,868 nodes where a change now matches 140.
- **`<html>`'s style written follows only what reads a box** (`notifyRecords` in `kit/sheetDirty.ts`): it holds the
  UI's scales alone, which the sheets take from `uiScales`.
- **A frame painted whole still sharpens 12 stretched texts** (`mayRestale` in `kit/kitCounts.ts`): the bar's new
  pieces ask for a whole frame half a second after the change, just as the menu's texts wait to be painted sharp,
  and that one frame painted 148 of them. Those have a picture to be drawn by meanwhile; only a text with none must
  be painted at once.
- **Once the size stands, only what was held is scaled again** (`rescaleHeld` in `kit/panel.ts`): one closed
  overlay held back had every panel written again.

## Measured on the lent laptops, exclusive

A size a frame (`lab resize --drag --ab`, 1536x864 css px at 1.25 to 1040x600 and back, 60 sizes; medians of a
dragged frame, a still one 6 ms on the 4080 and 9.5 on the 3060):

| | Village: page's work | Village: GPU's wait | Run: page's work | Run: GPU's wait |
| --- | --- | --- | --- | --- |
| 4080, main | 34.9 ms | 35.9 ms | 26.5 ms | 38.5 ms |
| 4080, now | 16.4 ms | 15.0 ms | 11.9 ms | 11.1 ms |
| 3060, main | 67.7 ms | 81.6 ms | 65.4 ms | 124.9 ms |
| 3060, now | 26.6 ms | 28.0 ms | 18.1 ms | 19.1 ms |

The owner's own drag (`lab resize --drag --hand --ab`, trace D3DV-CHAR at its pace, its pauses kept: the frames drawn
a second, how long after a frame that moved the next came, the frames over 50 ms till the next came or their GPU was
done, the longest):

| | Village | Run |
| --- | --- | --- |
| 4080, main | 44 a second, 39.9 ms, 48 over (125.6) | 24, 104.6 ms, 58 (593.8) |
| 4080, now | 84 a second, 15.8 ms, none (42.4) | 100, 11.1 ms, none (38.8) |
| 3060, main | 37 a second, 67.1 ms, 79 over (169.0) | 33, 68.8 ms, 84 (264.2) |
| 3060, now | 54 a second, 29.9 ms, 3 (54.0) | 73, 18.3 ms, none (43.7) |

The 3060 ran its GPU at 54% of its peak clock through these (Loaner's note: P3, held back). Its village keeps 1 to 3
frames of 50 to 55 ms in a drag of about 425, around the limit of 2 (`HAND_LIMITS.long`): the GPU's wait each time,
the page's work under 50 (`--profile`: the longest stretches the render's own wait). Main's GPU wait was its targets
made again and kept; what's left is the browser's own window resized, which no change of ours reaches (A real
window dragged hard, below: the canvas held at one size took none of it).

## A real window dragged hard

The lab sizes the page inside a window that never changes, so it never meets what the browser itself pays as its
window is dragged: the page restyled, the browser's main thread's turn, the canvas's swap chain made again at each
size. From play on the 4070 Ti, of round 3: "FPS drops to 30 if I resize aggressively, should not drop below 60 at
any time on this machine"; and the way it was dragged: "cut 1/3 of width, then expand back, and do it 10 times in a
row". `npm run stalls -- --scenario drag` does that to the installed Chrome's own window (`tools/stalls/drag.mjs`), a
new width every 16 ms. What it found in a dragged frame, 16.7 ms of the page's work on the shared PC, and what was
done:

- **The root's scale variables written at every size** (`--ui`, `--hud`, `--touch` on `<html>`, `styleScales` in
  `scale.ts`): every element under it styled again each frame, 4 to 6 ms. The kit draws the UI from its own sheets at
  `uiScales`, so the page is told once the size stands (`markStood`), each only as it changed. `lab resize --drag`
  counts any written while the size moves (`STYLED_MOVING`, none allowed; its canary `STYLED_PLANT.everySize`).
- **The bar's pieces sculpted for each scale the drag passed** (`barPieceStore.ts`): sent to the worker one after
  another as each came, the maker sculpted the scale of the moment the drag long, 8 to 20 ms of a core a frame, and
  each piece painted on the page as it came. None is sent now while the size moves and its scale hasn't stood
  (`SETTLE_MS`, 200 ms); the scales let go of are dropped from what's wanted (`tidy`), where they waited in the
  list and were walked each frame. `lab resize --drag` counts any sent so (`SCULPTED_MOVING`, none; its canary
  `SCULPT_PLANT.whileMoving`, which starts its chain at once).
- **The safe-area insets read in a frame of the drag** (`safeInsets`, asked by the talk's card's sheet, shut): held
  while the size moves (a drag changes no inset), and read once as the page boots, as the first frame of a drag
  read them fresh and styled the page for the new size in its middle, 38 ms of it once.
- **A worker's thread is named by its script** in the stalls report (`DedicatedWorker thread barSculpt.worker`),
  which named the sculpting at once.

Measured so (`--url this,ref:962a8c250`, in turns; the shared PC loaded by other agents' browsers, the CPU at 80 to
90%): dragging read 65 frames a second against round 3's 58, the page's JS a dragged frame 7.9 ms against 16.7. On
the lent laptops, exclusive: the 4080 drags at 172 frames a second (none missed) against 161 to 165, the browser's
work 432 ms a second against 587; the 3060 at 77 against 73, every second 71 or more, its work 948 against 1182.

What a dragged frame still costs most is outside the page: the GPU process's main thread presenting the swap chain
(`DXGISwapChainImageBacking::Present` 1.9 ms still, 5.0 dragging on the 3060) and taking the page's commands
(`CommandBufferService:PutChanged` 0.5 and 5.1). It isn't the canvas's own resize: an engine change held the canvas
at one size while the size moved (grown with room to grow, the frame drawn at the window's size onto a texture of
its own and copied into the canvas's corner, the canvas fitted once the size had stood 250 ms), and the drag made no
new canvas size where main made 306, yet a dragged frame's `Present` stayed 5.4 ms against main's 5.5, `PutChanged`
4.0 against 3.5, and it dragged at 78 frames a second against 80 (the 3060, exclusive, `--url
this,ref:5a4ab1518`). So it's most likely Chrome's own window resized (its output surface made again at each size:
inferred, not traced), which a page can't hold; the change was dropped. The first drag of a
page held one to three frames of 150 to 240 ms on a fresh profile: Dawn building pipelines on its workers and the
raster's flush (`DoEndRasterCHROMIUM::Flush`), Chrome's own caches cold. A second drag on the same page held none,
its worst frame 56 ms (`--rounds 2`), so it's the profile's first meeting, which the stalls tool's fresh profile
meets every run.

## What was ruled out on the way

Each with the lab: the minimap's resizing (it fits by `innerHeight` steps alone), the engine's own passes (`--parts`:
about 1 ms through the 80 ms waits), the bottom bar's pieces made ahead for the full screen, and the page's script
(`--profile`: small). A GPU's wait read in a callback after its work (`engineWorkDone().then`) is late by whatever
the main thread was doing too: read it beside the browser's turn. What sent the kit's changes was found by counting
each `Panel` call by its caller's stack (`--senders`): the bar's pieces and every label, painted again at each scale,
then the stowed panels.

True grow-only targets (every pass drawn into a part of a target as large as the largest size yet, the post chain's
reads scaled to it) would touch some 20 of the engine's shaders; held while the size moves and fitted once it
stands, the targets cost one making a drag, which the tables above read as enough.
