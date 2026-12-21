# Patch player and server trial

The root AGENTS.md and server/AGENTS.md apply. Build both halves locally with `npm run build:patch`.
The ordinary web build, fight worker and deployments do not read this folder.

- `check-player.mjs` checks the final tree, including both renderers, local typefaces and the combined
  size of the server files. Use `npm run build` too before comparing the two builds in the lab.

- `crowd.ts` keeps JS enemy movement, separation and poses. The native worker has no WASM host and its
  bodyAsOne swap returns no swarm data. Keep the first rig build, even for unpooled foes, for its seeded draws.
- `display.ts` skips the atlas, health bar art and camera fades. Keep the game's floatText random offsets,
  dummy meter presence and the material flags the arena wall reads. Check collision before adding a blended
  fade kind to a battleground.
- `frames.ts` is shared by the player and the emitted server. A reliable batch has a local budget of
  15,000 UTF-8 bytes. Split larger packets at character boundaries, leaving space for the JSON escaping
  of each piece. One packet can reach 120,000 bytes. Check count, order, size and a five-second deadline.
  Never persist partial packets, or hand them to the referee or a player. A broken transfer closes that
  seat. Forwarded peer messages must pass the usual permissions after assembly.
- `keys.ts` shares repeated property names as constants in the minified fight before hashing. Keep the keys
  themselves intact for computed reads, network messages and recovery. Readable lab profiles skip this pass.
- `link.ts` adapts a private SDK room to the game's Link. `openPatchLink(window.patch, { max }, hooks)`
  creates one, `{ code }` joins. Use the returned code, wait for the server hello and handle a live change
  of host separately from a departure. A lost link must close the session. No native relay or local fight
  fallback. The session discards callbacks from superseded opens and pauses combat during setup and recovery.
  One flush per 40 ms combines the newest position, group report and mob controls into one stream packet.
  A long target list uses the reliable queue. One ordered batch holds up to 64 packets or 15,000 bytes.
  The queue closes at more than 256,000 bytes, including framing. Send each welcome roster once plus
  the explicit id assignments. Deriving those from the roster would reserve players who already returned.
  The 63-reservation test dropped from 167,185 to 5,440 bytes. Keep the native welcome format in session.ts.
  A restored save can predate events already seen by a page. Keep its highest clear, next, drop and
  wave reward counts across recovery. Only a new fight-ready resets them. Retry a choice only for the
  same clear. These counters last for one open link. They do not prove a permanent bank deposit.
- `player.config.ts` starts from the web config but serves play.html as index.html in this folder's
  ignored dist. The player build goes first because it clears that folder. The SDK provides rooms at
  runtime. Never switch a web build to Patch with a query parameter. Keep cloud, stats, uploads and the
  PWA off in this target. Include the licenses with the local fonts.
- `player.ts` replaces net/transport for the optional player. Only private rooms and one server fight
  at a time. Run `npm run lab -- patch --player` to exercise the built pages through a local SDK stand-in,
  including a change of host, a party starting at the message boundary and a lost room. The pictures
  under tools/lab/out/patch-player compare the two builds. The hosted sandbox needs its own test.
- `presentation.ts` omits player-facing text and shaders during the Patch build and evaluates the shared
  protocol at build time. It reads the tree presets from crypt.ts and forest.ts. If another module starts
  choosing presets, include it too. Keep terrain geometry, random draws and CPU pose scripts. The size test counts
  all the emitted JS together against a decimal MB ([server limits](https://docs.patch.gg/llms.txt)).
- `recovery.js` keeps the fight command and the validated inputs needed to reproduce the simulation.
  Replay up to four steps and 96 inputs per tick, discarding historical sends. Compare the last full world
  and referee state before resuming. A fresh fight needs its own clock and foe ids. Changes to the simulation
  or handlers invalidate existing saves. A missing record, a mismatch or two interrupted attempts cancel once.
  Rack duels save the referee every 30 steps and replay only the tail, including inputs between ticks.
  Rebuild the arena, remove the departed seats, restore the checkpoint and verify before resuming.
  The 60-second cutoff still applies to waves. A journal also stops at 12,000 inputs or 400,000 bytes.
  The live fight continues. Never use a partial log. The [SDK](https://docs.patch.gg/game-sdk) can lose
  the most recent second of changes.
- `room.js` implements the server handlers. Keep SDK room and player handles inside their handler. Only plain
  data belongs in room.memory. This trial handles a single party. Clients should pause combat on
  `fight-recovering` until `fight-ready` (interrupted setup) or `fight-resumed` (ongoing match).
  A validated start reserves the room while loading. A builder piece gets three ticks of budget, the wall up
  to three pieces a tick. Clocks can stand still within a handler. Keep each step bounded by work. Only the
  last placement, ready and exit per member survive setup. Combat starts a tick after `fight-ready`.
  During recovery keep in-flight falls in duels and choices on a cleared wave. Count rewards by clear
  because their timers can still fire after Continue. Number ordinary drops by the wave's start. Rebuild
  these counters even on silent replay. The event is `clear`, the phase is `cleared`.
- `route.js` routes both SDK channels. Patch's message handler receives even private sends. Use the SDK's
  player id, honor recipient lists and keep the referee (`$fight`) separate from players. Server messages
  reach the page with a null sender. A forwarded peer message carries its server-assigned sender inside.
  The link tests use the emitted server and in-memory SDK calls. The 64-seat test sends partner and
  referee updates for ten simulated seconds plus controls for one possessed foe. It checks routing and
  player send counts. Measure actual delivery, backpressure and CPU separately on Patch.
- `stumps.ts` uses girths and heights measured from the game's eight real sculpts by the Vite config.
  Their own fixed seeds make the sizes independent of the run. Rays and top grids can still ask for the
  original positions. The first such read costs a sculpt, so profile it if a new foe starts making those reads.
- `vite.config.ts` reuses the worker swaps, inlines the boss chunks and scopes the fight's globals to one
  factory call. Keep real gameplay in the shared modules. No runtime code generation or Node imports in the output.

`npm run patch:server` builds into this folder's ignored dist/server. `npm run patch:test` type-checks the
adapter, tests it with the generated handlers locally and rebuilds the native worker for comparison in both arenas. `npm run lab -- patch`
reports local cold room CPU for a hero and 63 waiting mob players. Use `--profile` to find costly steps and
`--recover` for a fresh process restored from JSON. Do not publish this experiment. Long runs, durable
rewards and live sandbox limits need verification first.
