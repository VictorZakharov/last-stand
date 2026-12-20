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
| `stage.mjs` | `stageRoom(load, id)`: a house's room built, readied and shown as `world/arena.ts` does, by the arena's own rig (`world/arenaRig.ts`), with stand-ins for what its updaters read (`G.arena`, `G.player`); `step()` is a frame of the room and the camera |
| `hero.mjs` | `buildHero(load, classId)`: the hero as the lab's boot rolls him (his profile from the seeded `Math.random`, his gear the same as Chrome's), a `Player` put in `G.player` and `G.players` |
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
  built from a worktree of Bulwark of its own (Bulwark's checkout is some session's branch) into a target folder of
  its own: `git -C G:/Git/bulwark worktree add --detach G:/Git/bulwark-serve <commit>`, then `cd
  G:/Git/bulwark-serve && CARGO_TARGET_DIR=target-serve cargo build --profile harness --bin serve` (`BULWARK`,
  `BULWARK_TARGET` point elsewhere; the error with no server says both). **Build it from the engine the game
  vendors** (`src/engine/pkg/BUILT_FROM`), with the server's commits picked onto it where that commit hasn't them
  (Bulwark's branch `serve-on-vendored`: 7a08133 and the server's three): built from Bulwark's main (5dc598e), whose
  engine is ahead of the game's, the chamber read 6.86% and 8.31% where Chrome reads 6.99% and 8.43%. It draws into
  an Rgba8Unorm target and answers `BWKP`, a status, the size, the records, the unknown, the CPU's and the GPU's
  ms, then the RGBA rows from the top (`canvasOfBytes` in `page/canvasLight.ts` reads them as the page's canvas is
  read).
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
   Bulwark's main as 540ce3e and a68dda1 (5dc598e with the tape's settings). The game still vendors 7a08133, their
   branch's: vendoring main is a PR of its own, as it changes the game's pixels (main's lights grouped by masks,
   ed2442b, among them), and the server is then built from main.
7. **Then drop Chrome from the checks that read frames**, one command at a time, each run both ways first and its
   readings compared line for line (`--chrome`'s comparison), as here.
