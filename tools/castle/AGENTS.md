# `tools/castle`

The castle studio (`README.md`): `castle.mjs` the command, `studio.html` and `studio.ts` its page, `views.ts` where it's
looked at from, `checks.ts` its faults looked for (`walk.ts`, `faces.ts`). What it pictures: `src/world/castle/AGENTS.md`.

The rules across the game are the [root AGENTS.md](../../AGENTS.md), the tools' [tools/AGENTS.md](../AGENTS.md).

- It boots the engine and one place, never the game. Import nothing on its page that starts the game.
- The page hands the room's own floor to `setRelief` as the game does: without it the default dais lifted whoever walked
  over the middle, his knees bent in the air.
- `motion` reads each tool through the first strokes, including two shield contacts per recruit and
  the quartermaster's cloth in blade coordinates. It then runs every walker for 130 s at 30 Hz, checks each
  stop is reached, and catches jumps and invalid poses. For a page's or guard's portrait use `page-up` or
  `guard-up` to select the gallery instead of the hall.
  The named meshes are the same ones used in play. The keep check also switches from downstairs to upstairs
  between views to check the cut. `check` alone seats nobody.
- Two runs side by side take a port each, from the process's id.
