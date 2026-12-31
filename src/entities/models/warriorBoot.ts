// A Warrior's field boots. The calf carries the armour. The soft folds below it bend into the heel.
import { Vec3, type Material, type Node } from '../../engine/api/index.ts';
import { belt, buckle, edgeTube, lod, plate, scaleUV, stitches, stud, type SurfaceFn } from './armor';
import { sole } from './boot';
import { curve, type Keys } from './motion';
import { lathe, type Sculpt } from './shapes';
import { lerp } from '../../util';

interface Materials { leather: Material; strap: Material; brass: Material; steel: Material; dark: Material }

// Keep the old Warrior's contact points. footShape reads the actual mesh, including the bevel on the welt.
const HEEL = -0.052, TOE = 0.248352, FLOOR = -0.0752;
const width: Keys = [[0, 0.034], [0.26, 0.046], [0.47, 0.05], [0.68, 0.061], [0.86, 0.055], [1, 0.029]];
const height: Keys = [[0, 0.034], [0.24, 0.057], [0.41, 0.043], [0.61, 0.006], [0.76, -0.003], [1, -0.022]];

/** Cut the counter, vamp and toe from one continuous surface. The tips curve round to meet the sole. */
function upper(from: number, to: number): SurfaceFn {
  return (u, v, out) => {
    const t = lerp(from, to, v), a = Math.PI * u, arch = Math.sin(a) ** 0.68;
    const end = Math.min(1, t / 0.085, (1 - t) / 0.12);
    const round = Math.sqrt(end * (2 - end));
    const x = Math.cos(a) * curve(width, t) * round;
    const floor = FLOOR + 0.013;
    return out.set(x, lerp(floor, curve(height, t), arch * round), lerp(HEEL + 0.004, TOE - 0.005, t));
  };
}

function shoe(S: Sculpt, m: Materials, ankle: Node) {
  const base = sole(0.006, 0, 1, 0.015), p = base.attributes.position;
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < p.count; i++) { lo = Math.min(lo, p.getZ(i)); hi = Math.max(hi, p.getZ(i)); }
  const length = (TOE - HEEL) / (hi - lo);
  const fit = (g: typeof base) => g.scale(1.04, 1, length).translate(0, FLOOR + 0.07, HEEL - lo * length);
  // The outsole rises a little under the arch, leaving the heel and ball on the floor.
  for (let i = 0; i < p.count; i++) {
    const t = (p.getZ(i) - lo) / (hi - lo);
    if (t < 0.48) p.setY(i, p.getY(i) + 0.011 * Math.min(1, (0.48 - t) / 0.19));
  }
  base.computeVertexNormals();
  S.add(fit(base), m.strap, ankle);
  S.add(fit(sole(0.003, 0, 0.29, 0.026)), m.strap, ankle);
  S.add(fit(sole(0.005, 0, 1, 0.003)).translate(0, 0.016, 0), m.leather, ankle);
  const heel = upper(0, 0.26), vamp = upper(0.26, 0.61), toe = upper(0.61, 1);
  for (const [surface, mat] of [[heel, m.strap], [vamp, m.leather], [toe, m.dark]] as const) {
    S.add(plate(surface, 16, 10, 0, undefined, new Vec3(0, -0.062, 0.09)), mat, ankle);
  }
  S.add(edgeTube(toe, 'v0', 0.004, 12), m.steel, ankle);
  S.add(edgeTube(toe, 'v0', 0.002, 12, 0.088), m.brass, ankle);
  S.add(edgeTube(vamp, 'v1', 0.006, 12, 0.25), m.strap, ankle);
  for (const sign of [-1, 1]) {
    S.add(stud(0.0045), m.brass, ankle, toe(0.5 - sign * 0.39, 0.19, new Vec3()).toArray(), [0, sign * Math.PI / 2, 0]);
  }
}

const radius = (y: number) => 0.09 + (y + 0.145) * 0.125;
export function warriorBoot(S: Sculpt, m: Materials, knee: Node, ankle: Node, side: number): void {
  const shaft = lathe([[0.041, -0.441], [0.048, -0.42], [0.055, -0.402], [0.061, -0.39],
    [0.056, -0.381], [0.065, -0.369], [0.061, -0.355], [0.067, -0.33], [0.083, -0.2], [0.09, -0.145], [0.087, -0.1]], lod(24, 12));
  S.skin(scaleUV(shaft, 2, 2), m.leather, knee, ankle, 0.345, 0.41, [0, 0, 0.004], [0, 0, 0], [1, 1, 1.04]);
  const cuff = lathe([[0.086, -0.158], [0.096, -0.155], [0.098, -0.14], [0.102, -0.108], [0.099, -0.1],
    [0.086, -0.1], [0.054, -0.112], [0.048, -0.146]], lod(24, 12));
  S.add(cuff, m.strap, knee);
  S.add(belt(0.098, 0.098, -0.145, 0.009, 0.004, 0, 16), m.leather, knee);

  // Raised backstay under the two straps, visible from the chase camera.
  const back: SurfaceFn = (u, v, out) => {
    const y = lerp(-0.354, -0.143, v), a = (u - 0.5) * (0.56 + 0.42 * v ** 4);
    const r = radius(y) + 0.003;
    return out.set(Math.sin(a) * r, y, 0.004 - Math.cos(a) * r * 1.04);
  };
  S.add(plate(back, 6, 7, 0.005), m.strap, knee);
  for (const u of [0.1, 0.9]) {
    const seam = Array.from({ length: 9 }, (_, i) => back(u, i / 8, new Vec3()));
    S.add(stitches(seam, 0.006, 0.005, 0.0013), m.brass, knee);
  }
  for (const [y, tilt] of [[-0.202, 0.009], [-0.312, -0.012]]) {
    const r = radius(y) + 0.006;
    S.add(belt(r, r * 1.04, y, 0.028, 0.007, tilt, 16), m.strap, knee, [0, 0, 0.004]);
    S.add(buckle(0.046, 0.04, 0.006), m.brass, knee, [side * (r + 0.006), y, 0.004], [0, side * Math.PI / 2, 0]);
    S.add(stud(0.006), m.brass, knee, [0, y - tilt, -r * 1.04 + 0.001], [0, Math.PI, 0]);
  }

  // A folded greave, wider at the top. Leave the ankle free to flex underneath the point.
  const guard: SurfaceFn = (u, v, out) => {
    const k = 2 * u - 1, a = k * (0.74 + 0.42 * v);
    const y = lerp(-0.368 + 0.042 * Math.abs(k), -0.119 - 0.035 * Math.abs(k), v);
    const r = radius(y) + 0.013;
    return out.set(Math.sin(a) * r, y, 0.004 + Math.cos(a) * r * 1.04 + 0.018 * (1 - Math.abs(k)) ** 3);
  };
  S.add(plate(guard, 12, 8, 0.006), m.dark, knee);
  for (const edge of ['u0', 'u1', 'v0', 'v1'] as const) S.add(edgeTube(guard, edge, 0.0035, 10), m.steel, knee);
  S.add(edgeTube(guard, 'v1', 0.003, 12, 0.065), m.brass, knee);
  for (const u of [0.1, 0.9]) for (const v of [0.13, 0.8]) {
    S.add(stud(0.006), m.brass, knee, guard(u, v, new Vec3()).toArray(), [0, (2 * u - 1) * 0.95, 0]);
  }
  shoe(S, m, ankle);
}
