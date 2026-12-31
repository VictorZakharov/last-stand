// The keeper's half turn on the spot from rest as the player sees it (`lab tavern --looks --moments turn`, Kenneth's
// notes: "he turns in two steps, and it looks bad"): a strip of frames from his side, his feet in every frame, the
// pivot beside the turn he had before it (`KEEPER_PIVOT.on` 0).
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured, Tile } from './lab';
import { G } from '../../../src/state';
import { KEEPER_PIVOT, type TavernKeeper } from '../../../src/world/tavernKeeper';
import type { Keeper } from '../../../src/entities/models/keeper';
import type { Spot } from '../../../src/data/tavern';
import { framesUntil } from './keeperKit';

/** where the turn's strips are taken: the open floor before the bar, as the hops' fixture (room m) */
const TURN_AT: Spot = { x: 1.8, z: 1.2, facing: 0 };
/** a strip's frames: one every `EVERY` frames, at most `MOST` of them */
const EVERY = 5, MOST = 24;

/** His half turn on the spot from rest, a strip of frames from beside him,
 * as it is and as he turned before the pivot. */
export async function turnLooks(lab: Lab, tv: TavernKeeper, keeper: Keeper, problems: string[]): Promise<Pictured[]> {
  const out: Pictured[] = [];
  const on = KEEPER_PIVOT.on;
  try {
    for (const [name, pivoting] of [['now', 1], ['before the pivot', 0]] as const) {
      KEEPER_PIVOT.on = pivoting;
      tv.hop(TURN_AT);
      if (!await framesUntil(lab, () => tv.doing().step === 'hop wait')) {
        problems.push(`turn: he never came to the turn's place (${name})`);
        continue;
      }
      await lab.step(40);
      tv.hop({ ...TURN_AT, facing: TURN_AT.facing + Math.PI });
      const tiles: Tile[] = [];
      // (when each part of it began: his walk's step, his feet, his turn)
      const began = new Map<string, number>();
      for (let f = 0; f < EVERY * MOST && tiles.length < MOST; f++) {
        await lab.step(1);
        const part = `${tv.doing().step}: ${tv.doing().foot.replace(/,.*/, '').replace(/ \d+%.*/, '')}`;
        if (!began.has(part)) began.set(part, f);
        if (f % EVERY === 0) tiles.push(...frameOf(lab, keeper, `${(f / 60).toFixed(2)} s`));
      }
      const parts = [...began].map(([part, f]) => `${part} from ${(f / 60).toFixed(2)} s`).join('; ');
      out.push({
        label: `40-turn-${pivoting ? 'now' : 'before'}`,
        tiles,
        notes: [
          `a half turn on the spot from rest, ${name}: a frame every ${(EVERY / 60).toFixed(2)} s from his side, ` +
            `his feet in every frame${pivoting ? ` (his pivot ${tv.doing().pivoted || 'not done yet'})` : ''}`,
          parts,
        ],
      });
      await framesUntil(lab, () => tv.doing().step === 'hop wait');
    }
  } finally {
    KEEPER_PIVOT.on = on;
  }
  return out;
}

/** a frame of him for a strip: from beside where he started, his whole body and his feet, the hero hidden */
function frameOf(lab: Lab, keeper: Keeper, view: string): Tile[] {
  const at = keeper.root.getWorldPosition(new Vec3()).setY(0.9);
  const facing = G.player.facing;
  G.player.facing = TURN_AT.facing;
  lab.model.root.visible = false;
  const tiles = lab.capture(['left'], { at, distance: 4.2 }).map((tile) => ({ ...tile, view }));
  lab.model.root.visible = true;
  G.player.facing = facing;
  return tiles;
}
