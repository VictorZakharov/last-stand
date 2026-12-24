# The lab on an Apple GPU

GitHub's macOS machines draw with a real M1, lent to a virtual machine: the one Apple GPU we can measure on. No PC of
ours stands in for one (`perf --device mac` said a player's Mac had room to spare where it drew 22 frames a second).

- **Run commands there by pushing a branch named `lab-mac/<anything>`** (`.github/workflows/lab-mac.yml`): each command
  of `tools/lab/mac.json` there on a machine of its own, five at once, 4 to 6 minutes a round. A command's `args` are
  words with no quotes in them, its `query` switches of the game's own (`LAB_QUERY`), its `tries` how often it may boot
  (the machine's GPU drops its device in the middle of a boot now and then; 3 unless said). Read one with
  `gh run download <run> -n lab-<name>`: `lab.txt`, `errors.txt` with Chrome's own log, and the pictures. Delete the
  branch when done. The repository is public and so are its logs: nothing private goes into one.
- **Its times are by the GPU's fence, not by a clock of the GPU's** (`fenced` in `page/gpuTurns.ts`): the browser gives
  no timestamps there. A turn's frames are drawn one after another and waited for together, which is the GPU's time
  only where it's slower than the page; where it isn't, the line says so. Three frames of one state read within 10%
  of each other; two machines, or a machine an hour later, up to a quarter apart. Compare within one run.
- **Two commits are compared on one machine, with `--ab=<commit>`** (the workflow takes the whole history for it): both
  booted and timed in one job, 7 minutes. Timed as a branch each, the day's village read 9.8 and 10.5 ms before a
  change and 11.6 and 14.5 after it, most of that in passes the change never touched (`pool cut`, 3.6 to 7.2 ms for one
  code); side by side on three machines the change was never the slower. Ask for three jobs of it, and believe only
  what all three say.
- **Each pass by itself** (`node/gpuLost.mjs`): while a page boots, and in `passes` after the frame is timed whole,
  every pass is sent to the GPU alone and waited for. `passes` lists them, and the scene's draws by what draws them
  (`node/gpuRuns.mjs`: "vs_main fs_main lit, looks joined 14 equal"). A run of draws sent as a pass of its own loads
  and stores the whole target again, so these find the dear one; they don't say what it costs in the frame.
  `LAB_QUERY=gpuwatch` does the same on a PC, to hold these times to its timestamps.
- **A lost device says why** (`node/gpuLost.mjs`): what the browser said, and the pass the GPU was on.
- **`lab samplecost` boots no game** (20 s): what 4 samples a pixel cost, given one thing at a time the scene has. The
  first command to run there after a change to how the engine writes its shaders.

## How the switch was found

A player's Mac (8 cores, 16 GB, 1920x1080@2, trace 3H56-RD95) drew the village at Very low in 60 to 102 ms. The M1 drew
the same frame in 28 to 30 ms at 4 samples and 7 to 10 at one, the same scene with the ground's draws left out 6 to 9
at either. Taken out of the frame and drawn alone over 1920 by 1080, the ground's shader took 6 ms at 1 sample and 119
at 4. Changing one thing of it at a time:

| The ground's shader | 1 sample | 4 samples |
| --- | ---: | ---: |
| as it was | 5.6 to 6.5 ms | 100 to 134 ms |
| never run (every pixel dropped first) | 0.2 to 0.6 ms | 48 to 68 ms |
| its `switch` kept, each look doing nothing | 3.4 ms | 38 ms |
| no `switch` and no look | 3.2 to 3.9 ms | 3.4 ms |
| **each look picked by an `if`** | **6.5 ms** | **6.1 ms** |

What made no difference, so nobody tries it again: its depth drawn first or not, no `sample_mask` and no `discard`,
fewer or flat inputs, an 8-bit target, no depth at all. Each look's own pipeline (`TUNE.looksApart`) halved it. The
wrong turns were leaving out parts by what they compute (the sky, the lights, the maps): what cost was never run.
Apple's GPUs alone pick by `if`s (`src/engine/looksPicked.ts`); `LAB_QUERY=looks=switch` draws a Mac with the `switch`.
