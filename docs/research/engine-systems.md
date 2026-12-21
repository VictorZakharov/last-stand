# What the game writes because Bulwark doesn't have it (research, 2026-12-20)

The game is about 338k lines of TypeScript (the engine's build aside), 63k of them comments alone; the lab's page
measures are 237k more. Four reads of the code, one an area, asked what makes each area large that an engine would
normally provide as a system, and how much of it a system in Bulwark would leave to the game. The lines are `wc -l`
or estimates by sampling (marked ~); the cuts are estimates, and an area's buckets overlap a little. Checked by hand:
the 59 `*Sheet.ts` files (9,297 lines) port the screens' SCSS rule for rule; `block()` is defined five times in
`src/world`; eight foes keep each pose twice, as script and as `animate` (`brute.ts:27` and `:249`); the pose script
itself is 1,192 lines.

## The systems, by the lines they'd cut

| System in Bulwark | What it replaces in the game | Lines now | Left to the game |
| --- | --- | --- | --- |
| **The scene and its assets the engine's own** | the TypeScript scene graph, maths and geometry (`engine/api`, 11.5k); the bridge that hands the game's scene over (`draws`, `materials`, `stage`, `bridge`, `globals`, `ahead`, `seeKinds`..., ~6k); the warm-ups and pipelines compiled aside (~3.6k, 127 warm hooks in 42 files); rooms built in workers and carried across (`roomPack`, 2.35k) | ~24k | ~3k: handles and the looks' WGSL |
| **An animation graph**: clips as keyed tracks, states, blends by speed, layers and masks, crossfades, events, IK targets on props' sockets, a first-person layer | animation as pose code written a frame at a time (the heroes' behaviour, sit, carry, read, emote, the NPCs', the foes' `animate`, ~17.4k), the pose script that exists so crowds can run poses (1.2k) and the poses kept twice (~0.8k) | ~19k | ~4k: the keys as data, which clip plays when |
| **Locomotion and IK**: foot locking, stride warping, two-bone IK and look-at with joint limits as data, ragdoll | `ik.ts` (2.9k), `armIK`, `rig`, `anatomy`, `ragdoll`, `corpse`, the NPCs' own reach code (`keeper`'s elbow search, `odoLife`'s grips, the tavern keeper's put-down) | ~9k | ~1.5k: ranges and gait tuning |
| **A UI that reads one markup and style** | each screen written three times (HTML, SCSS, and its `*Sheet.ts` port, 9.3k); the kit rebuilding a browser (easing, line heights, ghost elements taking the pointer, 42 `onFrame` copies of hidden elements: ~8k); state copied into the page by hand (~4.5k: 671 queries, 717 class changes) | ~22k | ~7k: one markup and style a screen, its logic |
| **Batching and detail done by the engine**: skinned meshes merged by material, detail levels made (a shadow's too), crowds animated on the GPU from baked clips, picking on skinned meshes | four "as one" paths (`heroAsOne`, `bodyAsOne`, `stillAsOne`, `swarmBank`), `farDetail`, `shadowDetail`, `simplifyIndex`, clusters, `hulls`; the world's merges, casters and culls by hand (86 `keepApart`, 74 `noMerge`, 104 `castShadow = false`) | ~9.5k | ~1k: which parts stay apart |
| **A building kit and parts as data**: walls with openings from a footprint, roofs from pitch and overhang, door and window pieces, trims; a prop a list of parts the engine builds | buildings each built by hand (`buildCottage` pastes one window four times; `block` five times, ten `*Kit.ts`), props a primitive at a time with literal offsets (1,519 primitive calls, 4,566 lines of four or more numbers) | ~34k | ~15k: footprints, styles, each prop's recipe as data. Still procedural: the rule against downloaded models stands, so props become recipes the engine builds, not imported meshes |
| **Colliders, navigation and smart objects**: colliders from the parts, a navmesh a floor with path and ray queries, stands, seats and grips declared on a prop | 108 `obstacles.push` in 29 files, 49 walls added by hand, 60 seats; four path-finders (`navigation`, `walkPath`, `tavernNav` with its own heap, furniture's grid); NPCs' steering, getting unstuck, turning on the spot (`tavernKeeper` 3.4k, `scholarRounds` 1.8k) | ~11k | ~3.5k: rules, NPCs' tasks, timing and talk |
| **A native lab**: an id a pixel with per-object counts (shown, occluded, its box, its light), judges of light, steadiness and budgets, scene queries (rays, what stands between), the kit's boxes listed, a declarative check (cases, stand, judge, limit, canary as a `--tune`) | each measure's own scaffolding (~55k: case tables, settling, lines and problems, canaries set and put back by hand), pixels found by hiding and showing (40 files), `onScreen` written 20 times, `trianglesOf` 17, three ray systems, boxes read off the page | ~90k of the lab's 237k | ~25k: case tables and the game's own judges |
| **Cloth**: one component, its colliders from the skeleton; garments as layers offset from the body | three cloth solvers (`BellCloth`, `HoodCloth`, `legCloth`), skirts, each hero's colliders, garments typed in as cross-sections | ~6k | ~1.5k |
| **A sculpt service**: shape fields, smooth unions, meshing in workers, skin weights from parts; a hand with a grip solver | `handShape`, `hands`, `head`, `fistBones`, `sdf`, `surfaceNets`, `wrist` | ~7k | ~3k: the faces' measures (`face.ts`), the hands' proportions |
| **Effects as data**: curves over a life, pools, blend presets | 25 effects hand-written in `fx/effects.ts`, each with its mesh, material, life and `dispose`; the flames', portals' and sky's builders | ~9k | ~3k |
| **Smaller**: a minimap as a top camera into a texture (4.2k), a profiler and traces (3.5k), cutscenes as timelines (3.3k), sound as patches (4k), input as actions (2.5k), an adaptive quality ladder (1.5k), visemes (0.7k) | | ~20k | ~9k |

## What it adds up to

- **The systems where the engine takes the work whole reach 8 to 10 times**: the scene (24k to 3k), batching and
  detail (9.5k to 1k), locomotion and IK (9k to 1.5k). That is the bar for each system's design.
- **The rest of the table's "left to the game" is a guess, not a measure**: it keeps the game's content (models'
  shapes, rooms, props, keys, screens) at the lines it takes as code today. Written against a system built for it,
  content is shorter too: `buildCottage` pastes one window four times, where a kit takes a footprint and a style in
  a few lines. So the totals above (the game 2 to 2.5 times smaller, the lab 2) are a floor, not a ceiling.
- **Measure it before sizing it**: write one piece of each kind against the system's sketched API (one cottage, one
  prop, one hero's walk and swing, one screen, one village check) and count the lines against today's. That says what
  10 times takes, system by system, before any is built.
- **Comments**: 63k lines in the game and 39k in the lab are comments, much of them the history of play reports and
  earlier readings, which git and the PRs already hold. Cutting that is a rule, not an engine.

## Where to start

The order by what each cut, how much else waits on it, and what it costs to build:

1. **The scene the engine's own.** Everything else builds on it: a building kit, an animation graph, batching and
   the warm-ups all want the engine to own what it draws. It also takes away the tapes' replay drift the headless lab
   meets (`tools/lab/headless/AGENTS.md`).
2. **The animation graph with locomotion and IK** (~28k): the largest cut in the models, and every new hero, foe and
   NPC is mostly animation.
3. **The lab's id buffer and judges** (`tools/lab/headless/CENSUS.md`: 58% of the village suite is the engine's
   drawing): small in the engine, large in the lab.
4. **The UI from one markup and style** (~22k): every screen is written three times today.
5. **The building kit, parts as data, colliders and navigation** (~45k with the props): the most lines, and the most
   content to move into data.
