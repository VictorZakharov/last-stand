# Patch server trial

The root AGENTS.md and server/AGENTS.md apply. This is a local build and SDK contract test for the optional
Patch target. The ordinary web build, fight worker and deployments do not read this folder.

- `crowd.ts` keeps JS enemy movement, separation and poses. The native worker has no WASM host and its
  bodyAsOne swap returns no swarm data. Keep the first rig build, even for unpooled foes, for its seeded draws.
- `display.ts` skips the atlas, health bar art and camera fades. Keep the game's floatText random offsets,
  dummy meter presence and the material flags the arena wall reads. Check collision before adding a blended
  fade kind to a battleground.
- `keys.ts` shares repeated property names as constants in the minified fight before hashing. Keep the keys
  themselves intact for computed reads, network messages and recovery. Readable lab profiles skip this pass.
- `link.ts` adapts a private SDK room to the game's Link. `openPatchLink(window.patch, { max }, hooks)`
  creates one, `{ code }` joins. Use the returned code, wait for the server hello and handle a live change
  of host separately from a departure. A lost link must close the session. No native relay or local fight
  fallback. The adapter is tested locally and still needs the separate player build and session hooks.
  One flush per 40 ms combines the newest position, group report and mob controls into one stream packet.
  A long target list uses the reliable queue. One ordered batch holds up to 64 packets or 15,000 bytes.
  A larger individual message or more than 256,000 queued bytes closes the link. Test full gear, large
  banks and group starts before the sandbox trial.
- `presentation.ts` omits player-facing text and shaders during the Patch build and evaluates the shared
  protocol at build time. It reads the tree presets from crypt.ts and forest.ts. If another module starts
  choosing presets, include it too. Keep terrain geometry, random draws and CPU pose scripts. The size test counts
  all the emitted JS together against a decimal MB ([server limits](https://docs.patch.gg/llms.txt)).
- `recovery.js` keeps the fight command and the validated inputs needed to reproduce the simulation.
  Replay up to four steps and 96 inputs per tick, discarding historical sends. Compare the last full world
  and referee state before resuming. A fresh fight needs its own clock and foe ids. Changes to the simulation
  or handlers invalidate existing saves. A missing record, a mismatch or two interrupted attempts cancel once.
  Stop recording past 1,800 steps, 12,000 inputs or 400,000 bytes. The live fight continues. Never use a
  partial log. The [SDK](https://docs.patch.gg/game-sdk) can lose the most recent second of changes.
- `room.js` implements the server handlers. Keep SDK room and player handles inside their handler. Only plain
  data belongs in room.memory. This trial handles a single party. Clients should pause combat on
  `fight-recovering` until `fight-ready` (interrupted setup) or `fight-resumed` (ongoing match).
  A validated start reserves the room while loading. A builder piece gets three ticks of budget, the wall up
  to three pieces a tick. Clocks can stand still within a handler. Keep each step bounded by work. Only the
  last placement, ready and exit per member survive setup. Combat starts a tick after `fight-ready`.
- `route.js` routes both SDK channels. Patch's message handler receives even private sends. Use the SDK's
  player id, honor recipient lists and keep the referee (`$fight`) separate from players. Server messages
  reach the page with a null sender. A forwarded peer message carries its server-assigned sender inside.
  The link tests use the emitted server and in-memory SDK calls. The 64-seat test checks a single round of
  updates. Sustained traffic needs its own test.
- `stumps.ts` uses girths and heights measured from the game's eight real sculpts by the Vite config.
  Their own fixed seeds make the sizes independent of the run. Rays and top grids can still ask for the
  original positions. The first such read costs a sculpt, so profile it if a new foe starts making those reads.
- `vite.config.ts` reuses the worker swaps, inlines the boss chunks and scopes the fight's globals to one
  factory call. Keep real gameplay in the shared modules. No runtime code generation or Node imports in the output.

`npm run patch:server` builds into this folder's ignored dist/server. `npm run patch:test` type-checks the
adapter, tests it with the generated handlers locally and rebuilds the native worker for comparison in both arenas. `npm run lab -- patch`
reports local cold room CPU for a hero and 63 waiting mob players. Use `--profile` to find costly steps and
`--recover` for a fresh process restored from JSON. Do not publish this experiment. Long runs, durable
rewards, the player build and live sandbox limits need verification first.
