# `bagopen`

`npm run lab -- bagopen [--scroll] [--webgl2] [--canary] [--profile=eventFrame]`

Use `--scroll` for ten fast down-and-up passes over a stocked inventory, first beside the stash, then alone.
Both views use the same one-step enlargement so even the taller inventory has scroll room. Each direction
gets four frames. The check requires movement on every turn and a stationary stash. It counts panel visits,
changes sent and pictures painted separately from elapsed frame times. `--canary` withholds the wheel input
and requires no travel. Compare the same class and boot on both builds. If menus are still being built
(for example with `--cold`), the lab runs an extra still and wheel sample during preparation. Both wheel
samples check travel and stash visits. The whole-screen visit budget applies to the settled comparison.
It requires 32 consecutive frames with no unfinished sheet or pause menu refresh. A single completed
pass can leave another queued when the new rows receive their widths. Failure to settle fails the run.

Use `--webgl2` to check the fallback renderer. This measures an already populated bag.
For the first I after choosing a different class, run `behind --pick --webgl2`.

The frame the bag (the inventory, I) opens or shuts in, on the village's square and in the training yard, by its
parts against a quiet frame. What it found, and what is still over the owner's 1 ms, is
[`docs/agents/ui-bag-open.md`](../../../docs/agents/ui-bag-open.md).

## What it says

For each place, then each event (opened, shut), the middle of 9 turns (`TURNS`), each turn the event undone and done
again:

- **the yardstick**: the lobby's panels made `inert` and back, the page's styles and layout timed after each
  (`restyleYardstick` in `page/pageStyles.ts`, the middle of 15): what a restyle of the 500 elements under them costs
  on this machine now. Each turn gets its own reference before the opposite event is prepared.
  The report gives the median reference and the median of the paired ratios for opening and closing.
  The reference and the canary force the offscreen HTML mirrors to
  style their descendants. With the game's normal `content-visibility: auto`, Chrome can
  skip every item and report a zero reference. All ordinary turns use the game's styles.
- **a quiet frame**, with the bag shut and with it open, and what the open bag costs every frame it shows;
- **the event's time** includes any layout left pending by the preceding steps, measured before input,
  the game's writes to the page (`openPanels`), the page's styles and layout after them (asked
  for by the measure, so the frame doesn't pay for them), the frame, and the page again after it;
- **the peak and count at or above 20 ms** across all nine turns, including the first, using each turn's own sum;
- **the frame's parts** over a quiet frame's (the game's own frame profile);
- **the page's styles the frame itself asked for**: what the frame wrote to the page inside its update, brought up
  to date for the first to ask after each write, and which function paid (`page/pageAsks.ts`: `checkVisibility` and
  `getComputedStyle` wrapped, the asker read off the stack);
- **every element written** in the event, with the attributes written (a `MutationObserver`);
- **each attribute written again by itself**, the page's styles timed after it alone (`page/pageWrites.ts`, the
  middle of 9 turns): the frame's styles are one sum for all it wrote, and the write to cut is the one that costs
  (`#hud`'s class 0.3 ms, seven slots' `draggable` nothing). A class's change is said as `(+bag -practice)`;
- **the counts**: the sheets' nodes followed, boxes read, changes sent to the engine, pictures painted with their
  pixels and sizes (`7 of 220x39`: the tracker's lines, where the count alone was read as the bar's), the page's
  styles asked, in the event's frame and in the 8 after it.

## What it holds

- The page's styles and layout after the writes may take at most 0.6 of the yardstick (`STYLES_SHARE`).
  Writing `inert` on any stowed panel also fails, even when CPU load changes between calibration and input.
- The ceilings (`MOST`) are 30 nodes followed, 30 changes sent, 20 elements written, 2 pictures painted and 14
  requests for page styles. A whole inventory traversal also fails, even when spread over several frames.
  The reference restyle comes after the first open and close so a cold boot measures populated panels.

## Its canary

`--canary` puts three old ways back (`page/bagOpenCanary.ts`), each of which its own hold must catch:

- the stowed panels made `inert` as the bag shuts and taken off as it opens, as `openPanels` once did
  (`setPanelsInert`). The observer must catch the attribute change at all four events. The report also
  counts how often the restyle exceeded the time limit.
- a class written on the lobby root (`#menu`) that no switch reads. The test must catch a whole traversal at all four
  events, even if a closed panel runs out of time before visiting 30 nodes
- the minimap and tracker's pictures released while hidden. The canary forces the column to hide even on a
  desktop with room beside the bag. Repainting must cross the picture ceiling at least once.

## Reading it

- Its times aren't the same twice (they're the browser's own clock's, `__labClock.realNow`, some 0.1 ms a step), so
  a difference under 0.3 ms is noise, and on a shared PC a quiet frame moved from 4 to 12 ms: time a change on a
  lent PC, `--exclusive`, both commits in one job (`--ab=<commit>`: the lent PC's own quiet frame moved 0.3 ms
  between two days), and compare the counts and the written elements first, which are exact.
- The lobby's HUD (`#hud.lobby`) has its children but the minimap `display: none`: a probe in that state times
  their restyle as free. The yard's practice shows them.
- `--profile=eventFrame` says where the event's frame went by the game's functions.
