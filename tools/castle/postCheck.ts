// Whether each guard stands clear where he's posted (`npm run castle -- check`): his body, and his spear or his bow
// stood
// by his right side. A guard keeps one spot all day, and a bed put under the watch room's window since stood him in its
// foot with his spear through it (from the owner: "why is this guard stuck in geometry ?").
import { CASTLE_HANDS, type Hand } from '../../src/data/castle';
import { CELLAR_HANDS } from '../../src/data/castleCellars';
import { HIGH_HANDS } from '../../src/data/castleHigh';
import { KEEP_HANDS } from '../../src/data/castleKeep';
import { aloftAt, groundHeight, onStorey } from '../../src/world/ground';
import type { Room } from '../../src/world/rooms';
import type { PlaceId } from './places';

/** how broad he's taken for, across the belt and round his spear's foot, and how far over the floor what he
 *  stands past may lie (m) */
const WIDE = { body: 0.24, spear: 0.03, over: 0.06 };
/** where his spear's foot is of him: to his right, and ahead (m) */
const SPEAR_AT = { right: 0.33, ahead: 0.16 };
/** nearer him than this, a circle is his own (m) */
const OWN = 0.05;

const HANDS_OF: Readonly<Record<PlaceId, readonly Hand[]>> = {
  cellars: CELLAR_HANDS, high: HIGH_HANDS, keep: KEEP_HANDS, ward: CASTLE_HANDS,
};

/** Each guard of `place` something stands in where he keeps his post, and how many posts were read. `moved`: how far
 *  each is put off his post, to his right (m): a canary's, who walks him into what's there. */
export function postCheck(
  { obstacles, wall }: Pick<Room, 'obstacles' | 'wall'>, place: PlaceId, moved = 0,
): { lines: string[]; read: number } {
  const lines: string[] = [];
  let read = 0;
  for (const { livery, round, up = 0 } of HANDS_OF[place]) {
    if (livery !== 'guard') continue;
    const aloft = aloftAt(up);
    for (const { at: [postX, postZ], facing } of round) {
      read++;
      const [aheadX, aheadZ] = [Math.sin(facing), Math.cos(facing)];
      const [x, z] = [postX - aheadZ * moved, postZ + aheadX * moved];
      const spear = {
        x: x - aheadZ * SPEAR_AT.right + aheadX * SPEAR_AT.ahead,
        z: z + aheadX * SPEAR_AT.right + aheadZ * SPEAR_AT.ahead,
      };
      const floor = onStorey(aloft, () => groundHeight(x, z));
      for (const [part, spot, wide] of [['body', { x, z }, WIDE.body], ['spear', spear, WIDE.spear]] as const) {
        const where = `${postX.toFixed(2)}, ${postZ.toFixed(2)}`;
        if (onStorey(aloft, () => wall.roomOut(spot.x, spot.z, wide)) <= 0) {
          lines.push(`the guard at ${where}: a wall is in his ${part}`);
        }
        for (const { x: overX, z: overZ, r, h, aloft: over } of obstacles) {
          if (over !== undefined && over !== aloft) continue;
          if (h !== undefined && h < floor + WIDE.over) continue;
          if (Math.hypot(overX - x, overZ - z) < OWN) continue;
          const into = r + wide - Math.hypot(overX - spot.x, overZ - spot.z);
          if (into <= 0) continue;
          lines.push(`the guard at ${where}: what stands at ${overX.toFixed(2)}, ${overZ.toFixed(2)} is `
            + `${(into * 100).toFixed(0)} cm into his ${part}`);
        }
      }
    }
  }
  return { lines, read };
}
