# A phone's GPU: what the engine draws for one that draws by tiles

A note of `src/engine/AGENTS.md`; its paths are that directory's, Bulwark's named as Bulwark's.

A phone's GPU (the S25 Edge's Adreno 8xx) draws the frame a tile at a time and pays for what a desktop's doesn't: a target written back to memory, a pass, a pixel shaded and then hidden. These are the engine's ways round that, each a switch Profile this spot times on the device (`perf/sceneParts.ts`), kept on only once a phone has timed it.

## Straight onto the screen on an HDR display

- **The canvas is in extended range only while HDR shows** (Bulwark 3b49ac8, its `web/canvas.rs`): a canvas made HDR-capable at the start (`initHdr` says so on any display in HDR mode, whatever the level: `core/hdr.ts`) keeps both of its configurations, and is configured in extended range only on frames whose grade shows HDR (the frame look's `hdr`) and aren't drawn straight onto the screen; the passes onto it (the grade, the upscale, the edges, the overlay, the panels, the outline's edge) are made again for its format as it changes (`ScreenPass` in `gpu/layouts.rs`, `retarget_screen`). Configured in extended range for good, the barest level could never be drawn straight onto it (its sRGB view is the SDR canvas's), and a phone with an HDR display was graded through a frame of light at Very low: the grade, the bloom's and the areas' passes and the low-res pass some 2.4 ms of its 19.7 ms frame (B1MY-40R5, NB5J-HF3C), where the lab at the same screen and level drew straight onto it. HDR on or off now needs no reload.
- **A profile says why a frame isn't drawn straight onto the screen** (`directWhy.ts`, `Levels.directSaid`, Bulwark's `direct_blocks`: no sRGB view, samples, the scene's size, a photo's look, HDR shown, not asked): the report's second line, "the scene drawn straight onto the screen" or "graded through a frame of light: ..." with the canvas's range. The phone's case was guessed at, not seen; its next profile says.
- `npm run lab -- rust --hdr --boot high --level verylow` (a display played in HDR mode, `?hdr=1`): no grade among the frame's parts. `lab light --hdr` holds High's HDR frame.

## The depth test ahead of the shading

- **Any pipeline that may cut makes a tiled GPU test the depth after the shading** (a `discard`, a `sample_mask` written: Adreno's coarse depth of the tile, LRZ, and its early test are both off for it), and every lit pipeline may. So the depth drawn first (2.6 ms of the S25's 19.7 ms frame, B1MY-40R5) bought back about what it cost: taken out, the frame was 0.3 ms faster.
- **What never cuts can be drawn by pipelines that never cut** (Bulwark 10c36f5, `set_solids_uncut`, `TUNE.solidsUncut`, off): a material opaque, its depth written, nothing cut by its alpha (`m.emissive.w`), no kind it's seen through as (`m.params.w`) and no look whose surface hook may cut (joined.rs' `hook_cuts`: the kit, the meadow, the swarm) is keyed `NEVER_CUTS`, and drawn by `fs_solid` (no `sample_mask`, every `discard` a dead branch of the constant `CUTS` 0); its depth drawn first has no fragment stage at all. In the village at Very low only a handful of materials have no look: most of the frame is the world's looks, so it pays in full only with each look's own pipeline (below), as a joined pipeline holds a cutting look's code too.
- Profile this spot's parts: what never cuts by pipelines that never cut, the same with no depth drawn first, and all three switches together. Each "without" is the way not yet drawn, so a line is what it would save.

## Each look's own pipeline

- **The world's looks are one module, and one pipeline of them all** (`RUST_SHADERS` in `custom.ts`): its switch on `m.draw.z` keeps every look's code in the pipeline, and a GPU sets aside the registers of the heaviest look for every pixel, so fewer pixels are shaded at once. The S25's joined looks were 10.2 ms of its 19.7 ms frame (B1MY-40R5).
- **Each look drawn by its own pipeline** (Bulwark 10c36f5, `set_looks_apart`, `TUNE.looksApart`, off): a material of a joined shader is keyed by its look's shader, whose pipelines are the joined module compiled with `JOINED_LOOK` the look's id, the switch a constant one. One module still, so the browser parses it once; each pipeline compiles its look alone (more pipelines: 67 to 91 in the village's square). Its part: the world's looks by one pipeline of them all.
- On this PC's GPU neither switch reads anything (the square at Very low as the phone: 0.71 ms, 0.67 and 0.72), and the pictures are the same by eye: the phone's profile is the measure.
