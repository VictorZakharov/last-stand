import { roadClearance, roadX } from './wagon.ts';
import { roadBeacons, roadTrees } from './wagonWoods.ts';
import { clearing } from './wagonStops.ts';

export type Mark = { x: number; z: number };
export const gap = (a: Mark, b: Mark) => Math.hypot(a.x - b.x, a.z - b.z);
const trunks = [...roadBeacons, ...roadTrees];

// Prefer the undisturbed ground just beyond the carriageway for the seated
// traveller. A wolf's prints continue further up the bank, between trunks.
function trail(z: number, side: number, out: number) {
  for (let i = 0; i < 32; i++) {
    const az = z + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 0.53;
    const at = (d: number, dz: number) => ({ x: roadX(az + dz) + side * d, z: az + dz });
    const points = [at(2.1, 3), at(3.6, 1), at(out * 0.79, 0.83), at(out, 0)];
    if (!points.every((p, j) => {
      const q = points[j + 1] ?? p;
      for (let k = 0; k <= 8; k++) {
        const x = p.x + (q.x - p.x) * k / 8, z = p.z + (q.z - p.z) * k / 8;
        if (clearing(x, z, 1) || roadClearance(x, z) < 1.1 ||
            trunks.some(t => gap(t, { x, z }) < t.r + (j === 3 ? 1.35 : 0.74))) return false;
      }
      return true;
    })) continue;
    return { points, home: points[3], side };
  }
  throw Error('No clear woodland trail near ' + z);
}

export const trails = [
  { wolf: trail(101, -1, 9.5), traveller: trail(28, 1, 5.45) },
  { wolf: trail(33, -1, 9.2), traveller: trail(114, -1, 5.5) },
  { wolf: trail(87, 1, 9.4), traveller: trail(50, 1, 5.4) },
  { wolf: trail(55, 1, 9.3), traveller: trail(99, -1, 5.45) },
];
