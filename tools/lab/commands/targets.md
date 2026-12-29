# `lab targets`

Each ranger skill is held at a foe 12 m off. The foes it outlines in red as its targets (`combat/skills/targetOutline.ts`) are checked against those it should strike. `--canary` turns the outlines off.

Lancewood Shot also fires at three dummies. The second stands 55 cm off the line behind the first, close enough
for the piercing shot to hit even when the arrow misses the post. A third stands clear. The red outlines at
full draw must match their damage meters after release. The held shot is pictured in `out/targets`.

## `--crowd n`: the cost with a crowd

The owner asked: "will performance be okay? say if we have 1000 enemies in a scene?". `--crowd n` stands n husks on a grid round the aim, 12 m ahead (`page/targetsCrowd.ts`). Each skill is held at them for 60 frames and compared with 60 idle frames read just before. Each frame records:

- how many foes the bow's previews test against their paths, with a budget of 4,000 a frame. This count is judged.
- how many of those tested foes are drawn whole. A whole foe is met by its meshes, five rays at a time (`thickHit` in `combat/strikes.ts`), which is the costly test.
- how many foes are drawn whole, and how many are outlined.
- the frame's time and the hero's `update` and `showAim`, by the browser's clock.

The counts are judged, never the times. On the shared PC, idle frames read anywhere from 13 to 36 ms from one run to the next. Time it on the lent 4080 instead, with `--exclusive`. `--canary` makes the previews test every foe in the arena, as they did before the foes' grid.

These figures are from the lent 4080, `--exclusive`, at 1000 husks, with the CPU held to 86% of its rated speed, main
and this branch in one run (`--ab`):

| Held | Frame ms, main | Frame ms, now | Outlined, main | Outlined, now | Foes tested a frame, now |
| --- | --- | --- | --- | --- | --- |
| Nockshot | 5.0 | 5.1 | 1 | 1 | 145 |
| Briarflight | 5.0 | 4.9 | 1 | 1 | 1,809 |
| Lancewood Shot | 7.3 | 5.3 | 30 | 45 | 2,462 |
| Hailfletch | 4.6 | 4.6 | 1 | 1 | 0 |
| Snarebloom Arrow | 8.3 | 5.2 | 48 | 756 | 779 |
| Strawman | 9.5 | 5.1 | 42 | 789 | 0 |

Idle frames are 3.5 to 6 ms on both sides. Main counts no foes tested (it has no count to read), so that column is
this branch's alone; testing every foe it tested 1,350 for Nockshot, 5,000 for Briarflight and 5,538 for Lancewood
Shot. Holding a skill now costs 0.4 to 1.7 ms over idle, where on main it cost up to 3.5.

**Outlined foes borrow no rig** (#1500): a foe its kind's crowd draws is outlined by its instance there, in the
engine's own outline style (`src/ui/overlay/AGENTS.md`), so the outline takes every target, 789 for Strawman, and draws
16 foes whole as idle does. Main outlined each target by borrowing it a rig each frame, 48 at most (the live rigs):
Strawman drew 48 whole held, against 16 idle, and outlined 42 of the foes it calls. A count of foes newly drawn
whole missed it, because a rig handed back and borrowed again within one frame looks unchanged at the frame's start.

Keeping those rigs across frames was tried before, and the change was dropped. Each kept foe was drawn whole and met
by its meshes in every preview, and held frames took twice as long: Lancewood Shot went from 9.8 to 21.4 ms,
Briarflight from 8.1 to 18.2.
