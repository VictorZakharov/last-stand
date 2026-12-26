# `tools/castle`

The castle studio (`README.md`): `castle.mjs` the command, `studio.html` and `studio.ts` its page, `views.ts` where it's
looked at from, `checks.ts` its faults looked for (`walk.ts`, `faces.ts`). What it pictures: `src/world/castle/AGENTS.md`.

The rules across the game are the [root AGENTS.md](../../AGENTS.md), the tools' [tools/AGENTS.md](../AGENTS.md).

- It boots the engine and one place, never the game. Import nothing on its page that starts the game.
- The page hands the room's own floor to `setRelief` as the game does: without it the default dais lifted whoever walked
  over the middle, his knees bent in the air.
- `motion` steps the seated room for 135 frames and reads the tools in world or horse-head coordinates.
  The named meshes are the same ones used in play. The keep check also switches from downstairs to upstairs
  between views to check the cut. `check` alone seats nobody.
- Two runs side by side take a port each, from the process's id.
