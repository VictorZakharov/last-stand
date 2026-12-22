# `src/entities/models/sculpts`

A folder a foe: its rig, its body, head and gear, its colours (`tones.ts`, linear) and the list of its pieces
(`pieces.ts`), made of the kit in `../form/`. Its materials and its poses are `../<foe>.ts`.

The rules across the game are the [root AGENTS.md](../../../../AGENTS.md).

- Read [`docs/agents/foe-models.md`](../../../../docs/agents/foe-models.md) before changing a foe, and look at it with
  `npm run foes -- <foe> --watch` (`tools/foes/README.md`).
- The husk and the witch are skeletons, the Brute is red lava under a black crust: each foe stays what it is.
- The Brute's rig also builds the Hollow Colossus (`../colossusBody.ts`), the Hulk's the Elder Thornheart
  (`../thornheartBody.ts`): `npm run lab -- boss` after changing either rig.
