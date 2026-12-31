# `tools/lab/headless`

The lab without a browser: the game's code under test run in Node, its frames drawn natively by Bulwark. A lab page
held 3 to 5 GB a Chrome and nearly froze the shared PC, and Chrome starts in 1 s one time and 15 the next. Here a
check either loads only the game's modules it tests (no `main.ts`, no UI, audio or warm-ups: `lab tunnelabove`,
`trialtunnel`'s from above) or boots the whole game on `play.html`'s markup, so a measure written for the page runs
as it is (`lab nodevillage`, `village --only`'s checks). Either way the engine's CPU side runs on Dawn's null device,
and each frame's tape is drawn by Bulwark's frame server, offscreen on the real GPU.

The rules across the game are the [root AGENTS.md](../../../AGENTS.md), the lab's own [`tools/lab/AGENTS.md`](../AGENTS.md).

## The parts

| Module | What it does |
| --- | --- |
| `host.mjs` | `gameHost(screen)`: Vite in middleware mode and its server-side module runner, so `load('/src/...')` imports the game's TypeScript as the page's dev server serves it, one copy of each module |
| `page.mjs` | `standInPage`: what the game's modules read of a page as they load (`document`, `window`, storage, painting canvases by `@napi-rs/canvas`, observers, `fetch` of `file:` URLs) |
| `unseen.mjs` | `UNSEEN`: elements nothing shows, every property a quiet stand-in |
| `engine.mjs` | `startEngine(load)`: npm `webgpu`'s Dawn on its null backend as `navigator.gpu`, the canvas's context a null one, the game's `initRenderer` and Bulwark's wasm booted, its pipelines made at once; what the null device holds, by label (`buffersHeldLines`) |
| `smallBuffers.mjs` | `largeBuffersSmall`: the null device's buffers past 64 KB made small, what writes or binds past that passed by: Dawn caps its buffers at 512 MB |
| `memorySeries.mjs` | `MemorySeries`: what a run holds read after each collection, and how each part grew (`nodevillage --memory`) |
| `fileFetch.mjs` | `fetch` for a worker in Node: the repo's own files by the address Vite gives them, for the people's module and their data |
| `stage.mjs` | `stageRoom(load, id)`: a house's room built, readied and shown as `world/arena.ts` does, by the arena's own rig (`world/arenaRig.ts`), with stand-ins for what its updaters read (`G.arena`, `G.player`); `step()` is a frame of the room and the camera. `seatFolk(host, room)` seats who lives there in the body, clothes and hands the player sees, grown in a worker as the page grows them |
| `roomFaults.mjs` | `lab roomfaults`'s run: a house's room built and read from its triangles for flicker, pieces through each other and covered windows, and its three canaries |
| `roomTriangles.mjs` | `trianglesOf(root)`: every shown triangle of a room in the world's metres, with its mesh, its look and the names it's under |
| `roomWeight.mjs` | `lab roomfaults --weigh n`: the room's triangles by part and by look, the heaviest first |
| `roomClear.mjs`, `roomPieces.mjs` | what of a room's named pieces goes through anything else, and how much of each window's glass is covered; the pieces of each room and what each may be let into |
| `roomSolids.mjs` | `lab roomsolids`'s run: a room stood as the arena stands it and read by `page/solids.ts`, as `lab solids` reads it in the browser (the same 17 patches of the library's tower, to the centimetre). A page module that imports the game's needs `/src/ui/overlay/glyphs.ts` loaded first and the engine started |
| `keeperDay.mjs` | `lab keeperday`'s run: the tavern's keeper through the parts of his day named, read every frame by `page/tavern.ts`'s own `Watch` and the modules `lab tavern` runs (`page/keeperHops.ts`, `keeperTurnBack.ts`, `keeperSweepOff.ts`...) |
| `scholarDay.mjs`, `legTrail.mjs`, `handRests.mjs` | `lab scholarday`'s run: Brother Hollis's rounds, each followed by `lab scholar`'s own measure (`page/scholarRounds.ts`), his joints, hips and feet read beat by beat, and what his palms bear on as he sits and rises (`commands/scholarday.md`) |
| `hero.mjs` | `buildHero(load, classId)`: the hero as the lab's boot rolls him (his profile from the seeded `Math.random`, his gear the same as Chrome's), a `Player` put in `G.player` and `G.players` |
| `drawBody.mjs` | `BodyDrawing`: a hero drawn from a side with no engine, every triangle where his bones have it, shaded flat, his left leg blue and his right one red: `strides --film`'s pictures, some 40 ms each |
| `stridesShare.mjs` | `lab strides`' share of the work: one hero through the runs named, each frame read by `page/stride.ts`'s own code, a process a hero (`commands/stride.md`) |
| `frameServer.mjs` | `FrameServer`: Bulwark's `serve`, a process of its own: a tape on its stdin, the frame's pixels on its stdout |
| `trialTunnelAbove.mjs` | `lab tunnelabove`'s run: the stands, turns and rules are `page/trialTunnelRules.ts`, shared with the Chrome run |
| `gamePage.mjs` | `bootGamePage`: the whole game booted as the lab boots its page (its cookies, its clock and seeded random, `main.ts`, the loading screen waited out, `page/lab.ts` installed), its frames drawn by `SyncFrames` |
| `markup.mjs` | `standInMarkup`: `play.html` as Vite serves it, parsed by `linkedom`; layout read as none, input events, canvases in the markup painting on a back of their own, the engine's canvas the last frame drawn (`ENGINE_FRAMES`) |
| `syncFrames.mjs`, `frameWorker.mjs` | `SyncFrames`: the frame server on a thread of its own, each tape drawn unseen and the last frame read back synchronously (`Atomics.wait` on shared memory), as the page reads its canvas in the task that drew it |
| `webWorkers.mjs`, `workerScope.mjs` | `webWorkerClass`: the page's `Worker` as a thread, each with a Vite module runner of its own asking the host's for modules over a port |
| `aiFights.ts`, `aiFightsBuild.mjs`, `aiFightsShared.mjs`, `aiFightsWorker.mjs` | `lab aifights` (`commands/aifights.md`): the AI heroes' rounds on the Patch server's fight, built whole into a folder of the run's own and dealt out among worker threads, each job on a fresh load of it |
| `sitMotions.mjs`, `sitMotionsShare.mjs` | `lab sitmotions`: every way of holding weapons sat with on every kind of seat and taken up again by the game's own code, dealt over a few processes |
| `chairPlan.mjs` | `lab sitmotions --plan`: a sit on a chess chair drawn from above and from its side, a picture in `out/sitmotions/` |
| `seatStage.mjs` | `stageSeat(load, kind)`: a seat of each kind alone on a flat floor, shaped as the game's (move one there and move it here) |
| `unpainted.mjs` | `paintNothing(load)`: canvases that paint nothing, for a run that reads no picture (the canvas package fails now and then in Node) |
| `CENSUS.md` | what of the lab moves to Bulwark, to Node with no drawing, or stays: each often-run check by where it reads |
| `againstChrome.mjs` | `--chrome`'s side: the same command run in Chrome by the lab's command line, both runs weighed, their readings compared line by line |

## How a frame is drawn

- **The bridge writes a tape a frame** (`Bridge.streamTapes` in `src/engine/bridge.ts`): the engine wrapped in
  `recording` for the run, each frame's tape what was handed over since the one before (the first everything), handed
  on as the frame is drawn. Start it before anything is built: what the bridge handed over before a stream began and
  keeps on a node (a hidden part's records) is drawn by ids no tape held once the part shows.
- **Tapes go to the server in order** (`Frames.taken`): a blob's bytes come on their own time, and a large tape read
  after the small one behind it reached the server second (172 records named by ids it hadn't been handed, the
  room's canary). The server counts such records (`unknown`) and says the first one's ids on its stderr.
- **The server** is `src/bin/serve.rs` in Bulwark (`Replayer` in its `tape.rs` keeps what earlier tapes handed over),
  built in its own worktree and target. Bulwark main includes unseen frames and last-frame reads since
  `155bdb9`. Use the revision the game vendors (`src/engine/pkg/BUILT_FROM`) so scene and server agree.
  Run `cargo build --profile harness --bin serve` with `CARGO_TARGET_DIR` set to the server's target.
  `BULWARK` and `BULWARK_TARGET` select this worktree and target for the lab. It draws into an Rgba8Unorm target and answers `BWKP`, a status, the size, the records,
  the unknown, the CPU's and the GPU's ms, then the RGBA rows from the top (`canvasOfBytes` in
  `page/canvasLight.ts` reads them as the page's canvas is read).
- **Dawn's null device has WebGPU's default limits** (16 sampled textures a stage; `allow_unsafe_apis` doesn't raise
  them), a phone's least, so a validation error it prints is the engine's to fix, never noise. The lit shader asked
  18 till Bulwark c55db7f, every lit pipeline invalid here and on any device of 16 (Chrome's for an adapter under
  48, Firefox resisting fingerprinting): `lab programs --limits` holds the count in a browser. Nothing reads the
  null device's pictures; the engine's CPU side writes the records.
- **A frame's `visible` shows a frame late**, as on the page: a reading draws one frame and reads the next.
- **A stream's tapes carry what the page's engine is told, not only what it's handed** (Bulwark's 5dc598e): each
  `set_*` call by its name (`SETTING` in `src/engine/tape.ts`: the level's samples, the air, the grade's look,
  made on the server's engine as `web.rs` makes it; one it doesn't know it names once on its stderr), each lamp's
  face of its shadow with the records and globals it's baked from (`Tape.lampFace`, from `engine/lampShadows.ts`)
  and the faces of what moves. Without the settings the server drew every frame at the engine's defaults, not
  High's, and the chamber read 7.49% where Chrome read 6.83%.
- **A stream's tapes hand a thing over once** (`STREAMED_OPS` in `src/engine/tape.ts`, Bulwark's 4b8aee7): what
  changes after is a mesh's vertices written in place, a set of instances written again under its id, or a thing let
  go, never handed over again. A capture's tape is one frame whole and keeps its old ops (`core.tapeFrozen`: a
  stream writes in place as the page does). Handed over again each frame, the replay kept every set ever written and
  the host grew past 20 GB in a minute; now it holds about 1.6 GB.

## The whole game in Node (`lab nodevillage`)

- **Paints sent by a worker** use `paintedMessage` and `receivedData` in `webWorkers.mjs`. Node clones
  native ImageData as a plain object holding only its bytes. Preserve each named paint's dimensions
  and reconstruct it on receipt so canvas putImageData accepts it.
- **The page waits on its reads; a promise can't serve them**: a measure reads the engine's canvas in the task that
  drew it (`webGpuPixels`: `drawImage`, then `getImageData`). So the server runs in a worker thread
  (`frameWorker.mjs`) and a read blocks on shared memory till every tape handed is drawn and the last read back.
  Each tape is drawn unseen (`FrameServer.draw(tape, { seen: false })`, Bulwark's `UNSEEN` length bit) and only a
  read asks for pixels (`readLast`): a village check reads one frame in thirty, and the 8 MB of every frame's
  pixels through the pipe held the game's thread 15 s of a 75 s check (2 s now). `Tape.blob` is a file of the
  tape's parts here (`TapeFile`), made a `Blob` only if asked: copied each frame, 2.5 s of the same check.
- **The null device records no passes** (`passesRecordNothing` in `engine.mjs`): nothing it draws is read, and the
  engine's every `setBindGroup`, `setVertexBuffer`, `drawIndexed` called through to Dawn was some 10 s of the
  check. **Its read backs are garbage**: the cut's counts grew a buffer to terabytes (`countsBackAsNone`).
- **A stream's tapes carry what the engine simulates or paints itself** (`TAPED_CALLS` in `src/engine/tape.ts`,
  Bulwark's `tape.rs` settings): the particles kept on the GPU, and the overlay's atlas and rows, a canvas's paint
  kept as its pixels. Without the labels `hallEntrySteady` read 0.00% flicker on 9 of its 12 walks where Chrome
  read up to 0.43% (the chest's "Open the chest" label: Chrome's own failing walk pictured it), and its canary
  went unseen from above. A setting the server doesn't know it names once on its stderr, which the command says.
- **What the engine lets go waits for V8's collector**: wgpu's web backend frees nothing itself (each `Drop` a
  no-op), and V8 counts none of Dawn's memory behind a buffer, so it collected too seldom and `blendedOrderSteady`
  ran Node out of memory at frame 7475 ("createBuffer failed to allocate a buffer mapped at creation"). The host
  runs the collector every 300 frames (`handingAndCollecting` in `gamePage.mjs`): Node holds 2.2 GB through it.
- **`@napi-rs/canvas`'s `drawImage` re-prototypes what it doesn't know**: given a canvas-like object (a
  `linkedom` canvas with no back yet), it set its prototype to its own canvas's and threw "Failed to unwrap
  exclusive reference". Every markup canvas hands its back (`MARKUP_BACK`), made as it's first asked for.
- **A worker's messages wait for its module** (`held` in `workerScope.mjs`): a browser queues what's posted before
  the script runs, and the boot hung at "Summoning the hero" with the heads' first jobs dropped.
- **The game's timers are Node's but answer as the page's**: `hiddenBoot.ts` sets `window.setTimeout` to return
  numbers, and Node's own `undici` then called `unref` on one (`timersNodeCanHold`, a `PageTimer` for a number).
- **`linkedom`'s observers never hear a class change**, so the lab clock's switch to manual as `#loading` gets
  `done` is made by `browserFrames` itself.
- **Pictures decode** (`PageImage` in `page.mjs`, napi's `Image`): the kit's SVG icons, a `data:` address each;
  `lab.screen` waits for every one. A picture fetched by address doesn't load (its `error` said).
- **The labels' text is drawn without the game's web fonts**: they come from Google Fonts, which napi's canvas never
  loads, so a label's pixels differ from Chrome's (`hallEntrySteady`'s worst walk 0.35% where Chrome reads 0.43%).
- **What it measured** (`lab nodevillage --only fogOneGrey`, this PC): booted in 28 s (Chrome 44), the check 38 to
  41 s (Chrome 39), every reading Chrome's line for line; Node 2.4 GB and the server 0.2 GB at their heaviest
  (Chrome 4 to 6 GB a page). `hallEntrySteady`: 117 s (Chrome 130), its readings Chrome's within a label's text.
  `blendedOrderSteady`: 54 s (Chrome 42), its readings Chrome's but the pixel test's stand (below).
  `hallFacesSteady`: 10 s (Chrome 9), both failing alike (6 rays meet two faces in one plane, on this branch's base
  too). `cameraOutsideHim`: 18 s, passes. `sweepWithinBudgets` fails in Chrome too, on this branch's base (12
  readings with no budget, the houses over theirs); here it stops sooner, at a door (below). The weights
  are read on the game's own thread between its tasks, so a long check reads few of them.
- **Long runs died at Dawn's null device's cap, not of a leak.** Dawn's null backend counts every buffer (not its
  textures) against 512 MB and refuses past it ("Out of memory", `IncrementMemoryUsage` in DeviceNull.cpp), whatever
  the PC has. `nodevillage --memory <frames>` reads what the run holds after each collection (`memorySeries.mjs`:
  Node's heap and outside it, the wasm, the null device's buffers and textures by what the engine asked, the worker
  threads by module) and says how each part grew: over `cameraBeforeWalls`'s 13,000 frames every part stood flat
  (the heap 491 to 505 MB, the buffers 198) till the hall's door, where the boot, cold here, built the other heroes
  (the skin's buffers 21 to 67 MB, the vertices' 127 to 256) and Dawn refused a 3.4 MB buffer at some 400 MB asked
  (`createdOrSaid` in `engine.mjs` says what was asked and held as it refuses). A batch of four checks died the
  same way at 40,673 frames, and a boot warmed as Chrome's ran out before its first check. Nothing on the null
  device is drawn or read, so a buffer past 64 KB is made 64 KB there (`smallBuffers.mjs`; not one read back),
  and what writes, copies or binds past that is passed by or bound within it: after `fogOneGrey`, 378 buffers,
  215 MB the engine asked for that Dawn never held, its readings as before. `cameraBeforeWalls` now runs its 13,209 frames to
  the end in 85 s, Node at 2.1 GB, and reads as Chrome does character for character (both fail on one spot in the
  hall's doorway that never settles). A few buffers a label the engine lets go
  undestroyed (wgpu's web backend destroys nothing on its `Drop`), each freed when V8 collects it.
- **The boot waits out the warm-ups after the lobby, as the lab's boot in Chrome does** (`warmedAfterTheLobby` in
  `gamePage.mjs`, `warmAll` in `node/side.mjs`; `--cold` leaves them unasked): the rooms, the fight, the other
  heroes. Left cold, a door waited on the rooms' warm-up and `sweepWithinBudgets` read "the chairs's door never
  opened" where Chrome walked in. It took three things: the buffers made small (above: warmed, the engine asks for
  958 MB of them); a worker's canvases known as `OffscreenCanvas`es (`PaintingOffscreenCanvas`'s `hasInstance` in
  `workerScope.mjs`: a room built in its worker refused its maps as "a CanvasElement, which has no codec"); and
  `createImageBitmap` of pixels and canvases (`imageBitmap` in `page.mjs`), which the room's pictures cross as.
  Every texture write is passed by on the null device too (`writesPassBy` in `smallBuffers.mjs`): Dawn staged each,
  and Node held 5.8 GB at its heaviest over `fogOneGrey`, 3.7 GB without. Warmed, the boot is 52 to 70 s (Chrome 46),
  `fogOneGrey`'s readings as before. `set_node_parent` is kept off the tapes (`UNTAPED_SETTINGS` in
  `src/engine/tape.ts`): the scene's graph, which the page's engine resolves into the records a replay draws.
- **Open: the meadow's blades are counted whole.** `sweepWithinBudgets` now walks every room, and inside them
  reads as Chrome does (the home 321 draws of 177, the records 542 of 336; the merchant 364 where Chrome reads 368),
  but outdoors it read 1.2 to 1.46 million triangles where the budget is 0.7 to 0.86. `--census 0` (the square
  facing 0) found it on both hosts: every place the same (127 draws, 320 records, 455 culled) but the meadow, 1,095,568
  triangles here against Chrome's 430,052, the whole gap. The engine drops the blades it doesn't draw on the GPU and
  reads back how many it kept (`fieldKept`: 275,188 here, 107,500 in Chrome); the null device runs no compute and
  reads nothing back, so every blade counts. The server's GPU does drop them: its count is the one to read (the
  server answering it with the frame), or the meadow's triangles judged in Bulwark's own lab. The check took 445 s
  here, Chrome 117.
- **Open: a frame drawn again at one moment isn't the same natively.** Four draws of the lobby at one moment, the
  eye's adaptation and the sun's shadows held, differ in 2 to 11 scattered pixels, each flipping between two values
  on alternate draws (by 0.02 to 0.06 of white). So `blendedOrderSteady`'s pixel test finds 47 pixels its shafts
  and plinths "share" beside the first column, where Chrome's finds none and goes on to 1846 beside the next, the
  check's verdict the same. Something on the server's engine steps each draw that the page's doesn't: find it
  before porting a check that reads pixels hidden and shown.

## Drawing him as Chrome does

- **What lights him is stepped as the game's frame steps it** (`step` in `stage.mjs`): the pooled lights
  (`fx/lights.ts`'s `updateLights`) and the glow of the door he nears (`game/doorGlow.ts`'s `glowDoors`, a pooled
  light of 26 a reach of 5 m before the door). Without it he stood dark where he arrives, his pixels changed by 0.0012
  to 0.0027 against 0.0068 to 0.0288 in Chrome, and "had him hidden" failed 18 eyes there: found by the engine's
  globals read at the same eye on both hosts (Chrome's frame had 2 point lights, this one 1). Ruled out first: his
  gear, his settling, the lamps' shadows, the decode and the environment map.
- **The camera stands on his body's floor** (`floorUnder` in `main.ts`, his `obj.position.y`), never his place's
  height, which is the ground's 0 where his body stands on the passage's floor: read from his place, the camera stood
  1.6 m low over the tunnel.
- **Each stand says how much of him shows** (`heroAtStand` in `page/trialTunnelRules.ts`, both hosts): his showing,
  the share his body is drawn over and how much a pixel of his changes, which is how the dark hero was told from a
  hero drawn smaller.

## What it measured (2026-12-20, this PC, the RTX 4070 Ti)

`lab tunnelabove --chrome`, the same part of `trialtunnel` both ways (6 stands, 16 turns, from above), each run and
everything under it weighed every 3 s (`node/processMemory.mjs`'s `watchTree`), at its heaviest:

| Run | Time | Memory | Committed | GPU own | GPU shared |
| --- | --- | --- | --- | --- | --- |
| Node + native `serve` | 31.3 s | 1.5 GB (Node 1.3) | 2.5 GB | 0.4 GB | 0.2 GB |
| Chrome (the lab's command line, Vite, 9 Chrome processes) | 105.9 s | 6.5 GB (Chrome 5.9) | 11.7 GB | 4.1 GB | 0.2 GB |

That run drew no hero. Drawn now, the ranger built in 16 s, a run takes 60 to 92 s (the PC under other sessions'
load) and 1.6 GB, and its readings are Chrome's but one: each stand's share of him within a few hundredths of a
percent (where he arrives 0.069 to 0.135% of the frame, Chrome's 0.071 to 0.138%), and "had him hidden" fails the
same 2 eyes at the west leg on both, from the same places (his showing 0.02 to 0.04% against the 0.04% asked; the
reading of him is `main`'s unchanged, not run on `main` itself). The least of the chamber seen reads 7.02% against
Chrome's 6.99% from the same eye (at the mouth turned 158 degrees), the first eye read 8.46% against 8.43%, and the
light of each of its 16 areas is the same on both to the thousandth (`LeastSeen.firstGrids`: the lines under the
judgement, with the point lights the engine was handed; `--above` pictures both eyes played, alone and lit). Every
canary is caught (`--canary room|chamber|caps|lights`). Runs with the GPU busy with another session's work (100%,
11 of 12 GB taken) took 56 to 77 s, its frames 50 to 80 ms each.

## The plan for porting the rest

1. **Share the arena's rig and a room's readying** (done): `world/arenaRig.ts` holds the arena's sky, moon and fog
   (`arenaLights`), a room's readying (`readyRoom`) and a look's colours (`setLookColours`), and `world/arena.ts`
   and `stage.mjs` both take them: `stageRoom` is no copy.
2. **Draw the hero** (done): `hero.mjs` builds him, `step` steps him and what lights him (Drawing him as Chrome
   does, above).
3. **Find where the readings part** (done): three things, each found by a reading both hosts print. The server drew
   at the engine's defaults, the page's settings never on its tapes (above); the game's time was set after the view's
   60 frames here and before them in Chrome, so every pulse of the chamber's lights stood a second apart
   (`walkFromOneTime`, before the view comes on both); and the lamps' shadow faces were never on a tape. The quest's
   card over the chamber in Chrome's frames moved it a few hundredths (the panels and labels are left out of a
   reading: `showPanels`, `showOverlays`).
4. **Port the rest of `trialtunnel` and the Trials' checks** (`trialzoom`, `trialcamera`, `trialglow`...): the
   measures' pure readings into modules both hosts import (`trialTunnelRules.ts` is the pattern: the frames drawn
   by a function the host passes), the walks through the crack and the portal last (the village and the quest).
5. **A lab server for the headless host**: one Node with the module runner and the frame server kept up between
   commands, as `lab:serve` keeps a page, so a command answers in seconds.
6. **Bulwark's build in the game on its main** (done): its 16 sampled textures and the light cache's halves are on
   Bulwark's main as 540ce3e and a68dda1 (5dc598e with the tape's settings). The game vendors
   Bulwark's main since (`src/engine/pkg/BUILT_FROM`). The server's last commit, 3279f15 (frames drawn unseen), is
   still on `serve-on-trials` alone, whose engine is the older 7a08133: before trusting a reading, pick 3279f15
   onto the commit in `BUILT_FROM` and build the server from that.
7. **Then drop Chrome from the checks that read frames**, one command at a time, each run both ways first and its
   readings compared line for line (`--chrome`'s comparison), as here.
