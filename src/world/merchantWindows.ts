// Odo's shop windows dressed inside (from Kenneth: "And again match window shapes", "add some more detail around"): the
// striped cloth of his awnings outside scalloped over each broad front window, jars of
// flowers and books on its ledge, and curtains at the back's pair and the end's. The windows are data/houses/merchant.ts's.
import { Mesh, type Node } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { HOUSES } from '../data/houses';
import { onWall, type Mats } from './rooms';
import { Cloths, curtains } from './tavernCloth';
import { bookPile, jar } from './tavernThings';

/** the awnings' two cloths */
const RED = '#a93a30', CREAM = '#e2d3b2';
/** a valance: how far it reaches past the window's sides, how far its cloth falls, its scallops' depth, how far out (m) */
const VALANCE = { past: 0.12, falls: 0.2, scallop: 0.07, out: 0.115 };
/** where a thing on a window's ledge stands out from the wall (m): the ledge reaches 0.18 */
const ON_LEDGE = 0.1;

/** A strip of the valance `wide` across, its foot a scallop. */
function strip(wide: number) {
  const { falls, scallop } = VALANCE, geometry = shapes.plane(wide, 1, 8, 4).translate(0, -0.5, 0), at = geometry.attributes.position;
  for (let k = 0; k < at.count; k++) {
    const across = at.getX(k) / wide + 0.5, down = -at.getY(k), long = falls + scallop * Math.sin(Math.PI * Math.min(1, Math.max(0, across)));
    at.setXYZ(k, at.getX(k), -down * long, 0.03 * Math.sin(down * 1.9));
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** The striped cloth over a window `half` wide either way, its head at `head`. */
function valance(wall: Node, cloths: Cloths, M: Mats, x: number, head: number, half: number): void {
  const wide = (half + VALANCE.past) * 2, n = 9, each = wide / n, shape = strip(each);
  for (let k = 0; k < n; k++) {
    const m = new Mesh(shape, cloths.of(k % 2 ? CREAM : RED));
    m.position.set(x - wide / 2 + (k + 0.5) * each, head + 0.12, VALANCE.out);
    m.castShadow = m.receiveShadow = true;
    wall.add(m);
  }
  const rod = new Mesh(shapes.cylinder(0.014, 0.014, wide + 0.1, 8).rotateZ(Math.PI / 2), M.brass);
  rod.position.set(x, head + 0.125, VALANCE.out);
  rod.castShadow = true;
  wall.add(rod);
}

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
    valance(wall, cloths, M, x, high, half);
    const top = low - 0.01, s = Math.sign(x);
    jar(wall, M, cloths, x - s * half * 0.72, top, ON_LEDGE, k ? ['#e8c94a', '#f0e6d0'] : ['#c8506a', '#f0e6d0'], 51 + k);
    jar(wall, M, cloths, x - s * 0.1, top, ON_LEDGE, k ? ['#8a6ac0', '#d8c8f0'] : ['#e08a3a', '#f0d890'], 57 + k);
    bookPile(wall, M, cloths, x + s * half * 0.62, top, ON_LEDGE, ['#2c5a5c', '#7a2a22'], 61 + k);
  });
}
