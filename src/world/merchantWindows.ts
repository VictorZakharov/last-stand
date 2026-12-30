// Plain front casements with flower jars and books on the sill. Curtains hang only at the back and side.
import type { Node } from '../engine/api/index.ts';
import { HOUSES } from '../data/houses';
import { box, onWall, type Mats } from './rooms';
import { cord, paintsOf, shade, skin, stand, thrown, tone, type Point } from './tavernSculpt';

// Thin fabric, turned jars and paper leaves share the room's three paints. Small details
// need no second mesh in the shadow bake. Folds narrow at the ties and flare over the sill.
function drape(wall: Node, M: Mats, x: number, low: number, high: number, half: number, dye: string): void {
  const { matt, satin } = paintsOf(M), wool = tone(dye), gold = tone('#c29955');
  const y = high + 0.16, drop = y - low + 0.12, edge = half + 0.26;
  stand(wall, cord([[x - edge - 0.04, y, 0.22], [x + edge + 0.04, y, 0.22]],
    0.018, tone('#604432'), 6, 1), satin);
  for (const s of [-1, 1]) {
    const at = x + s * edge;
    stand(wall, cord([[at, y, 0], [at, y, 0.235]], 0.016, gold, 5, 1), satin);
    const fold = (u: number, v: number): Point => {
      const gathered = Math.sin(Math.PI * u) ** 3;
      const w = 0.39 - 0.275 * gathered;
      return [at - s * (0.055 + (v - 0.25) * w), y - drop * u + u * u * 0.012 * Math.cos(v * 19),
        0.23 + (0.032 - 0.016 * gathered) * Math.sin(v * Math.PI * 6)];
    };
    stand(wall, skin(8, 12, fold, (u, v) => shade(u === 1 ? gold : wool,
      0.86 + 0.19 * Math.sin(v * Math.PI * 6)), { flipped: s > 0 }), matt, 0, 0, 0, false);
    stand(wall, cord([[at + s * 0.03, y - drop / 2, 0.19], [at - s * 0.07, y - drop / 2, 0.29],
      [at - s * 0.16, y - drop / 2, 0.195]], 0.015, gold, 5, 2), satin, 0, 0, 0, false);
  }
}

function flowers(wall: Node, M: Mats, x: number, y: number, colour: string): void {
  const { matt, glaze } = paintsOf(M), green = tone('#567535'), cream = tone('#f3dfaa');
  stand(wall, thrown([[0.047, 0], [0.078, 0.06], [0.07, 0.115], [0.04, 0.15], [0.049, 0.165], [0, 0.165]],
    10, (_, __, i) => i === 2 || i === 4 ? cream : tone('#38686b')), glaze, x, y, 0.09);
  for (let k = -2; k <= 2; k++) {
    const dx = k * 0.061, dy = 0.41 - k * k * 0.031 + k * 0.01, dz = 0.09 + (k % 2) * 0.038;
    stand(wall, cord([[x, y + 0.16, 0.09], [x + dx, y + dy, dz]], 0.004, green, 3, 1), matt, 0, 0, 0, false);
    const petals = thrown([[0.008, -0.018], [0.052, 0.016], [0.018, 0.01], [0, 0.018]], 12,
      (_, __, i) => i >= 2 ? tone('#efad38') : k % 2 ? cream : tone(colour),
      (angle, i) => i === 1 ? 0.78 + 0.22 * Math.cos(angle * 6) : 1);
    stand(wall, petals, matt, x + dx, y + dy, dz, false).rotation.x = 1.14 + 0.13 * k;
  }
}

/** Keep every sill and curtain with the wall that the camera cuts away. */
export function dressWindows(room: Node, M: Mats): void {
  for (const { side, x, low, high, half = 0.45 } of HOUSES.merchant.windows ?? []) {
    const wall = onWall(room, 'merchant', side);
    if (side !== 'front') {
      drape(wall, M, x, low, high, half, side === 'back' ? '#8a6025' : '#246265');
      continue;
    }
    const top = low - 0.01, s = Math.sign(x);
    flowers(wall, M, x - s * half * 0.68, top, s < 0 ? '#ce4462' : '#9064ce');
    flowers(wall, M, x - s * 0.12, top, s < 0 ? '#e3852c' : '#e8bd52');
    for (let k = 0; k < 2; k++) {
      const at = x + s * half * 0.62, y = top + k * 0.052;
      for (const rise of [0, 0.046]) {
        box(wall, 0.28, 0.006, 0.15, at, y + rise, 0.09, M.leather).rotation.y = k * 0.08;
      }
      box(wall, 0.266, 0.04, 0.14, at, y + 0.006, 0.09, M.paper).rotation.y = k * 0.08;
    }
  }
}
