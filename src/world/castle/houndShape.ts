// Barley's shape (hound.ts): an old hound lying down, his back and ribs, haunches, legs, paws and head each made of
// sections along him, brown over the back with a darker saddle, pale under and white about the face, and his blanket.
import { valueNoise3 } from '../../core/patterns';
import { Attribute, Color, floats, Geometry, indexOf, Node, Vec3, type LitMaterial } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { taperTube, type Sculpt } from '../../entities/models/shapes';
import { clamp, lerp, TAU } from '../../util';
import type { CastleMats } from './mats';
import { rug } from './rugs';
import { put } from './wallwork';
import { vessel } from './wares';

export type Tint = (at: Vec3) => Color;
type Coated = (part: Geometry, tint: Tint, on: Node) => void;
const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

export const COAT = {
  back: new Color(0x8a5f34), saddle: new Color(0x4c301b), belly: new Color(0xb99767), white: new Color(0xcbbfa9), ear: new Color(0x5f3c21),
} as const;

/** A coat's colours laid on a part, each hair's breadth a little off the next. */
export function tinted(part: Geometry, tint: Tint): Geometry {
  const { position } = part.attributes;
  const colours = new Float32Array(position.count * 3);
  for (let k = 0; k < position.count; k++) {
    const at = V(position.getX(k), position.getY(k), position.getZ(k));
    const hair = 0.86 + 0.28 * valueNoise3(at.x * 60, at.y * 60, at.z * 22, 5);
    const colour = tint(at);
    colours.set([colour.r * hair, colour.g * hair, colour.b * hair], k * 3);
  }
  part.setAttribute('color', new Attribute(colours, 3));
  return part;
}

/** Brown above `low` darkening to the saddle, pale under it. */
export const overBack = (low: number): Tint => (at) => COAT.belly.clone().lerp(COAT.back, clamp((at.y - low) * 12, 0, 1))
  .lerp(COAT.saddle, 0.8 * clamp((at.y - low - 0.12) * 11, 0, 1));

/** A tube through `points`, its radii spread evenly along it. */
export const tube = (points: Vec3[], radii: readonly number[], segments = 18, radial = 12): Geometry => taperTube(points, (share) => {
  const at = clamp(share, 0, 1) * (radii.length - 1);
  const k = Math.min(radii.length - 2, Math.floor(at));
  return lerp(radii[k], radii[k + 1], at - k);
}, segments, radial);

/** a section across him: where along him, its lowest and its highest, its half width, and how far down it's widest (0: its middle) */
type Section = readonly [z: number, low: number, top: number, half: number, slump: number];

/** Skin laid over `sections`, smooth from each to the next; `press` moves a point of it in or out along its section. */
function skinned(sections: readonly Section[], rows: number, around: number, press: (at: Vec3, way: number) => number = () => 0): Geometry {
  const read = (share: number, part: number): number => {
    const at = share * (sections.length - 1), k = Math.min(sections.length - 2, Math.floor(at)), s = at - k;
    const [a, b, c, d] = [-1, 0, 1, 2].map((step) => sections[clamp(k + step, 0, sections.length - 1)][part]);
    return b + 0.5 * s * (c - a + s * (2 * a - 5 * b + 4 * c - d + s * (3 * (b - c) + d - a)));
  };
  const [position, uv, index]: [number[], number[], number[]] = [[], [], []];
  for (let row = 0; row <= rows; row++) {
    const [z, low, top, half, slump] = [0, 1, 2, 3, 4].map((part) => read(row / rows, part));
    for (let k = 0; k <= around; k++) {
      const way = (TAU * k) / around;
      const [across, up] = [Math.sin(way), Math.cos(way)];
      const at = V(half * across * (1 - slump * up * 0.35), (low + top) / 2 + ((top - low) / 2) * up, z);
      const out = 1 + press(at, way) / Math.max(0.02, half);
      position.push(at.x * out, (low + top) / 2 + (at.y - (low + top) / 2) * out, z);
      uv.push(k / around, row / rows);
      if (row && k) {
        const here = row * (around + 1) + k, last = here - around - 1;
        index.push(last - 1, here - 1, last, last, here - 1, here);
      }
    }
  }
  const made = new Geometry();
  made.setAttribute('position', floats(position, 3));
  made.setAttribute('uv', floats(uv, 2));
  made.setIndex(indexOf(index));
  made.computeVertexNormals();
  return made;
}

const hump = (at: number, middle: number, wide: number): number => Math.exp(-(((at - middle) / wide) ** 2));

const TRUNK: readonly Section[] = [
  [-0.575, 0.11, 0.17, 0.02, 0], [-0.55, 0.05, 0.235, 0.085, 0.3], [-0.46, 0.008, 0.292, 0.152, 0.5], [-0.34, 0.004, 0.302, 0.156, 0.5],
  [-0.21, 0.006, 0.278, 0.126, 0.6], [-0.08, 0.004, 0.288, 0.142, 0.7], [0.05, 0.004, 0.312, 0.163, 0.6], [0.17, 0.006, 0.338, 0.163, 0.4],
  [0.27, 0.02, 0.35, 0.148, 0.3], [0.36, 0.06, 0.344, 0.122, 0.2], [0.43, 0.13, 0.32, 0.075, 0], [0.45, 0.2, 0.26, 0.02, 0],
];

/** His body and his four legs, tucked as a dog lies. */
export function* bodyOf(coated: Coated, sculpt: Sculpt, claw: LitMaterial, trunk: Node): Generator<void> {
  const flank = (at: Vec3): number => hump(at.y, 0.17, 0.075);
  coated(skinned(TRUNK, 52, 36, (at, way) => {
    const high = clamp(Math.cos(way) * 3 - 2, 0, 1);
    // (haunch and shoulder standing out, the hollows by them, his ribs, the knobs of an old dog's spine)
    return flank(at) * (0.02 * hump(at.z, -0.38, 0.1) - 0.014 * hump(at.z, -0.2, 0.05) - 0.011 * hump(at.z, 0.1, 0.035) + 0.017 * hump(at.z, 0.24, 0.08))
      + 0.0032 * flank(at) * Math.sin(at.z * 145) * hump(at.z, -0.03, 0.1) + high * (0.007 + 0.003 * Math.sin(at.z * 120)) * hump(at.z, -0.12, 0.34);
  }), (at) => {
    const ribs = 1 - 0.16 * flank(at) * (0.5 + 0.5 * Math.sin(at.z * 145 + Math.PI)) * hump(at.z, -0.03, 0.12);
    const hollow = 1 - 0.3 * flank(at) * (hump(at.z, -0.22, 0.045) + hump(at.z, 0.115, 0.03));
    return overBack(0.075)(at).lerp(COAT.white, 0.8 * clamp((at.z - 0.33) * 11, 0, 1) * clamp((0.2 - at.y) * 12, 0, 1)).multiplyScalar(ribs * hollow);
  }, trunk);
  for (const side of [-1, 1]) {
    yield;
    // --- a haunch, the hock behind it, and the long hind foot flat along the floor ---
    const brown = overBack(0.02);
    const thigh: Tint = (at) => brown(at).lerp(COAT.back, 0.7).multiplyScalar(0.72 + 0.28 * clamp((Math.abs(at.x) - 0.13) * 22, 0, 1));
    coated(shapes.sphere(1, 24, 18).scale(0.062, 0.125, 0.165).rotateX(0.42).translate(side * 0.142, 0.135, -0.35), thigh, trunk);
    coated(shapes.sphere(1, 16, 12).scale(0.045, 0.06, 0.07).translate(side * 0.176, 0.075, -0.23), thigh, trunk);
    coated(tube([V(side * 0.165, 0.09, -0.5), V(side * 0.196, 0.044, -0.47), V(side * 0.21, 0.034, -0.32), V(side * 0.21, 0.03, -0.16)],
      [0.03, 0.036, 0.027, 0.027], 16, 12), (at) => COAT.back.clone().lerp(COAT.white, clamp((at.z + 0.3) * 8, 0, 1)), trunk);
    paw(coated, sculpt, claw, trunk, side * 0.21, -0.13, 0.9);
    // --- a shoulder blade under the skin, the elbow by his chest, and the foreleg laid out before him ---
    coated(shapes.sphere(1, 20, 14).scale(0.045, 0.115, 0.075).rotateX(-0.45).translate(side * 0.128, 0.215, 0.23),
      (at) => overBack(0.05)(at).multiplyScalar(0.74 + 0.26 * clamp((Math.abs(at.x) - 0.115) * 26, 0, 1)), trunk);
    coated(tube([V(side * 0.14, 0.17, 0.27), V(side * 0.155, 0.085, 0.16)], [0.05, 0.043], 8, 14), () => COAT.back, trunk);
    coated(tube([V(side * 0.155, 0.07, 0.15), V(side * 0.146, 0.045, 0.3), V(side * 0.122, 0.04, 0.46), V(side * 0.108, 0.036, 0.52), V(side * 0.102, 0.032, 0.64)],
      [0.045, 0.039, 0.031, 0.035, 0.029], 22, 14), (at) => COAT.back.clone().lerp(COAT.white, clamp((at.z - 0.34) * 7, 0, 1)), trunk);
    paw(coated, sculpt, claw, trunk, side * 0.1, 0.67, 1);
  }
}

/** A paw on the floor at (x, z), four toes and their claws. */
function paw(coated: Coated, sculpt: Sculpt, claw: LitMaterial, on: Node, x: number, z: number, size: number): void {
  const white: Tint = (at) => COAT.white.clone().multiplyScalar(0.62 + 0.38 * clamp(at.y * 28, 0, 1));
  coated(shapes.sphere(1, 16, 11).scale(0.043 * size, 0.032 * size, 0.052 * size).translate(x, 0.031 * size, z), white, on);
  for (const toe of [-1.5, -0.5, 0.5, 1.5]) {
    const [out, ahead] = [x + toe * 0.0205 * size, z + (0.046 - Math.abs(toe) * 0.008) * size];
    coated(shapes.sphere(1, 11, 8).scale(0.0128 * size, 0.0205 * size, 0.025 * size).translate(out, 0.0195 * size, ahead), white, on);
    sculpt.add(shapes.cone(0.0045 * size, 0.017 * size, 6).rotateX(Math.PI / 2 + 0.35), claw, on, [out, 0.012 * size, ahead + 0.028 * size]);
  }
}

const SKULL: readonly Section[] = [
  [-0.088, 0.0, 0.03, 0.015, 0], [-0.075, -0.035, 0.066, 0.05, 0], [-0.03, -0.062, 0.092, 0.077, 0], [0.025, -0.068, 0.094, 0.08, 0.1],
  [0.07, -0.066, 0.083, 0.066, 0.3], [0.1, -0.066, 0.052, 0.05, 0.6], [0.14, -0.07, 0.032, 0.045, 0.9], [0.19, -0.074, 0.023, 0.043, 1],
  [0.23, -0.07, 0.017, 0.037, 0.9], [0.252, -0.05, 0.01, 0.024, 0.3], [0.26, -0.025, -0.008, 0.006, 0],
];

/** His head: a broad skull, a stop, a long square muzzle with its lips hanging, a blaze up his brow, and hanging ears. */
export function* headOf(coated: Coated, sculpt: Sculpt, look: { dark: LitMaterial; wet: LitMaterial; glint: LitMaterial }, head: Node, eyes: Node,
  ears: readonly Node[]): Generator<void> {
  coated(skinned(SKULL, 40, 32), (at) => {
    const muzzle = clamp((at.z - 0.075) * 13, 0, 1), blaze = clamp((0.017 - Math.abs(at.x)) * 90, 0, 1) * clamp((at.y - 0.02) * 40, 0, 1);
    const socket = hump(Math.hypot(at.x, 0) - 0.052, 0, 0.016) * hump(at.y, 0.036, 0.02) * hump(at.z, 0.082, 0.025);
    const freckled = valueNoise3(at.x * 150, at.y * 150, at.z * 150, 9) > 0.7 ? 0.55 * clamp((at.z - 0.13) * 20, 0, 1) : 0;
    return COAT.back.clone().lerp(COAT.white, Math.max(muzzle, blaze)).lerp(COAT.saddle, 0.85 * socket + 0.4 * freckled);
  }, head);
  yield;
  // (his nose, and the dark of his lips drawn back along them)
  sculpt.add(shapes.sphere(1, 16, 11).scale(0.0225, 0.017, 0.017), look.dark, head, [0, 0.0, 0.254]);
  for (const side of [-1, 1]) {
    yield;
    sculpt.add(shapes.sphere(0.0045, 7, 5), look.wet, head, [side * 0.01, -0.003, 0.2695]);
    sculpt.add(tube([V(side * 0.006, -0.036, 0.258), V(side * 0.03, -0.05, 0.236), V(side * 0.0445, -0.052, 0.17), V(side * 0.051, -0.036, 0.1)],
      [0.0028, 0.0036, 0.0036, 0.002], 14, 6), look.dark, head);
    // (an eye, sunk under its brow, a glint on it, the red of an old hound's lower lid)
    sculpt.add(shapes.sphere(0.0155, 14, 10), look.wet, eyes, [side * 0.0475, 0, 0.0825]);
    sculpt.add(shapes.sphere(0.0034, 7, 5), look.glint, eyes, [side * 0.049, 0.0065, 0.0965]);
    coated(shapes.sphere(1, 14, 9).scale(0.022, 0.0095, 0.018).rotateZ(side * -0.3).translate(side * 0.0475, 0.0555, 0.077), () => COAT.back, head);
    coated(shapes.sphere(1, 12, 8).scale(0.0175, 0.006, 0.013).rotateZ(side * 0.2).translate(side * 0.049, 0.0175, 0.083), () => COAT.saddle, head);
    // --- a long soft ear: narrow where it's hung, broad and round at its end, folded down its front ---
    const ear = shapes.sphere(1, 20, 16).scale(0.0105, 0.088, 0.05);
    const { position } = ear.attributes;
    for (let k = 0; k < position.count; k++) {
      const [x, y, z] = [position.getX(k), position.getY(k), position.getZ(k)];
      const down = clamp((0.088 - y) / 0.176, 0, 1);
      position.setXYZ(k, side * (0.012 + 0.03 * Math.sin(Math.PI * down * 0.8) + 0.018 * (z / 0.05) ** 2 * down) + x, y - 0.074,
        z * (0.62 + 0.55 * down) + 0.012 * down);
    }
    ear.computeVertexNormals();
    coated(ear, (at) => COAT.ear.clone().multiplyScalar(0.8 + 0.4 * clamp(-at.y * 6, 0, 1)), ears[side < 0 ? 0 : 1]);
  }
}

/** His blanket, a bowl of water and the bone he's done with. */
export function bedOf(place: Node, mats: CastleMats): void {
  const under = new Node();
  under.position.set(0.02, 0.002, 0.06);
  place.add(under);
  rug(under, mats, 0, 0, 0.98, 1.56, 'madder');
  vessel(place, [[0.075, 0], [0.105, 0.012], [0.122, 0.06], [0.13, 0.066], [0.122, 0.07], [0.106, 0.056], [0.094, 0.034], [0, 0.034]], 0.69, 0.002, 0.42,
    mats.clay, 26);
  put(place, shapes.circle(0.107, 22).rotateX(-Math.PI / 2), mats.pool, 0.69, 0.054, 0.42).castShadow = false;
  // (a shin bone, its two knuckles at either end)
  const bone = new Node();
  bone.position.set(-0.36, 0.034, 0.86);
  bone.rotation.y = 0.7;
  place.add(bone);
  put(bone, taperTube([V(-0.085, 0, 0), V(0, 0.004, 0), V(0.085, 0, 0)], (share) => 0.011 + 0.008 * (share * 2 - 1) ** 4, 12, 10), mats.page, 0, 0, 0);
  for (const end of [-1, 1]) for (const side of [-1, 1]) put(bone, shapes.sphere(0.0175, 11, 8), mats.page, end * 0.094, 0, side * 0.013);
}
