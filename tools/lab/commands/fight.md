# `lab fight`

The fight as the dedicated server will run it: `npm run lab -- fight [--biome forest|crypt] [--foe id] [--count n]
[--rooms n] [--seconds s] [--wave n] [--pack k] [--weigh code|battleground|fight]`. No page, no browser: the command line builds the game's fight for Node
(`server/fight/vite.config.ts`: `src/headless/fight.ts`, the drawing side swapped out by `src/headless/swap/`), and
runs rooms side by side, each in a worker thread of its own (the fight's state is the game's module-wide `G`, one
fight to a thread), as the server will hold each room. A room builds its battleground as the game builds it (its wall
sealed, its props rolled from the room's seed), holds a hero's copy in the middle (a partner's, `local` false: blows
at him are judged on his own game), spawns the wave's foes in a ring 12 m out and steps the fight 20 times a second
(the snapshots' rate) for `--seconds`.

It first weighs the server's code (`node/fightCode.mjs`): every built file's bytes charged to the source they were
built from, off the build's source maps, by package and directory and its largest modules. A room holds its code's
text on its heap (V8 keeps a script's source for its lazy compiles), so what the fight never runs costs every room
its bytes all the same. It fails past `CODE_BUDGET_MB` (1.25 MB) or with any part of Three.js. The dedicated
build once included its core through ez-tree. Sharing the browser's Bulwark adapter cut about 151 KB.

It says, a room a line, the bundle's load, the battleground's build, the step's median, 90th percentile and most, the
room's own heap kept (its garbage collected) and before, and how many of its foes alive came within 4 m of the hero;
then what each part of the first room keeps, heap and buffers, each collected (the worker before the code, the code
loaded, the battleground built, the fight), the step over every room, the share of a core a room keeps busy, and the
process's memory with every room up and collected. A room fails if fewer than 90% of its foes alive came to the hero (`CAME_SHARE`: one husk may be held
behind a crypt's prop, as in play). Its canary is a room with no hero, run after: its foes must come to no one, or the
measure reads foes that didn't fight as foes that did.

With `--wave n` each room plays a run from wave n instead (`beginWaves`: the countdown, the wave's groups at their
gates, a boss at its wave, its code loaded as the server loads it), the party's hits dealt as the guests' come to the
host (`strikeAround`, every 0.5 s: 15% of the life of each foe within 2.5 m of a hero, 4% of every other's, as the
party's shots), its Continue voted after each wave (`continueAll`). It says the waves from and to, how many it cleared,
its kills, and each boss that came, fallen or standing; a room fails if it cleared none. Its canary is the same run
with no one striking: it must clear none. From wave 4, 90 s: both rooms reached wave 7, 3 waves cleared, the Elder
Thornheart came and fell; a step 0.13 ms at its median (the boss's first, its model built, 170 to 200 ms).

After its rooms a run follows each boss's body (each joint's own place, turn and size below its root, `bodyAt` in
`node/fightRoom.worker.mjs`, since the root moves and faces every frame even when posing in turns; never a joint's
matrix, which is composed only as something reads the joint in the world: read so, the Elder Thornheart and the
Rootmother came out posed in 0 steps, a fault of the check's alone)
and fails a boss posed in fewer than 95% of the steps it lived (`POSED_SHARE`), as a host poses a boss in view every
frame; its canary is room 1 again posing its foes in turns, as Very low does (`poseInTurns`), and must fall short, yet be seen
moving in a quarter of its steps (`TURNS_SHARE`): one that reads no motion at all reads nothing. Forest, 60 s: the Elder Thornheart (wave 5) posed in 268
of 269 steps, in turns 142; the Rootmother (wave 10) in 77 of 78, in turns 47.
From wave 15, 90 s: the Stag of Ash posed in 185 of 186 steps (in turns, 105 of 176), the Ossuary Twins in 87 of 88
and 167 of 168 (52 of 88, 127 of 168). Every run fights room 1's twin too, from its seed, and fails if its print (each
foe's kind, life and place to the millimetre, the clock, the kills: `printOf`) differs from room 1's, or if rooms 1
and 2, seeded apart, came to the same (the print's canary). Every run fights room 1's whole twin too, from its seed
with nothing cut, and fails if its print differs: what a cut takes was never read. It runs a build of its own
(`server/fight/whole.config.ts`, into `dist/whole`: the foes sculpted, the stumps too) and keeps all it builds
(`cutNothing`, `src/headless/cuts.ts`: the battleground's geometry whole, each foe's drawn attributes and rigid parts).

`--weigh <part>` fights one room and says what one of its parts made and kept (`node/fightHeap.mjs`), read off two
heap snapshots its worker writes either side of the part, each collected: its heap by kind (an object's constructor, a
closure's function, compiled code, strings), its buffers' stores apart, and those stores by who holds them, a few
holders up. The battleground and the fight are weighed on a build that keeps its names (`FIGHT_READABLE=1`), the code
as the server runs it. It's how the cuts below were found: three's node side and the heroes in the code, each foe's
rigid parts (23 meshes a Thornling, each with its vectors, matrices and closures) and the Hulks' vines kept in the
throws' pool (16 of some 100k vertices). What it can't name it says by type: the 1.2 MB of wasm memory a crypt run
holds is three's meshoptimizer, which the Twins' file loads to simplify their bones (kept: unsimplified, they'd hold
more).

Measured on the lent 4080 laptop (2026-11-28), 16 rooms of 38 foes: a step 0.5 to 1.6 ms at its median (16 rooms
at once on a CPU held to 86%; on the owner's PC, 4 rooms, 0.3 ms), about 1% of a core a room on the owner's PC; 20 MB
of heap kept a room and 9 of buffers, and 33 MB of the process's a room in the forest, 28 in the crypt, with each
worker's heap capped (`ROOM_LIMITS`; its resident memory, which reads a few MB either way from run to run at a few
rooms): 178 uncapped, V8 keeping what the build had used. A room's parts (heap + buffers): the worker 5.1 + 2.3 MB
(6.6 + 3.4 on the owner's PC: a Node worker's own, whatever its options), the code 3.6 + 0.4, the forest 7.4 + 4.3
(the crypt 4.2 + 5.1), the fight's 38 Thornlings 3.4 + 1.8; a run from wave 5 met the Elder Thornheart with 4.2 + 5.6
for its fight, the crypt's wave 15 the Ossuary Twins with 4.3 + 5.7. The battleground's and the fight's heap trade a
couple of MB from run to run, as the builders' compiled code ages out in some runs' fights and not in others': read
their sum. Each part is read collected twice, 50 ms apart (`kept` in `node/fightRoom.worker.mjs`): V8 frees a
buffer's store off the thread after the collection that let it go, and read at once the crypt's build was charged 15
MB of buffers where a heap snapshot holds 4.8, the fight after it -7. A foe kind's first foes make what the kind
shares (its geometry), each foe after it some 50 KB of its own now, its joints most of it (27 groups a Thornling, its
rigid parts taken off: `src/headless/cuts.ts`). It was 64 MB of the process a room before the server's build was
minified with three bundled into it (the code's buffers 13.5 MB, three's builds' source loaded whole), its maps made
blank, its stumps and geometry kept as their places, its kits' materials one, and no foe's hull parts made ahead; 43
then, and 33 since the code was cut to 1.0 MB (three's node side and the heroes' models out: 11.5 MB of a room's to
4.0), each foe's rigid parts were taken off, no vine was drawn (16 kept in the throws' pool, 6.5 MB of a Hulk run's
buffers) and a room loaded its wave's bosses alone (every boss's code at the first boss wave, 3.6 MB compiled:
`src/headless/AGENTS.md`). The crypt builds in 1.8 s.

On 2026-12-22, on the owner's PC with one room, the foes' surfaces were left out of the server's build
(`server/fight/bodies.ts`) and what moved its version no longer noted (`src/headless/swap/engine/api/changes.ts`):
the longest step of a crypt run from wave 15, the Twins built, 363 ms to 16 to 23; the crypt's build 450 ms to 178 to
266, the forest's 3.1 s to under 1; a room's fight 11.7 + 33.7 MB to 4.9 + 0.8 in the crypt, 9.2 + 18.9 to 3.7 + 0.7 in
the forest; the process's a room 117 MB to 57, and 87 to 44 to 54. Each came to its whole twin's fight.

Every foe of both battlegrounds' rosters
fights in Node (thornling, sporecaller, mossback, barkhulk; husk, imp, witch, brute), and a run's waves and bosses (`--wave`).

With `--pack k` a worker holds k rooms, each a V8 context of the fight built as one script
(`server/fight/vite.contexts.config.ts`, `node/fightContexts.mjs`): its own globals, so its own `G`, the script
compiled once for them all, the rooms stepped in turn at each tick. A context's global is an ordinary object
(`DONT_CONTEXTIFY`): a sandbox's is looked through on every read of a global, `Math` among them, and a forest took 20
s to build against 1.6, a step 1.4 ms against 0.2. Its worker's heap is capped for its rooms (`limitsFor`). A pack's
line says a room's share of its worker's memory, and every run says a worker's tick, its rooms' steps together: what
each of its rooms' players waits for, as one room's long step (a boss's model built, 190 ms; a crowd's first
navigation field) is every room's in its pack.

Measured on the lent 4080 laptop (2026-11-28, its CPU held to 86% and another program on it: its steps read some five
times this PC's), 16 rooms of 38 Thornlings in the forest:

| 16 rooms | The process a room | Kept a room (heap + buffers) | A worker's tick: median, 90%, most |
| --- | --- | --- | --- |
| a worker each | 43 MB | 32 + 13.5 MB | 1.4, 5.0, 374 ms |
| 4 to a worker | 37 MB | 25 + 9.6 MB | 4.7, 9.3, 339 ms |
| 16 to a worker | 39 MB | 22 + 8.4 MB | 24, 48, 1213 ms |
| a worker each, its code cut | 33 MB | 19.5 + 8.8 MB | 1.6, 6.5, 356 ms |
| 4 to a worker, its code cut | 24 MB | 14 + 7.7 MB | 7.2, 13.1, 352 ms |

A pack shares the worker (its 7 MB) and the code's source and compiled code, but each context runs the modules' top
level for itself (5 to 7 MB a room), and a room's own battleground and foes (some 24 MB) are its own either way: four
to a worker saved 6 MB a room, and sixteen no more, its tick near the server's whole 50 ms at its 90th percentile and
a room's hitch over a second for all sixteen. What a room keeps of its own is the lever, not where it's held. With
the code cut, a room's own is smaller and the worker a larger share of it: four to a worker saves 9 MB a room (a
quarter), its tick about a quarter of the server's 50 ms at its 90th percentile.
