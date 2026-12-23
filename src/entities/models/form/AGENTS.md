# `src/entities/models/form`

The kit the foes' sculpts are made of (`../sculpts/`): a body as one field, bones, hands, jaws, eyes, teeth, horns, cloth,
moss, locks of hair, veins, plates; each file's header says what it makes. `sculpts.ts` and `sculpt.worker.ts` make every
foe's pieces in workers as the game loads, `lay.ts` lays them on a model, `pieces.ts` says what a piece is.

The rules across the game are the [root AGENTS.md](../../../../AGENTS.md).

- Read [`docs/agents/foe-models.md`](../../../../docs/agents/foe-models.md) before changing a foe: the round, what each
  foe must stay, the traps.
- Everything here but `sculpts.ts` and `lay.ts` runs in a worker: no page, no canvas, no materials.
- A build is the same every time (seeded noise, never `Math.random`): the pieces are kept across visits by content.
- What a second foe needs goes here, out of the first one's folder.
- A change here reaches every creature that uses the piece: picture them all again (`npm run foes`, `npm run foes --
  bosses`) and compare their triangles before and after.
