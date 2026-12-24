# `resize`

One command of the lab in full, moved here from [`COMMANDS.md`](../COMMANDS.md) (which lists every command, and the
options every command takes) for its size.

`npm run lab -- resize [--rounds n] [--canary]`, `resize --hud [--canary]`,
`resize --drag [--hand] [--bag] [--film] [--canary] [--frames] [--senders] [--parts]`

What the window's change of size costs the page, three ways:

- **As a phone goes full screen** (bare `resize`, `page/resize.ts`): the window put on two steps and its full size,
  as the S25's went from 751x298 to 784x354 and 832x384 (trace 476Y-88D5: its resize handler 247 ms, `fitViewport`
  in `src/core/renderer.ts`), each step's event and the frame after it timed, the canvas's drawing buffer counted as
  it's set again: once a side at most, and fitted to the window's pixels after that frame. Then, at the first step's
  size stood, the frame's box (the canvas's whole), the blood mask (the window's shape), the photo's crop (the
  frame's box, a lit pixel in each quarter), and a turn to portrait fitted the same. `--canary` sets the buffer to
  another size before each (set twice) and leaves it at its size (unfitted), in turn: both must be caught. Under
  three's WebGL renderer a phone's canvas was held at the screen's size into full screen, and this checked that hold
  (nothing set, the frame's box at the canvas's foot, its pixels against a window-sized frame's); the engine's
  canvas is the window's own at every size (#973), and bare `resize` failed on all of it until it was rewritten.
- **The HUD through leaving full screen and coming back** (`--hud`, `page/resizeHud.ts`): every frame after the
  change whole (no text or picture unpainted), the bottom bar's new pieces shown in one frame, and made before the
  lobby first showed. Then full screen left with the pause menu open. Each change counts the nodes the kit's sheets
  matched against their rules anew (`nodesMatched`: 50 at the most, 250 with the menu, whose What's new is laid in
  other rows) and the texts drawn stretched painted sharp in one frame (`textsSharpened`: 12 at the most): counts,
  the same on a busy PC, and holds filtered SVG headings (`#logo-metal`, `#logo-glow-blur`) to 0 direct draws on
  resize (drawn from a cached bitmap instead). `--hud --canary` paints a few texts a frame, shows each piece as it
  comes, marks the moving size by a class (`MARK_PLANT`), sharpens every text in a frame painted whole
  (`PAINT_PLANT.sharpenWhole`), and bypasses the filtered-SVG bitmap cache (`SVG_PLANT.uncached`).
- **A window dragged by its corner** (`--drag`, `page/resizeDrag.ts`, judged by `page/resizeDragRead.ts`): below.

## `--drag`

From play (#1236): "doing live browser resize drops fps to <20", "should be butter smooth". The window goes from
1536x864 css px at 1.25 (the owner's 1920x1080 at 125%) to 1040x600 and back, a size a frame, 60 sizes, in the
village (the training yard, its HUD up) and in a run, after 30 still frames at the full size.

Each frame is timed by its parts on the browser's clock (`__labClock.realNow`): the browser's turn with the window
put on its size (`lab.showOn`, the DevTools protocol's screen: the resize heard, the page's styles and layout, the
browser's own frame), the game's frame (`lab.step`), and how long after it the GPU was done with it
(`engineWorkDone`). The GPU's end isn't waited for between sizes, as a drag's next size comes with the next frame:
waited for on the shared PC, the size stood between two of the drag's sizes, and what waits for it to stand (the
texts painted sharp, the scene fitted to the window) came in the middle of the drag. The still frames put
the window on the size it has, so the lab's own call is in both, and a still frame that hears a resize throws.

Its counts: the changes the kit sent the engine a frame (`kitSent`), the HUD's scales the drag was drawn at, the
times the label atlas was emptied (`atlasRepacks.emptied`: every text painted again) and the sets of the bottom bar's
pieces made (`sculptedSets`). A problem (`DRAG_LIMITS` in `page/resizeDragRead.ts`): a dragged frame's page work or
GPU wait over 3.5 times a still one's and 4 ms; a frame drawn at a scale not its window's (the scales are fitted at
every size, live: from the owner, "having a live resize rather than a debounced, gives a AAA game feeling"); the
atlas emptied at all (a new scale keeps every text, drawn stretched till the size stands: emptied at every new
ratio, each was every text of the UI painted in one frame); more than a tenth of its frames making the scene's
targets again (`REMADE_TEXTURES` made or more: held while the size moves, `src/engine/heldScene.ts`; made at every
size, the GPU waited 30 to 40 ms a frame on the lent laptops, a still frame 4); any of the bar's pieces handed to
their maker while the size moved, before their scale had stood 200 ms (`SCULPTED_MOVING` in
`src/ui/barPieceStore.ts`: a scale that stood has its set made, the height still moving or not; sent one after
another as each came, a real window dragged hard had the worker sculpt the whole drag long, 8 to 20 ms of a core a
frame, `npm run stalls -- --scenario drag`; its canary `SCULPT_PLANT.whileMoving`); any of the page's scales
written while the size moved (`STYLED_MOVING` in `src/ui/scale.ts`: each written restyled the whole page, 4 to 6 ms
of a real dragged frame; its canary `STYLED_PLANT.everySize`); and once the last size has
stood 1000 ms (and past the scene's own wait on the game's clock, `framesToStand`), the canvas not fitted to the
window, a text left unpainted, the bar's pieces still being made, or the HUD at another scale than before
the drag at that size. And the textures the page's WebGPU device made through the drag and never let go
(`page/texturesMade.ts`: `createTexture` and `GPUTexture.destroy` wrapped), past one size's worth: wgpu's web
backend never destroys a texture dropped, none was let go, and the drag after a drag waited 80 to 100 ms a frame for
the GPU, whichever came second. Bulwark lets each target go as it's made again (`let_go`, `gpu/layouts.rs`) and the
light in the air's summed grid too (`volume summed`, `gpu/volume.rs`), which leaked a grid a size until the owner's
own drag named it. A line names what the drag made and still held as its last size stood, by label and format
(`stillHeld`): one size's, 17 targets, the air's grid, the depth and its pyramid.

The drag's counts start after the still frames and end once the final size settles. Read them before the flicker
check replays its samples. Each of those 20 extra stops can make another set of bar pieces and replace the
textures held at the end of the drag (#1361). The steady drag itself may show at most three sets.

**Each dragged frame is held to its size once it has stood** (`page/resizeFlicker.ts`; from play on #1242's first
push: "its not even remotely smooth, cause its flickering", "inventory tries to relayout itself in 4 columns", "skill
bar flickers"). Every third frame of the drag the bottom bar's panels and the lobby's are read as drawn, with the
bar's pixels (the visible row, excluding the empty margins of its full-width parent). A drag with no bar
samples fails. After the drag the window is put on each of those sizes again, stepped past the scene's own wait for
the size to stand (`framesToStand` in `page/dragCounts.ts`: 19 frames, `HELD_SCENE.standsMs` and 4 more; stepped 8,
133 ms, a size "stood" with the scene still held, and a held frame was held to a held frame), the canvas checked
fitted to the window, and a problem names each panel standing more than 1.5 px from where it stands then (`OFF_PX`), and more than 3% of the bar's pixels drawn
otherwise (`BAR_APART`: no pixel within 1 px of it in the stood frame within 40 levels, so a picture drawn stretched
till the size stands, a shade softer, passes), with the bar's panels that differ most. The inventory's first row is
counted in every frame (5 cells on a desktop). `--bag` drags the village with the inventory open; `--film` keeps a
picture of each frame, of each size stood and of the bar dragged over stood where it differs, in
`tools/lab/out/resize`. Copy the frame to a small canvas before the browser presents it and encode it asynchronously.
Reading the full canvas and encoding a PNG synchronously delayed the GPU completion callback on every filmed
frame, inflating the reported wait. The bar comparison still reads its pixels at full resolution.
Both faults it found were in every frame: the inventory laid out from boxes of the scale
before, and the whole UI drawn at the canvas's ratio before the frame's resize (`docs/agents/ui-resize.md`).

`--canary` (`page/resizeDragCanaries.ts`) plants, in each place: every text painted again at each new scale (the
atlas emptied at a new ratio, `atlasPlant.emptyAtRatio` in `src/ui/overlay/layer.ts`), every texture the page lets
go kept (its `destroy` skipped, as wgpu's dropped textures were), the scene's targets made at every size
(`heldScene.on` 0), and the UI laid out on the canvas's width before the frame's resize (`RESIZE_AHEAD.ratio` in
`src/ui/kit/panel.ts`). Use the previous layout width too, since the old ratio alone can leave the bar centred.
The canary also sculpts bar pieces and writes the page's scales during the drag, for 12 faults across both
places. With `--bag` it also writes the panels at a new scale after the frame's ticks read their boxes
(`RESIZE_AHEAD.rescale`).

## `--hand`

The owner's own drag, played as he dragged it: from #1236's preview he sent a trace of a drag (D3DV-CHAR, "seems
slower than you claimed") at 35 to 58 fps with frames of 50 to 222 ms, where `--drag` had read a steady drag smooth.
A hand pauses: his frames came 40 to 70 ms apart while the window moved, and every second or so it stood 160 to
490 ms (once 1.6 s). The steady drag never stands, so it never meets what a pause does.

The drag is his widths by the trace's marks (`OWNERS_DRAG` in `page/handDragRead.ts`, 62 marks over 7.8 s, from
1130x722 css px at 1.25), played on the browser's clock (`__labClock.realNow`), a frame of the game a frame of the
browser (`realFrame`), so a slow frame here moves the drag on as his did (`page/handDrag.ts`). A gap of over 130
ms where the width moved 4 px or less is a pause, the width held through it; any other gap is moved through a size
a frame (one of his long frames, 218 ms with the window 74 px narrower, is no pause).

A problem (`HAND_LIMITS`): a frame drawn at a scale not its window's (none), and more than 2 frames over 50 ms
(`LONG_MS`, three of a 60 Hz display's frames). A frame's length is how long after it the next came, or its GPU's
wait where that's longer (`frameLength`): the page's work and the GPU's wait added, as it was judged at first,
counted the browser's own frame twice, the GPU's wait running on through it, and a still frame of a run read 19 ms
where frames came every 14. Its line says the frames drawn a second, those of a new size, the frames over 50 ms and
the longest, and how long after each frame that moved the next came (`movedGaps`: the median, the longest, and how
many over 50 ms), as the owner's trace times his frames. Its canary fits the scales only once the size has stood 300
ms (`SCALE_PLANT.lateMs` in `src/ui/scale.ts`, the wait the owner turned down), which must read as frames drawn at a
scale not their window's, and plants the textures kept and the targets made at every size as `--drag --canary` does.
On the lent 3060, its GPU held to about half its clock, the village's drag keeps 1 to 3 frames of 50 to 55 ms, the
GPU's wait each time: around the limit (`docs/agents/ui-resize.md`).

What it can say besides, to find what a slow drag pays for:

- `--frames`: each dragged frame's line, its parts' times, the changes it sent, the KB it sent the GPU's queue
  (`page/uploads.ts`), the textures it made and let go with their texels, the HUD's scale, the atlas emptied and
  the bar's pieces being made.
- `--senders`: what sent the kit's changes through the drag, by the caller (`page/kitSenders.ts`).
- `--parts`: the GPU's frame by its parts as the engine times them (`page/dragParts.ts`, the engine's breakdown),
  still and at each of the HUD's scales. They stayed about 1 ms through the 80 ms waits: what a frame waited for
  was outside the engine's passes (the GPU's memory), and a wait read in a callback after the GPU's work is late
  by whatever the main thread was doing too.

**Judge its times on a lent PC, exclusive** (`loaner run --exclusive`): on this PC, its CPU at 97% with other
sessions' work, a still frame read 5 to 45 ms from run to run. Its counts are the same anywhere: the changes sent a
frame name the fault before any time does (98 a dragged frame where the bar was made again at every size, 5 or 6
once it kept its width). What sent them was found by wrapping `Panel`'s `style`, `look`, `say` and `picture` in a
probe and counting each send by its caller's stack.
