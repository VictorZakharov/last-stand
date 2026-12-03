// The Coiled Stone (data/decor.ts; an artifact, from play, Kenneth's: "Lets have some more variety, maybe some artifacts
// too"): a great coiled shell turned to stone, dug from the crypt's foundations, standing on its edge in a brass cradle
// on a walnut base: its whorls winding in to the middle, ridged in bands of pale and darker stone, flattened as such a
// shell is.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, line, part, slab, swept } from '../decorKit';
import type { Mats } from '../rooms';

type P3 = [number, number, number];

/** the coil: its outer radius, how fast it winds in (per radian), how many turns, its tube's share of its radius, how
 *  much its sides are pressed flat, its middle's height (m) */
const COIL = { r: 0.082, inward: 0.105, turns: 3.4, tube: 0.26, flat: 0.62, at: 0.152 };
/** the step between two points along it (rad), and how many steps a band of one stone is */
const STEP = 0.2;
const BAND = 2;
/** a rib's thickness, a share of the rod's radius */
const RIB = 0.16;

/** A rib round the coil at point `k`: a pale ring half sunk in its rod, square across the way the coil runs, meeting
 *  the rod's face steeply. (Bands of two stones laid end to end, or pale sleeves over the rod, lay faces along each
 *  other's at their joints and ends, and the depth fought between them: `lab decor --faces`.) */
function ribAt(points: readonly P3[], radii: readonly number[], k: number) {
  const before = points[Math.max(0, k - 1)];
  const after = points[Math.min(points.length - 1, k + 1)];
  const way = Math.atan2(after[1] - before[1], after[0] - before[0]);
  return shapes.torus(radii[k], radii[k] * RIB, 4, 10).rotateY(Math.PI / 2).rotateZ(way);
}

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  // (the base: walnut, a brass lip at its front)
  slab(g, 0.18, 0.018, 0.08, [0, 0, 0], F.walnut);
  slab(g, 0.182, 0.004, 0.006, [0, 0.009, 0.0385], F.brass);
  // (the coil, built round its middle in its own group and pressed flat across it)
  const coil = new Node();
  coil.position.set(0, COIL.at, 0);
  coil.scale.set(1, 1, COIL.flat);
  g.add(coil);
  const points: P3[] = [];
  const radii: number[] = [];
  for (let a = 0; a <= COIL.turns * Math.PI * 2; a += STEP) {
    const r = COIL.r * Math.exp(-COIL.inward * a);
    // (from its outer end at the bottom right, winding up and over to the left and in)
    const turn = -Math.PI / 2 + 0.6 + a;
    points.push([Math.cos(turn) * r, Math.sin(turn) * r, 0]);
    radii.push(r * COIL.tube);
  }
  // (the coil in the darker stone, a pale rib round it every few steps, as the shell's own ribs)
  swept(coil, points, radii, F.fossil, 8);
  for (let k = BAND; k + 1 < points.length; k += BAND) part(coil, ribAt(points, radii, k), F.sand, points[k]);
  // (the cradle: a brass post from the base up under the coil's lowest point, two prongs from its top up either face)
  let lowest = 0;
  points.forEach((p, k) => { if (p[1] - radii[k] < points[lowest][1] - radii[lowest]) lowest = k; });
  const [x] = points[lowest];
  const under = COIL.at + points[lowest][1] - radii[lowest];
  const face = radii[lowest] * COIL.flat;
  line(g, [x, 0.018, 0], [x, under, 0], 0.0055, F.brass, 10);
  for (const z of [-1, 1]) {
    swept(g, [[x, under - 0.004, 0], [x, under + 0.004, z * (face + 0.003)], [x, under + 0.022, z * (face + 0.0028)]],
      [0.0028, 0.0026, 0.0024], F.brass, 6);
  }
}
