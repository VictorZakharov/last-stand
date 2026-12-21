# Patch server trial

The root AGENTS.md and server/AGENTS.md apply. This is a local build and SDK contract test for the optional
Patch target. The ordinary web build, fight worker and deployments do not read this folder.

- `presentation.ts` omits player-facing text and shaders during the Patch build and evaluates the shared
  protocol at build time. Keep the terrain geometry, random draws and CPU pose scripts. The size test counts
  all the emitted JS together against a decimal MB ([server limits](https://docs.patch.gg/llms.txt)).
- `room.js` implements the server handlers. Keep SDK room and player handles inside their handler. Only plain
  data belongs in room.memory. This trial handles a single party. Losing the live simulation cancels the fight.
  The [SDK](https://docs.patch.gg/game-sdk) can restart it at any time, so a release needs checkpoints.
- `vite.config.ts` reuses the worker swaps, inlines the boss chunks and scopes the fight's globals to one
  factory call. Keep real gameplay in the shared modules. No runtime code generation or Node imports in the output.

`npm run patch:server` builds into this folder's ignored dist/server. `npm run patch:test` builds and tests
the generated handlers locally and rebuilds the native worker for the Thornwood comparison. Do not publish
this experiment. Recovery, the client transport and live sandbox limits need verification first.
