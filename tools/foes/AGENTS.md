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
- `road.ts` samples each hand through the brigand's cut and the outlaw's draw, release and reload. Use
  `npm run foes -- --grip` on their flat road. The default arena dais raised the floor under their boots
  and folded both knees. The quiver envelope must clear both legs by 10 mm during the draw and walk.
  Measure wrist travel too. A draw elbow aimed directly behind the arrow flipped
  the wrist by 17 cm in a frame during reload even with the hand on the nock.

- `scriptApart.ts` checks falls on the skeleton against the independent keyframes. A chain or cloth follows the pose in a later step. Compare those in `lab posetape` with Bulwark's `poses`. A fall outside the tolerance fails the studio command after it saves the pictures.
