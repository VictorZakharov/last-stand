# `tools/lab/node`

- `coop --scenarios colours` checks colour changes alone, sharing `openTogether`, `Pair.run` and the ordinary delayed links, then a Settings change during a run. Do not use `Pair.until(() => true, N)` to wait N frames: it returns after one turn. The live picker changes, host conflict rejection and Any must agree on every page's actual dyed cloth; the canary introduces an unannounced duplicate. A three-player fixture may already occupy a requested test colour: choose genuinely free palette IDs before deliberately racing for one. It runs alone, not mixed with combat scenarios.

The lab's Node side: the commands, a module each (`commands/`: their options and their work on a side, and what several share, `optionKit.mjs` and `commandKit.mjs`), the command line reading them (`options.mjs`), those that run on a side (`commands.mjs`), COMMANDS.md's list made from them (`commandDocs.mjs`, `lab docs`), the session and its sides (`session.mjs`, `side.mjs`: a tree served by a Vite dev server of the lab's own and booted in a page), the other commit of an A/B and its kept side (`commits.mjs`, `sideCache.mjs`), the browser and the scripts every page runs first (`browser.mjs`), the server and its supervisor (`server.mjs`, `supervisor.mjs`, `serverProcess.mjs`, `client.mjs`, `codeStamp.mjs`), the verdicts (`compare.mjs`, `pictures.mjs`), `--profile` (`profile.mjs`, `sourceMaps.mjs`), co-op's link and judge (`coop.mjs`, `coopJudge.mjs`), `check` (`check.mjs`; the order its sessions take the jobs in and its `--plan`, `checkQueue.mjs`; its reports against another check's, `checkReports.mjs`), the lab code each command runs, for the A/B's kept side (`labCode.mjs`), the commands running in processes of their own that `lab stop` stops (`running.mjs`), `pwa` (`pwa.mjs`, its previews taken down `pwaGone.mjs`, its builds served as Pages serves them by `staticHost.mjs`), `live`'s page kept between steps and its steps (`live.mjs`, `liveLog.mjs`), and the sheet, a probe's files, errors and paths.

The rules across the game are the [root AGENTS.md](../../../AGENTS.md), the lab's own [`tools/lab/AGENTS.md`](../AGENTS.md).

- `googleWindow.mjs` runs `cloud --google` through real controls and the static callback with intercepted OAuth responses. Every saves request is handled locally; no player data or Google service is used. The fixture verifies a boot marker survives, the callback imports no game assets, and the original nonce alone finishes. Server OAuth validation stays in `server/saves/test/google.test.mjs`.
- The Google fixture plays HTML fullscreen with instance-level spies, never native fullscreen or keyboard lock. It checks exit-before-open, restore on success/game Cancel/native close/provider cancellation/service error, refused restore on the next interaction, windowed preservation, and native close before a deliberately held address request answers. Keep popup closure coupled to returned focus and a callback grace period; a detached OAuth window handle alone must not cancel.
- Browser waits inside the cloud fixture use timed polling: the lab parks requestAnimationFrame, so Playwright's default waitForFunction polling can time out while the desired dialog is already visible. A redirect fallback is intercepted with a same-origin HTML response; aborting navigation gives Chrome's error document no sessionStorage to verify.

- A new command is a module of its own in `commands/`, its options and its work (each option checked as it's read, so a misspelt one stops the command before anything boots), with its page side in `page/commands/` and `page/`: `commands/AGENTS.md`. It touches no shared file.
- A script `browser.mjs` serializes into the page can use nothing from its module.
- A normal boot runs the lab clock's parked animation frames in the page until the requested warm-ups finish (`warmAll` in `side.mjs`: a frame, then a task for what it set off, then the next). The reveal switches that clock to manual before `Lab` exists; merely polling `allWarm` deadlocks every warm-up waiting on its next frame, and a frame a poll from Node (16 ms and a round trip each) made the warm-ups 23 to 27 s of a 45 to 52 s boot. Cold/first boots still leave background work for the command to exercise. Each boot's line says its steps' seconds (`bootSteps.mjs`).
- What can be tested without a browser is, in `test/` (`npm run lab:test`).
- A change to this code restarts the server under `lab:serve` (its hash, `codeStamp.mjs`, is sent with every command).
- Keep generated output and other checkouts out of Vite's watcher (`UNWATCHED` in `side.mjs`). `tools/stalls/out` can hold hundreds of thousands of browser-profile files: watching it kept the lab busy for minutes and used gigabytes before a picture. If a boot stalls, profile the Node process and check its file traversal before repeating the run; do not delete saved output or references to make it faster.

## Notes by module

What's learned about one module or folder here goes in this list, one bullet a note, led by the module's name in
backticks (`` `merchant.ts`: ... ``), in its alphabetical place, never at the end: two PRs appending at a file's
end touch the same lines and conflict (`npm run check:sorted` holds the order; the root's Workflow).

<!-- sorted -->
- `autoTraces.mjs`: a jump's source can reveal an older build silently restoring Low when the hall closed.
  Reconstruct both ends of legacy Very low readings so replay scales the GPU time from the preset drawn.
- `avatars.mjs`: every page's GitHub pictures (the contributors' faces) are answered by the lab, a flat colour a
  login, attached with the production guard to each context (`newContext` in `side.mjs`): a page of the lab's
  reaches no host but its own. On the lent laptops each refused picture was an error in the page, and every
  `lab ui` there failed "3 errors in the page".
- `bootAgain.mjs`: a boot that lost files to `ERR_INSUFFICIENT_RESOURCES` is booted once more, as one the GPU gave
  nothing is: it gives up in the warm-ups, which weren't tried again, and six runs of the castle's checks on busy PCs
  ended so with nothing measured. It says so in a line; a boot hung with every file come still fails.
- `checkProgress.mjs`: `lab check` says each busy session's task, its time against its usual and what it's doing
  every 30 s, and gives up a task gone hung (its session closed at most 15 s and opened afresh), so a check ends: a
  job's line came only as it ended, and two checks on the lent PCs said nothing past their first line in 10 and 20
  minutes. What a session is doing is `LabSession.phase` (`doing`, set as `run` boots a side and runs the command).
- `commandKit.mjs`: an A/B pairs a moment's tiles by their view, and a film's frames of one view in turn, each
  named by its place (`picturePairs`, unit tested): by its view alone, every frame was held to the other side's first,
  and `sit --ab` of a commit against itself read its films 80 to 96% apart.
- `commits.mjs` shares ez-tree with an exported build, so resolve its imports of both textures and Three.js to
  that build's adapters. The export's own plugin only recognises an importer inside its own node_modules. Vite bundles
  each worker with `worker.plugins` alone, so the lab's plugin puts itself there too: from the day the village's trees
  were grown in a worker until then, `lab pwa` stopped at main's build ("Unexpected Three.js dependency").
  The lab page also reads delivery and WebGL state from the archived revision. For builds before #1942,
  its Vite plugin re-exports those modules from that tree alone. Sharing the current tree's state would
  time the wrong worker. Check both backends with `lab behind --isolate --cold --ab --fresh`.
- `coop.mjs`: a scenario that steps one page's frames alone (a `callPage` that plays, as `floor-pick`'s views do)
  calls `Pair.resync()` after it: that page's clock on the link ran on alone, and what it sent then came due on the
  others as many frames late. `floor-pick`'s second pick never reached the host within the 150 frames it waits, its
  first did, and the scenario read the game as broken in whichever view came second. What comes on the page's own
  time is waited for with the pair stepped together (`untilHall`, `pressBack`): the hall of heroes' screen came after
  its 180 frames on the lent laptops, Back was pressed on nothing, and "Host's lobby showed no name on its floor to
  drag from" failed there, on main too.
- `coopCastle.mjs`: run `npm run lab -- coop --scenarios castle --cold --boot low@518400` to exercise both room builds.
  Check the speakers on each arrival before giving the link time to deliver the partner's new room.
- `coopLoad.mjs`: a room's frames are timed with its pages stepped one at a time (`Pair.oneByOne`), and each turn's
  first frame left out: stepped together, 8 pages fought for the CPU and every page read the same mean (38 ms, then
  97), a turn's first frame holding the wait for the others. Pages past the fourth draw `Math.random` apart before
  joining (`coopOpen`'s `extra`): the lab seeds every page's alike, and two that opened in one step drew one link
  id, the room seating them both in one slot. `relayLoad.mjs` replays a phase's messages through the real relay in
  a process of its own, `ws` taken from `server/relay`'s packages as it runs, so `lab:test` needs none of them.
- `frameThreads.mjs` reports each exit's first callback even when it falls outside the ten longest elapsed times. A missing CPU timestamp is unknown, never zero.
- `frameThreads.mjs` keeps the complete frame report even when Chrome fails to send the trace.
  The timing error still fails the command. On long Crypt walks collect only the frame marks. All browser
  tasks together overflowed the 64 MiB trace and exceeded 30 s of delivery time. Report a missing thread clock as
  unknown. Short traces can still use their enclosing task as an upper bound.
  With `perf --threads --frames`, read the nested spans in `turnCpu.mjs` using the same clock and
  subtract children from their parents. Trace results for the same frame number on successive spins
  distinguish expensive views from a single interruption or a background upload.
  With `--work`, pair every measured step with the render batch and bitmap acceptance by label.
  Only thread timestamps count toward the CPU limit. Keep the original wall gates under `--strict`.
  Place the end mark in the synchronous measurement callback of `lab.step`. On every 30th WebGL
  frame the promise can resolve after bitmap acceptance. Counting that interval twice is an error.
  For a renderer-specific run set `LAB_DEFER_FIRST_BOOT=1` on the server to skip the unused default page.
  Later commands still get the previous configuration booted ahead.
- `gpuLost.mjs`, `gpuRuns.mjs` (its stand-in for a pass has every call the engine makes of one: without `executeBundles` every Mac job
  stopped at its boot), `sampleCost.mjs`: what reads an Apple GPU, which gives no timestamps: each pass and each
  run of the scene's draws sent and waited for alone, and 4 samples' cost with no game booted: [`MAC.md`](../MAC.md).
- `gpuPassTargets.mjs`: the page script behind `passes --targets`: each render pass a frame begins, by its targets'
  size, format, samples, load and store, noted only while a measure asks (`page/passTargets.ts`).
- `gpuScripts.mjs`: the page scripts that watch the page's WebGPU devices, each serialized into the page (`PAGE_SCRIPTS`):
  `shaderCodes` keeps each shader module's code for `programs --cost` (the game keeps none), and every module made with
  the constants each pipeline gave it for `naga`, `gpuUse` the most of each
  limit the devices have used for `programs --limits` (the engine asks its adapter's own limits, so nothing refuses
  past the defaults here). They key an A/B's kept side too (`labCodeOf` adds what `PAGE_SCRIPTS` reaches).
  `gpuHeld` counts the page's WebGPU allocation descriptors. Use `lab bootgpu` for the cold village's budget
  after collection. Count depth16unorm as two bytes a texel. The former four doubled the lamp faces in #1502.
- `hostLeaves.mjs`: the lab's relay takes the round trips as alike (`faults.tripsAlike`): on a lent PC busy with other
  jobs two of its pages answered over 15 ms apart, the relay rightly handed the room to the nearer, and the check, which
  names who should get it, failed.
- `inputScripts.mjs`: the input's events are heard by the lab before any of the page's own listeners
  (`heardFirst`, a page script, `window.__labHeardFirst`, which `inputHandled` in `page/lab.ts` waits on): its own
  listener, made as a measure runs, came after the game's, and a press the engine's scrollers take, which
  `kit/scroll.ts` stops (`stopImmediatePropagation`: a bar's, a split's handle's), hid every press on it ("the page
  never got its pointerdown").
- `mainSkills.mjs`: each class's skills at a commit, read from its class files by `git show` (`key` and `impl` in
  the order listed), never by loading that commit's modules; read from this repository whichever side runs, as an
  A/B's other side is an exported tree with no git of its own.
- `nagaCheck.mjs`: `naga`'s checker (`tools/lab/naga`, Rust) is built by cargo as the command runs, into
  `out/naga/target`: 36 s the first time, a cargo check of a few hundred ms after. A PC with no cargo is told so, never
  passed.
- `opusRefused.mjs`: a page booted `--no-opus` (a boot kind, as `--hdr` is: `bootOf`, `sameBoot` in `side.mjs`)
  runs it before the game's own scripts, so the music meets a decoder that refuses Opus as it boots, as on Safari
  before 17.4 (the lobby's track is first asked for during the boot, so a refusal set later would find its first
  chunks decoded already). A WebM is told by its first four bytes (EBML's), refused as the browser refuses it (an
  `EncodingError`), and each refusal counted (`__labOpusRefused`, which `lab music` reads to know the boot).
- `pageGone.mjs`: a page that goes away under a command is said with why, the page's own ask (a reload, a link, where
  to), its renderer's death or neither: Playwright's "Execution context was destroyed" was all a run of seven minutes
  on a lent PC left, and what took its page wasn't found.
- `patchClients.mjs` runs packet generation on its own heap with `patch --docker --isolate`. Use the
  same encoder and current possession, foe order and hero reports as the inline path. Keep the worker
  inside the same CPU and memory quota. Check the whole tick including packet generation as well.
- `patchDocker.mjs` runs the room worker and its simulated players in an offline local container. Keep the mounts
  narrow and read-only. Roll gear on the host so the container needs neither Vite nor the game's source tree.
  The 30 Hz schedule uses the monotonic system clock because the lab advances the simulation clock itself.
  Use `--trials 3` for consecutive cold rooms. Report every trial and keep any earlier deadline failure.
- `patchLoad.mjs`: use `lab patch --full --unseen --recover` for all 64 players in one fight against four AI
  heroes. Check the overlap after move confirmations. A room with all 64 seats filled can have fewer players
  steering. Schedule possession attempts by report index. A turn by tick modulo 30 skipped 22 players because
  every third tick sends no controls.
- `patchMeasure.mjs` wraps the built peer only in the local Docker worker. Keep the same wrapper for both
  revisions. Sum the capture and encoding calls for one save and report both phases separately.
  Older peers still have a single save call. A restore sample covers one iterator advance. Use the full
  tick series for deadlines and the whole recovery for startup, arena and input replay. A heap delta alone
  misses allocations reclaimed during the call. Include the V8 collections, and keep external buffers and
  peak RSS separate. `--deadlines` counts every combat tick including input. The eight slowest are
  diagnostics only. The CPU count is a subset of elapsed misses and includes inputs and the entire step.
  Sample `--stalls` around the work only, before waiting for the next tick. A quota change covers all
  threads. Use `--allocations` separately, since the native room shares a heap with the simulated clients.
  `--semi` changes V8’s semi-space limit in Docker only. Report it with the CPU settings and compare
  peak RSS as well as missed ticks. Keep default runs free of V8 overrides.
  With `--poses`, decode and count checkpoint layouts after the clock stops. Never apply a warm-up
  period or subtract a throttling pause from the deadline count.
- `pictureHold.mjs`: `ui` keeps no picture in memory: each state's come one a message (`picturedCommand`), and each
  is put on disk as it comes (the session's `pictures`, under `out/tmp`), moved to `out/ui` as the run is written, and
  read back only to be compared. A film's sent at once at `--screens 1920x1080@1` were past Node's longest string, and
  a run of several would be more than its memory (#1632). A piece cut from a data URL keeps the whole URL in memory
  (V8's sliced strings): its type is copied out.
- `pictures.mjs`: each picture an A/B finds different is written as a pair too (`<name>.pair.png`: the other
  side left, this tree right, each named over it, `pairOf`), the side-by-side view the owner reads a look by;
  the sides are named by `compareSides` in `session.mjs`.
- `profile.mjs`: the garbage collector's samples have no stack of their own, so a stretch counts them in the task
  they fall in and says them apart (`, the garbage collector N ms`), and a collection alone is a stretch of its own:
  left out, a hold's 124 ms task read as no stretch at all, and in a task, its time went to the function it stopped.
- `pwa.mjs` checks the game's actual font fetches on each reload. The page could display both fonts while
  scripts got an opaque response. A later cache lookup saw the readable copy already refreshed by the worker.
  The next deploy's 60 s run from when the browser asks for its worker, not from the reload: Chrome asked within
  10 s of it in about half the runs and after 24 to 69 s in the others, whatever the worker (late in 8 of 12 runs of
  main's, 6 of 11 of a change of it, side by side: four quick ones of main's alone had read as the change's fault), and
  90 s from the reload ran out on a loaded PC. A build is kept by what it's made from (`pwaBuilds.mjs`), so a canary
  after a run builds nothing.
- `pwaGone.mjs`: a page is put at a real host's name by Chrome's `--host-resolver-rules`, over http, with the origin
  named in `--unsafely-treat-insecure-origin-as-secure` for its worker (`launchBrowser`'s `extraArgs`): no certificate
  needed. The game is booted at one host of the three; the others' workers are registered from a page with no game.
- `roomGames.mjs`: what the commands that play several games in one room against a relay of their own share
  (`fightservice`, `hostleaves`): a game's page called by its module's functions (`Game`), the findings with a
  canary's faults (`Findings`), and the games stepped together until a state comes (`until`, `settle`). Each game
  is read in its own browser context, so a state is the game's own, never another's copy of a module.
- `rustRoutes.mjs` boots each live path afresh, in the same scene order. Preserve diagnostics before
  a fresh boot and reapply the requested screen. Compare the intervening combat frames too. A different
  hit can leave the same final picture when the harness restores the hero's life.
- `seatsRuns.mjs`: `seats` plays a full room of scripted players (`seatPlay.mjs` says what a page sends, so a change to
  the game's channels or their rates is made there too). The players sit eight to a process, the host alone in his, the
  relay and the fight service in one each: in one process, the harness's own work read as the relay's delay. Each
  player starts at a turn of his own in the 50 ms between reports; started together, 64 of them sent in one burst, and
  the relay's queue read 221 ms where spread out it reads 13. Its figures are the loopback's: they give a server's
  share and what the protocol loses, never the internet's.
  Check opted-in native workers at 60 snapshots a second and player-led fights at 20. Measure the workers' upload
  at the relay sockets (`relayLoad.child.mjs`) so headers, recipient lists and retries count too. Keep
  `seatShown.mjs` on the same world timeline as the game when comparing corrections.
- `session.mjs`: a command that says `ownScale` (`wind`) has its browser launched again at the screen's own pixel ratio
  (`browserAt`), and the next command that doesn't, at 1 again. Every other emulates the ratio, which lays the page out
  in CSS px where a player's screen lays it out in its own pixels: what a measure at 125% reads of the page's own
  pictures to the pixel (never the engine's frame) can be off there and right for every player.
- `side.mjs`: a console error is the dev client's own only by its text (`[vite] ...`, `fromDevClient`): Vite's
  client wraps `console.error` to forward the page's console to the terminal, so every error in the page came from
  `/@vite/client`, and told by the file alone `perf --particles 10000` passed here with 260 of the engine's refused
  frames in it (183 counted on a lent PC). An exported tree's page (an A/B's other side) counts as booted only from the lab's page code as it is
  now (`pageStamp`, `isBooted`): it's copied into that tree as its page boots (`copyLabPage`), and a page `lab:serve`
  booted ahead before a measure was written ran it from the copy before (`lab seals --ab` threw on main's side
  alone). Its Vite server watches nothing (`watch: null`), so it's told to forget what it made of the old copy (`copyPageCode`, `moduleGraph.invalidateAll`): left, it served its first transform of a module copied over again, and main's side ran a measure as it was written edits before (`village --only blendedOrderSteady --ab` read 94 places there after a change to 112).
- `side.mjs`: Chrome's line for a sound device that stopped answering ("The AudioContext encountered an error from the
  audio device...") is the PC's, met on a lent laptop with other jobs beside: said, never an error of the page's
  (`isSoundDeviceLost`). It failed a `saverefused` whose every reading was right.
- `side.mjs`: a boot that gives up names the requests its page lost (`lostRequests`). A lost worker file says nothing in
  the page: the room it was to build waits for good, and the boot read as hung ("nothing moved for 30 s") till
  `ERR_INSUFFICIENT_RESOURCES` was said beside it, too many workers asking for their files at once.
- `side.mjs`: one call of a command may be given a limit shorter than every command's 20 minutes (`command`'s
  `limit`, `commandLimitOf`: `ms`, `at` the part of the command it runs, `setBy`). One past its limit fails naming
  that part and the last step its page said it started (`__labProgress`, `commandProgress`), its page closed: `ui`
  holds each state to 4 minutes, where a state that never returned on a phone's screen held the server 8 to 14
  minutes, naming none (#386).
- `tracesService.mjs`: one service a process, shared by the commands that run beside each other (`lab check`'s sessions): `server/traces` keeps its settings, its token among them, in its module, so a second command's start took the token and the first's read back answered 401. It takes the lab's pages on any port, and closes once every holder has let it go.
