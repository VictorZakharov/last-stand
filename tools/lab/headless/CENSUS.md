# What moves to Bulwark, what stays (census, 2026-12-20)

What each of the lab's often-run checks reads, sorted by where it would run best: in **Bulwark's own lab** (the
engine's work, judged natively on scenes the game exports as tapes), in **Node with no drawing** (the game's
behaviour: no pixels read, so no GPU and no frame server), or as **world data** (the village's geometry and layout,
checked with no frame at all). Chrome is kept for what only a browser has (the page's UI as painted, the PWA, the
browser's own stalls).

First pass: each check was classed by its name and its doc comment, not by reading its whole measure. About a dozen are
guesses, and a check that both walks and reads pixels splits into a game part (getting there) and an engine part (what
is drawn there).

## The village suite (`lab village`, 140 checks)

Seconds are `page/villageCosts.ts`'s (each check by the browser's clock, 8 sessions side by side): 1,018 s in all.

| Where | Checks | Seconds | Share |
| --- | --- | --- | --- |
| Bulwark: what is drawn | 73 | 586 | 58% |
| Node, no drawing: game behaviour | 53 | 340 | 33% |
| World data, no frame | 14 | 92 | 9% |

- **Bulwark: what is drawn.** Budgets, culling, blend order, fog and sight, the house rule's ghosts, shadows, lamps,
  bloom, the levels, what compiles. The largest: `hallEntrySteady` 68, `blendedOrderSteady` 55,
  `sweepWithinBudgets` 36, `ghostShowsBehind` 30, `roomColumnsStay` 29, `heroShadowByLamp` 23, `wallsStayWhole` 23,
  `lampsLitAsTheyCast` 21, `fogPastCottages` 20, `fogOneGrey` 20. By their names they ask a handful of things of a
  frame: its counts against a budget, a part steady from frame to frame, the light of a place within limits, how much
  of a thing shows (by its id), what blends over what, pipelines made. A judge of each in Bulwark's lab could cover
  most of the 73. That is to confirm, check by check, as each is ported.
- **Node, no drawing.** Walks, collisions, doors, using objects, the camera's rig, input, the inventory, the
  training, heroes built and standing on their feet. The largest: `cameraOutsideHim` 45, `cameraBeforeWalls` 34,
  `objectsWalkedShort` 34, `heroesStandOnBothFeet` 26, `hallWallsHold` 17, `heroLeftStands` 15.
- **World data.** Rays and shapes of the village as built: `hallFacesSteady` 50 (rays meeting two faces in one
  plane), `eavesClosed` 17, `housesBesideFence`, `signpostsReadable`, the roads, the walling, the campfire's stones.

## `lab check` (234 jobs)

Seconds are `out/check/durations.json`'s, of 2026-12-03: 10,233 s in all.

| Command | Jobs | Seconds | Where |
| --- | --- | --- | --- |
| `eyes` | 89 | 3,018 | Node: what he sees through his eyes, read from his body's and the camera's geometry (`page/eyes.ts` reads no pixels) |
| `gait` | 84 | 2,876 | Node: the walk, read from his bones |
| `cast` | 27 | 1,737 | split: the skill's behaviour in Node, its light in Bulwark (`page/cast.ts` reads the frame's cells) |
| `stops` | 3 | 1,020 | Node |
| `swing` | 11 | 574 | Node |
| `feet` | 1 | 331 | Node |
| `rush`, `range`, `form`, `carry`, `hits` | 12 | 499 | Node |
| `log` | 3 | 178 | not yet read |

So `check` is the game's motion, nearly all of it: 8,300 s or more needs no pixels and no GPU, and a game's
behaviour is the game's to test. What moves to Bulwark from it is the casts' light.

## What this says about "90% to Bulwark"

- **By time, about two thirds of the village suite is the engine's or no frame at all, and a third is the game's.**
  For `lab check` it's the other way round: nearly all of it is the game's motion. The engine's share of the two
  together is 5 to 20% of their 11,251 s (586 s of the village's, and up to all of `cast`'s 1,737).
- **The bigger saving is no browser and no drawing for the game's checks.** Read from bones, rays and state, they run
  in Node on the null device or with no engine at all, where a Chrome page holds 3 to 5 GB.
- **The engine's checks need the game only to get there.** The game exports the scene at each stand as a tape, once
  for each change to the game; Bulwark replays and judges it natively, in seconds, for each change to the engine.
  Bulwark's `replay` already draws a tape.

## Code that could be Bulwark's features (first pass)

A first pass by directory; the systems themselves, read from the code area by area, are `docs/research/engine-systems.md`.

The repository holds 676k lines of TypeScript, JavaScript and SCSS: the game 350k, its tools 317k (the lab's page
measures alone 237k). Generic systems in the game, by lines:

| Lines | What | Where |
| --- | --- | --- |
| 14,600 | Bulwark's own TypeScript API: scene, maths, geometry, materials | `src/engine/api` |
| 9,300 | the UI kit and the world's overlays | `src/ui/kit`, `src/ui/overlay` |
| 6,300 | particles, pooled lights, transient effects | `src/fx` |
| 5,900 | heads, faces, hands and hair as sculpted shapes | `src/entities/models` |
| 3,600 | IK and the rig | `ik.ts`, `rig.ts` |
| 3,600 | bodies merged as one, crowds | `*AsOne*.ts`, `crowd.ts`, `swarmBank.ts` |
| 3,600 | the frame profiler | `src/perf` |
| 3,300 | walking paths, doorways' culling, see-through, sight | `src/world`, `src/core` |
| 2,300 | grass, trees, ground | `meadow*.ts`, `ezTrees.ts`, `foliage.ts`, `ground.ts` |
| 2,000 | procedural textures and materials | `src/core/pbr*.ts`, `textures.ts`, `materials.ts` |

About 54k lines in all, some 15% of the game. The rest is the game's content: its models (55k), its world (68k), its
UI's screens (71k). The lab's page measures are the largest pile; a few shared judges in Bulwark would replace many
of them.
