# `lab patch`

`npm run lab -- patch [--biome crypt|forest] [--groups 1|2] [--ai] [--active] [--unseen] [--built folder] [--wave n] [--seconds n] [--recover] [--poses] [--profile]`
builds the optional server, then runs the emitted handlers locally in a fresh Node process for each room. Use
`--profile` to see the functions in `out/profile/patch-<room>.cpuprofile`. That run leaves a readable build in
server/patch/dist. Rebuild without the flag for size or timing comparisons. Use `--built server/patch/dist/server`
to reuse the current emitted files, or give the folder of another complete build to measure it with the same lab.
The cold recovery process reads the same build.

With `--poses`, the lab decodes distinct checkpoints after timing. Each kind shows the number of
saved pose scripts over the number of enemy bodies, counting a body once per checkpoint.
The numerator must be zero on current builds. Compare an older bundle with `--built`.

One hero and 63 mob players join a room, or with `--groups 2` four heroes and 28 mob players in each arena at once.
With `--ai` all 64 are mob players, against four Expert AI heroes a group that the server plays.
A guest tries to start the fight first and must fail. Everyone readies up. The measure requires all 64 greetings, a
shared ready signal, a running fight and its snapshots with heroes and foes in them. With `--active` every player
reports at full rate, else they stand and listen. Add `--unseen` to use the page's real cadence for hidden heroes.
Possessed foes still get steering commands at 20 Hz. A long partner list goes over the reliable channel while
short controls fit in the stream. `--wave 39 --seconds 20` is a crowd.

`--recover` gives a cold process only the saved JSON. It measures the handlers during recovery separately, after parsing
that JSON.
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
