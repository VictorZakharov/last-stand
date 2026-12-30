# `server/fight`

The dedicated server's fight: the game's fight built for Node (`vite.config.ts`: `src/headless/fight.ts`, its drawing
side swapped out, `src/headless/AGENTS.md`), into `dist/` (ignored by git). `npm run lab -- fight` builds it and runs
rooms of it in worker threads, timed and judged (`tools/lab/commands/fight.md`); `npm run fight:build` builds it
alone. The fight service (`service.mjs`) joins co-op rooms as their fight's server, a worker a room, and Dokci deploys
it beside the relay. The rules across the game are the [root AGENTS.md](../../AGENTS.md),
the servers' [`server/AGENTS.md`](../AGENTS.md).

- `bodies.ts`: the server's build takes each foe's drawn surface out of its model as it is compiled, its joints, poses
  and seeded draws kept. `animatePose` needs `foePose` on both server builds. Only `glowLook` becomes a no-op.
  A boss's sculpting was a step of 363 ms as the Ossuary Twins came and 63 with the
  Thornheart, which every game of the room waited through: 16 to 41 and 20 to 29 now, and a room's fight keeps 6 MB in
  the crypt where it kept 45 (part of it `swap/engine/api/changes.ts`: `src/headless/AGENTS.md`). How far each body reaches is measured on the game's own models as the server is built
  (`gameBodies.ts`, `measure.ts`; read by `bodySizes.ts`), and so are the forest's eight stumps (`stumps.ts`, 3 s of a
  battleground's build to under 1). `whole.config.ts` is the build with nothing cut: `lab fight` fights room 1's whole
  twin on it, from its seed, and fails if the two come to other fights, and the Patch build is held to it too
  (`server/patch/native.test.mjs`). `server/patch/bodies.test.mjs` holds every foe's joints against the game's.
- `crowd.ts` is shared by the two deployed servers through `bodyAlone`. Both use the CPU crowd path. A direct import
  of the renderer's palette or clip code would require the browser bindings in a headless room. The uncut worker
  stays independent for the comparison tests. Check the deployed build with `npm run fight:test`.
- `fullMesh.ts`: the worker keeps the full bone meshes. Loading the Twins used to import
  `meshoptimizer/simplifier` at runtime. Only a checkout has the package. The image has the bundle alone.
  The build now checks every chunk's static and dynamic imports. Check the Twins with
  `npm run lab -- fight --biome crypt --wave 15 --rooms 1 --seconds 100`.
- `gameBodies.ts` and `prepared.ts` compile poses while measuring each foe. Preserve the measured order of action names.
  Both servers take the generated simulation section of `bulwark.js` alone. A build with browser code reached 1,546,873
  bytes in Patch, over its 1 MB limit. The whole reference worker still compiles its own scripts.
- `whole.config.ts`: the server's build but for its cut bodies (`vite.config.ts` adds them). Its plugin resolves every import of `src/<path>` to
  `src/headless/swap/<path>` where one stands. Only fight builds define `import.meta.env.FIGHT_SERVER`.
  Guard the whole cosmetic block, including argument preparation. Every chunk is checked for the throwing
  particle and corpse stubs, including the uncut reference build and Patch. Never mark those calls pure.
  The server and page both use `scripts/ezTree.ts` to build the
  Thornwood with Bulwark. The server once resolved ez-tree's peer to real Three.js and bundled its core. Sharing
  the page's adapter cut the worker from 1,226,192 to 1,075,277 bytes. A build fails on any Three.js module,
  including an external import. `lab fight` checks the source maps for it too and holds the 1.25 MB budget.
  `FIGHT_READABLE=1` keeps names for `lab fight --weigh`.
- `vite.contexts.config.ts`: the same build as one script with no imports (`dist/contexts/fight.cjs`, the boss chunks
  inlined), for rooms run as V8 contexts of one worker (`lab fight --pack`). Built after `vite.config.ts`, whose build
  empties `dist/`. Packed four to a worker, rooms held 37 MB of the process each against 43 a worker each (24 against
  33 since the code was cut, the worker a larger share of a room), and a worker's tick is every room's in it: one room's long step (a boss's model built) holds up all of them
  (`tools/lab/commands/fight.md`). A worker a room stays the plan; packs at most a few rooms if memory runs short.
- `service.mjs`: a room past four may hold two of its workers (`n` 1 keys the second `<room>#1`), one for each
  portal group of a room of eight (`src/net/AGENTS.md`'s `session.ts`); a server sends its `w` to its own
  seats' party alone, a list the relay (v5) copies to each.
- `service.mjs`: **its `/health` says its rooms in play for Dokci**, always (0 too) as `"dokci": "dokci-finishing: N
  rooms"` (`healthAnswer`): the compose's health check prints the answer into Docker's health log, and Dokci reads the
  last `dokci-finishing: COUNT WORD` of the latest probe (Dokci's ADR 0185) to show what an old service stopped by a
  deploy is still finishing, and to hold a preview's memory until it's done. The HTTP server stays open after the
  first SIGTERM until the last room is left, so the count goes down to the last; the answer stays short (Dokci keeps
  the output's tail alone). `test/health.test.mjs` reads it with Dokci's own pattern (a canary: without the field
  it reads nothing). Keep the line's form, or Dokci shows nothing.
- `service.mjs`: the service, one socket to the relay (`/fight/service`, its first message the token, `FIGHT_TOKEN`:
  `server/relay/fights.mjs`). A room's host asks (the create page's Dedicated server box); the relay asks the service
  (`open`), which takes it while its headroom allows and answers yes, or no with the reason, which the host's game
  says (its own game then runs the fights, as without the box). A room taken is a worker of its own
  (`room.worker.mjs`, its heap held as `lab fight` holds it). Run as the deploy's process it serves `/health` (its
  rooms, its cores' share, whether it would take one), and with no token takes nothing and says so. A deploy starts
  the new service beside the old (Dokci's start-first), so its `auth` says when it started (`started`) and **the
  relay keeps the service started last**: a later one takes over (the older's socket closed `replaced`), an earlier
  one is turned away (`older`, 4009), one that says nothing counted as started at 0. The older then only finishes its
  rooms (`replaced` in its health) and tries again every 10 s, let back in only once the later one is gone. **Stopped**
  (its first SIGTERM: Dokci sends it once the new one serves, and leaves it the compose's `stop_grace_period`, 1 h,
  without holding the deploy, Dokci's ADR 0179) it takes no new room and each room's worker leaves its room once no
  run is under way there (`finish`, its phase '' or over, checked each second), so a run is never handed over
  mid-fight by a deploy; the room's host then asks for a server again and its next run is the new one's
  (`src/net/session.ts` `peerLeft`), and the service exits once its last room is left (`finishing` in its
  health). A second signal, or SIGINT, closes it as below, as Docker's stop at the end of the grace does. Closed,
  it asks each room's worker to leave its room (`leaveRoom`: its socket closed as a peer leaving, so the room hears
  it at once, where a dropped one is held for the relay's 8 s grace), and a run under way goes on, its fight the
  room host's game's (`src/net/fightTakeover.ts`). The
  first way, the relay let the last to connect in and a replaced service stayed off for good: the old service of
  #1387's deploy, from before that rule, took the relay back 2 s after the new one came, and the new one stayed off,
  so once the old one stopped no service was left (`test/service.test.mjs`, on a real relay). `startService`
  runs it in-process for the lab (`emptyS`, `faults.admitAll`: the canary).
- `room.worker.mjs`: one room's fight, the server's build's `openPeer` (`src/headless/fightPeer.ts`) joined to the
  room through the relay as its server's peer (`&fs=1`, the token its first word), stepped at 30 Hz in steps of at
  most 0.1 s. Each second it tells the service its steps' busy time and their 90th percentile, and around a run's
  start that a battleground is building. It ends after 30 s with no player in the room, or when the relay closes it.
- `headroom.mjs`: **refusing rooms by measured headroom, never a fixed count** (from the owner: "decline new rooms if
  its under heavy load already... to ensure good experience for existing players"): the rooms' busy time over the
  last 60 s against the cores' (refused at 70%, open again under 60%), any room's 90th-percentile step over 25 ms,
  free memory under two rooms' and a margin, and battlegrounds building at once capped at half the cores. The cores and
  memory are the container's (cgroup v2), else the machine's. Unit tests: `npm run fight:test` (the PR checks run them).
- **The deploy** (`Dockerfile`, the `fight` service in `server/relay/compose.yaml`): built from the repo's root (the
  root's `.dockerignore` lets in this folder's modules and config), the server's build made in the image; the
  runtime is Node with `dist/` and the three modules, no packages (the build is self-contained). No route: it reaches
  the relay inside the stack (`RELAY_URL`), the relay and it sharing Dokci's `LS_FIGHT_TOKEN`; unset, no room is
  offered a server. Its limits are 1 core and 512 MiB (the owner's first step: some 7 rooms of 38 MB over its own
  77 before it refuses), and Dokci caps every service at the environment's ceiling (`resources` of `production` in
  `.dokci/project.yaml`, 0.5 core and 128 MiB by default): under the default it had 51 MB free and refused every
  room, so a raise is made in both places. `npm run lab -- fightservice` plays it end to end.
