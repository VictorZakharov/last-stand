// What grows in the ward unasked: grass and weeds along the walls' feet and about what stands in it, short turf in the islands
// nobody treads (wardWays.ts `turfAt`), more of it behind the keep; and the ivy up the walls.
import { valueNoise3 } from '../../core/patterns';
import { PLACES } from '../../data/castle';
import { byWall, fromWalls, RING, STRETCHES, WALLS } from '../../data/castlePlan';
import type { Node } from '../../engine/api/index.ts';
import type { Obstacle } from '../../types';
import { mulberry, TAU } from '../../util';
import type { GreenMats, Planting } from './greenery';
import { standingOn } from './plots';
import { turf } from './turf';
import { floorOf, isBuilt, isCovered, isPaved, turfAt } from './wardWays';

const GRASSES = [0x54702f, 0x647a38, 0x7f8444, 0x496428], AMONG = [0x7d8a3c, 0x8a9444, 0x74823a, 0x869048];
/** the weeds' own, over their picture's: a green already, so a green here came out emerald */
const WEEDS = [0xa0935a, 0xac9d62, 0x8f8650];

/** A clump of grass about (x, z), thickest at its middle, a weed or a flower among it now and then. */
export function clump(planting: Planting, x: number, z: number, rng: () => number, tall = 0.27, greens: readonly number[] = GRASSES,
  y = 0): void {
  const pick = Math.floor(rng() * greens.length), blades = 1 + Math.floor(rng() ** 2 * 3);
  for (let k = 0; k < blades; k++) {
    const [round, out] = [rng() * TAU, k * 0.09];
    planting.grass(x + Math.cos(round) * out, y, z + Math.sin(round) * out, tall - out * 0.5 + rng() * 0.1, greens[(pick + (k > 2 ? 1 : 0)) % greens.length]);
  }
}

/** the box the ward's ground is in: x and z from and to (m) */
const BOX = [-34, 34, -56, 25] as const;

/** The grass and weeds that come up where nobody treads: thick along the walls' feet, thinner about what stands in the ward,
 *  and in worn islands between the ways. */
export function* verges(parent: Node, planting: Planting, green: GreenMats, obstacles: readonly Obstacle[]): Generator<void> {
  const rng = mulberry(4711);
  const stood = standingOn(obstacles);
  const bare = (x: number, z: number): boolean => isBuilt(x, z) || stood.on(x, z, 0.03) || isCovered(x, z) || isPaved(x, z);
  const grow = (x: number, z: number): void => {
    if (bare(x, z)) return;
    const kind = rng(), y = floorOf(x, z);
    // (among the turf a clump is as low and as green as it is, or it reads as set on it)
    const among = turfAt(x, z) > 0.3;
    if (kind < 0.8) clump(planting, x, z, rng, among ? 0.07 : undefined, among ? AMONG : undefined, y);
    else for (const off of [0, 0.09]) planting.tuft(x + off, y + 0.05, z + off, 0.2 + rng() * 0.16, WEEDS[Math.floor(rng() * 3)]);
    if (rng() < 0.12) planting.flower(x + 0.05, y + 0.13 + rng() * 0.06, z, 0.06, rng() < 0.55 ? 0xd9a92c : 0xb9b3a2);
  };
  // --- along the walls' feet, in drifts ---
  for (let nth = 0; nth < RING.length; nth++) {
    for (let along = 2; along < STRETCHES[nth] - 2; along += 0.13) {
      const drift = 0.5 + 0.5 * Math.sin(along * 0.9 + nth * 2) * Math.sin(along * 0.37 + nth);
      if (rng() > 0.15 + 0.75 * drift) continue;
      const { x, z } = byWall(nth, along, WALLS.thick / 2 + 0.17 + rng() * rng() * 0.7);
      grow(x, z);
    }
  }
  // --- about what stands in it, and in islands ---
  const [x0, x1, z0, z1] = BOX;
  for (let tries = 0; tries < 13000; tries++) {
    if (tries % 512 === 0) yield;
    const [x, z] = [x0 + rng() * (x1 - x0), z0 + rng() * (z1 - z0)];
    if (fromWalls(x, z) < 0.1) continue;
    const near = stood.nearest(x, z);
    const island = 0.16 * turfAt(x, z) ** 2;
    if (rng() < Math.max(0.75 * Math.exp(-near / 0.12), island)) grow(x, z);
  }
  // --- and short grass where it's green ---
  yield* turf(parent, green.turf, BOX, (x, z) => {
    const inside = fromWalls(x, z);
    if (inside < 0.02 || bare(x, z)) return null;
    const thick = Math.max(turfAt(x, z), (1 - inside / 1.3) * 0.8);
    if (thick < 0.12) return null;
    const dry = valueNoise3(x * 0.5, 5.2, z * 0.5, 51), light = 0.7 + 0.35 * valueNoise3(x * 1.9, 3.3, z * 1.9, 52);
    // (closest round the cook's fire, where one stands to talk to him, and close to its very edge there: elsewhere it's crossed)
    const byFire = Math.min(1, Math.max(0, (8 - Math.hypot(x - PLACES.cauldron.x, z - PLACES.cauldron.z)) / 3));
    const closed = Math.min(1, Math.max(0, (thick - 0.12) / 0.3));
    const sheets = 2 * thick * (1 - byFire) + 10 * closed ** 0.7 * byFire;
    return { thick: thick + (closed - thick) * byFire, sheets, tint: [light * (0.66 + 0.5 * dry), light * (0.68 + 0.15 * dry), light * (0.7 - 0.08 * dry)] };
  }, 881, floorOf);
}

/** Ivy up a wall's face (its frame: x along it, z out of it) from its foot at x, `high` and spreading `wide` each side. */
export function ivy(planting: Planting, x: number, high: number, wide: number, seed: number, face: (x: number, y: number) => number = () => 0): void {
  const rng = mulberry(seed);
  const stems = 13;
  for (let stem = 0; stem < stems; stem++) {
    let [at, y] = [x + ((stem + 0.5) / stems - 0.5) * wide * 0.9, 0.05];
    const lean = ((stem + 0.5) / stems - 0.5) * 2 * wide;
    const top = high * (0.55 + 0.45 * rng()) * (1 - 0.25 * Math.abs((stem + 0.5) / stems - 0.5));
    for (let step = 0; y < top; step++) {
      const share = y / top;
      y += 0.11 + rng() * 0.05;
      at += (lean / (top / 0.13)) * 0.8 + (rng() - 0.5) * 0.16;
      const leaves = share < 0.8 ? 3 : 2;
      for (let leaf = 0; leaf < leaves; leaf++) {
        const px = at + (rng() - 0.5) * (0.34 - share * 0.16);
        planting.tuft(px, y + (rng() - 0.5) * 0.1, face(px, y) + 0.045 + rng() * 0.05, 0.36 - share * 0.13, [0x4a6a34, 0x587a3c, 0x426030, 0x6f7f3e][(step + leaf) % 4]);
      }
    }
  }
}
