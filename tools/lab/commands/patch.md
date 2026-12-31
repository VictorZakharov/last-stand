# `lab patch`

`npm run lab -- patch [--biome crypt|forest] [--groups 1|2] [--docker] [--trials n] [--isolate] [--cpus n] [--core n] [--period ms] [--pool n] [--semi MiB] [--tier n] [--full] [--ai] [--active] [--unseen] [--built folder] [--wave n] [--seconds n] [--recover] [--poses] [--profile] [--allocations] [--stalls] [--deadlines]`
builds the optional server, then runs the emitted handlers locally in a fresh Node process for each room. Use
`--profile` to see the functions in `out/profile/patch-<room>.cpuprofile`. That run leaves a readable build in
server/patch/dist. Rebuild without the flag for size or timing comparisons. Use `--built server/patch/dist/server`
to reuse the current emitted files, or give the folder of another complete build to measure it with the same lab.
The cold recovery process reads the same build.

Use `--allocations` for a separate native run. It samples allocations during combat, including
objects garbage-collected before the end, into `tools/lab/out/profile/patch-<arena>.heapprofile`.
Open it in DevTools Memory. Follow the call stack to distinguish the handlers from the simulated
clients sharing their heap. Sampling affects timing. Use a normal build for the deadline test.

With `--poses`, the lab decodes distinct checkpoints after timing. Each kind shows the number of
saved pose scripts over the number of enemy bodies, counting a body once per checkpoint.
The numerator must be zero on current builds. Compare an older bundle with `--built`.
The same report ranks the eight largest layouts in the checkpoint with the most fields.
Each row contributes its top-level cells after its tag. A reference counts once in the parent.
The referenced object contributes its own row. These counts measure traversal work.

One hero and 63 mob players join a room, or with `--groups 2` four heroes and 28 mob players in each arena at once.
With `--ai` all 64 are mob players, against four Expert AI heroes a group that the server plays.
A guest tries to start the fight first and must fail. Everyone readies up. The measure requires all 64 greetings, a
shared ready signal, a running fight and its snapshots with heroes and foes in them. With `--active` every player
reports at full rate, else they stand and listen. Add `--unseen` to use the page's real cadence for hidden heroes.
Possessed foes still get steering commands at 20 Hz. A long partner list goes over the reliable channel while
short controls fit in the stream. `--wave 39 --seconds 20` is a crowd.

## 64 players against four heroes

`npm run lab -- patch --full --unseen --recover --poses` plays the Crypt and forest separately. Each fight has
64 simulated mob players and four Expert AI heroes. This requires one group and implies `--active --ai`. It uses
wave 119 and 20 seconds unless overridden. That wave supplies enough foes in one burst for all 64 to possess.
Use `--unseen` for the page's normal hidden hero cadence. Omit it to stress the room with full-rate state reports too.

Each player asks for a free foe once per second until granted one. Players steer at 20 Hz and hold the first move
aimed at a hero's reported position. The lab requires a move acknowledgement for every player from a foe they control.
It then counts consecutive server ticks with all 64 steering distinct foes and fresh positive Health reports from all
four heroes. The run must sustain this for at least one second. The average handler CPU covers the longest such
stretch. The combat peak still includes the part of the fight before all players take control.

As a negative check, add `--biome crypt --wave 39`. With this seed fewer than 64 foes are available together,
so the command must fail even though everyone joins. Two groups of 32 cannot satisfy this check either.

## Local Docker

`npm run lab -- patch --docker --full --unseen --recover --poses` uses the local Linux Docker engine
and the installed `node:24-alpine` image. It never pulls an image. The host builds the handlers and rolls
the heroes' gear. Each room gets a fresh, unprivileged container with no network, read-only inputs, 512 MiB
of memory and a one-CPU quota. Use `--cpus 2` to check sensitivity to that quota. The quota covers the whole
container, including Node's helper threads and the simulated players. No account or release is involved.

The setup and main fight follow a 30 Hz monotonic clock, catching up after a slow tick. The lab reports elapsed
handler time for all combat ticks, including how many ran over 33.33 ms and how many of those wrote checkpoints.
The quota count comes from Linux cgroup v2 when available. The peak resident memory covers the worker before
checkpoint decoding and recovery. The recovery replay runs at simulation speed in a second process. The lab
simulates SDK calls in memory. No browser clients, network transit or platform persistence are included.

Use `--trials 3` to repeat all requested arenas three times in order. Each room gets a new container,
including its cold start. A missed deadline with `--deadlines` fails the command even if the later
rooms all meet their deadlines. The summary counts clean rooms, total misses, misses also over budget
on CPU, the worst tick and quota throttles. When a quota counter is unavailable, its total is unknown.

With `--isolate` and either `--active` or `--full`, a Node worker builds and encodes the simulated players'
reports. It has a separate JavaScript heap and shares the server's CPU and memory limits. Every batch
uses the latest foe and hero reports. The room waits for the batch and dispatches it in seat order.
Both modes also print the elapsed time from starting a tick through generating, delivering and checking
its packets. This includes waiting for the worker and excludes pacing sleep. It lets you see when the
clients or the lab itself overrun the budget. The server deadline still counts handler time alone.

### Zero late ticks

```sh
npm run lab -- patch --docker --cpus 1 --full --unseen --recover --poses --deadlines
```

`--deadlines` fails if any combat tick spends more than 1/30 second in the handlers, including all
incoming packets and the room step. Count the first tick, snapshot capture and publication, and
any pauses during those calls. Count separately how many late ticks also used more than a tick's
budget of handler CPU. A tick still fails on elapsed time alone. The first second is excluded only
from the separate rolling combat peak.
The clock excludes generating the players' packets, checking delivery and waiting between steps.
Initial loading and cold recovery timings are separate from the combat deadline.

With `--stalls`, the Docker worker samples Linux thread wait time and the container's quota counter
just before and after each tick, outside the handler timers and before the pacing sleep. This window
includes local packet generation and delivery. A quota change can involve any thread. Save elapsed time
and the number of V8 collection events describe just the indicated phase. None of these numbers are
subtracted from the deadline. Missing counters read as unknown.

The eight slowest ticks and any other misses show elapsed input time, then CPU for inputs, step and checkpoint work. A
large gap between elapsed and thread CPU can include scheduling and garbage collection. The quota
counter is for the entire fight. To diagnose concurrent compiler or GC threads, `--core 0` additionally
restricts all container threads to the first logical CPU. The default allows Docker to schedule threads
anywhere within the same quota. `--period 10` gives the container 10 ms of CPU every 10 ms.
This changes how often the quota refills and can throttle concurrent work more often.
`--pool 1` limits the V8 background pool to a single worker in both the live and recovery
processes. `--semi 8` sets V8’s maximum semi-space size to 8 MiB within the same 512 MiB limit.
This can change collection frequency and peak memory. `--tier 2` caps the installed Node 24 image's V8
compiler at Maglev in both the live room and recovery. The accepted limits are 0 (interpreter),
1 (baseline), 2 (Maglev) and 3 (TurboFan). This can reduce background compilation at the cost of
higher steady CPU. Leave these diagnostics out for the standard `--cpus 1` comparison.

A repeated test with short quota periods and a single V8 background worker can be run as follows.

```sh
npm run lab -- patch --docker --cpus 1 --full --unseen --recover --poses --deadlines --stalls --seconds 60 --trials 3 --period 10 --pool 1 --semi 8
```

Compare runs with the same settings. CPU affinity can prevent quota throttles yet leave the handler
waiting behind other work on the same logical core. A clean run alone cannot establish repeatability.

### Comparing two builds on one CPU

Build the older revision with `npm run patch:server` in a separate checkout. Keep its
`server/patch/dist/server` folder intact. Build the candidate here with the same command. Run both
from the candidate's lab so they use the same player input, instrumentation and container image.

```sh
npm run lab -- patch --docker --cpus 1 --full --unseen --recover --poses --built ../baseline/server/patch/dist/server
npm run lab -- patch --docker --cpus 1 --full --unseen --recover --poses --built server/patch/dist/server
```

Repeat in reverse order on shared machines. Each full 20-second run requires 20 checkpoints in each arena.
Also run with `--seconds 60 --deadlines` to catch state retained across the wave. Expired slam warnings
once pushed the Crypt over budget on captures 58 and 59 after three clean 20-second runs. Use the
reported continuous stretch to tell how long all four heroes and all 64 controls stayed live together.
Read the per-call save CPU separately from combat tick CPU and elapsed time. The lab sums the emitted
peer's capture and encoding CPU for each save, and times each advance of its restore iterator. Total recovery
includes cold room initialization, arena building and input replay too. At 20 saves, nearest-rank p99 is the maximum.
To compare runs with different CPU speeds, the lab divides mean CPU per save by the average remaining
handler CPU per combat tick. It cancels a uniform slowdown. It cannot correct for a single long stall,
a quota pause or changed behavior, so compare the absolute timings and deadline counts too.

The allocation estimate adds the JS heap reclaimed by V8 during each measured call back to the heap
difference. It includes measurement overhead and excludes external buffers. RSS also includes native
memory and is a peak for the worker. The simulation clock advances one tick per call even when wall
time runs long. Quota throttling and other work on the host can change elapsed times substantially.

## Recovery and CPU

`--recover` gives a cold process only the saved JSON. It measures the handlers during recovery separately, after parsing
that JSON. Players continue sending controls until just before the next publication.
That leaves 30 ticks since capture, or 29 for a build that captures and publishes in one tick.
Every one of the next snapshots, and all the AI heroes do, must match the uninterrupted process.

The budget comparison uses the busiest rolling 30 ticks of CPU on the handler thread, including joins and start
in the first window. The printed input and tick costs are for that same window. On older Node versions without
`threadCpuUsage`, this falls back to whole-process CPU. Windows rounds short samples to clock quanta. A zero
input reading can still represent real work. The separate send checks serialize the outgoing data and check
delivery locally. Send counts and KB/s are reliable SDK calls and their payloads, averaged over setup and combat.
Stream calls are counted separately. One broadcast counts once.

Wall time in handlers and process CPU (including helper threads and the lab's traffic) are separate peaks.
The simulated clock stands still inside a handler. Compare with the [SDK's approximate 500 ms per second](https://docs.patch.gg/game-sdk)
as a local estimate. This excludes module import, the actual SDK, network and saving room memory. Patch charges
persistence to the same budget. Verify those costs on the host before release.

## `--player`

After `npm run build` and `npm run build:patch`, two production pages play in a room on a stand-in for the SDK
(`node/patchPages.mjs`), its parts side by side in browsers of their own (about two minutes; `--part` runs one). The pages have no hooks: they are read by the wire, their markup and their storage, and any request off the page's
own host fails the check.

- `party`: a page's own hero beside three AI heroes against the other page's foes. He falls, and one of them raises him.
- `room`: created, invited to, handed to the other page, a fight for both, one lost, one each at once, the room lost.
  Its pictures in `out/patch-player` compare the two builds.
- `bank`: the server lost right after a foe is felled, then right after the wave is cleared, the host's page drawing
  nothing meanwhile (without `fightTakenUp` playing what it had heard, that page banked 2 of its 4 items). No item is
  named on the page before Bank. The browser then refuses to store the bank: it goes to the stand-in account, comes back
  after a reload once, and a second reload gives nothing more.
- `versus`: three AI heroes against both pages' players. Each page shows them and plays none, one steers a foe, the
  server is lost and taken up again, and the foes' leader goes: the fight stands for the one left.
