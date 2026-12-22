// The Voidling's wing (its left, on the wing's joint, m): a jointed arm out to a wrist, four long fingers fanned from it,
// and the membrane sagging between them and back to the body, its edge scalloped.
import { Attribute, Geometry, mergeGeometries, Vec3 } from '../../../../engine/api/index.ts';
import { noise3 } from '../../shapes';
import { taperTube } from '../../shapes';
import { spikes } from '../../form/spikes';
import { tinted } from '../../form/pieces';
import { HORN } from './tones';

/** how far the wing is laid back from across the body (rad: its joint is held turned ahead), and its size */
const BACK = 0.72;
const SIZE = 0.92;
const at = (x: number, y: number, z: number): Vec3 => new Vec3(x, y - x * 0.4 - Math.min(x, 0.1) * 0.3, z).multiplyScalar(SIZE).applyAxisAngle(new Vec3(0, 1, 0), BACK);
const ELBOW = at(0.075, 0.07, -0.03);
const WRIST = at(0.165, 0.125, -0.055);
/** each finger: the middle it bows through, and its tip */
const FINGERS: [Vec3, Vec3][] = [
  [at(0.32, 0.205, -0.085), at(0.475, 0.165, -0.105)], [at(0.345, 0.09, -0.125), at(0.49, -0.045, -0.155)],
  [at(0.27, -0.045, -0.135), at(0.35, -0.245, -0.155)], [at(0.185, -0.08, -0.105), at(0.195, -0.305, -0.11)],
];
/** where the membrane comes back to the body, down its side */
const SEAM: [Vec3, Vec3] = [at(0.03, -0.09, -0.03), at(0.035, -0.235, -0.025)];

/** a point `t` along a bow from the wrist through `middle` to `tip` */
function along([middle, tip]: [Vec3, Vec3], t: number): Vec3 {
  const pull = middle.clone().multiplyScalar(2).addScaledVector(WRIST, -0.5).addScaledVector(tip, -0.5);
  return WRIST.clone().multiplyScalar((1 - t) ** 2).addScaledVector(pull, 2 * t * (1 - t)).addScaledVector(tip, t * t);
}

/** Its bones: the arm, each finger swelling at its knuckles, a hook at the wrist and at each tip. */
export function wingBones(): Geometry {
  const knuckled = (r: number) => (t: number): number => r * (1 - t * 0.72) * (1 + 0.32 * Math.max(0, Math.cos(t * Math.PI * 5)) ** 12);
  const bones = [taperTube([at(0, 0, 0), ELBOW, WRIST], (t) => 0.0135 * (1 - t * 0.25) * (1 + 0.3 * Math.max(0, Math.cos((t - 0.5) * 9)) ** 8), 12, 6)];
  for (const finger of FINGERS) {
    const points = Array.from({ length: 7 }, (_, i) => along(finger, (i / 6) * 0.97));
    bones.push(taperTube(points, knuckled(0.0088), 15, 5));
  }
  const tips = FINGERS.map((finger) => ({
    at: along(finger, 0.93).toArray(), way: along(finger, 1).sub(along(finger, 0.9)).toArray(), long: 0.055, r: 0.0052, hook: [0, -0.012, 0] as [number, number, number],
  }));
  const hooks = spikes([...tips, { at: WRIST.toArray(), way: [0.2, 1, 0.35], long: 0.045, r: 0.0085, hook: [0.02, 0, 0.012] }], ...HORN);
  return mergeGeometries([...bones.map((bone) => tinted(bone.toNonIndexed(), HORN[1])), hooks.toNonIndexed()].map(plain))!;
}

/** (only what every piece has) */
function plain(geometry: Geometry): Geometry {
  geometry.deleteAttribute('uv');
  return geometry;
}

const ACROSS = 6;
const DOWN = 6;

/** The membrane: a panel between each two fingers, and one from the last back to the body. */
export function membrane(): Geometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const colours: number[] = [];
  const index: number[] = [];
  const worn = noise3(71);
  const edges = [...FINGERS.map((finger) => (t: number) => along(finger, t)),
    (t: number) => WRIST.clone().lerp(SEAM[0], Math.min(1, t * 2.2)).lerp(SEAM[1], Math.max(0, t * 1.4 - 0.4))];
  for (let panel = 0; panel < edges.length - 1; panel++) {
    const [from, to] = [edges[panel], edges[panel + 1]];
    const first = positions.length / 3;
    for (let a = 0; a <= ACROSS; a++) {
      const u = a / ACROSS;
      const hem = 0.965 - 0.3 * Math.sin(u * Math.PI) ** 0.8;
      for (let d = 0; d <= DOWN; d++) {
        const v = (d / DOWN) * hem;
        const point = from(v).lerp(to(v), u);
        // (slack between its bones, creased from the wrist)
        const slack = Math.sin(u * Math.PI) * v;
        point.z += 0.028 * slack + Math.sin(u * 15 + panel) * 0.004 * v;
        point.y -= 0.012 * slack;
        positions.push(point.x, point.y, point.z);
        uvs.push(point.x * 1.9, point.y * 1.9);
        const light = 0.62 + 0.75 * v * (0.5 + 0.5 * Math.sin(u * Math.PI)) + (worn(point.x * 30, point.y * 30, 4) - 0.5) * 0.4;
        colours.push(light, light * 0.9, light * 0.92);
        if (a === 0 || d === 0) continue;
        const here = first + a * (DOWN + 1) + d;
        const [left, up] = [here - DOWN - 1, here - 1];
        index.push(left, here, left - 1, left - 1, here, up);
      }
    }
  }
  const geometry = new Geometry();
  geometry.setAttribute('position', new Attribute(new Float32Array(positions), 3));
  geometry.setAttribute('uv', new Attribute(new Float32Array(uvs), 2));
  geometry.setAttribute('color', new Attribute(new Float32Array(colours), 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}
