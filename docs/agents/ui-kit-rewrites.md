# A screen's markup written again

How the kit takes a screen that writes its markup afresh, so the player sees the old page, then the new one whole, and
nothing between: read it before changing `sheetAdopt.ts` or `sheetHold.ts` in `src/ui/kit`, or when
`npm run lab -- ui --states guideSwitch,coopSwitch,coopOpenRoom` says a switch flickers or shows late.

- `sheetAdopt.ts`: elements written again as they were take the old ones' nodes, their panels drawn on (from
  play, Play together: "bug when creating the room, it flickers a few times", "also when restoring the tab, it
  flickers too"; then "we should have guardrails to prevent this issue by design"). Screens render by writing
  their markup afresh, and their timers and events render them again with nothing new; each write was new
  elements, every panel made again and drawn a frame or more late. A tree's children are taken whole or not at
  all: each the same element, or one written the same (`outerHTML`) where the old was taken off the page, nothing
  bound to its old element (a field or a control holds its input) and a box for each child it made. Anything else
  is made afresh as before, held while it gets ready (`sheetHold.ts`: the hold can't keep a scrolled panel's).
  `lab ui` holds every state to it (`tools/lab/page/uiStill.ts`: standing still, the tab looked at again, a part
  written again the same, each counting the panels taken away); `KIT_ADOPT` off is its canary.
- `sheetHold.ts`: a rewrite is held till its words are painted and its painted pictures made (`awaitedBoxes` in
  `sheetNode.ts`: a bevel, an arrow or a picture sized by its box is made only the follow after the box is laid
  out). Waiting for the words alone, Play together's tabs showed a frame of words with no buttons' bevels, no
  dropdown arrows and no campfire (`lab ui --states coopSwitch`: 2.41% of the frame apart, on main too; 0.00% now,
  each tab still shown in 2 frames). The boxes round what's held (the box whose children it holds and each out to
  the tree's root) stand at their drawn size till it lets go (`holdSizes`): sized by their contents, they took the
  new page's size at once, and opening a room in Play together drew the room's page in a box the size of Create
  room's, its foot half way up it (from play: "switching screens seems to flicker with layout shift for previous
  screen"; `lab ui --states coopOpenRoom`, 13.6% of the frame, 0.38% now). Run after `attrsHealed`, the wait for
  pictures put a repack on a frame that shows, and `guideSwitch` drew the gold edge blank a frame (2.16%), as a repack
  dropped every label painted before a font loaded (`REPACK_STALE`, `overlay/AGENTS.md`; 0.04% now).
- `sheetHold.ts` holds a page made in steps (`inSteps`) up to `HOLD_STEPPED` frames, three times any other: it takes
  more than 8 to be made and painted, and let go at 8 the guide's hero page showed empty tiles and an empty card for
  some frames (`lab ui --states guideSwitch`, Bosses to Heroes). Such a page is let go only once nothing the screen
  can show has words to paint, asked of the tree's own root (`waitsPaint`: a line asked by itself doesn't know the box
  round it is scrolled out of view, and is waited for in vain): the labels' own count is of the frame before, so a
  page that wrote its last lines in sight was shown without them (a foe's page on a phone, on main too, 1% of the
  frame). Any other rewrite says all it has at once and is painted the same frame: asked too, Play together's room
  opened a frame later.
- An svg marked `data-strips` (`svgArt.ts`) is worked a strip a frame, and what is held waits for it: the filter of a
  hero's steel name was 14 to 21 ms of the guide's frame, and unwaited for, it came a frame after its page.
- **How soon a rewrite shows is what a frame may paint** (`PAINTS_A_FRAME`, `PAINTS` in `kitCounts.ts`: 32 texts and
  240,000 pixels): a tab of Play together takes 2 to 6 frames, a page of the guide 4 to 14. `uiFlicker.ts` allows 15.
