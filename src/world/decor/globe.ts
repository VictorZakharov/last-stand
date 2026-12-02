// The Brass Globe (data/decor.ts, a grand piece): a globe of the world, its seas cobalt blue and its lands painted in jade,
// sand and turquoise with ivory polar caps, hung in a brass meridian tilted on its axis, over a turned walnut stand with
// three brass-shod legs and a brass horizon ring between them.
import { Node, Quat, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** the globe's radius (m), how far its axis leans (rad), and its middle's height over the foot */
const R = 0.1;
const LEAN = 0.41;
const MIDDLE = 0.235;
/** the lands: latitude, longitude, breadth, length (rad of the globe, m of the land's width), and which paint */
const LANDS: readonly (readonly [number, number, number, number, number])[] = [
  [0.7, 0.2, 0.03, 0.05, 0], [0.45, 0.45, 0.025, 0.035, 0], [0.1, 0.55, 0.03, 0.06, 1], [-0.25, 0.65, 0.022, 0.04, 1],
  [0.55, -1.2, 0.03, 0.045, 0], [0.2, -1.1, 0.026, 0.05, 2], [-0.3, -1.0, 0.026, 0.055, 2], [-0.55, 1.9, 0.034, 0.04, 1],
  [0.4, 2.3, 0.036, 0.055, 0], [0.0, 2.6, 0.024, 0.04, 2], [-0.1, 0.0, 0.028, 0.04, 1],
];

export function model(root: Node, M: Mats): void {
  // (built a little large and brought to the pieces' height)
  const g = new Node();
  g.scale.setScalar(0.9);
  root.add(g);
  void M;
  const F = fineMats();
  // (the stand: a turned foot, a short column, three legs splayed out to a horizon ring)
  part(g, turned([[0, 0], [0.085, 0], [0.09, 0.008], [0.085, 0.014], [0.05, 0.022], [0.034, 0.04], [0.024, 0.06], [0.03, 0.075],
    [0.044, 0.082], [0, 0.082]], 28), F.walnut);
  part(g, shapes.torus(0.085, 0.004, 6, 32).rotateX(Math.PI / 2), F.brass, [0, 0.012, 0]);
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI * 2 / 3 + 0.3;
    const leg = shapes.cylinder(0.006, 0.009, 0.14, 7);
    part(g, leg, F.walnut, [Math.sin(a) * 0.05, 0.14, Math.cos(a) * 0.05], [Math.cos(a) * 0.62, 0, -Math.sin(a) * 0.62]);
    part(g, shapes.sphere(0.01, 8, 6), F.brass, [Math.sin(a) * 0.092, 0.075, Math.cos(a) * 0.092]);
  }
  part(g, shapes.torus(0.108, 0.006, 6, 40).rotateX(Math.PI / 2), F.brass, [0, 0.19, 0]);
  part(g, shapes.torus(0.116, 0.004, 6, 40).rotateX(Math.PI / 2), F.walnut, [0, 0.19, 0]);
  // (the globe on its leaning axis)
  const pivot = new Node();
  pivot.position.set(0, MIDDLE, 0);
  pivot.rotation.z = LEAN;
  g.add(pivot);
  part(pivot, shapes.sphere(R, 32, 22), F.cobalt);
  const lands = [F.jade, F.sand, F.turquoise];
  for (const [lat, lon, wide, long, paint] of LANDS) {
    const normal = new Vec3(Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon));
    const land = new Node();
    land.position.copy(normal).multiplyScalar(R * 0.985);
    land.quaternion.copy(new Quat().setFromUnitVectors(new Vec3(0, 1, 0), normal));
    pivot.add(land);
    part(land, shapes.sphere(1, 12, 8).scale(wide, 0.006, long), lands[paint], [0, 0, 0], [0, lon * 2, 0]);
  }
  for (const s of [-1, 1]) part(pivot, shapes.sphere(R * 0.34, 12, 6, 0, Math.PI * 2, 0, 0.9).scale(1, 0.4, 1), F.ivory,
    [0, s * R * 0.94, 0], [s < 0 ? Math.PI : 0, 0, 0]);
  // (the meridian ring round it, the equator's band, the axis through the poles, the pins on top and under)
  part(pivot, shapes.torus(R + 0.014, 0.0045, 6, 48), F.brass);
  part(pivot, shapes.torus(R + 0.001, 0.0024, 6, 48).rotateX(Math.PI / 2), F.gold);
  part(pivot, shapes.cylinder(0.004, 0.004, R * 2 + 0.07, 8), F.brass);
  for (const s of [-1, 1]) part(pivot, shapes.sphere(0.009, 8, 6), F.gold, [0, s * (R + 0.034), 0]);
  // (the meridian's graduated scale: little ticks along it)
  for (let k = 0; k < 24; k++) {
    const a = k * Math.PI / 12;
    part(pivot, shapes.box(0.003, 0.012, 0.003), F.gold, [Math.sin(a) * (R + 0.014), Math.cos(a) * (R + 0.014), 0.004], [0, 0, -a]);
  }
  // (the arm that holds the ring to the stand's column)
  part(g, shapes.cylinder(0.006, 0.006, 0.08, 8), F.brass, [0, 0.12, 0]);
}
