// The Warden's Horn (data/decor.ts; an artifact): a great curled war horn of old bone, bound in bronze at its mouthpiece,
// along its curve and round its bell, said to have called the Thornwood's wardens to the wall; it curls down from its
// mouthpiece, round under and up, its bell flaring to the sky, set in two forked brass rests on a walnut base.
import { Node, Quat, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, slab, swept, turned } from '../decorKit';
import type { Mats } from '../rooms';

type P3 = [number, number, number];

/** the curve: its middle's height, its radius, the angles it runs between (rad, counter-clockwise from +x) */
const CURVE = { at: 0.15, r: 0.098, from: Math.PI * 0.74, to: Math.PI * 2.03 };
/** its radius at its mouthpiece and where its bell begins, the bell's length and how wide it opens (m) */
const TUBE = { thin: 0.0065, wide: 0.026, bell: 0.04, open: 0.044 };
/** points along it, and where the bronze bands are (shares of its length) */
const POINTS = 26;
const BANDS = [0.04, 0.42, 0.7];

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  slab(g, 0.2, 0.016, 0.08, [0, 0, 0], F.walnut);
  const points: P3[] = [];
  const radii: number[] = [];
  const at = (t: number): P3 => {
    const a = CURVE.from + (CURVE.to - CURVE.from) * t;
    return [Math.cos(a) * CURVE.r, CURVE.at + Math.sin(a) * CURVE.r, 0];
  };
  const radiusAt = (t: number): number => TUBE.thin + (TUBE.wide - TUBE.thin) * t ** 1.6;
  for (let k = 0; k <= POINTS; k++) {
    points.push(at(k / POINTS));
    radii.push(radiusAt(k / POINTS));
  }
  swept(g, points, radii, F.bone, 12);
  // (the bronze bands: short rings a little proud of the bone)
  for (const t of BANDS) {
    const k = Math.round(t * POINTS);
    swept(g, [at((k - 0.25) / POINTS), at((k + 0.25) / POINTS)],
      [radiusAt(k / POINTS) + 0.0016, radiusAt(k / POINTS) + 0.0016], F.bronze, 14);
  }
  // (the mouthpiece: a little bronze cup at its thin end)
  const a0 = CURVE.from;
  const back = new Vec3(Math.sin(a0), -Math.cos(a0), 0);
  const mouth = part(g, turned([[0, 0], [TUBE.thin + 0.001, 0], [TUBE.thin + 0.003, 0.01], [TUBE.thin + 0.0045, 0.014],
    [TUBE.thin * 0.5, 0.012], [0, 0.011]], 14), F.bronze, points[0]);
  mouth.quaternion.copy(new Quat().setFromUnitVectors(new Vec3(0, 1, 0), back));
  // (the bell: flaring out along the curve's way at its wide end, its rim rolled in bronze)
  const a1 = CURVE.to;
  const way = new Vec3(-Math.sin(a1), Math.cos(a1), 0);
  const w = TUBE.wide, open = TUBE.open, long = TUBE.bell;
  const bell = part(g, turned([[w, 0], [w * 1.15, long * 0.45], [open * 0.85, long * 0.85], [open, long], [open - 0.003, long],
    [open * 0.8, long * 0.86], [w * 1.0, long * 0.45], [w * 0.8, 0]], 24), F.bone, points[POINTS]);
  bell.quaternion.copy(new Quat().setFromUnitVectors(new Vec3(0, 1, 0), way));
  const rim = part(g, shapes.torus(open - 0.0012, 0.0024, 6, 28).rotateX(Math.PI / 2), F.bronze,
    [points[POINTS][0] + way.x * long, points[POINTS][1] + way.y * long, 0]);
  rim.quaternion.copy(new Quat().setFromUnitVectors(new Vec3(0, 1, 0), way));
  // (the rests: two brass posts from the base, each forked up round the horn's underside)
  for (const t of [0.48, 0.66]) {
    const [x, y] = at(t);
    const under = y - radiusAt(t);
    swept(g, [[x, 0.016, 0], [x, under - 0.002, 0]], [0.004, 0.0035], F.brass, 8);
    for (const z of [-1, 1]) {
      swept(g, [[x, under - 0.004, 0], [x, under + radiusAt(t) * 0.5, z * radiusAt(t) * 1.05]], [0.0026, 0.0022], F.brass, 6);
    }
  }
}
