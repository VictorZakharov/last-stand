import { floats, type Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { ARROW } from './bow';
import { type Sculpt, lathe, twist } from './shapes';
import { panel, type Point, type RoadKit, tailoring } from './highwayCloth';

/** Keep the open lip on the outside of the leading shaft. The other two
 * sit behind a rolled leather face and all three points rest on the toe. */
export function hipQuiver(s: Sculpt, seat: Node, hips: Node, m: RoadKit) {
  const { cord, stud } = tailoring(s, seat);
  const end = ARROW + 0.07;
  const rim = [[-0.026, -0.011], [-0.027, -0.025], [-0.014, -0.035], [0.061, -0.035],
    [0.081, -0.027], [0.088, -0.008], [0.088, 0.017], [0.071, 0.035], [0.017, 0.035]];
  const cut = (u: number, v: number, seam = 0): Point => {
    const [x, y] = rim[Math.round(8 * u)];
    const top = 0.18 + 0.085 * (1 - u) ** 2;
    return [x + seam * (x - 0.03), y * (1 + seam), top + (end - top) * v];
  };
  s.add(panel(8, 4, cut, false), m.leather, seat);
  s.add(panel(8, 3, (u, v) => cut(1 - u, v, -0.1), false), m.boot, seat);
  for (const d of [0, 0.156, 0.895, 0.95]) {
    s.add(panel(8, 2, (u, v) => cut(u, d + 0.049 * v, 0.07), false), m.boot, seat);
    for (const u of [0.17, 0.86]) stud(m.brass, cut(u, d + 0.024, 0.075), 0.0054);
  }
  for (const u of [0, 1]) cord(m.boot, 0.004, cut(u, 0), cut(u, 0.5), cut(u, 1));
  for (const v of [0, 1]) cord(m.brass, 0.003, ...rim.map((_, i) => cut(i / 8, v, 0.02)));
  s.add(shapes.box(0.108, 0.056, 0.014), m.boot, seat, [0.032, 0, end]);
  // Both slings start on the belt, even when the chest twists to draw.
  // Bind their other ends to the quiver instead of leaving a rigid bracket
  // sticking out across the coat when the torso turns.
  const belt = tailoring(s, hips);
  for (const side of [-1, 1]) {
    const start = new Vec3(-0.181, 0.075, 0.066 * side);
    const anchor = hips.worldToLocal(seat.localToWorld(new Vec3(0.078, 0, side > 0 ? 0.206 : 0.326)));
    const sling = panel(10, 7, (u, v) => {
      const p = start.clone().lerp(anchor, v);
      return [p.x, p.y + 0.02 * Math.sin(2 * Math.PI * u) - 0.024 * Math.sin(Math.PI * v),
        p.z + 0.008 * Math.cos(2 * Math.PI * u)];
    });
    const uv = sling.attributes.uv;
    if (uv) sling.setAttribute('skinK', floats(Array.from({ length: uv.count }, (_, i) => uv.getY(i)), 1));
    s.skin(sling, m.boot, hips, seat, 0, 1);
    belt.stud(m.brass, [-0.19, 0.075, 0.076 * side], 0.012);
  }
}

/** Forged spine and a separate sharpened bevel. The studio measures the
 * corner at 0.515 along the handle and 0.149 towards the cutting edge. */
export function roadCleaver(s: Sculpt, grip: Node, m: RoadKit) {
  const { stud } = tailoring(s, grip);
  s.add(shapes.cylinder(0.02, 0.021, 0.25, 12), m.boot, grip);
  s.add(twist(0.206, 0.02, 0.0022, 9), m.leather, grip, [0, 0.107, 0]);
  s.add(lathe([[0, -0.146], [0.031, -0.137], [0.028, -0.111], [0.019, -0.101]]), m.iron, grip);
  for (const y of [-0.113, 0.1]) s.add(shapes.cylinder(0.026, 0.026, 0.012, 12), m.brass, grip, [0, y, 0]);
  s.add(shapes.box(0.044, 0.022, 0.124), m.iron, grip, [0, 0.109, 0.018]);
  // Blade stations from tang to clipped tip. A couple of small nicks interrupt the grind.
  const stations = [[0.114, -0.019, 0.027], [0.147, -0.023, 0.035], [0.155, -0.023, 0.082],
    [0.22, -0.026, 0.091], [0.224, -0.026, 0.086], [0.231, -0.027, 0.093], [0.363, -0.031, 0.112],
    [0.421, -0.034, 0.124], [0.426, -0.034, 0.119], [0.431, -0.035, 0.126],
    [0.48, -0.037, 0.139], [0.515, -0.032, 0.149], [0.542, 0.056, 0.13], [0.545, 0.096, 0.113]];
  const section = (k: number, v: number): Point => {
    const [y, spine, edge] = stations[Math.round(v * (stations.length - 1))];
    const z = [spine, spine + 0.013, edge - 0.016, edge, edge - 0.016, spine + 0.013, spine];
    return [[-0.011, -0.013, -0.007, 0, 0.007, 0.013, 0.011][k], y, z[k]];
  };
  for (let i = 0; i < 7; i++) {
    const mat = i === 2 || i === 3 || i === 6 ? m.edge : m.iron;
    s.add(panel(1, stations.length - 1, (u, v) => section((i + u) % 7, v), false), mat, grip);
  }
  for (const end of [0, 1]) {
    s.add(panel(3, 1, (u, v) => section(v === end ? 6 - u * 3 : u * 3, end), false), m.iron, grip);
  }
  for (const side of [-1, 1]) {
    for (const y of [0.165, 0.214]) stud(m.brass, [0.012 * side, y, 0], 0.006);
    stud(m.dark, [0.012 * side, 0.485, 0.01], 0.015, [0.19, 1, 1]);
    s.add(shapes.torus(0.016, 0.002, 4, 12), m.edge, grip, [0.013 * side, 0.485, 0.01], [0, Math.PI / 2, 0]);
  }
}
