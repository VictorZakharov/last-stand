# `tools/lab/headless`

The lab without a browser: the game's code under test run in Node, its frames drawn natively by Bulwark. A lab page
held 3 to 5 GB a Chrome and nearly froze the shared PC, and Chrome starts in 1 s one time and 15 the next. Here a
check loads only the game's modules it tests (no `main.ts`, no UI, audio or warm-ups), the engine's CPU side runs
on Dawn's null device, and each frame's tape is drawn by Bulwark's frame server, offscreen on the real GPU. The first
check ported is `trialtunnel`'s from above (`lab tunnelabove`).

The rules across the game are the [root AGENTS.md](../../../AGENTS.md), the lab's own [`tools/lab/AGENTS.md`](../AGENTS.md).

## The parts

| Module | What it does |
| --- | --- |
| `host.mjs` | `gameHost(screen)`: Vite in middleware mode and its server-side module runner, so `load('/src/...')` imports the game's TypeScript as the page's dev server serves it, one copy of each module |
| `page.mjs` | `standInPage`: what the game's modules read of a page as they load (`document`, `window`, storage, painting canvases by `@napi-rs/canvas`, observers, `fetch` of `file:` URLs) |
| `unseen.mjs` | `UNSEEN`: elements nothing shows, every property a quiet stand-in |
| `engine.mjs` | `startEngine(load)`: npm `webgpu`'s Dawn on its null backend as `navigator.gpu`, the canvas's context a null one, the game's `initRenderer` and Bulwark's wasm booted, its pipelines made at once |
| `stage.mjs` | `stageRoom(load, id)`: a house's room built, readied and shown as `world/arena.ts` does, lit by the arena's rig, with stand-ins for what its updaters read (`G.arena`, `G.player`); `step()` is a frame of the room and the camera |
| `frameServer.mjs` | `FrameServer`: Bulwark's `serve`, a process of its own: a tape on its stdin, the frame's pixels on its stdout |
| `trialTunnelAbove.mjs` | `lab tunnelabove`'s run: the stands, turns and rules are `page/trialTunnelRules.ts`, shared with the Chrome run |

## How a frame is drawn

- **The bridge writes a tape a frame** (`Bridge.streamTapes` in `src/engine/bridge.ts`): the engine wrapped in
  `recording` for the run, each frame's tape what was handed over since the one before (the first everything), handed
  on as the frame is drawn. Start it before anything is built: what the bridge handed over before a stream began and
  keeps on a node (a hidden part's records) is drawn by ids no tape held once the part shows.
- **Tapes go to the server in order** (`Frames.taken`): a blob's bytes come on their own time, and a large tape read
  after the small one behind it reached the server second (172 records named by ids it hadn't been handed, the
  room's canary). The server counts such records (`unknown`) and says the first one's ids on its stderr.
- **The server** is `src/bin/serve.rs` in Bulwark (`Replayer` in its `tape.rs` keeps what earlier tapes handed over),
  built into a target folder of its own: `cd G:/Git/bulwark && CARGO_TARGET_DIR=target-serve cargo build --profile
  harness --bin serve` (`BULWARK`, `BULWARK_TARGET` point elsewhere). It draws into an Rgba8Unorm target and answers
  `BWKP`, a status, the size, the records, the unknown, the CPU's and the GPU's ms, then the RGBA rows from the top
  (`canvasOfBytes` in `page/canvasLight.ts` reads them as the page's canvas is read).
- **Dawn's null device has WebGPU's default limits** (16 sampled textures a stage; `allow_unsafe_apis` doesn't raise
  them), a phone's least, so a validation error it prints is the engine's to fix, never noise. The lit shader asked
  18 till Bulwark c55db7f, every lit pipeline invalid here and on any device of 16 (Chrome's for an adapter under
  48, Firefox resisting fingerprinting): `lab programs --limits` holds the count in a browser. Nothing reads the
  null device's pictures; the engine's CPU side writes the records.
- **A frame's `visible` shows a frame late**, as on the page: a reading draws one frame and reads the next.

## What it measured (2026-12-20, this PC, the RTX 4070 Ti)

`lab tunnelabove --chrome`, the same part of `trialtunnel` both ways (6 stands, 16 turns, from above), each run and
everything under it weighed every 3 s (`node/processMemory.mjs`'s `watchTree`), at its heaviest:

| Run | Time | Memory | Committed | GPU own | GPU shared |
| --- | --- | --- | --- | --- | --- |
| Node + native `serve` | 31.3 s | 1.5 GB (Node 1.3) | 2.5 GB | 0.4 GB | 0.2 GB |
| Chrome (the lab's command line, Vite, 9 Chrome processes) | 105.9 s | 6.5 GB (Chrome 5.9) | 11.7 GB | 4.1 GB | 0.2 GB |

Of its 15 reading lines 13 were the same as Chrome's. The least of the chamber seen read 7.49% against Chrome's
6.83% (both over the 3% asked), and he isn't drawn here, so "had him hidden" is said unread: Chrome's run fails it on
this branch, whose reading of him is `main`'s unchanged (2 eyes at the west leg, his showing 0.02 to 0.03% of the
frame against the 0.04% asked; not run on `main` itself). Every canary is caught
(`--canary room|chamber|caps|lights`). Runs with the GPU busy with another session's work (100%, 11 of 12 GB taken)
took 56 to 77 s, its frames 50 to 80 ms each.

## The plan for porting the rest

1. **Share the arena's rig and a room's readying** (the first step): `stage.mjs` copies `buildArena`'s light rig,
   `roomSteps`, `showRoom` and `setLook` from `world/arena.ts`, which builds the village with them. Out of arena.ts
   into a module of their own, both take them, and `stageRoom` stops being a copy.
2. **Draw the hero**: a stand-in nobody draws is enough for the room's checks; the rule that he's shown needs his
   model built (`entities/models/`), which loads the heads' and hands' workers (a `worker_threads` stand-in), and his
   animation stepped. Then the 15 lines read as Chrome's.
3. **Find where the 7.49% and 6.83% part**: the eye's adaptation held at different exposures (the page's comes from
   its boot and the walk; here from the room alone) is the likeliest; read the grade's numbers on the tape against
   the page's at the same eye.
4. **Port the rest of `trialtunnel` and the Trials' checks** (`trialzoom`, `trialcamera`, `trialglow`...): the
   measures' pure readings into modules both hosts import (`trialTunnelRules.ts` is the pattern: the frames drawn
   by a function the host passes), the walks through the crack and the portal last (the village and the quest).
5. **A lab server for the headless host**: one Node with the module runner and the frame server kept up between
   commands, as `lab:serve` keeps a page, so a command answers in seconds.
6. **Bulwark's build in the game is not on its main**: the vendored `pkg/BUILT_FROM` is `5411bb393`, a branch of the
   pool's indexing; `serve` is built from Bulwark's main, which draws the same tapes. Land that branch on Bulwark's
   main.
7. **Then drop Chrome from the checks that read frames**, one command at a time, each run both ways first and its
   readings compared line for line (`--chrome`'s comparison), as here.
