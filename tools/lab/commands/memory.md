# `lab memory`

Whether the page's memory grows as a run goes on (from the owner, after the guide's stale looks: "between waves, is
our memory usage growing? could be a memory leak"). `page/memoryWaves.ts`, `node/commands/memory.mjs`.

A run from its first wave, its waves coming as the game plays them (`Lab.letWavesCome`, the set-up's held countdown
ended), every foe killed by a blow as it stands, the choice's Continue pressed after each wave as a player presses
it. At each wave's end, 240 frames after it cleared, the page's memory is read after a full garbage collection
(`Lab.memory`: the browser's own, through the DevTools protocol) beside what the game keeps:

- the JavaScript heap in use (a typed array's bytes are outside it: the engine's memory and the buffers are read apart);
- the DOM's nodes and event listeners;
- the kit's panels made and not taken away (`livePanels`);
- the engine's WebAssembly memory (`Bridge.memoryBytes`: it only grows);
- the scene's nodes, the foes' bodies still lying left out (they come and go with the last wave);
- the foes and the effects still going.

The first three waves warm what a run needs and are left out; past them, each kind's growth a wave (the least
squares' slope) is held to a budget (`GROWTH_MOST`: the heap and the engine 0.5 MB, nodes and panels 10, listeners
2, the scene 25). `--waves n` (12 by default) plays more: a longer run judges a slower leak.

`--snapshots` writes the heap down after the fourth wave and at the last (`out/memory/*.heapsnapshot`,
`node/pageHeap.mjs`) and says what was made between and kept (`node/fightHeap.mjs`, shared with `fight --weigh`): by
kind, with the shortest way from the heap's root to a sample of each (DevTools' retainers, its first steps), the
buffers' stores by who holds them, and the heap by kind and its holders two up. A snapshot of a 120 MB heap is some
200 MB of JSON; a run of 10 waves with them takes about 50 s.

`--canary` leaks 40,000 small objects and 40 page elements with a listener each, every wave: the heap, the nodes and
the listeners must each be caught. (Its first leak was a 2 MB typed array, whose bytes are outside the heap read,
and it went unseen.)

What it found first (2026-11-30): the heap grew 2.4 MB a wave, 91 to 125 MB over 16 waves, the DOM, the panels and the
scene flat. `--snapshots` named it in one run: `Bridge.draws < Draws.skins`, the engine's skins kept by skeleton for
good, every dead foe's bones and through them its whole body. Its skins are dropped with the last mesh drawn on them
now (`Draws.leaveSkin`), and the heap holds at 93 MB from wave 4 to 16.

`--frames n` plays no wave: `page/memoryFrames.ts` reads the engine's own memory over n frames drawn as he stands in
the village, with the browser let go between them, as a player's is, and held, as the lab holds it, and fails what
grows over 2 KB a frame over the later half (`--webgl2` on that backend; `--canary` keeps 64 KB a frame). A WebAssembly
memory only grows, and at 4 GB the engine stops with nothing said but "unreachable", every call after it refused with
"recursive use of an object". Found so (2026-12-23): `village --webgl2` died in `fogOneGrey` on every commit. Held, the
engine keeps on WebGL2 what each frame handed the card, 1.5 MB a frame, as the card's word that it's done with it only
comes to a page that lets the browser go; let go, nothing grows (283 MB over 600 frames), so no player met it. The lab
lets the browser go every 30 frames on WebGL2 now (`holdsTooLong` in `page/lab.ts`). On WebGPU neither way grows (69 MB
over 3,000 frames, 72 MB over 24 set-ups).

Any command whose engine fails says its first failed call and the engine's memory then (`page/engineThrew.ts`), and its
page is closed, so a check's next job boots one afresh: two pages that died on the lent 4080 with eight browsers open
failed 12 jobs after them. Those two weren't explained (the same jobs passed with two browsers, 19 of 19).
