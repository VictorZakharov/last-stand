# `src/headless`

The fight with nothing drawn, for the dedicated server (`server/fight`): the game's own fight modules, built for Node
by `server/fight/vite.config.ts` with what draws, sounds or reads the page swapped out. The game's build never imports
anything here. The rules across the game are the [root AGENTS.md](../../AGENTS.md).

- `bossLoads.ts`: Patch handlers return `waitForBosses()` when a wave starts a load. Pause replay until
  that work settles, so the boss spawns at the same simulation step on a cold restart. The native worker
  keeps loading in the background as before.
- `cuts.ts` reads `builtModel` to strip geometry at spawn. Taking `model` there tells Patch that a joint reference
  escaped and makes every walker evaluate its entire skeleton on every tick.
- `cuts.ts`: what a room cuts of what it builds once the fight no longer reads it: the battleground's geometry kept as
  its places (`placesAlone`), and each foe as it first steps (`cutNewFoes`) stripped of its drawn attributes and its
  rigid parts that nothing names (`rigidPartsOff`: its eyes, maw and spikes, the rig's chest and hips, some 23 meshes
  a Thornling, each a node of three's with its vectors, matrices and closures; a part its model or any part's user
  data names stays, and a boss keeps all of its, as what it throws and raises is pooled in its model). `cutNothing`
  turns every cut off: `lab fight` fights room 1's whole twin so, and fails if it comes to another fight.
- `fight.ts`: the entry. `openFight` builds a battleground as the game builds it (its builder, its wall sealed, its
  props rolled from the room's seed: the same as every guest's), holds the heroes as partners' copies, and gives the
  fight's modules what they read of the arena, the camera, the local hero and the profile; `spawnFoes` a crowd,
  `beginWaves` a run (`game/run.ts` itself, its UI shown to no one), `stepFight` a step as the host's game steps the
  fight (`update` in `main.ts`: projectiles, burns, the run, the foes, their separation, effects, timers), and
  `strikeAround`, `continueAll` what the guests send (a hit dealt as `onGuestHits` deals it, a vote).
- `fight.ts`, `fightPeer.ts`: the native worker consumes `openFightSteps` and `startSteps` synchronously.
  The optional Patch server steps the same build across ticks. Reject an invalid start before the first yield.
  Keep all seat changes and combat outside a partially built arena. The wall bounds its sorting by part count
  too, since a server clock can stand still in a handler. Compare both builds with `npm run patch:test`.
- `fightPeer.ts`: `openPeer(on, heroes)` takes who plays AI heroes (`AiParty`), Patch's server alone (`server/patch/aiParty.ts`).
  The native worker gives none, so a start with `ai` is refused there and none of their code is in its build.
- `fightPeer.ts`: for a rack duel, the server runs the same round clock and scoring as a host. Hero copies have
  one life point, so `pl.duelLife` is a fraction. Only falls in combat count. Hits stay between the players.
  Versus keeps the mob ids outside the hero seats. They can control a foe and see the world, never deal a hero's
  damage or bank. `npm run fight:test` checks both on the built worker.
- `fightPeer.ts`: the server's side of a room (the dedicated server's step 2): a peer of the room's that is no
  player, simulating each run's fight as a host's game does with the game's own `net/sync.ts` (the world's events and
  snapshots, the guests' hits, their choices, the foes they ask about) and `game/run.ts` (waves, loot, downs, the
  vote). The room's host starts a run with `ctl` `fight` (`net/fightServer.ts`): its party held as copies, the
  battleground built from its seed, the countdown held till every game says `inrun`. What a host reads of a partner it
  reads from the same messages: his place, his revive key and whether he's in the run (`pl`: he counts as in it till
  his game first says he is, as he readies it), his fall (`ev`'s `died`), his hits (`dmg`), his choices (`ctl`). The
  wire is its holder's (`PeerWire`): `lab coop --scenarios server` carries it as the pages' local link
  (`tools/lab/node/coopServer.worker.mjs`, stepped at 30 Hz on the lab's clock), the service will as the relay's
  socket. `clearWave` is a harness's.
- `heroCopy.ts`: a hero as the server holds him, a partner's copy (`local` false), as a host's game holds a guest's:
  each game moves and judges its own hero, so what the fight would do to his life or body is his game's, and the copy
  takes it and leaves it. What a host rules of a partner it rules here too: his fall as his game reports it
  (`die`, which tells the run), his going down, bleeding out and being raised. Only what the fight's modules read or
  call of a hero (his class too, for the loot rolled for him). It is cast to `Player` unchecked, so a new method the fight calls
  of a hero (`Player.pushOff`, in `world/collision.ts`) typechecks and throws here: add it, and run `npm run fight:test`.
- `swap/core/webgpu.ts`: `core/webgpu.ts` with nothing drawn: no place's point lights handed to an engine, no
  pipelines made, and `gpuDone` waits for nothing.
- `page.ts`: the little of a page the fight's modules read as they load (an address, a window's size, storage in
  memory, a blank canvas, an empty stylesheet), imported first. Nothing here draws.
- `swap/entities/corpse.ts` leaves the fall to the pages. The server cancels actions, runs death hooks and
  emits the kill with its impulse once. Remove the actor on its next update. Never keep a corpse for
  fields or explosions. `swap/fx/particles.ts` rejects spawns even in a model's optional update callback.
  Removing decoration changed subsequent seeded rolls from older builds. Both servers must agree within
  a build and recovery rejects older builds by their content id.
- `swap/entities/models/heroCuts.ts` skips hero costume replay. Keep the foe builders and the geometry used by gameplay.
- `swap/engine/api/changes.ts`: nothing is noted of what moved its version, as no stage ever takes it. Noted, every
  geometry and material a room had made was held for its whole life: 27 MB of buffers once a crypt was built, and more
  with each foe.
- `swap/<path>`: a module standing in for `src/<path>` in the server's build alone (the plugin in
  `server/fight/whole.config.ts`), each export typed as the real one's (`typeof Real.name`), so the typecheck fails
  where the two drift apart and the bundler where a swap lacks an export the fight imports. A swap is for what draws,
  sounds, belongs to the local hero alone (his profile, his records, his ale) or readies what only a guest asks
  for (`game/biomeReady.ts`: the server is the host, and builds its battleground as a run starts); what the fight
  decides stays the game's own module. A gameplay function living in a drawing module is moved out to a light one
  instead (`inYard` to
  `data/village.ts`, `HERO_RADIUS` to `data/balance.ts`), the old module re-exporting it. A swap may import the
  module it stands in for, to keep what the fight reads of it (`world/stump.ts`: the game's sculpt, its corners'
  places alone).
- **What a room keeps is weighed** (`lab fight`'s parts line; what a part holds, by kind and by who holds its buffers,
  `lab fight --weigh <part>`; its code by source, `lab fight`'s first lines): a swap that cuts it says what it cut.
  The code was 2.5 MB of minified source, every room's heap holding its text and what of it ran compiled: three's WebGPU
  build and node language (a stand-in for them, gone with three) and the heroes' models, hands and heads (`swap/entities/models/index.ts`:
  the server builds no hero) took it to 1.0 MB, a room's code 11.5 MB to 4.0. `swap/fx/vine.ts` draws no vine (the
  throws' pool kept 16, 6.5 MB of a Hulk run's buffers), and `swap/game/bossReady.ts` loads the wave's bosses alone, as
  the game readies them (every boss's code was loaded at the first boss wave, 3.6 MB compiled, the Twins'
  meshoptimizer's wasm among it in a forest room). What a room can't shed is a Node worker's own, 5.3 MB of heap and 3.1
  of buffers whatever its options; and the builders' compiled code (2.4 MB in a forest room) V8 drops as it ages, after
  six major collections in which it didn't run, which a long-lived room reaches and a measure of seconds doesn't
  (`--bytecode-old-age=1` showed 1 MB of it). `core/pbr.ts`
  makes every map one blank pixel (the forest's floor alone allocated some 30 MB a build, which took 3.3 s and now
  1.7), and `world/stump.ts` keeps the stumps' corners' places alone (their normals and uvs were 3 of the 5 MB the
  eight sculpts kept); `openFight` strips every geometry of the battleground to its places once it's built and sealed
  (`placesAlone`, the wall's own copies too, `Wall.geometries`), and each foe's to its places and its skin's bones
  as it first steps (`stripNewFoes`). A foe drew some 10 materials of its own (`core/materials.ts` hands every kit one
  plain material, each kit its own uniforms), and its kind made its aim's hull parts as its first foe was built
  (`entities/models/hulls.ts`: no `readyHulls`, some 4,500 parts a Thornling, 3 MB of a kind's first foes): a crowd's
  38 Thornlings 11.4 MB of heap to 5.8. Read what's kept, not what's made: a build's garbage costs a room nothing once
  collected, a probe by `WeakRef` counts all it made as alive until its job ends (let a turn pass before collecting),
  a store let go is freed off the thread a moment after its collection (collect again after it), and a heap snapshot's
  sums per foe hold what its kind made once (weigh the second crowd of a kind against the first).

## Gotchas

- **The fight's state is module-wide** (`G` and its modules' own), so one fight runs to a thread: the server runs a
  room in a worker of its own. A room keeps some 20 MB of heap and 9 of buffers and holds 33 MB of the process with its
  worker's heap capped (`ROOM_LIMITS` in `tools/lab/node/fightRooms.mjs`), about 1% of a core at 20 steps a second
  (`lab fight`).
- **A boss's code lands when its machine allows** (`bossLoads.ts`): imported as the room steps on, the step its boss
  comes at followed how busy the lent PC was, and one of two rooms fought from one seed met its Colossus a step later.
  The server doesn't mind (the host decides when its boss comes and tells the guests); `lab fight` waits out each load
  before its next step, so its twins stay exact.
- **Every foe is posed every step, as a host whose foes are in view poses them** (`posing.ts`, read by the quality
  swap as the level: High). Nothing is in view on the server (the camera far under the ground, `unseeing`), and at
  Very low, the level it read before, an unseen foe was posed one step in two: a boss's attack read from its bones
  (the Stag's antler tips, the Twins' throwing hand) read them as its last turn left them. `lab fight --wave` follows
  each boss's body step by step: the Stag posed in 185 of the 186 steps it lived, the Twins in 87 of 88 and 167 of
  168 (the one its first), and its canary, posing in turns again, 105 of 176. A crowd's step costs 0.28 ms at its
  median against 0.2 in turns, a room still about 1% of a core.
- **A room's every roll is its seed's** (`openFight`: `Math.random = mulberry(seed)`, the room's own thread's or
  context's): `lab fight`'s twin of the first room, fought from its seed, comes to the same foes, lives, places, clock
  and kills, a boss's chunk and all, and the rooms seeded apart to others. The clocks the fight reads
  (`performance.now` in `hurtProp`, `Date.now` for an item's uid) pace its messages and its look alone.
- **A boss's code is a chunk loaded as it runs** (`entities/bosses.ts`): the loop must give its thread back (the
  server's tick, `lab fight`'s `TURN_EVERY`), or the import never lands and the boss never comes.
- **A boss's model is built as it comes**, its joints alone (`server/fight/bodies.ts`): sculpted whole, the Twins' two
  took 320 to 360 ms of a crypt room's step.
- A run whose room host leaves mid-run goes on, the
  fight still the server's and the room the next player's (`src/net/hostHandover.ts`): the server takes the next
  run's start from whoever starts it once its host is gone (`left`, `start`). The service, its worker a room, its refusal by headroom,
  the create page's box and the deploy are `server/fight/AGENTS.md`.
