# `tools/lab/choreo`

`lab choreo`: a move as a stick figure, drawn in Node from the keys the game plays, with no engine, page or armour. The
place to decide how a move goes (its timing, weight, steps and the weapon's path) before it's judged in the game.

The rules across the game are the [root AGENTS.md](../../../AGENTS.md), the lab's own [`tools/lab/AGENTS.md`](../AGENTS.md).

| Module | What it does |
| --- | --- |
| `skeleton.mjs` | the Warrior's joints built in Node by the game's `buildHumanoid`, and a pose read off them as points (`Frame`) |
| `chain.mjs` | the Sword's chain as frames: the game's keys (`models/swordChain.ts`), the hand and feet reached for, the steps |
| `mocap.mjs` | a motion-capture clip as the same frames, to hold a move against |
| `readings.mjs` | what a move's frames say: the order hips, chest, hand and tip reach their fastest, his weight over his feet |
| `wrist.mjs` | the sword arm posed as the game does, and how far past its range the wrist is |
| `fit.mjs` | a cut's keys moved as little as they can be to where the wrist can hold the sword (`--fit <link>`) |
| `draw.mjs` | frames drawn: a strip of moments in each view, and the clip |

- `--ready <strike|all>` shows a held strike raised, held and let go in place of the chain.
- **The figure passing says nothing of the game's view**: what a body hides, the trail and the armour are the game's to
  show (`lab cleave --encounter yard`). A move is decided here, then filmed there.
