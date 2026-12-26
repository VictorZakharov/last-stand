# [Homestead furniture · 30 fixes](https://github.com/VictorZakharov/last-stand/pull/1815)

The editor blocks physical overlaps and warns when a piece fits but cannot be used. Named layouts still have to load exactly. Recovery of ordinary saves keeps valid pieces in place.

## Furnish · Dark oak edges and paneled bookcases

The walls used to follow the hero’s gameplay camera while the editor turned independently. Furnish now uses the editor camera for both floors. The oak edge appears where an outside wall is cut away. Each back panel travels with its bookcase. Closing Furnish removes these details and restores the usual room view. Furniture clearance and save data stay the same.

**Full rotation** · The same three swipes on the previous PR head (`7111b93`) and this revision. The six-second turn runs at normal speed with a one-second hold at each end.

[Watch the full turn (MP4)](./homestead-turn.mp4?raw=true)

| View | Before (`7111b93`) | After |
| --- | --- | --- |
| **Opening view**<br>A flush strip of dark oak marks the floor edge. The three bookcases now show recessed oak panels from behind. | ![Before Opening view](./before-ground-000.png) | ![After Opening view](./after-ground-000.png) |
| **Diagonal view**<br>At 45° the two walls nearest the camera clear together. The opposite walls stay up. | ![Before Diagonal view](./before-ground-015.png) | ![After Diagonal view](./after-ground-015.png) |
| **Opposite view**<br>After half a turn the bookcases face the camera and the east wall opens up. The hearth has a stone back. | ![Before Opposite view](./before-ground-060.png) | ![After Opposite view](./after-ground-060.png) |
| **Loft from behind**<br>The back wall used to hide the bed and most of the loft. Its edge now follows the deck, leaving the stair and rail in place. | ![Before Loft from behind](./before-loft-012.png) | ![After Loft from behind](./after-loft-012.png) |

Run `npm run lab -- ui --states arrangeWalls --screen 960x600@1 --cold` to replay the turn. The test also checks wall and edge visibility on the loft, turning and storing a bookcase, Undo and cleanup on exit. At `390x844@1` it checks the portrait camera.

## 01–10 · Placement, interaction points and older saves

**Video 1** · Each comparison runs for four seconds. The two sides show the same inputs on main and this branch. These are captioned screenshot sequences with live placement frames in 02.

[Homestead comparisons 01 to 10 (MP4)](./homestead-1.mp4?raw=true)

| Reproduction and fix | Before (main, `eca6624`) | After |
| --- | --- | --- |
| **01 · Delivery cases**<br>Set a Vesper lamp beside the delivery point. The old preview accepted a spot inside the largest case. The editor now reserves its footprint even before delivery. | ![Before 01 Delivery cases](./before-01.png) | ![After 01 Delivery cases](./after-01.png) |
| **02 · Stash lid**<br>Set a lamp just behind the Stash. It cleared the closed box but clipped the lid as it opened. The reserved space follows the hinge when the Stash turns. | ![Before 02 Stash lid](./before-02.png) | ![After 02 Stash lid](./after-02.png) |
| **03 · Stash on the loft**<br>Face the Stash toward the loft railing. The approach used to be checked downstairs. The warning now follows the Stash upstairs. | ![Before 03 Stash on the loft](./before-03.png) | ![After 03 Stash on the loft](./after-03.png) |
| **04 · Still at a side wall**<br>Turn the still to face the right wall. A grid lookup past the edge wrapped to the next row and appeared reachable. Off-floor targets now warn. | ![Before 04 Still at a side wall](./before-04.png) | ![After 04 Still at a side wall](./after-04.png) |
| **05 · Ledger**<br>Put the hall bookcase across the ledger’s standing spot. The old test used a different point. The check now uses the ledger’s actual approach. | ![Before 05 Ledger](./before-05.png) | ![After 05 Ledger](./after-05.png) |
| **06 · Hourglass**<br>Block the hourglass with a lamp while leaving the front of the War Table open. The editor now checks the hourglass at its own interaction point. | ![Before 06 Hourglass](./before-06.png) | ![After 06 Hourglass](./after-06.png) |
| **07 · Chess chairs**<br>Face the set into the wall. The same warning was returned three times, once per blocked chair. The lab counts one now. Both screenshots show the single line the editor can display. | ![Before 07 Chess chairs](./before-07.png) | ![After 07 Chess chairs](./after-07.png) |
| **08 · Still after a second move**<br>Move an already obstructed still into another blocked position. The previous warning disappeared because the action and the item used different names. The editor tracks the furniture ID. | ![Before 08 Still after a second move](./before-08.png) | ![After 08 Still after a second move](./after-08.png) |
| **09 · Recovery after a bad save**<br>Load a War Table on the stairs and a legal round table in the hall. Recovery used to put both away. It now retries innocent pieces after resolving the clash. | ![Before 09 Recovery after a bad save](./before-09.png) | ![After 09 Recovery after a bad save](./after-09.png) |
| **10 · Older Wordwatch layouts**<br>Read an older layout, move the reading desk onto the automatically chosen card table spot and read it again. The cached spot now updates when the same save object changes. | ![Before 10 Older Wordwatch layouts](./before-10.png) | ![After 10 Older Wordwatch layouts](./after-10.png) |

## 11–20 · Seating, loft clearances and editing

**Video 2** · Each comparison runs for four seconds. The two sides show the same inputs on main and this branch. These are captioned screenshot sequences with live placement frames in 14.

[Homestead comparisons 11 to 20 (MP4)](./homestead-2.mp4?raw=true)

| Reproduction and fix | Before (main, `eca6624`) | After |
| --- | --- | --- |
| **11 · Piano bench**<br>Face the spinet into the wall. The instrument fits but the bench and player need more space. The preview now checks the seat and the player’s feet. | ![Before 11 Piano bench](./before-11.png) | ![After 11 Piano bench](./after-11.png) |
| **12 · Clothes press and peg rail**<br>Move the tall press against the hat in the loft. Only the cloak had clearance. The press now clears the hat and the rail too. | ![Before 12 Clothes press and peg rail](./before-12.png) | ![After 12 Clothes press and peg rail](./after-12.png) |
| **13 · Loft support**<br>Slide the lamp behind the support beside the Stash. The old box was centred on the loft edge. It now matches the post under the beam. | ![Before 13 Loft support](./before-13.png) | ![After 13 Loft support](./after-13.png) |
| **14 · Bed access**<br>Move the blanket chest against the open long edge of the bed. The other side faces the wall. The warning appears only when neither side has space. | ![Before 14 Bed access](./before-14.png) | ![After 14 Bed access](./after-14.png) |
| **15 · Armchair access**<br>Turn the Regent’s chair toward a wall. The editor now tries both step lengths used when sitting, including on the other three high-backed chairs. | ![Before 15 Armchair access](./before-15.png) | ![After 15 Armchair access](./after-15.png) |
| **16 · Swapping floors**<br>Move the blanket chest onto the round table and send the table to the chest’s old spot. Both stayed blocked because each move was checked alone. A legal pair now commits together. | ![Before 16 Swapping floors](./before-16.png) | ![After 16 Swapping floors](./after-16.png) |
| **17 · Cancel while previewing**<br>Put the desk away, hover a stored table over the room, cancel and resume. Cancel used to place the table without a click. The confirmed desk change remains and the table stays stored. | ![Before 17 Cancel while previewing](./before-17.png) | ![After 17 Cancel while previewing](./after-17.png) |
| **18 · Saving a slot**<br>Drop a table on the War Table and open Layouts. Save slot used to report success while recording the previous position. It now explains what must move before a copy can be saved. | ![Before 18 Saving a slot](./before-18.png) | ![After 18 Saving a slot](./after-18.png) |
| **19 · Partial wheel ticks**<br>Scroll 70 pixels over a desk and 40 over the War Table. The second selection borrowed the first movement and turned 45°. Each new selection now starts at zero. | ![Before 19 Partial wheel ticks](./before-19.png) | ![After 19 Partial wheel ticks](./after-19.png) |
| **20 · Escape after rotating**<br>Rotate the War Table and press Escape. The exit dialog used to interrupt the edit. Escape now releases the selection and leaves the change available to undo. | ![Before 20 Escape after rotating](./before-20.png) | ![After 20 Escape after rotating](./after-20.png) |

## 21–30 · Placement freedom, access and editing

**Video 3** · These comparisons start from the previous version of this PR (`22010e1`), which already includes fixes 01–20. Each runs for four seconds. Cases 21 and 22 include frames from the turning previews, and the others hold the before and after views side by side.

[Homestead comparisons 21 to 30 (MP4)](./homestead-3.mp4?raw=true)

| Reproduction and fix | Before (PR, `22010e1`) | After |
| --- | --- | --- |
| **21 · Round tables near walls**<br>Turn the round table 45° beside the wall. The corners of an invisible square used to stick out of the room. The editor now checks the circular top, including on the Compass and Posy tables. | ![Before 21 Round tables near walls](./before-21.png) | ![After 21 Round tables near walls](./after-21.png) |
| **22 · Wordwatch chairs**<br>Move the Wordwatch set along the wall at 45°. The old square grew wider on the diagonal even though the eight chair positions repeat every 45°. The same clearance now works at every turn. | ![Before 22 Wordwatch chairs](./before-22.png) | ![After 22 Wordwatch chairs](./after-22.png) |
| **23 · Rugs turning at the edge**<br>Rotate the bedside rug near the hall wall. Dragging could settle it inside the room, but rotating left it red. A turn now makes the same small adjustment as a drag. | ![Before 23 Rugs turning at the edge](./before-23.png) | ![After 23 Rugs turning at the edge](./after-23.png) |
| **24 · Four-seat chess approach**<br>Leave the four corner approaches open and place a lamp near the front. The old warning checked the two-seat aisle even in four-seat mode. The editor now checks which entrances the set actually uses. | ![Before 24 Four-seat chess approach](./before-24.png) | ![After 24 Four-seat chess approach](./after-24.png) |
| **25 · Firefly lantern approach**<br>Place the lantern facing the wall. The editor used to miss its out-of-bounds walk target. The lantern and bird houses now warn about the approach while still allowing the placement. | ![Before 25 Firefly lantern approach](./before-25.png) | ![After 25 Firefly lantern approach](./after-25.png) |
| **26 · Blocked stool**<br>Drop a stored stool onto the War Table. The stool stayed in preview and disabled Save for the room. It now stays editable in red and returns to storage on save if still blocked. Undo also removes the drop. | ![Before 26 Blocked stool](./before-26.png) | ![After 26 Blocked stool](./after-26.png) |
| **27 · Turning before changing floors**<br>Turn a stored table 45° downstairs and carry its preview to the loft. The preview lost the turn. It now keeps the chosen orientation until placed or cancelled. | ![Before 27 Turning before changing floors](./before-27.png) | ![After 27 Turning before changing floors](./after-27.png) |
| **28 · Interrupted drag**<br>Start a drop and cancel a second pointer while the first stays down. That cancellation used to discard the first pointer’s move. Only the pointer carrying the piece can cancel its drag. | ![Before 28 Interrupted drag](./before-28.png) | ![After 28 Interrupted drag](./after-28.png) |
| **29 · Four-piece exchange**<br>Move the blanket chest, round table, washstand and reading desk into one another’s places across both floors. Pair checks left all four red. Completing the cycle now accepts the group if the final room fits. | ![Before 29 Four-piece exchange](./before-29.png) | ![After 29 Four-piece exchange](./after-29.png) |
| **30 · Redo after Reset**<br>Store the reading desk and undo it. Resetting the already original room erased Redo and created a phantom edit. Reset now leaves history intact when nothing changes. | ![Before 30 Redo after Reset](./before-30.png) | ![After 30 Redo after Reset](./after-30.png) |

## Verification

All 30 review cases, wheel gestures and loading the starting room passed at 960×600 and 390×844. Run `npm run lab -- ui --states arrangeReview,arrangeLoad,arrangeWheel --screen 960x600@1 --cold` and repeat with `390x844@1`. The existing `furnitureStools` state exercises sitting at both desks. The production build, Pages asset checks, standards and all 1,005 lab unit tests passed locally.

### Placement performance

A drag now shares the walking paths for each floor between the placement check and the access warnings. Dropping the piece reuses the checked preview. On this PC the median preview took about half the time. The separate move and layout checks were slightly slower by 0.005 and 0.007 ms at the median.

| CPU time in ms per operation | Before (22010e1) median / p95 | After (7111b93) median / p95 |
| --- | --- | --- |
| Check a move | 0.103 / 0.148 | 0.108 / 0.154 |
| Preview including warnings | 0.606 / 0.650 | 0.302 / 0.361 |
| Read a saved layout | 0.097 / 0.143 | 0.104 / 0.123 |

`npm run lab -- homecost` ran back to back with each version of the placement rules, using the same ten rug positions in a starting room. Figures are the median and 95th percentile of 30 batch averages after five warmup batches, with 20 operations per batch. Timing varies on this shared PC. This measures CPU placement logic only and excludes rendering, input latency and FPS.
