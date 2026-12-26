// What the village's carts, barrows and book stalls are made of out of doors, in the houses' one grain
// (`houseKit.ts`): a wheel as a wheelwright builds it, planks laid side by side, and books bound and read.
import { Color, Outline, Vec2, Vec3, type Mesh } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import type { Blocks, HouseMats } from './houseKit';

const OAK = 0x7a5432, OAK_PALE = 0x936a42, IRON = 0x3a3733, RUST = 0x54402f, NAIL = 0x2f2a26;

/** A wheel `r` round about `b`'s z, its middle at the origin: a felloed rim in an iron tyre, spokes thicker at the nave,
 *  and a turned nave banded in iron. */
export function spokedWheel(b: Blocks, H: HouseMats, r: number, spokes = 8): void {
  const ring = (inner: number, outer: number, half: number, tone: number, sides: number): Mesh => {
    const bevel = half * 0.3;
    const outline = [[inner, -half + bevel], [inner + bevel, -half], [outer - bevel, -half], [outer, -half + bevel], [outer, half - bevel], [outer - bevel, half], [inner + bevel, half], [inner, half - bevel], [inner, -half + bevel]];
    return b.mesh(shapes.lathe(outline.map(([a, y]) => new Vec2(a, y)), sides).rotateX(Math.PI / 2), H.dressed, tone);
  };
  const deep = r * 0.16;
  ring(r - deep, r - r * 0.03, r * 0.075, OAK, 28);
  ring(r - r * 0.035, r, r * 0.085, RUST, 28).castShadow = false;
  // (the felloes' joints, one between every other spoke)
  for (let k = 0; k < spokes / 2; k++) {
    const a = (k * 2 + 0.5) / spokes * Math.PI * 2, joint = b.trim(r * 0.018, deep * 0.94, r * 0.156, 0, 0, 0, H.dressed, 0x3a2818);
    joint.position.set(Math.sin(a) * (r - deep * 0.53), Math.cos(a) * (r - deep * 0.53), 0);
    joint.rotation.z = -a;
  }
  for (let k = 0; k < spokes; k++) {
    const a = k / spokes * Math.PI * 2, long = r - deep * 0.7, spoke = b.mesh(shapes.cylinder(r * 0.036, r * 0.055, long, 6), H.dressed, k % 2 ? OAK_PALE : 0x86603a);
    spoke.position.set(Math.sin(a) * long / 2, Math.cos(a) * long / 2, 0);
    spoke.rotation.z = -a;
    spoke.castShadow = false;
  }
  const nave = [[0.001, -0.17], [0.075, -0.17], [0.09, -0.13], [0.125, -0.07], [0.13, 0.05], [0.095, 0.13], [0.08, 0.2], [0.05, 0.22], [0.001, 0.22]];
  b.mesh(shapes.lathe(nave.map(([a, y]) => new Vec2(a * r * 1.35, y * r)), 14).rotateX(Math.PI / 2), H.dressed, OAK).castShadow = false;
  for (const [z, wide] of [[-0.12, 0.099], [0.11, 0.108]]) {
    const band = b.mesh(shapes.torus(wide * r * 1.35, r * 0.016, 5, 16), H.dressed, IRON);
    band.position.z = z * r;
    band.castShadow = false;
  }
}

/** Planks `long` along x laid side by side `deep` across z on top of `y`, nailed at their ends, each its own shade. */
export function planks(b: Blocks, H: HouseMats, long: number, deep: number, thick: number, y: number, count: number, tones: readonly number[] = [0x8a6240, 0x7d5836, 0x966d48]): void {
  const each = deep / count;
  for (let k = 0; k < count; k++) {
    const z = -deep / 2 + (k + 0.5) * each, tone = new Color(tones[(k * 2 + 1) % tones.length]);
    b.box(long - (k % 2) * 0.012, thick, each - 0.008, 0, y, z, H.dressed, (x, _y, zed, into) => into.copy(tone)
      .multiplyScalar(0.94 + 0.09 * Math.sin(zed * 140 + x * 3 + k)));
    for (const s of [-1, 1]) for (const e of [-0.25, 0.25]) {
      const nail = b.trim(0.012, 0.006, 0.012, s * (long / 2 - 0.04), y + thick - 0.002, z + e * each, H.dressed, NAIL);
      nail.rotation.y = k;
    }
  }
}

/** A book as it's bound: how thick, how high, how deep (m), its leather's colour, and whether its spine's lettered. */
export interface Bound { thick: number; high: number; deep: number; tone: number; titled: boolean }
const GILT = 0xd9ab4a, PAPER = 0xe4d8ba;

/** A book standing on y 0, its spine's middle out at +z: worn boards round their pages, a rounded spine with its bands,
 *  and a title on a gilt-lined label. */
export function boundBook(b: Blocks, H: HouseMats, { thick, high, deep, tone, titled }: Bound): void {
  const board = Math.min(0.006, thick * 0.14), leather = new Color(tone), half = thick / 2;
  for (const s of [-1, 1]) {
    b.box(board, high, deep, s * (half - board / 2), 0, 0, H.dressed, (_x, y, z, into) => into.copy(leather)
      .multiplyScalar(0.88 + 0.35 * Math.max(0, Math.abs(y) / high * 2 - 0.86) * 3 + 0.12 * Math.max(0, Math.abs(z) / deep * 2 - 0.9)));
  }
  // (its pages, a little in from the boards, their edges lined)
  b.trim(thick - board * 2, high - 0.014, deep - 0.012, 0, 0.007, -0.002, H.dressed, (x, _y, _z, into) => into.set(PAPER)
    .multiplyScalar(0.86 + 0.12 * Math.sin(x * 2600)));
  // The half-round faces out toward the bands. Bury its flat back just inside the boards.
  const back = new Outline([new Vec2(-half, 0)]), steps = 6, seam = 0.002;
  const out = Math.min(0.016, half * 0.8);
  for (let k = 1; k <= steps; k++) {
    const a = Math.PI * (1 - k / steps);
    back.lineTo(Math.cos(a) * half, Math.sin(a) * (out + seam));
  }
  back.lineTo(-half, 0);
  const spine = b.mesh(shapes.extrude(back, { depth: high, bevelEnabled: false }).rotateX(-Math.PI / 2), H.dressed,
    (_x, y, _z, into) => into.copy(leather).multiplyScalar(0.9 + 0.3 * Math.max(0, Math.abs(y / high - 0.5) * 2 - 0.88) * 4));
  spine.rotation.y = Math.PI;
  spine.position.z = deep / 2 - seam;
  spine.castShadow = false;
  for (const y of [0.14, 0.34, 0.66, 0.86]) b.trim(thick * 0.86, 0.006, 0.004 + out * 0.35, 0, high * y, deep / 2 + out * 0.82, H.dressed, leather.clone().multiplyScalar(0.72).getHex());
  if (!titled) return;
  b.trim(thick * 0.66, high * 0.17, 0.003, 0, high * 0.42, deep / 2 + out + 0.0005, H.dressed, leather.clone().multiplyScalar(0.45).getHex());
  for (const y of [0.42, 0.575]) b.trim(thick * 0.66, 0.0035, 0.0036, 0, high * y, deep / 2 + out + 0.001, H.dressed, GILT);
  for (const [y, wide] of [[0.475, 0.46], [0.52, 0.36]]) b.trim(thick * wide, 0.006, 0.0036, 0, high * y, deep / 2 + out + 0.001, H.dressed, GILT);
}

/** A round bar between two points. */
export function rod(b: Blocks, H: HouseMats, from: Vec3, to: Vec3, r: number, tone: number, casts = true): void {
  const way = to.clone().sub(from), mesh = b.mesh(shapes.cylinder(r, r, way.length(), 8), H.dressed, tone);
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new Vec3(0, 1, 0), way.normalize());
  mesh.castShadow = casts;
}
