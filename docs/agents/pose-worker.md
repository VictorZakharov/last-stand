# The pose worker: co-op partners posed off the page

A co-op partner's copy is posed in a worker (`src/entities/poseApart.ts`, `src/entities/models/pose.worker.ts`), behind
the tunable `poseApart`, on by default (`?poseApart=0`, `--tune poseApart.on=0` turn it off, to compare). Posing was 92% of a
copy's update (his skirts' drape, his arms, his bow), and a room of 64 heroes posed 63 copies on every game's main
thread. Read this before changing how a hero is posed, built or dressed: what the worker can't see, a pose can't read.

## How it works

- **A mirror per partner.** Each partner's model is built again in a worker, exactly as the page built it (his class's
  builder, his head's preset, the level's detail, the gear his model wears): the builders are seeded and load nothing of
  the page (`npm run check:worker-imports` holds `pose.worker.ts` to that, and allows it the engine's module alone, of
  which it loads its own copy for the cloth's drape and the legs). Up to 4 workers (the cores less two, halved;
  `poseApart.workers` sets it), the partners dealt round them by their id.
- **Plain numbers in** (`ApartState`, `models/poseApartKit.ts`): the frame's `AnimState` less its hooks, where he
  stands, his root's place, turn and size, his drape's far flag, and the look-at's target as `Player.foeLookedAt` finds
  it. The floor's relief, the cloth's rounds and reduced motion go when they change (`ApartAsk`).
- **The pose back** (`models/poseMirror.ts`): every node's place, turn, size and shown (11 numbers a node, in
  traverse order) and every buffer written since the last (cloth, bow string: by its `version`), transferred. The page
  lays the last pose back on his model (`layPose`: only the numbers that differ written, the buffers whole) and makes
  his world matrices (`updateMatrixWorld`, as `animate` ends by doing: laid alone he was drawn in his bind pose by the
  merged body, `heroAsOne.ts`). His legs' pace and set-off come back with it.
- **One pose out at a time** (`PoseApart.busy`). The first draw after receipt applies the pose even when
  `posePace.ts` skips the next solve. Keep the current display facing when laying the packed root.
  Changing gear, placement or pose ownership drops pending results through that request number.
- **Starts, stops and changes of action** (`poseDelivery.ts`) can spend the next solve early. A held state
  waits for its turn. The worker gets all elapsed time once. Even alternating transitions can get only
  one request ahead of the schedule. The moving mirror projects velocity, stride and the feet's reference
  point by the measured request-to-draw delay in game time (33.3 ms or 12 cm at
  most). The actual position, combat clock, actions and local hero stay on their own timeline. Measure with
  `lab coop --relay --scenarios walk,response,reactions --ping 80 --jitter 10 --class mage --boot low@518400`.
- **Posed on the page instead** when the worker can't: till his mirror's first pose comes back (its build, a second or
  so: `ready`, `warm`; he stood in his bind pose meanwhile), and for a frame that isn't plain: an emote's or the map's
  hook (`AnimState.over`; not a chess chair's, whose hands go over as numbers, `over.chair`: `chairSent` in `entities/chair.ts`), a sit by a motion (`AnimState.puts`: its hooks sent over threw in every co-op room; not his arms' ease with no motion, sent as how long it has lasted, `puts.eases`, where the pose he eases out of is the worker's own, `PoseApart.shows`), a cutscene, floating, landing, the eyes, and an action of a model that reads the props' tops
  (`Model.readsTops`: the warrior's blow lands on a prop's or the wall's top, `world/tops.ts`, which the worker hasn't
  got) within its reach of one (`topsNear` in `world/collision.ts`). Gated on any prop within 3.5 m alone, he was posed
  on the page almost everywhere in the village. A frame posed on the page leaves the mirror's cloth and legs behind
  the page's, and the other way back: a motion that changes hands halfway sets off on old feet, so send what its hook
  does as numbers instead, where it will be a frame on if it moves (his pose is shown a frame late). The last pose back is dropped on such a frame (`PoseApart.passed`): kept, it showed for a
  frame seconds later, as the worker took him back. And each side's legs last had him where they
  last posed him, seconds ago and facing another way: the first frame of the page's turned his hips by the whole of it
  (`turnPelvis` runs before the legs start afresh), 51 degrees round, a wrist 38 cm off for one frame, on `main` too.
  Each side takes his legs up from the pose he's in now (`LegIK.resume`: `passed`, `ApartState.resumes`), so his feet
  stay where they were as well. No check saw either till `coop --scenarios chess-chair` read how far a hand or foot
  leaves its path for a single frame.
  Even taken up so, his body hopped 3 cm up as he put his staff by and as he took it back, the 0.4 s of each ease posed
  on the page: the new side's hips start undropped and settle over some frames. So the ease isn't handed over at all
  (`easing` in `models/poseFromState.ts`); the check reads his head's height too (`hopOf`).
- **What glows is the page's** (`Model.glows`, the mage's hands): a pose sends no colour back, so his glow stood as the
  page last left it, lit all the while he had hold of a chess chair, and never breathed. The page lights it on every
  frame of the worker's from the same `AnimState`; a new glow made in `animate` goes there too.
- **What he wears** is kept on his model's root as it's put on (`keepWorn`, `wornBy`): many modules put gear on him
  (the village leaves him unarmed outside the yard, the study, the Homestead). Built with `Player.gear`, the mirror held
  the ranger's bow where the page's model had none, and every partner's nodes were posed for gear he didn't wear.

## Offstage heroes

The hall uses the same builders in a dedicated Bulwark `RigBuild` worker. Partners can miss a pose when busy.
A new display has to settle through every input, including the two placements that reset its rig.
`heroBuild.ts` sends the preloaded head and matching hand shapes without detaching them. A worker builds once,
hands back independent cuts and keeps the rig to settle. This lets detail preparation and uploads proceed during
settling. Starting the settle after uploads left a warrior waiting long enough to fall back during a cold spin.

- `heroCuts.ts` records geometry before binding. Use stable names unique in the build. `Sculpt.fitted` needs
  an entire rigid joint and the same ordered material slots on both sides. The worker also returns fitted fists
  and wrist rays with their existing shape keys. The playable copy can reuse cuts at the same head and detail.
  Each copy binds its own arrays, materials, joints and gameplay closures. Never leave a recipe active across a yield.
- `captureRest` runs the ordinary detached Player updates. Only model animation runs remotely. The page keeps
  ownership of gear, glows and clocks. Check the dressed node layout, transfer the last pose with every changed
  stream, update world matrices and resume the legs before merging. Failed requests take the local stepped path.
  Never run a live player, a returning display or an active showcase through this path.
- `lab behind --isolate` reports actual builds, reuse, poses and misses. After the measured callbacks it runs each
  class through eleven steps locally and remotely with the same profile and clock, comparing every node and
  writable stream. The canary moves the returned root 1 cm. `lab perf --village --view third --spin --threads
  --frames --detail-worker --cold` checks the live route. Read the Chrome thread timings separately from elapsed time.

## Exact, and how it's held

`npm run lab -- posecheck` (`tools/lab/page/poseCheck.ts`): with `poseApart.check` the local hero is posed twice each
plain frame, by a twin of his model built fresh on the page (`PosedCopy`, `models/poseFromState.ts`, the one way both
sides pose) and by his mirror in a worker, from the same `ApartState`, and every pose back is compared to the bit, over
`range`'s scenarios, every skill and a sit. Its canary moves one number of the pose sent back for a frame by 0.01.
Mage 24,054 poses, ranger 8,204, warrior 4,232: the same to the bit. `poseApart.check=2` holds the partners too, in
`lab perf --partners`. It found two builds of one hero that weren't alike: the warrior's fist core and webs were made
at his fist's first shutting, which the first build with cold caches did as it laid his wrap and later builds didn't
(`fistCoreMade` in `hands.ts`); and a mage's forearm runes drew on a page canvas (`newCanvas` now). The twin can't see
what the page's own model wears or how it's laid: the film can (`lab perf --partners 3 --partners-film 180`, on and
off), and the page's model's nodes are held to the mirror's by name on his first pose back (`misnamed`, said by perf).

## What a mirror's build costs

A worker builds its partners' mirrors one after another before it poses them, so the last partner's mirror sets the
wait for all of them. A mirror is posed, never drawn, so the worker leaves its maps unmade (`mapsAsRecipes()`, as the
rooms' and the furniture's workers do): painted, a hero's face was 4.9 s of a mirror's 6.4 s build on this PC, each
worker painting every face it built (`lab perf --village --partners 7 --detail-worker --profile`, the workers'
profiles). With 63 partners on the lent 4080 each worker builds 16 or 17 in 4.1 to 4.7 s, the first 1.1 to 1.6 s and
the rest 75 to 90 ms each; the mirrors are done at 11.2 s, from 15.3. Of what's left of a first build, the hands'
sculpts are the most (2.4 s of a 3.6 s build on this PC): the worker sculpts them afresh, never having the page's.
`lab posecheck` holds every pose the worker sends to the page's to the bit, each hero (26,628, 24,054 and 22,431
poses).

Every worker is started with the first (`slotOf`), and a partner's mirror is asked for as his copy is first stepped
(`apartNow` in `Player.animateBody`), not as he's first posed: posed one frame in four off the screen, the last of 63
was asked for 6.9 s in. A worker's first drawing on a canvas waits on the browser, 8 s with 63 partners loading on
the 4080, whatever it draws (the mage's engraved steel took it, then his runes once the steel had stand-ins): each
draws a line as it starts (`warmDrawing`), in the quiet before the mirrors are asked for. A worker with its maps
unmade takes the engraved steel and the embroidery as texels with no canvas (`mapsUnmade`, `standIns` in
`core/engraving.ts`). `perf --detail-worker` says when each worker's mirrors were asked for and built: with 63 the
last cold worker was done at 10.1 s, its first mirror 7.2 s; now 4.5 s and 1.3 s, every mirror in at 6.8 s.

## What it saves

`lab perf --village --partners N --view third`, the partners' copies' update a frame (ms), off and on:

| | 7, this PC | 63, the lent 4080 | 7, the 4080 with the CPU 4 times slower |
| --- | --- | --- | --- |
| standing | 5.9 / 3.0 | 23.7 / 14.1 | 23.6 / 13.3 |
| walking | 4.1 / 0.8 | 14.9 / 4.3 | 14.8 / 4.2 |
| into the hall | 3.8 / 0.7 | 12.1 / 1.8 | 14.1 / 3.8 |
| in the hall | 3.8 / 0.6 | 11.6 / 1.5 | 13.7 / 3.3 |

Standing is the phase the mirrors are built in. A worker takes 0.5 to 1.3 ms a pose on its own clock. What's left on
the page is laying the pose and the copy's own update (his place, his reports, his drawn body); `perf` says how many
poses were laid and how many frames the worker's replies came late.

## The lab

- `perf --partners` waits for the worker's replies after each frame is timed (`poseApartCaughtUp`), outside its time,
  as a player's screen waits for its refresh: without it the lab stepped the next frame at once and the copies were
  posed in 29% of the frames. A frame whose replies took over a hundred waits is counted late.
- `perf --village` took no `--tune` until this work (`setUpVillage` never passed it on): every `perf --village --tune`
  before measured the game untuned, `posePace`'s among them.
- The worker's tunables are its own: `--tune` reaches the page's alone.
