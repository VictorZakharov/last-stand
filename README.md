# [Homestead furniture · 20 fixes](https://github.com/VictorZakharov/last-stand/pull/1815)

The editor blocks physical overlaps and warns when a piece fits but cannot be used. Named layouts still have to load exactly. Recovery of ordinary saves keeps valid pieces in place.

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

## Verification

Run `npm run lab -- ui --states arrangeReview,arrangeLoad,arrangeWheel --screen 960x600@1 --cold` to reproduce the checks. The review state selects cards, previews placements, loads old saves and drives editor controls. The lab also checks the untouched room and wheel gestures. The existing `furnitureStools` state exercises sitting at both desks.

Production build and Pages asset checks passed locally.
