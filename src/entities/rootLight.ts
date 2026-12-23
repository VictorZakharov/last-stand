// The light the Rootmother stands in, on every game alike. She turns to face the heroes, so as often as not her back is
// to the Thornwood's sun: her face, her body and her hands, all her carving, stood in her own shade, near black (from
// the owner: "we are missing light maybe, try with light"). One warm light of the pool's (fx/lights.ts) is held high
// before her and to one side, so it falls across her carving and leaves its creases dark. It comes up once she has
// risen, goes under with her as she burrows, and dies away as she falls. `npm run lab -- boss --parts rootLight`.
import { Vec3 } from '../engine/api/index.ts';
import { ROOTMOTHER } from '../data/foes/rootmother';
import { addEffect } from '../fx/effects';
import { flash, release } from '../fx/lights';
import { tunable } from '../core/tuning';
import type { Enemy } from './enemy';

/** `strength` and `reach` (m) of her light, where it's held (m: `ahead` of her, `aside` to her left, `up` over the
 *  floor), and `ease`, how long it takes to come up or die away (s) */
export const ROOT_LIGHT = tunable('rootLight', { strength: 170, reach: 18, ahead: 6, aside: 4, up: 9, ease: 1.2 });
/** a low sun's warm white: her wood reads brown in it, not orange */
const COLOUR = 0xffdcb0;

/** those with their light held */
const lit = new WeakSet<Enemy>();

/** How much of her stands over the floor (0 to 1), none once she has fallen. */
function standing(e: Enemy): number {
  if (!e.alive || e.removed) return 0;
  const bury = e.model.root.userData.bury as { depth: number } | undefined;
  return bury ? Math.max(0, 1 - bury.depth / ROOTMOTHER.burrow.depth) : 1;
}

/** `e`'s light held while she lives: called each frame, it takes one light once. */
export function lightRootmother(e: Enemy): void {
  if (lit.has(e)) return;
  lit.add(e);
  const at = new Vec3();
  const slot = flash({
    color: COLOUR, intensity: 0, distance: ROOT_LIGHT.reach, life: 1, hold: Infinity, follow: () => at,
  });
  let share = 0;
  addEffect({
    update(dt) {
      const want = standing(e), step = dt / ROOT_LIGHT.ease;
      share = want > share ? Math.min(want, share + step) : Math.max(want, share - step);
      const sin = Math.sin(e.facing), cos = Math.cos(e.facing);
      at.set(e.pos.x + sin * ROOT_LIGHT.ahead + cos * ROOT_LIGHT.aside, ROOT_LIGHT.up,
        e.pos.z + cos * ROOT_LIGHT.ahead - sin * ROOT_LIGHT.aside);
      slot.peak = ROOT_LIGHT.strength * share;
      return share > 0 || (e.alive && !e.removed);
    },
    // (cleared with the effects while she lives, a harness's set-up, she takes one again the next frame)
    dispose() {
      release(slot);
      lit.delete(e);
    },
  });
}
