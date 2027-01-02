// The trunks and waystones the escort can actually reach, in map space.
// Their drawings and collision circles read the very same centres.
import { mulberry } from '../util.ts';
import { EAST_SILL, roadHalf, roadX, WAGON_START } from './wagon.ts';
import { clearing, CROFT } from './wagonStops.ts';

interface Foot { x: number; z: number; r: number }

export const roadBeacons: Foot[] = [104, 54, 4].map((z, k) => ({
  x: roadX(z) + (k === 1 ? -6.05 : 6.05), z, r: 0.46,
}));

function woods(): Foot[] {
  const rng = mulberry(82751);
  const trees: Foot[] = [];
  const plant = (side: number, z: number, near: boolean): boolean => {
    const r = 0.24 + 0.21 * rng();
    const inner = 5.55 + 1.35 * r;
    const outer = roadHalf(z) - 1.6;
    if (outer <= inner) return false;
    const off = near ? inner + rng() * Math.min(2.58, outer - inner) : inner + (outer - inner) * Math.sqrt(rng());
    const x = roadX(z) + side * off;
    if (roadBeacons.some(p => Math.hypot(x - p.x, z - p.z) < 3.1)) return false;
    if (trees.some(p => Math.hypot(x - p.x, z - p.z) < 2.09 + p.r + r)) return false;
    trees.push({ x, z, r });
    return true;
  };
  for (const side of [-1, 1]) {
    // Scatter near the carriageway first, leaving small breaks for the
    // lanterns and the view of the watchtower. Then fill out the wood.
    for (let i = 0; i < 35; i++) {
      const z = -8 + (WAGON_START + 3) * (i + 0.16 + rng() * 0.68) / 35;
      if (side > 0 || Math.abs(z - 1) > 4.2) plant(side, z, true);
    }
    const target = side < 0 ? 98 : 196;
    for (let i = 0; i < 560 && trees.length < target; i++) plant(side, rng() * (WAGON_START + 5) - 9, false);
  }
  return trees;
}

// The village bank is cut on the diagonal through the sill. On the west
// verge even a tree 13 m short of the gate could be inside the stockade.
const sillX = roadX(EAST_SILL);
export const beyondSill = (x: number, z: number, margin: number) =>
  0.8 * (x - sillX) - 0.6 * (z - EAST_SILL) > margin;

/** Keep both the porch and the approach from either bend clear of crowns.
 *  Apply to the distant windbreak too, where trunks have no collision disc. */
export function croftGrove(x: number, z: number) {
  const front = x - CROFT.x;
  return front >= -6.5 && front <= 18 && Math.abs(z - CROFT.z) <= 8 + Math.max(0, front) * 0.32;
}

export const roadTrees = woods().filter(({ x, z, r }) =>
  beyondSill(x, z, r + 1.5) && !clearing(x, z, r + 1.82) && !croftGrove(x, z));
