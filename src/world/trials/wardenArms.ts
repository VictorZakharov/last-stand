// The stone Wardens' forearms. The hands move with the tilt of the carving, the cuffs
// bridge the distance back to the fixed shoulders of each statue.
import { Geometry, Vec3 } from '../../engine/api/index.ts';
import { TAU } from '../../util';
import { diamond, panel, type Point } from './wardenCarving';

type Section = [x: number, y: number, z: number, radius: number, depth?: number];

/** One sweep per finger, from the knuckle to the pad. The same sections, made oval, give
 *  the heel of the hand and the taper from a broad palm to the wrist inside the sleeve. */
function sweep(sections: Section[], across: Vec3, sides = 8): Geometry {
  const centres = sections.map(([x, y, z]) => new Vec3(x, y, z));
  return panel(sections.map(([, , , radius, depth = radius], j) => {
    const next = centres[Math.min(j + 1, centres.length - 1)], last = centres[Math.max(j - 1, 0)];
    const tangent = next.clone().sub(last).normalize();
    const v = tangent.clone().cross(across).normalize(), u = v.clone().cross(tangent);
    return Array.from({ length: sides + 1 }, (_, i): Point => {
      const a = TAU * i / sides, c = Math.cos(a);
      const p = centres[j].clone().addScaledVector(u, c * radius).addScaledVector(v, Math.sin(a) * depth);
      return [p.x, p.y, p.z, 1.25 - 0.79 * c ** 4];
    });
  }), false, true);
}

function claspedHands(): Geometry[] {
  const up = new Vec3(0, 1, 0), forward = new Vec3(0, 0, 1);
  const hands = [
    sweep([[-2.53, 23.45, 3.35, 0.51, 0.45], [-1.63, 23.62, 3.57, 0.57, 0.44],
      [-1.12, 23.72, 3.65, 0.62, 0.5], [-0.65, 23.87, 3.66, 0.75, 0.47],
      [-0.25, 23.99, 3.61, 0.78, 0.42], [0.39, 23.82, 3.62, 0.68, 0.37]], forward, 12),
    sweep([[2.54, 22.69, 3.35, 0.53, 0.47], [1.63, 22.48, 3.52, 0.49, 0.42],
      [1.16, 22.41, 3.55, 0.63, 0.52], [0.78, 22.37, 3.63, 0.75, 0.59],
      [0.42, 22.36, 3.79, 0.76, 0.5], [0.16, 22.36, 3.96, 0.61, 0.24]], up, 12),
    // Thumbs cross the near side of the upper palm and the far side of the lower one.
    sweep([[-1.17, 23.66, 3.94, 0.31], [-0.77, 23.72, 4.12, 0.27], [-0.4, 23.78, 4.26, 0.255],
      [-0.09, 23.63, 4.31, 0.212], [0.13, 23.44, 4.29, 0.16], [0.2, 23.34, 4.25, 0.08]], forward),
    sweep([[1, 22.68, 3.31, 0.32], [0.55, 22.98, 3.15, 0.25], [0, 23.13, 3.02, 0.2],
      [-0.39, 23.1, 3.12, 0.16], [-0.54, 23.04, 3.26, 0.09]], up),
  ];
  for (let i = 0; i < 4; i++) {
    const z = 3.06 + i * 0.386, x = [-0.34, -0.14, -0.05, -0.1][i];
    const end = [0.71, 0.92, 0.98, 0.85][i];
    hands.push(sweep([[-0.66, 23.88, z, 0.201], [x, 24.13, z, 0.246],
      [x + 0.18, 24.1, z, 0.227], [end * 0.69, 23.84, z + 0.04, 0.21],
      [end * 0.81, 23.71, z + 0.04, 0.196], [end, 23.28, z, 0.179],
      [end + 0.02, 23.04 + Math.abs(i - 1.5) * 0.06, z - 0.04, 0.115]], forward));
    const y = 21.8 + i * 0.375, left = [-0.54, -0.64, -0.68, -0.58][i];
    hands.push(sweep([[1.12, 22.37 + (y - 22.37) * 0.67, 3.71, 0.18], [0.72, y, 3.96, 0.177], [0.25, y + 0.07, 4.19, 0.218],
      [0.09, y + 0.046, 4.18, 0.206], [-0.32, y - 0.085, 4.11, 0.195],
      [left + 0.12, y - 0.149, 3.96, 0.184], [left, y - 0.16, 3.71, 0.158],
      [left + 0.03, y - 0.13, 3.42, 0.106]], up));
  }
  return hands;
}

/** Gather the cloth in two ridges where the elbow bends toward the viewer. */
function upperArm(sign: number, y: number): Geometry {
  const rows = [[y - 1.19, 3.52, 1.96, 0.46, 0.4], [y - 0.78, 3.57, 1.93, 0.93, 0.62],
    [y, 3.52, 1.88, 1.15, 1], [y + 0.59, 3.48, 1.72, 1.04, 0.43],
    [y + 0.85, 3.44, 1.57, 1.13, 1.6], [y + 1.07, 3.43, 1.47, 1.15, 0.94],
    [y + 1.27, 3.41, 1.35, 1, 0.58], [26.32, 3.26, 0.94, 1.21, 1.05], [27.8, 3, 0.51, 1.27, 0.38]];
  return panel(rows.map(([h, cx, cz, r, shade]) => Array.from({ length: 21 }, (_, i): Point => {
    const a = TAU * i / 20, fold = Math.cos(5 * a - h * 0.48), radius = r + 0.11 * fold;
    return [sign * (cx + radius * Math.sin(a)), h + 0.29 * Math.sin(a + h * 0.4),
      cz + radius * Math.cos(a), shade * (0.84 + 0.32 * fold)];
  })), sign < 0);
}

/** A cuff is a continuous loop from its pointed hem up over the forearm and down behind it.
 *  The lips turn back into the opening, so the hands emerge from shadow even seen from below. */
function cuff(sign: number, wrist: Vec3): Geometry[] {
  const x = Math.abs(wrist.x), outer = 4.17, width = outer - x;
  const columns = [
    // Share of the distance from the wrist to the elbow, swell, shade
    [0.34, -0.68, 0.08], [0.1, -0.51, 0.19], [0, -0.25, 0.23], [0, -0.05, 0.52], [0.032, 0.03, 1.74],
    [0.09, 0.03, 1.23], [0.12, -0.04, 0.5], [0.18, 0.01, 1.15], [0.33, 0.04, 1.33],
    [0.37, -0.03, 0.48], [0.42, 0.04, 1.3], [0.51, 0.08, 1.16], [0.66, -0.23, 0.37],
    [0.78, 0, 1.05], [0.85, 0.03, 1.22], [0.94, -0.31, 0.48], [1, -0.75, 0.34],
  ];
  const rows = [
    // Height from the wrist, depth, direction of the fold, shade
    [-5.95, 3.32, 0.1, 0.29], [-5.94, 3.55, 0.55, 1.45], [-5.76, 3.61, 0.7, 1.16],
    [-5.62, 3.6, 0.75, 0.54], [-5.5, 3.68, 0.84, 1.06], [-4.35, 3.87, 0.95, 1],
    [-2.54, 4.25, 1, 0.94], [-1, 4.52, 1, 1], [0, 4.57, 1, 1.07],
    [0.62, 4.44, 0.9, 1.13], [0.96, 4.16, 0.6, 1.22], [1.13, 3.61, 0, 1.1],
    [1.02, 3.04, -0.63, 0.81], [0.63, 2.57, -0.91, 0.65], [-0.17, 2.33, -1, 0.46],
    [-2.52, 2.69, -0.9, 0.36], [-4.41, 3.05, -0.52, 0.32], [-5.95, 3.32, 0.1, 0.29],
  ];
  const at = (t: number, h: number): number => x + t * width + Math.min(1, -h / 6) * (0.94 - 1.42 * t);
  const hem = (t: number): number => 2.27 * t - 0.82;
  const cloth = panel(rows.map(([h, z, normal, light]) => columns.map(([t, r, shade]): Point => {
    const fall = Math.max(0, -h / 5.95), tuck = Math.max(0, 1 - Math.abs(h) / 1.45);
    const lift = h > 0 ? r * (1 - Math.abs(normal)) : 0;
    const y = wrist.y + h + fall * hem(t) + (23.32 - wrist.y) * t + lift;
    return [sign * (at(t, h) + 0.15 * t * tuck), y,
      z - (0.33 + 0.64 * tuck) * t ** 2 + r * normal, shade * light];
  })), sign < 0);
  const t = 0.25;
  return [cloth, diamond(sign * at(t, -4.65), wrist.y - 4.65 + hem(t) * 0.78 + (23.32 - wrist.y) * t, 3.88, 0.32)];
}

export function wardenArms(angle: number, tilt: (g: Geometry) => Geometry): { arms: Geometry[]; sleeves: Geometry[]; hands: Geometry[] } {
  const arms: Geometry[] = [], sleeves: Geometry[] = [];
  for (const sign of [-1, 1]) {
    const y = sign < 0 ? 23.6 : 22.48;
    const x = 1.37 * sign, c = Math.cos(angle), s = Math.sin(angle);
    const wrist = new Vec3(x * c - (y - 4) * s, 4 + x * s + (y - 4) * c, 3.59);
    arms.push(upperArm(sign, sign < 0 ? 23.42 : 23.06));
    sleeves.push(...cuff(sign, wrist));
  }
  return { arms, sleeves, hands: claspedHands().map(tilt) };
}
