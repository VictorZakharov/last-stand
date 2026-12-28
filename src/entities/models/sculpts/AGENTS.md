# `src/entities/models/sculpts`

A folder a foe: its rig, its body, head and gear, its colours (`tones.ts`, linear) and the list of its pieces
(`pieces.ts`), made of the kit in `../form/`. Its materials and its poses are `../<foe>.ts`.

The rules across the game are the [root AGENTS.md](../../../../AGENTS.md).

- Read [`docs/agents/foe-models.md`](../../../../docs/agents/foe-models.md) before changing a foe, and look at it with
  `npm run foes -- <foe> --watch` (`tools/foes/README.md`).
- `barkhulk/growth.ts` mirrors hanging ivy before computing normals. `sporecaller/head.ts` measures each ring of gills from its own centre. Check both sheets with `npm run foes -- barkhulk sporecaller thornheart` for faces wound against their normals.
- The husk and the witch are skeletons, the Brute is red lava under a black crust: each foe stays what it is.
- `bosses/` holds a folder a boss, fetched and sculpted with its wave alone. What its fight reads is its `rig.ts`: its
  joints' names, places and lengths stay. Read the note's section on the bosses first, and run `npm run lab -- boss`.
- The Hollow Colossus moves on the Brute's rig and the Elder Thornheart on the Hulk's: run it after changing either too.
