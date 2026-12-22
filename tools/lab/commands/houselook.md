# `lab houselook`

The outside of the village's houses from cameras that never move, by day and by night.

```bash
npm run lab -- houselook                                   # every house, every camera, 11:00 and midnight
npm run lab -- houselook --houses tavern --views front,eyes --hours 11
npm run lab -- houselook --houses tavern --ab              # beside main
npm run lab -- houselook --canary                          # a post stood in every path: each must be caught
```

- **Houses:** a room's id (`records`, `tavern`, `library`, `merchant`) or a cottage's index in `COTTAGES`; the living
  room's wing is pictured only when it's asked for (`8`).
- **Cameras:** `front`, `corner`, `eyes` (a hero's eyes on the path), `end` (its gable) and `over` in the cottage's own
  frame (`CAMERAS` in `page/houseLook.ts`), its roof drawn whole; `top` is the game's own view from above, its roofs
  thinned as the game thins them.
- **Counts:** each frame's draws and triangles by the engine's own counts; the sun's kept shadow map is not in them.
- **Paths:** a body stood every 0.4 m along each path to a door, which nothing may push it more than 25 cm off.
