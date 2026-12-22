// What the Rift Witch wears over her robes: a necklace of tusks on her mantle, a plaited belt, and the charms hung from it
// (little bones, cut crystals).
import { mergeGeometries, Vec3, type Geometry, type Vec3Tuple } from '../../../../engine/api/index.ts';
import * as shapes from '../../../../engine/api/shapes/index.ts';
import type { Tone } from '../../form/bodyForm';
import { placed, tinted } from '../../form/pieces';
import { spikes, type Spike } from '../../form/spikes';
import { taperTube } from '../../shapes';
import { CORD, HORN, VIOLET } from './tones';

const TURN = Math.PI * 2;
const BRASS: Tone = [0.62, 0.33, 0.09];
const flat = (geometry: Geometry): Geometry => (geometry.index ? geometry.toNonIndexed() : geometry);
const joined = (parts: Geometry[]): Geometry => mergeGeometries(parts.map(flat))!;

/** the tusks of her necklace either side of the great one ahead, and how far apart they hang (rad) */
const TUSKS = 4;
const APART = 0.34;
/** where its cord lies on the mantle at a turn from ahead: lowest before her */
const hangs = (turn: number): number => 0.38 + 0.12 * Math.max(0, Math.cos(turn)) ** 2;

/** Her necklace of blunt tusks hung on a cord round the mantle (`on`: its surface by turn and depth): the tusks. */
export function tusks(on: (u: number, v: number, out: Vec3) => void): Geometry {
  const list = Array.from({ length: TUSKS * 2 + 1 }, (_, i): Spike => {
    const turn = (i - TUSKS) * APART;
    const u = ((turn / TURN) + 1) % 1;
    const at = new Vec3();
    const below = new Vec3();
    on(u, hangs(turn), at);
    on(u, hangs(turn) + 0.16, below);
    const long = 0.082 - 0.0045 * Math.abs(i - TUSKS);
    const out = new Vec3(at.x, 0.05, at.z).normalize();
    at.addScaledVector(out, 0.011);
    const way = below.sub(at).normalize().addScaledVector(out, 0.35);
    return { at: at.toArray(), way: way.toArray(), long, r: 0.0175 * (long / 0.082), hook: out.multiplyScalar(-0.014).toArray(), segments: 6, sides: 8, taper: 0.45 };
  });
  return spikes(list, ...HORN);
}

/** and the cord they hang on, wound round each one's root */
export function necklace(on: (u: number, v: number, out: Vec3) => void): Geometry {
  const point = (turn: number): Vec3 => {
    const at = new Vec3();
    on(((turn / TURN) + 1) % 1, hangs(turn), at);
    return at.addScaledVector(new Vec3(at.x, 0.09, at.z).normalize(), 0.009);
  };
  const line = Array.from({ length: 41 }, (_, i) => point((i / 40) * TURN));
  const parts = [tinted(taperTube(line, () => 0.0052, 40, 4), CORD)];
  for (let i = -TUSKS; i <= TUSKS; i++) parts.push(placed(tinted(shapes.sphere(0.0165, 8, 5).scale(1, 0.62, 1), CORD), point(i * APART).toArray()));
  return joined(parts);
}

/** A cord of two strands wound round the waist, `wide` and `deep` across. */
export function cord(wide: number, deep: number, r: number, windings: number, tone: Tone): Geometry {
  const steps = 40;
  return joined([0, 1].map((k) => {
    const points = Array.from({ length: steps + 1 }, (_, i) => {
      const turn = (i / steps) * TURN;
      const wind = turn * windings + k * Math.PI;
      const out = Math.cos(wind) * r * 0.62;
      return new Vec3(Math.sin(turn) * (wide + out), Math.sin(wind) * r * 0.62, Math.cos(turn) * (deep + out));
    });
    return tinted(taperTube(points, () => r, steps, 4), k ? tone : tone.map((c) => c * 0.72) as Tone);
  }));
}

/** The charms at her belt (her hips' joint's space): where each string hangs from, and how long it is (m). */
const BONES_HUNG: [Vec3Tuple, number][] = [[[-0.118, 0.092, 0.088], 0.06], [[-0.088, 0.088, 0.112], 0.1], [[-0.056, 0.084, 0.128], 0.055]];
const CRYSTALS_HUNG: [Vec3Tuple, number][] = [[[0.07, 0.07, 0.126], 0.12], [[0.108, 0.07, 0.102], 0.165]];
const foot = ([[x, y, z], long]: [Vec3Tuple, number]): Vec3Tuple => [x * 1.06, y - long, z * 1.1 + 0.012];

/** Three little bones, each a shaft with two knuckles at either end. */
export function hungBones(): Geometry {
  return joined(BONES_HUNG.flatMap((hung, i) => {
    const [x, y, z] = foot(hung);
    const lean = [0.12, -0.05, -0.14][i];
    const shaft = taperTube([new Vec3(0, 0, 0), new Vec3(0, -0.03, 0), new Vec3(0, -0.064, 0)], (t) => 0.0072 * (1 + 0.5 * Math.abs(t * 2 - 1) ** 2), 4, 6);
    const knuckles = [0, -0.064].flatMap((end) => [1, -1].map((side) => shapes.sphere(0.0108, 7, 5).translate(side * 0.0078, end, 0)));
    return [shaft, ...knuckles].map((part) => placed(tinted(part, HORN[1]), [x, y, z], [0, 0, lean]));
  }));
}

/** Their strings, and two cut crystals in caps of brass. */
export function charms(): Geometry {
  const string = (hung: [Vec3Tuple, number]): Geometry => (
    tinted(taperTube([new Vec3(...hung[0]), new Vec3(...foot(hung))], () => 0.004, 3, 4), CORD)
  );
  const crystal = shapes.octahedron(1, 0).scale(0.0165, 0.038, 0.0165);
  return joined([
    ...BONES_HUNG.map(string), ...CRYSTALS_HUNG.map(string),
    ...CRYSTALS_HUNG.flatMap((hung) => {
      const [x, y, z] = foot(hung);
      return [placed(tinted(crystal.clone(), VIOLET), [x, y - 0.034, z]), placed(tinted(shapes.sphere(0.0095, 7, 4).scale(1, 0.6, 1), BRASS), [x, y - 0.002, z])];
    }),
  ]);
}
