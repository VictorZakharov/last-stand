# `lab patch`

`npm run lab -- patch [--biome crypt|forest] [--profile] [--recover]` builds the optional server, then runs the emitted
handlers locally in a fresh Node process for each arena. Use `--profile` to see the functions in
`out/profile/patch-<biome>.cpuprofile`. That run leaves a readable build in server/patch/dist. Rebuild
without the flag for size or timing comparisons.

One hero and 63 waiting mob players join. A guest tries to start the fight first and must fail. The host then
starts wave one with seed 42. Everyone readies up. The measure requires all 64 greetings, a shared ready
signal within 300 ticks, a running fight, 200 broadcast snapshots with the hero and at least one spawn.
It counts the largest outgoing JSON packet before fanout.

`--recover` gives a cold process only the saved JSON after ten seconds. It measures the recovery separately,
including parsing that JSON, and checks the only messages before play resumes are the two recovery notices.
Every one of the next 20 snapshots must match the uninterrupted process. The test stops after 300 recovery
ticks. A cold process gets its own CPU counters and JIT compilation. The profile flag covers the original room.

CPU is process user plus system time in ms. The simulated clock stands still inside a handler. The first
second includes joins, start, ready messages and 30 ticks. The peak includes that and every subsequent
rolling window of 30 ticks. The combat peak excludes setup. Windows rounds short samples to clock
quanta. Compare with the [SDK's approximate 500 ms per second](https://docs.patch.gg/game-sdk) as a local
estimate. This excludes module import, SDK calls, network, saving room memory and ongoing player inputs.
Use the sandbox to verify those costs before release.
