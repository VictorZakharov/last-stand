// Plain front casements with flower jars and books on the sill. Curtains hang only at the back and side.
import type { Node } from '../engine/api/index.ts';
import { HOUSES } from '../data/houses';
import { onWall, type Mats } from './rooms';
import { Cloths, curtains } from './tavernCloth';
import { bookPile } from './tavernBooks';
import { jar } from './tavernThings';

/** where a thing on a window's ledge stands out from the wall (m): the ledge reaches 0.18 */
const ON_LEDGE = 0.1;

/** Every window of the shop dressed, in its wall's own group (cut away with it). */
export function dressWindows(room: Node, M: Mats): void {
  const cloths = new Cloths(M), walls = { front: onWall(room, 'merchant', 'front'), back: onWall(room, 'merchant', 'back'), west: onWall(room, 'merchant', 'west') };
  (HOUSES.merchant.windows ?? []).forEach(({ side, x, low, high, half = 0.45 }, k) => {
    if (side === 'east') return;
    const wall = walls[side];
    if (side !== 'front') {
      curtains(wall, M, cloths.of(side === 'back' ? '#8a6a2c' : '#2c5a5c'), x, low, high, 0.12, half);
      return;
    }
    const top = low - 0.01, s = Math.sign(x);
    jar(wall, M, x - s * half * 0.72, top, ON_LEDGE, k ? ['#e8c94a', '#f0e6d0'] : ['#c8506a', '#f0e6d0'], 51 + k);
    jar(wall, M, x - s * 0.1, top, ON_LEDGE, k ? ['#8a6ac0', '#d8c8f0'] : ['#e08a3a', '#f0d890'], 57 + k);
    bookPile(wall, M, x + s * half * 0.62, top, ON_LEDGE, ['#2c5a5c', '#7a2a22'], 61 + k);
  });
}
