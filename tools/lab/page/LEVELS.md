# The lab's measures that set a quality level

From `tools/lab/page/AGENTS.md`: what was learned of the measures that set a quality level in play, a bullet a
module, in the modules' alphabetical order. The rules across the game are the [root AGENTS.md](../../../AGENTS.md),
the lab's own [`tools/lab/AGENTS.md`](../AGENTS.md).

- `levelCost.ts`: `lab levelcost` times the booted level's frame on the GPU as it is against the same level with
  settings of its preset swapped (`--with sceneShare=1,msaa=0`: as main drew it), in rounds of turns within one
  page, each side put to use by the preset swapped, `useQuality`, `levelDrawn` and `drawnWhole`. Built because
  `passes --ab` couldn't tell them: High, the same on both commits, read 5.8 ms against 2.8 and then 5.4 against
  8.3, its two browsers drawing at once, the lab server booting its next page on the same GPU, the village's hour
  not held and main's side kept from an earlier run. Its notes are `commands/levelcost.md`.
- `levelCosts.ts`: `lab levelcost --levels`, every level against Low's in turns, each at its own share and at
  shares held (`commands/levelcost.md`): a line through two shares misread Medium's own share by a third, as the
  samples a level asks change with the scene's pixel ratio, so each case is timed as drawn. Its canary draws every
  side as the booted level. Read it loaded: at 2560x1440 the idle clock put Medium under Low at a share held.
- `levelDrawn.ts`, `lightReached.ts`: a quality level set in play isn't drawn at once. The engine draws on with the
  making of the level before (its lit shaders, and the scene graded from a frame of light or drawn straight onto the
  screen) until the new one's pipelines have compiled aside, some 50 of them, on the browser's own time
  (`src/engine/plainSet.ts`), and `lab.step` never lets the browser go: a measure that sets a level and reads a frame
  a few steps on reads the level before's making. `light` did, and read Very low's canopy by which level stood before
  and how many views had gone by (the forest through the eyes at 90°, the top third: 0.078 of white after High or
  Low, 0.055 booted in it; 0.055 each way waited for, 0.062 since #1131), which passed for a state the game leaves
  behind. `light`'s `settle` waits for the compiles by `drawnWhole` too since #1131, which lets the switch come. A
  measure that sets a level awaits `levelDrawn` before it reads: the frame drawn again and the browser let go until
  the engine has switched (`rustSwitching`), the game not stepped meanwhile, so its clock stands where every run has
  it. `light --reached` holds a level to itself however it was reached; its canary is the level read early. Still
  setting a level and reading on without it: `sceneCost.ts`, `gpuPasses.ts`, `profile.ts`, `perf.ts`, `glowCost.ts`,
  `itemGlow.ts`, `fire.ts`, `pottery.ts`, `villageGrassLow.ts`, `villageLampsLow.ts`, `villageSweep.ts`
  (`villageBloomLow.ts` and `rustPlain.ts` wait by their own).
- `levelSwitch.ts`: `lab levelswitch` boots at a level and switches in play from level to level, each at its own share (`sceneShare`; a stop was a level and a Resolution until #1256, `verylow@25`, and the notes after are from then), counting each frame's draws left out for a pipeline still compiling (`PIPELINES.unready`) until it draws whole. Only a making's first switch is cold (each making's pipelines are kept after), so every pair of makings needs a boot of its own: High's and Medium's (the whole lit shaders, graded), Low's and Very low's below 100% (the plain ones, graded) and Very low's at 100% (straight onto the screen). Booted at the lab's 100%, Very low had made the last already and the owner's switch from 25% read clean: boot as the player did (`--boot-resolution 0.25` then; a level boots at its own share now). Since #1152 High and Medium draw 4 samples a pixel at one pixel per css px (Medium's 2 rounded up, `samplesOn` in core/renderer.ts) and Low and Very low 1, so Medium to Low makes every scene pipeline again at 1 sample, its making aside: `--tune "rust.plainShader=0;rust.direct=0"` still read 60 there. `--biome forest` switches in a run with its first wave's foes up: Medium to Low asked for 118 to 120 pipelines in play (both changes), Low to Very low 50, High and Medium none between them. `--timed` says how long each took by the browser's clock and its longest frame: on the 4070 Ti, shared, Medium to Low 2.6 s with a 181 ms frame, Low to Very low 0.55 s and 47 to 56 ms. **Since #1256 the canary needs a dense screen** (`--screen 1280x720@3`; on one of a pixel per css px it says so and fails): every level draws four samples a pixel where its scene has a pixel or fewer per css px (`samplesOn` in core/renderer.ts), the engine draws straight onto the screen at one sample alone, and with nothing to fit, `rust.directAside` 0 left no draw out and the canary was missed. On a dense screen High draws one sample at the screen's size, and fitted at once the switch from Very low leaves 5,388 draws out over 337 frames. **A dense screen's run pictures nothing** (`onDenseScreen`): after a switch there the kit's wait for its pictures (`picturesLoaded`, which `lab.screen` awaits) never ended, on main too (VictorZakharov/last-stand#1268), and the command hung till it was stopped; the draws left out are counted all the same. The bottom bar's pieces held back while the size moved were never asked for again (`askOnceStood` in `src/ui/barPieceStore.ts`, `docs/agents/ui-bar.md`), one way that wait never ended, but whether it was this one wasn't seen: `lab.screen` now fails after 30 s naming what still loads (`stillLoading`), so run the issue's eval and `levelswitch --screen 1280x720@3` once without `onDenseScreen`'s skip before taking it out. A phone's switches (`--boot verylow --stops verylow,low,medium,high --screen 832x384@3.75`: 4 samples at Very low, 1 above) leave none out, 59 pipelines asked for at each of the first two.
