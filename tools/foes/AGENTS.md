# `tools/foes`

The foe studio (`README.md`): `foes.mjs` the command, `studio.html` and `studio.ts` its page, `pieces.worker.ts` the pieces
sculpted several at once, `sheets.mjs` the sheets, `outlines.mjs` an outline measured against the reference's,
`references.mjs` and `briefs/` the references Codex makes, `table.mjs` a PR's table. How a foe is remade with it:
`docs/agents/foe-models.md`.

The rules across the game are the [root AGENTS.md](../../AGENTS.md), the tools' [tools/AGENTS.md](../AGENTS.md).

- It boots the engine and a foe alone: the whole game took 55 to 95 s to picture one, this 4 to 14. Import nothing on
  its page that starts the game.
- A burst of saves is pictured once, 0.9 s after the last: shorter, an edit script's half-applied files were pictured.
- The picture is of the foe drawn whole. Past the nearest 16 a kind is drawn by its copies, whose look is another
  (`src/engine/looks/swarm.ts`): look at both.

- `scriptApart.ts` checks falls on the skeleton against the independent keyframes. A chain or cloth follows the pose in a later step. Compare those in `lab posetape` with Bulwark's `poses`. A fall outside the tolerance fails the studio command after it saves the pictures.
