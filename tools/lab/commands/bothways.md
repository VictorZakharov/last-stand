# `bothways`

`npm run lab -- bothways [--class mage|warrior|ranger] [--distance 3] [--why] [--canary]`

Whether a gear change shows anything of a hero but the gear. A hero is drawn merged (`models/heroAsOne.ts`) nearly
always, and a piece whose gear changes is drawn on its own till he is merged again, 24 frames on. Every one of his
pieces was once drawn so at each change, and the pieces and the merged body didn't look alike: the cords round the
Warrior's wrists went, the mage's tattoos, the eyes sharpened, and all came back
([`docs/agents/hero-cost.md`](../../../docs/agents/hero-cost.md)).

He stands still in a run, the game's time held, seen from `--distance` (3 m, the over-the-shoulder view's), wearing
every piece there is to take off. Run it once a class.

## What it says

- **From each side** (front, left, back, right): how many of his pixels are apart between him merged and him in his own
  pieces, and which pieces they lie on, as the engine says what shows at each pixel (`page/seen.ts`). A pixel is apart
  past 12 levels of 255 in a channel from every pixel within one of it in the other frame, so an edge a rung moves by
  less than a pixel isn't. `merged drawn twice` is the reading's noise. Read in all his gear, then in none of it
  (`bare front`...): his bare arms, and what hangs under his mail. The line under it reads him merged against **every
  triangle** of his pieces: what the rung he's drawn from loses of him. Held to the pieces as they're played alone, a
  piece no slot merges is on the same rung both ways: the mage's face, coarse on both, read as nothing apart.
- **Pieces drawn as nothing**: any piece over 2 cm shown and drawn on its own, but from a rung with none of its
  triangles left (`page/piecesGone.ts`). The mage's hood had no lining and no gold edge past 3 m, on `main`: its fewer
  triangles were made before its cloth was first laid. In pixels that was less than what a rung may lose.
- **Each piece of his gear taken off and put on again** (weapon, offhand, helm, chest, hands): the change's fourth
  frame, before he is merged anew, against him merged anew, from the front and the back, counted where his merged body
  shows in it, so not on the gear itself (all of him where a change takes him apart whole). A piece that comes casts its
  shadow from every triangle of it in its first frame or two, as the piece itself comes, so those aren't read.
- `--why`: the pool's levels and the ladder's rungs each changed alone too, every pair of ways compared: which of them
  makes the two differ. And for each gear change, what every piece drawn on its own casts its shadow from, beside what
  his merged caster holds of it.

Its pictures are a row a side and a row a change: the two frames, and what is apart in red
(`out/bothways-<class>/sheet.png`, and each picture whole beside it in `whole/`).

## What it holds

- Merged against his pieces as they're played: at most 1.3% of him from any side (`APART_MOST`): 0.1 to 1.3% as it
  was set.
- Merged against every triangle of him: at most 3% (`LOST_MOST`): 0.3 to 2.4% as it was set, the most of it the thin
  lines of the mage's bare hands.
- No piece of his over 2 cm drawn as nothing.
- A gear change: at most 150 pixels of the rest of him (`REST_MOST`): 0 to 121 as it was set, the edge of a shadow the
  piece lays on him a pixel or two over.

## Its canary

`--canary` puts his slots on a coarser rung (`heroLadder.force`) for the first reading, draws his largest piece from no
triangle for the second, and has a gear change take him apart whole, as it did (`heroAsOne.apart=1`), for the third.
Each reading must catch its own.
