// The castle's folk (data/castle.ts), each a body on the heroes' rig in clothes of their own (dress.ts), with the
// heroes' heads and hands: walked on the heroes' gait as every folk figure is (entities/models/folkGait.ts), their arms
// to what they're at (acts.ts). The guards and the recruits wear closed helms, so no face is made for them: a head's
// paint and hair cost as much as all their clothes.
import { Node, Quat, Vec2, Vec3, type Geometry } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import type { CastleSpeaker, Livery } from '../../data/castle';
import { createKit } from '../../core/materials';
import { readyFace } from '../../core/textures';
import { heroDetail } from '../../entities/models/detail';
import { FolkGait } from '../../entities/models/folkGait';
import { bare, buildHand, poseHand, preloadHands, type Hand } from '../../entities/models/hands';
import { buildNeck, handSkin, headSteps, readyHead, type Head, type HeadSpec } from '../../entities/models/head';
import { oval, rowsSurface } from '../../entities/models/merchant';
import { buildHumanoid, idle, reachArm, resetPose, updateJoints, type Joints } from '../../entities/models/rig';
import { stripRig } from '../../entities/models/shapes';
import { clamp, damp, lerp, TAU } from '../../util';
import { Dress, type Weights } from './dress';
import { lighten, readyLighter } from './lighter';
import { LIVERY } from './mats';

/** What one of them wears and how they're built. Lengths in m; colours as sRGB hex. */
interface Look {
  head?: HeadSpec;
  /** their height as a share of the rig's */
  tall: number;
  woman?: boolean;
  /** how broad their trunk is (1: the rig's) */
  broad: number;
  tunic: number;
  /** what's worn over the tunic's front, if anything: an apron, a surcoat */
  over?: { colour: number; wide: number; hem: number; bib: boolean };
  /** how low the tunic's skirt hangs (m over the floor) and how wide its hem is */
  hem: number;
  flare: number;
  sleeve: number;
  /** the forearms bare, their sleeves rolled */
  rolled?: boolean;
  hose: number;
  boots: number;
  belt: number;
  /** a short cloak over the shoulders */
  cloak?: number;
  hat?: { kind: 'cap' | 'kerchief' | 'hood' | 'kettle' | 'straw'; colour: number };
  /** a bun at the back of the head */
  bun?: boolean;
  /** a closed helm and mail in place of a head */
  helm?: { plate: number; plume?: number };
}

const LINEN = 0xb9ab8c, OAK_BROWN = 0x5c4128, DARK = 0x2c2620, MAIL = 0x7d838c, PLATE = 0xaab0b8;

const LOOKS: Record<CastleSpeaker | Livery, Look> = {
  // sorted
  carrier: { head: { who: 'warrior-northman', hair: 'swept' }, tall: 1, broad: 1.08, tunic: 0x7a6a48, hem: 0.62,
    flare: 0.06, sleeve: 0x7a6a48, rolled: true, hose: 0x4a3f33, boots: OAK_BROWN, belt: DARK },
  castellan: { head: { who: 'castellan', hair: 'swept' }, tall: 0.97, woman: true, broad: 0.92, tunic: 0x24344c,
    hem: 0.06, flare: 0.17, sleeve: 0x24344c, hose: DARK, boots: DARK, belt: 0xa8873a, cloak: 0x5a2430, bun: true },
  chronicler: { head: { who: 'ranger-tracker', hair: 'swept', crop: true }, tall: 0.95, broad: 0.96, tunic: 0x352c40, hem: 0.08, flare: 0.13, sleeve: 0x352c40,
    hose: DARK, boots: DARK, belt: 0x4a2f1b },
  cook: { head: { who: 'ranger-elder' }, tall: 0.95, broad: 1.24, tunic: 0x8c4a34, hem: 0.6, flare: 0.07,
    sleeve: 0x8c4a34, rolled: true, hose: 0x4b4036, boots: OAK_BROWN, belt: DARK,
    over: { colour: 0xd8cfb8, wide: 0.85, hem: 0.52, bib: true }, hat: { kind: 'cap', colour: 0xd8cfb8 } },
  falconer: { head: { who: 'falconer', hair: 'loose' }, tall: 0.94, woman: true, broad: 0.9, tunic: 0x4c5d3a, hem: 0.64,
    flare: 0.07, sleeve: LINEN, hose: 0x54442f, boots: 0x6a4527, belt: 0x4a2f1b, cloak: 0x38452e },
  gardener: { head: { who: 'gardener', hair: 'short' }, tall: 0.96, broad: 1.02, tunic: 0x5b6b45, hem: 0.6, flare: 0.06,
    sleeve: LINEN, rolled: true, hose: 0x5a4a38, boots: OAK_BROWN, belt: 0x4a2f1b,
    over: { colour: 0x7a5f3e, wide: 0.85, hem: 0.5, bib: true }, hat: { kind: 'straw', colour: 0xc9a75e } },
  gateSergeant: { head: { who: 'warrior-veteran', hair: 'short' }, tall: 1.03, broad: 1.12, tunic: LIVERY, hem: 0.58,
    flare: 0.06, sleeve: MAIL, hose: 0x3b3a3c, boots: DARK, belt: 0x4a2f1b, hat: { kind: 'kettle', colour: PLATE } },
  guard: { tall: 1.03, broad: 1.08, tunic: LIVERY, hem: 0.56, flare: 0.06, sleeve: MAIL, hose: 0x3b3a3c, boots: DARK,
    belt: 0x4a2f1b, helm: { plate: PLATE, plume: 0x2f5f9e } },
  housekeeper: { head: { who: 'housekeeper', hair: 'swept' }, tall: 0.93, woman: true, broad: 1.16, tunic: 0x5f6f82, hem: 0.08,
    flare: 0.17, sleeve: 0x5f6f82, hose: DARK, boots: DARK, belt: 0x4a2f1b,
    over: { colour: 0xe0d8c6, wide: 0.85, hem: 0.3, bib: true }, hat: { kind: 'cap', colour: 0xe0d8c6 } },
  page: { head: { who: 'mage-wanderer', hair: 'short' }, tall: 0.92, broad: 0.88, tunic: LIVERY, hem: 0.68, flare: 0.05,
    sleeve: LINEN, hose: 0x6d6557, boots: OAK_BROWN, belt: 0x4a2f1b },
  quartermaster: { head: { who: 'warrior-elder', hair: 'swept' }, tall: 0.99, broad: 1.16, tunic: 0x5a5240, hem: 0.56, flare: 0.06,
    sleeve: 0x5a5240, rolled: true, hose: 0x3b362f, boots: DARK, belt: DARK,
    over: { colour: 0x4e3320, wide: 0.9, hem: 0.5, bib: false } },
  recruit: { tall: 0.98, broad: 1, tunic: 0x9a8a66, hem: 0.66, flare: 0.05, sleeve: 0x9a8a66, hose: 0x5a4a38,
    boots: OAK_BROWN, belt: DARK, helm: { plate: 0x7c6a58 } },
  smith: { head: { who: 'smith', hair: 'swept' }, tall: 0.98, woman: true, broad: 1.1, tunic: 0x6d3f2c, hem: 0.34,
    flare: 0.1, sleeve: LINEN, rolled: true, hose: 0x3d342b, boots: DARK, belt: DARK,
    over: { colour: 0x4e3320, wide: 0.9, hem: 0.44, bib: true }, hat: { kind: 'kerchief', colour: 0xa8432e } },
  stablehand: { head: { who: 'stablehand', hair: 'short' }, tall: 0.96, broad: 0.92, tunic: 0xa07c3c, hem: 0.68,
    flare: 0.05, sleeve: LINEN, hose: 0x5e4a33, boots: OAK_BROWN, belt: DARK, hat: { kind: 'hood', colour: 0x5d6b41 } },
};

/** What a body does this frame, in its own frame (x to its left, z ahead). */
export interface Doing {
  /** the speed it's walked at (m/s), and the velocity it's taken to in its parent's frame */
  speed: number;
  goal: { x: number; z: number } | null;
  /** Drop into a bent-knee stance on the practice ground. */
  sink?: number;
  lean: number;
  turn: number;
  roll?: number;
  nod?: number;
  glance?: number;
  /** where each wrist is wanted, if anywhere, and how much of the reach is its own pose's (0 to 1) */
  left: Vec3 | null;
  right: Vec3 | null;
  /** where it looks (the ward's frame), if anywhere */
  look: Vec3 | null;
}

/** One of them, standing in the ward. */
export interface Body {
  readonly root: Node;
  readonly j: Joints;
  readonly head: Head | null;
  readonly hands: { L: Hand; R: Hand };
  readonly gait: FolkGait;
  /** posed for a step; `walks` false stands them where there's no floor of the ward's (the wall-walk) */
  pose(dt: number, t: number, doing: Doing, walks?: boolean): void;
}

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
const smooth = (from: number, to: number, x: number): number => {
  const k = clamp((x - from) / (to - from), 0, 1);
  return k * k * (3 - 2 * k);
};

/** A closed surface through rows of [height, half width, half depth, how far forward its front stands]. */
function trunk(rows: readonly (readonly [number, number, number, number])[], folds = 0, from = 0, to = TAU): Geometry {
  const around = 36;
  return rowsSurface(rows.map(([y, w, d, front], row) => Array.from({ length: around + 1 }, (_, k) => {
    const angle = lerp(from, to, k / around);
    const [x, z] = oval(angle, w, d, 2.3);
    const fold = 1 + folds * Math.max(0, 1 - row / (rows.length * 0.6)) * Math.sin(angle * 9);
    return V(x * fold, y, z * fold + front * Math.max(0, Math.cos(angle)) ** 2);
  })));
}

/** The trunk's clothes: the skirt from its hem to the belt, following the legs as they swing, and the tunic up to the
 *  neck, bending with the back. */
function dressTrunk(dress: Dress, j: Joints, look: Look, id: CastleSpeaker | Livery): void {
  const { broad: b, hem, flare, woman } = look;
  const hips = 0.95, waist = 1.07;
  const bust = woman ? 0.034 : 0.006, narrow = woman ? 0.88 : 1;
  /** the back's bones by height, and under the hips each thigh by the side it's on, more the lower */
  const follow: Weights = (at, by) => {
    const chest = smooth(1.1, 1.3, at.y), spine = smooth(0.94, 1.08, at.y) * (1 - chest);
    const low = smooth(0.92, Math.max(hem, 0.55), at.y) * (hem < 0.3 ? 0.78 : 0.97);
    const left = smooth(-0.09, 0.09, at.x);
    by(j.chest, chest);
    by(j.spine, spine);
    if (chest === 0) {
      by(j.thighL, low * left);
      by(j.thighR, low * (1 - left));
    }
    by(j.hips, 1 - chest - spine - (chest === 0 ? low : 0));
  };
  const hang = (y: number): number => (hips - y) / (hips - hem);
  const skirt: [number, number, number, number][] = [0, 0.2, 0.42, 0.64, 0.84, 1].map((k) => {
    const y = lerp(hem, hips, k);
    const out = flare * hang(y) ** 0.8;
    return [y, 0.196 * b + out, 0.148 * b + out * 1.12, 0];
  });
  const body: [number, number, number, number][] = [
    ...skirt, [1.0, 0.188 * b * narrow, 0.142 * b, 0], [waist, 0.176 * b * narrow, 0.134 * b, 0],
    [1.14, 0.18 * b * narrow, 0.136 * b, bust * 0.2], [1.24, 0.194 * b, 0.142 * b, bust], [1.31, 0.206 * b, 0.143 * b, bust],
    [1.38, 0.214 * b, 0.13 * b, bust * 0.35], [1.43, 0.198 * b, 0.112 * b, 0], [1.462, 0.15 * b, 0.096, 0],
    [1.485, 0.094, 0.083, 0], [1.505, 0.077, 0.076, 0],
  ];
  const at = j.root;
  dress.add(trunk(body, hem < 0.3 ? 0.05 : 0.035), look.tunic, at, 'cloth', follow);
  // (the belt, its buckle, a pouch at the hip)
  const girth = 0.176 * b * narrow + 0.008, deep = 0.134 * b + 0.008;
  dress.add(trunk([[waist - 0.028, girth + 0.004, deep + 0.004, 0], [waist - 0.026, girth + 0.01, deep + 0.01, 0],
    [waist + 0.024, girth + 0.01, deep + 0.01, 0], [waist + 0.028, girth + 0.002, deep + 0.002, 0]]), look.belt, at, 'cloth', follow);
  dress.add(shapes.torus(0.024, 0.006, 6, 14).translate(0, waist, deep + 0.014), 0xb08d45, at, 'metal', follow);
  dress.add(shapes.roundedBox(0.09, 0.1, 0.05, 2, 0.02).translate(-girth * 0.86, waist - 0.075, deep * 0.62), look.belt, at,
    'cloth', follow);
  const thread = look.helm || look.tunic === LIVERY || look.cloak ? 0xd4aa58 : 0xb4926c;
  // Bind the collar and waist to the same bones as the cloth under them.
  const trim = (y: number, w: number, d: number, depth: number, colour: number) => {
    dress.add(trunk([[y, w, d, 0], [y + depth, w, d, 0]]), colour, at, 'cloth', follow);
  };
  trim(1.479, 0.114, 0.094, 0.014, thread);
  for (const side of [-1, 1]) {
    for (const a of [0.28, 0.61, 1.03]) {
      dress.add(shapes.sphere(0.007, 6, 4).translate(side * (girth + 0.018) * Math.sin(a),
        waist, (deep + 0.014) * Math.cos(a)), 0xbc9655, at, 'metal', follow);
    }
  }
  if (look.helm || look.tunic === LIVERY || look.cloak) {
    // Highwarden's watch-fire, a gold flame over a bowl.
    const y = look.helm ? 1.258 : 1.315;
    const z = id === 'recruit' ? 0.171 : 0.144 * b + bust + 0.008;
    for (const side of [-1, 1]) {
      const flame = shapes.sphere(1, 9, 6).scale(0.013, 0.036, 0.006).rotateZ(side * 0.41);
      dress.add(flame.translate(side * 0.017, y, z), thread, at, 'cloth', follow);
    }
    dress.add(shapes.sphere(1, 9, 6).scale(0.012, 0.047, 0.008).translate(0, y + 0.016, z), 0xf6d783, at, 'cloth', follow);
    dress.add(shapes.sphere(1, 10, 6).scale(0.049, 0.012, 0.009).translate(0, y - 0.041, z), thread, at, 'cloth', follow);
  } else if (!look.over?.bib) {
    for (let k = 0; k < 5; k++) {
      dress.add(shapes.sphere(0.008, 6, 4).translate(0, 1.21 + k * 0.039, (k === 4 ? 0.132 : 0.144) * b),
        thread, at, 'metal', follow);
    }
  }
  // (the hem's band and the collar's)
  const [hy, hw, hd] = skirt[0];
  dress.add(trunk([[hy - 0.004, hw + 0.003, hd + 0.003, 0], [hy + 0.03, hw + 0.004, hd + 0.004, 0]], 0.05), look.belt, at,
    'cloth', follow);
  dress.add(shapes.torus(0.079, 0.011, 8, 26).rotateX(Math.PI / 2).translate(0, 1.503, 0), look.belt, at, 'cloth', follow);
  dress.add(trunk([[hy + 0.038, hw + 0.003, hd + 0.003, 0], [hy + 0.048, hw, hd, 0]], 0.044), thread, at, 'cloth', follow);
  // Tailored panels follow the tunic's actual cross sections. Stitch the collar down to the
  // belt, edge the overskirt and set a fold of cloth into the side of the walking slit.
  const binding = (points: Vec3[], colour: number, width = 0.005) => {
    dress.add(shapes.tube(new shapes.CatmullRom3(points), points.length * 2, width, 5), colour, at, 'cloth', follow);
  };
  const piping = look.helm || look.cloak || look.tunic === LIVERY ? 0xb89450 : look.belt;
  if (id === 'recruit') {
    // Studded leather over the two colours of practice tunic.
    for (const [h, w, d] of [[1.13, 0.193, 0.147], [1.19, 0.20, 0.156], [1.25, 0.212, 0.164]]) {
      trim(h, w, d, 0.047, 0x55382b);
      trim(h + 0.041, w + 0.002, d + 0.002, 0.006, 0x9b6a40);
      for (const a of [-1.44, -0.71, 0.71, 1.44, 2.4, -2.4]) {
        const [x, z] = oval(a, w + 0.004, d + 0.004, 2.3);
        dress.add(shapes.sphere(0.007, 6, 4).translate(x, h + 0.022, z), thread, at, 'metal', follow);
      }
    }
  }
  const gown = hem < 0.35;
  const armed = look.helm || look.sleeve === MAIL;
  const lined = id === 'castellan' || id === 'chronicler' || id === 'page';
  // The shoulder mantle flares over the seam. Raised cords and fitted plates use the
  // same blended chest weights as the doublet, including at the bottom of a stroke.
  const facing = armed ? 0x334459 : id === 'cook' ? look.hat!.colour : id === 'gardener' ? 0x345142
    : id === 'smith' ? 0x883a25 : id === 'stablehand' ? 0x45573b : id === 'chronicler' ? 0x663841
    : id === 'castellan' ? 0x762a3c : id === 'page' ? 0x894132 : id === 'housekeeper' ? 0x33485b
    : id === 'falconer' ? 0x35402d : id === 'quartermaster' ? 0x743920 : 0x474d3b;
  const field = armed ? 'metal' : 'cloth';
  const edging = armed || lined ? 0xe5b65c : look.over ? 0xb68a52 : 0xd2b990;
  const mantle = [
    [1.387, 0.22 * b, 0.143 * b, bust * 0.45], [1.43, 0.226 * b, 0.13 * b, 0.007],
    [1.467, 0.173 * b, 0.113, 0.004], [1.495, 0.115, 0.099, 0.004],
    [1.525, 0.088, 0.083, 0], [1.529, 0.06, 0.055, 0],
  ] as const;
  dress.add(trunk(mantle), facing, at, field, follow);
  for (const [y, w, d] of [[1.39, 0.224 * b, 0.149 * b + bust * 0.45], [1.496, 0.116, 0.105], [1.518, 0.097, 0.093]]) {
    dress.add(trunk([[y, w, d, 0], [y + 0.009, w - 0.004, d - 0.003, 0]]), edging, at, field, follow);
  }
  for (const sign of [-1, 1]) {
    for (const a of [0.22, 0.42, 0.62, 0.82, 1.02, 1.22]) {
      const [x, z] = oval(a, 0.227 * b, 0.142 * b + bust * 0.4, 2.3);
      dress.add(shapes.box(0.016, 0.016, 0.007).rotateZ(Math.PI / 4).rotateY(a * sign)
        .translate(sign * x, 1.411, z + 0.002), edging, at, field, follow);
    }
    if (armed) {
      // A pair of chased breastplates parted at the watch-fire. Roll their open edges.
      const plate = [[1.105, 0.20, 0.15], [1.19, 0.216, 0.164], [1.285, 0.225, 0.177],
        [1.352, 0.229, 0.17], [1.391, 0.216, 0.15]];
      const rows = plate.map(([y, w, d]) => [y, w * b, d * b, 0] as const);
      dress.add(trunk(rows, 0, sign < 0 ? -2.97 : 0.35, sign < 0 ? -0.35 : 2.97), 0x657484, at, 'metal', follow);
      for (const angle of [0.36, 0.49, 0.86, 1.13]) {
        binding(rows.map(([h, w, d]) => {
          const [x, z] = oval(angle + (angle > 0.5 ? (h - 1.24) * 1.24 : 0), w + 0.003, d + 0.003, 2.3);
          return V(sign * x, h, z);
        }), angle < 0.4 ? edging : 0xb8c2cc, angle < 0.4 ? 0.008 : 0.004);
      }
    } else {
      // Laced lapels sit over the front opening of the jerkin.
      const lapel = body.filter(([y]) => y > 1.08 && y < 1.4)
        .map(([y, w, d, rise]) => [y, w + 0.011, d + 0.011, rise] as const);
      const inset = look.over?.bib ? 0.69 : 0.46;
      dress.add(trunk(lapel, 0, sign < 0 ? -1.44 : inset, sign < 0 ? -inset : 1.44), facing, at, 'cloth', follow);
      for (const a of [inset, inset + 0.07]) binding(lapel.map(([h, w, d, rise]) => {
        const [x, z] = oval(a, w + 0.003, d + 0.003, 2.3);
        return V(sign * x, h, z + rise * Math.cos(a) ** 2);
      }), edging, 0.0035);
    }
  }
  if (!armed) {
    for (let k = 0; k < 3; k++) {
      const y = 1.445 + k * 0.024, z = 0.136 - k * 0.011;
      binding([V(-0.05, y, z - 0.014), V(0, y - 0.012, z + 0.008), V(0.05, y, z - 0.014)], edging);
      dress.add(shapes.sphere(0.009, 7, 5).translate(0, y - 0.012, z + 0.009), thread, at, 'metal', follow);
    }
  }
  const panel = body.filter(([y]) => y <= hips);
  if (!look.over && id !== 'carrier') {
    const outer = panel.map(([y, w, d]) => [y, w + 0.009, d + 0.012, 0] as const);
    const wide = armed ? 0.57 : gown ? 0.87 : 0.47;
    dress.add(trunk(outer, 0.018, -wide, wide), lined ? 0x344f71 : look.tunic, at, 'cloth', follow);
    for (const side of [-1, 1]) {
      binding(outer.map(([y, w, d]) => {
        const [x, z] = oval(wide * side, w, d, 2.3);
        return V(x, y, z + 0.004);
      }), thread);
    }
    for (let i = -2; i <= 2; i++) {
      const [x, z] = oval(i * wide / 3, hw + 0.011, hd + 0.018, 2.3);
      dress.add(shapes.box(0.022, 0.022, 0.005).rotateZ(Math.PI / 4).translate(x, hy + 0.077, z),
        thread, at, 'cloth', follow);
    }
  }
  for (const sign of [-1, 1]) {
    const seam = body.filter(([y]) => y >= 1.14 && y < 1.49).map(([y, w, d, rise]) => {
      const a = (1.49 - y) * 1.7 + 0.14;
      const [x, z] = oval(a, w, d, 2.3);
      return V(x * sign, y, z + rise * Math.cos(a) ** 2 + 0.005);
    });
    binding(seam, piping, lined ? 0.009 : 0.004);
    if (lined) binding(seam.map(p => V(p.x * 0.85, p.y, p.z + 0.003)), 0xd5bb82, 0.003);
  }
  // Satchel with a shaped flap and a button. The roll and the keeper's keys sit on opposite hips.
  const bagX = -girth * 0.89, bagZ = deep * 0.68;
  dress.add(shapes.roundedBox(0.112, 0.086, 0.052, 1, 0.015).translate(bagX, 0.991, bagZ), look.belt, at, 'cloth', follow);
  dress.add(shapes.sphere(1, 10, 6).scale(0.056, 0.031, 0.014).translate(bagX, 1.011, bagZ + 0.025),
    0x82502e, at, 'cloth', follow);
  dress.add(shapes.sphere(0.009, 7, 4).translate(bagX, 1.004, bagZ + 0.038), thread, at, 'metal', follow);
  if (id === 'chronicler' || id === 'gardener' || id === 'falconer' || id === 'carrier' || id === 'stablehand') {
    const sling = body.filter(([y]) => y >= 1 && y < 1.47).map(([y, w, d, rise]) => {
      const a = (y - 1.254) * 4.4;
      const [x, z] = oval(a, w + 0.01, d + 0.011, 2.3);
      return V(x, y, z + rise * Math.cos(a) ** 2);
    });
    binding(sling, look.belt, 0.017);
    binding(sling.map(p => V(p.x, p.y, p.z + 0.016)), 0xb68a54, 0.0024);
    const clasp = sling[4];
    dress.add(shapes.torus(0.022, 0.005, 5, 12).translate(clasp.x, clasp.y, clasp.z + 0.017), thread, at, 'metal', follow);
  }
  // The second hip carries the tools of the trade. Keep them on the belt through turns and bows.
  const px = girth * 0.86, pz = deep * 0.69;
  const fitting = (piece: Geometry, colour: number, metal = false) =>
    dress.add(piece.translate(px, 1.034, pz), colour, at, metal ? 'metal' : 'cloth', follow);
  fitting(shapes.box(0.04, 0.075, 0.038), look.belt);
  fitting(shapes.torus(0.021, 0.005, 5, 12).translate(0, -0.023, 0.024), 0xce9c53, true);
  if (id === 'housekeeper' || id === 'gateSergeant' || id === 'castellan') {
    // Ring of warded keys.
    for (let i = -1; i <= 1; i++) {
      const a = i * 0.33, l = 0.107 + 0.014 * i, c = i ? 0xb68849 : 0xe8c36e;
      fitting(shapes.torus(0.015, 0.004, 5, 10).translate(i * 0.016, -0.051, 0.038), c, true);
      for (const [w, h, x, y] of [[0.008, l, 0, -l / 2], [0.018, 0.021, 0.01, 0.013 - l]]) {
        fitting(shapes.box(w, h, 0.009).translate(x, y, 0).rotateZ(a).translate(i * 0.016, -0.063, 0.041), c, true);
      }
    }
  } else if (id === 'chronicler' || id === 'page' || id === 'gardener') {
    // Waxed leather slip with feather pens or freshly cut sprigs.
    fitting(shapes.cylinder(0.048, 0.039, 0.146, 10).translate(0, -0.084, 0.03), 0x6e4029);
    for (const y of [-0.024, -0.143]) fitting(shapes.cylinder(0.049, 0.049, 0.011, 10).translate(0, y, 0.03), 0xbe9659, true);
    for (let i = -1; i <= 1; i++) {
      const a = -i * 0.25;
      fitting(shapes.cylinder(0.003, 0.004, 0.13, 5).translate(0, 0.046, 0).rotateZ(a).translate(i * 0.016, 0, 0.034), LINEN);
      fitting(shapes.sphere(1, 6, 5).scale(0.015, 0.062, 0.005).translate(0, 0.103, 0).rotateZ(a)
        .translate(i * 0.016, 0, 0.035), id === 'gardener' ? 0x849046 : i ? 0xbd915d : 0xebe0bf);
    }
  } else if (id === 'smith' || id === 'quartermaster' || id === 'cook') {
    // A welted sheath and a carved handle.
    fitting(shapes.roundedBox(0.066, 0.202, 0.044, 1, 0.015).translate(0, -0.105, 0.026), DARK);
    fitting(shapes.box(0.082, 0.013, 0.044).translate(0, 0, 0.027), 0xba935b, true);
    fitting(shapes.cylinder(0.016, 0.018, 0.109, 8).translate(0, 0.06, 0.026), 0x834d2f);
    for (const y of [-0.184, 0.024, 0.094, 0.117]) fitting(shapes.cylinder(y < 0 ? 0.034 : 0.021,
      y < 0 ? 0.031 : 0.022, 0.009, 8).translate(0, y, 0.026), 0xd4b973, true);
  } else if (look.helm) {
    // Short segmented hip plates ride over the cloth and leave room for the knee.
    for (const side of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const low = 0.872 + 0.055 * k, w = 0.231 * b - k * 0.007;
        const a = side * Math.PI / 2;
        dress.add(trunk([[low, w, 0.175, 0], [low + 0.052, w - 0.006, 0.175, 0]], 0, a - 0.43, a + 0.43),
          k % 2 ? 0x596679 : 0x748191, at, 'metal', follow);
        for (const sign of [-1, 1]) dress.add(shapes.sphere(0.007, 6, 4).translate(side * w * 0.966, low + 0.025,
          sign * 0.054), thread, at, 'metal', follow);
      }
    }
  } else {
    for (let k = 0; k < 4; k++) {
      fitting(shapes.torus(0.058, 0.007, 5, 16).scale(0.74, 1.2, 1).translate(0, -0.087, 0.02 + 0.01 * k),
        id === 'falconer' ? 0x9e552a : 0xbf995c);
    }
  }
  if (look.over) {
    const { colour, wide, hem: low, bib } = look.over;
    const lifted = body.filter(([y]) => y < (bib ? 1.4 : waist)).map(([y, w, d, front]) =>
      [Math.max(y, low), w + 0.012, d + 0.014, front] as const).filter(([y], k, all) => !k || y > all[k - 1][0]);
    dress.add(trunk(lifted, 0.02, -wide, wide), colour, at, 'cloth', follow);
    for (const side of [-1, 1]) {
      binding(lifted.map(([y, w, d, rise]) => {
        const [x, z] = oval(side * wide, w, d, 2.3);
        return V(x, y, z + rise * Math.cos(wide) ** 2);
      }), look.belt, 0.007);
    }
    const [bottom, apronW, apronD] = lifted[0];
    for (const offset of [0.028, 0.049]) {
      const y = bottom + offset;
      dress.add(trunk([[y, apronW + 0.003, apronD + 0.005, 0], [y + 0.009, apronW + 0.002, apronD + 0.004, 0]],
        0.018, -wide, wide), id === 'housekeeper' ? LIVERY : thread, at, 'cloth', follow);
    }
    const pocket = lifted.filter(([y]) => y >= 0.72 && y < 1.02).map(([y, w, d]) => [y, w + 0.006, d + 0.007, 0] as const);
    if (pocket.length >= 2) {
      dress.add(trunk(pocket, 0, -0.45, 0.45), id === 'housekeeper' ? 0xc2b69f : 0x71472d, at, 'cloth', follow);
      const [y, w, d] = pocket[pocket.length - 1];
      dress.add(trunk([[y, w, d, 0], [y + 0.012, w, d, 0]], 0, -0.45, 0.45), look.belt, at, 'cloth', follow);
    }
    if (bib) {
      for (const side of [-1, 1]) {
        dress.add(shapes.sphere(0.012, 8, 5).translate(side * 0.1, 1.355, 0.14 * b + bust * 0.6 + 0.012),
          0xc09951, at, 'metal', follow);
      }
      for (const side of [-1, 1]) {
        const strap = shapes.tube(new shapes.CatmullRom3([V(side * 0.1, 1.36, 0.137 * b), V(side * 0.115, 1.45, 0.1),
          V(side * 0.09, 1.49, 0), V(side * 0.05, 1.42, -0.125 * b)]), 14, 0.01, 6);
        dress.add(strap, colour, at, 'cloth', follow);
      }
    }
  }
  // Rank braid follows the shoulders and the clasp, even when the wearer leans over the ledger.
  if (look.cloak || id === 'chronicler' || id === 'gateSergeant') {
    for (const low of [1.37, 1.391]) {
      const links: Vec3[] = [];
      for (let k = -8; k <= 8; k++) {
        const u = k / 8, x = 0.125 * u;
        const y = low + (1.453 - low) * u * u, z = 0.144 * b + bust + 0.003 - (0.052 + bust) * u * u;
        links.push(V(x, y, z));
        dress.add(shapes.sphere(0.0075, 6, 4).translate(x, y, z), k % 2 ? 0xd5ad57 : 0xf4dc94, at, 'metal', follow);
      }
      binding(links, thread, 0.003);
    }
    dress.add(shapes.torus(0.021, 0.005, 5, 12).translate(0, 1.345, 0.15 * b + bust), thread, at, 'metal', follow);
    dress.add(shapes.sphere(1, 10, 6).scale(0.016, 0.017, 0.01).translate(0, 1.345, 0.15 * b + bust),
      id === 'castellan' ? 0x9c2832 : 0x2c6679, at, 'metal', follow);
  }
  if (look.cloak !== undefined) {
    const rows = [[0.3, 0.33, 0.3], [0.6, 0.31, 0.27], [0.95, 0.285, 0.225], [1.2, 0.27, 0.185], [1.36, 0.268, 0.16],
      [1.44, 0.235, 0.135], [1.485, 0.15, 0.112], [1.51, 0.098, 0.096]] as const;
    dress.add(trunk(rows.map(([y, w, d]) => [y, w * b, d * b, 0] as const), 0.06, 1.75, TAU - 1.75), look.cloak, at,
      'cloth', follow);
    for (const side of [-1, 1]) {
      dress.add(shapes.sphere(0.021, 10, 8).scale(1, 1, 0.5).translate(side * 0.1, 1.455, 0.096), 0xb08d45, at, 'metal', follow);
    }
  }
}

/** The sleeves, the hose and the boots, each limb one piece bent at its middle joint. */
function dressLimbs(dress: Dress, j: Joints, look: Look, skin: number): void {
  const { P } = j;
  const bent = (upper: Node, lower: Node, knee: number, from: number): Weights => (at, by) => {
    const share = smooth(knee + 0.05, knee - 0.05, at.y - from);
    by(lower, share);
    by(upper, 1 - share);
  };
  const tube = (rows: readonly (readonly [number, number])[]): Geometry =>
    shapes.lathe(rows.map(([y, r]) => new Vec2(r, y)), 16);
  const slim = look.woman ? 0.9 : 1;
  for (const [shoulder, elbow, side] of [[j.shoulderL, j.elbowL, 1], [j.shoulderR, j.elbowR, -1]] as const) {
    const top = shoulder.getWorldPosition(V(0, 0, 0)).y;
    const weights = bent(shoulder, elbow, -P.upperL, top);
    const wrist = -P.upperL - P.foreL + 0.012;
    const cuff = look.rolled ? -P.upperL - 0.03 : wrist;
    const r = (y: number): number => slim * lerp(0.07, 0.045, clamp(y / wrist, 0, 1) ** 0.8);
    const sleeve = [0, 0.2, 0.42, 0.56, 0.72, 0.88, 1].map((k) => [lerp(cuff, -0.02, k), r(lerp(cuff, -0.02, k)) + 0.006] as const);
    dress.add(tube([[cuff, 0.03], ...sleeve, [0.03, 0.058 * slim], [0.055, 0.03], [0.06, 0]]), look.sleeve, shoulder,
      look.sleeve === MAIL ? 'metal' : 'cloth', weights);
    if (look.rolled) {
      dress.add(shapes.torus(r(cuff) + 0.004, 0.013, 8, 20).rotateX(Math.PI / 2).translate(0, cuff, 0), look.sleeve, shoulder,
        'cloth', weights);
      dress.add(tube([[wrist - 0.01, 0.027 * slim], [wrist * 0.86, 0.034 * slim], [wrist * 0.68, 0.045 * slim], [cuff + 0.03, 0.044 * slim]]),
        skin, shoulder, 'cloth', weights);
    }
    if (!look.rolled) {
      dress.add(tube([[wrist, 0.055], [wrist + 0.016, 0.057], [wrist + 0.073, 0.061], [wrist + 0.08, 0.056]]),
        look.belt, shoulder, 'cloth', weights);
      dress.add(tube([[wrist + 0.05, 0.061], [wrist + 0.06, 0.062]]), 0xb29561, shoulder, 'cloth', weights);
    }
    const binding = look.helm || look.tunic === LIVERY ? 0xd2ad64 : look.belt;
    for (const h of [-0.165, -0.138]) {
      dress.add(tube([[h, r(h) + 0.009], [h + 0.012, r(h) + 0.01]]), binding, shoulder);
    }
    if (look.rolled) {
      dress.add(tube([[wrist, 0.033], [wrist + 0.055, 0.04]]), look.belt, shoulder, 'cloth', weights);
      dress.add(tube([[wrist + 0.018, 0.038], [wrist + 0.027, 0.039]]), 0xc19450, shoulder, 'metal', weights);
    }
    // (a shoulder's cap where he's in plate)
    if (look.helm || look.sleeve === MAIL) {
      // Vambrace with rolled ends, fluted metacarpal cuff and a floating elbow cop.
      dress.add(tube([[wrist + 0.015, 0.058], [wrist + 0.078, 0.067], [-P.upperL - 0.061, 0.071],
        [-P.upperL - 0.042, 0.062]]), 0x596978, shoulder, 'metal', weights);
      for (const y of [wrist + 0.033, wrist + 0.092, -P.upperL - 0.087]) {
        const width = y < wrist + 0.07 ? 0.064 : 0.073;
        dress.add(tube([[y, width], [y + 0.012, width + 0.002]]), binding, shoulder, 'metal', weights);
      }
      dress.add(shapes.sphere(1, 12, 7).scale(0.039, 0.074, 0.067).translate(side * 0.052, 0, -0.007),
        PLATE, elbow, 'metal');
      for (let layer = 0; layer < 3; layer++) {
        const y = -0.105 + layer * 0.041, radius = 0.092 + layer * 0.007;
        dress.add(tube([[y, radius], [y + 0.038, radius - 0.005]]), layer === 1 ? MAIL : PLATE, shoulder, 'metal');
        dress.add(tube([[y - 0.003, radius], [y + 0.006, radius + 0.002]]), binding, shoulder, 'metal');
        for (const sign of [-1, 1]) {
          dress.add(shapes.sphere(0.007, 6, 4).translate(side * 0.057, y + 0.017, sign * (radius - 0.025)), binding, shoulder, 'metal');
        }
      }
      dress.add(shapes.sphere(0.102, 16, 10, 0, TAU, 0, Math.PI * 0.52).scale(1, 0.85, 1.05).rotateZ(side * -0.35)
        .translate(side * 0.008, 0.002, 0), look.helm?.plate ?? PLATE, shoulder, 'metal');
      dress.add(shapes.cylinder(0.037, 0.042, 0.016, 12).rotateZ(Math.PI / 2)
        .translate(side * 0.108, -0.018, 0.003), binding, shoulder, 'metal');
      dress.add(shapes.box(0.017, 0.04, 0.04).rotateX(Math.PI / 4).translate(side * 0.115, -0.018, 0.003), look.tunic, shoulder);
    } else {
      dress.add(tube([[-0.128, 0.074], [-0.09, 0.087], [-0.024, 0.093], [0.033, 0.078], [0.063, 0.023]]),
        look.tunic, shoulder);
      for (let k = 0; k < 6; k++) {
        const a = k * TAU / 6;
        dress.add(shapes.sphere(1, 7, 5).scale(0.011, 0.084, 0.014).translate(0, -0.038, 0.079).rotateY(a),
          look.sleeve === look.tunic ? 0xad8959 : look.sleeve, shoulder);
      }
      for (const y of [-0.121, -0.099]) dress.add(tube([[y, 0.09], [y + 0.01, 0.09]]), binding, shoulder);
    }
  }
  for (const [thigh, knee, ankle] of [[j.thighL, j.kneeL, j.ankleL], [j.thighR, j.kneeR, j.ankleR]] as const) {
    const top = thigh.getWorldPosition(V(0, 0, 0)).y;
    const weights = bent(thigh, knee, -P.thighL, top);
    dress.add(tube([[-0.86, 0.04], [-0.72, 0.056], [-0.58, 0.061], [-0.47, 0.058], [-0.3, 0.073], [-0.1, 0.086], [0.02, 0.07], [0.05, 0]]),
      look.hose, thigh, 'cloth', weights);
    dress.add(tube([[-P.shinL - 0.03, 0.047], [-P.shinL + 0.08, 0.052], [-0.24, 0.067], [-0.13, 0.071], [-0.105, 0.077], [-0.1, 0.06]]),
      look.boots, knee);
    dress.add(tube([[-0.17, 0.076], [-0.163, 0.079], [-0.109, 0.081], [-0.1, 0.077]]), look.belt, knee);
    dress.add(tube([[-P.shinL + 0.05, 0.056], [-P.shinL + 0.084, 0.058]]), look.belt, knee);
    for (const h of [-0.138, -P.shinL + 0.065]) {
      dress.add(shapes.box(0.03, 0.022, 0.01).translate(0, h, h > -0.2 ? 0.079 : 0.056), 0xa97e48, knee, 'metal');
    }
    if (look.helm || look.sleeve === MAIL) {
      dress.add(shapes.sphere(1, 12, 9).scale(0.078, 0.084, 0.051).translate(0, -0.021, 0.048), MAIL, knee, 'metal');
      dress.add(shapes.box(0.045, 0.045, 0.012).rotateZ(Math.PI / 4).translate(0, -0.02, 0.098), 0xd0ac62, knee, 'metal');
      dress.add(tube([[-0.31, 0.059], [-0.19, 0.074], [-0.10, 0.084], [-0.08, 0.075]]), 0x485666, knee, 'metal');
      dress.add(tube([[-0.108, 0.085], [-0.096, 0.085]]), 0xbc9655, knee, 'metal');
    }
    dress.add(foot(), look.boots, ankle);
    dress.add(shapes.roundedBox(0.092, 0.02, 0.255, 2, 0.009).translate(0, -0.024, 0.058), DARK, ankle);
  }
}

/** A boot's foot, its ankle at the origin. */
function foot(): Geometry {
  const rows = [[-0.075, 0.03, 0.045], [-0.05, 0.042, 0.075], [0, 0.046, 0.085], [0.05, 0.045, 0.062], [0.1, 0.047, 0.046],
    [0.145, 0.042, 0.036], [0.178, 0.024, 0.022]] as const;
  const across = 18;
  return rowsSurface(rows.map(([z, w, h]) => Array.from({ length: across + 1 }, (_, k) => {
    const angle = -(TAU * k) / across;
    return V(Math.cos(angle) * w, Math.max(-0.02, Math.sin(angle) * h * 0.62 + h * 0.4 - 0.008), z);
  })));
}

/** A shell over the head `lift` mm off its skin, from the crown down to `edge` (the height round it, rad up). */
function headShell(head: Head, lift: number, edge: (around: number) => number): Geometry {
  const rows = 14, across = 40;
  return rowsSurface(Array.from({ length: rows + 1 }, (_, row) => Array.from({ length: across + 1 }, (__, k) => {
    const around = (TAU * k) / across;
    const up = lerp(edge(around > Math.PI ? TAU - around : around), Math.PI / 2 - 0.01, (row / rows) ** 0.85);
    return head.surface(around > Math.PI ? around - TAU : around, up, lift);
  })));
}

/** What's worn on a head with a face. */
function dressHead(dress: Dress, j: Joints, head: Head, look: Look): void {
  const at = head.group;
  if (look.bun) {
    const back = head.surface(Math.PI, 0.35, 18);
    const [r, g, b] = [0x86, 0x84, 0x82];
    dress.add(shapes.sphere(0.052, 16, 12).scale(1.1, 0.95, 0.85).translate(back.x, back.y, back.z), (r << 16) | (g << 8) | b, at);
    const circlet = Array.from({ length: 28 }, (_, k) => head.surface((TAU * k) / 28 - Math.PI, 0.62 + 0.1 * Math.cos((TAU * k) / 28), 5));
    dress.add(shapes.tube(new shapes.CatmullRom3(circlet, true), 56, 0.0036, 6, true), 0xc9a24a, at, 'metal');
  }
  if (!look.hat) return;
  const { kind, colour } = look.hat;
  if (kind === 'cap' || kind === 'kerchief') {
    const trim = Array.from({ length: 32 }, (_, k) => {
      const a = TAU * k / 32 - Math.PI;
      const edge = kind === 'cap' ? lerp(0.52, 0.08, smooth(0.6, 2.4, Math.abs(a))) : lerp(0.72, -0.12, smooth(0.7, 2.3, Math.abs(a)));
      return head.surface(a, edge + 0.055, 15);
    });
    dress.add(shapes.tube(new shapes.CatmullRom3(trim, true), 36, 0.006, 5, true), kind === 'cap' ? LIVERY : 0xe1ab68, at);
  }
  if (kind === 'cap') {
    for (const lock of head.hair) lock.visible = false;
    dress.add(headShell(head, 11, (a) => lerp(0.52, 0.08, smooth(0.6, 2.4, a))), colour, at);
    const crown = head.surface(0, 1.5, 24);
    dress.add(shapes.sphere(0.1, 20, 12).scale(1.16, 0.62, 1.19).translate(crown.x, crown.y - 0.036, crown.z - 0.022), colour, at);
  } else if (kind === 'kerchief') {
    head.hair.slice(1).forEach((lock) => { lock.visible = false; });
    dress.add(headShell(head, 13, (a) => lerp(0.72, -0.12, smooth(0.7, 2.3, a))), colour, at);
    const knot = head.surface(Math.PI, -0.1, 18);
    dress.add(shapes.sphere(0.023, 10, 8).translate(knot.x, knot.y, knot.z), colour, at);
    for (const side of [-1, 1]) {
      dress.add(shapes.cone(0.026, 0.13, 8).scale(1, 1, 0.35).rotateZ(Math.PI + side * 0.35)
        .translate(knot.x + side * 0.03, knot.y - 0.06, knot.z - 0.006), colour, at);
    }
  } else if (kind === 'straw') {
    for (const lock of head.hair.slice(1)) lock.visible = false;
    const front = head.surface(0, 0.62, 12), back = head.surface(Math.PI, 0.5, 12);
    const y = (front.y + back.y) / 2 + 0.022, z = (front.z + back.z) / 2 - 0.006;
    const brim = [[0.232, -0.012], [0.237, -0.004], [0.18, 0.008], [0.128, 0.018], [0.118, 0.07], [0.104, 0.105], [0.06, 0.122], [0, 0.126]];
    dress.add(shapes.lathe(brim.map(([r, h]) => new Vec2(r, h)), 36).translate(0, y, z), colour, at);
    dress.add(shapes.lathe([[0.105, 0.004], [0.128, -0.004], [0.232, -0.014]].map(([r, h]) => new Vec2(r, h)), 36).translate(0, y, z), colour, at);
    dress.add(shapes.cylinder(0.1235, 0.1275, 0.03, 32, 1, true).translate(0, y + 0.034, z), 0x6b2f2a, at);
  } else if (kind === 'hood') {
    // (down, in a roll round the neck, on the back whatever the head does)
    dress.add(shapes.torus(0.108, 0.036, 10, 28).rotateX(Math.PI / 2 + 0.2).translate(0, 1.492, -0.018), colour, j.root,
      'cloth', (_at, by) => by(j.chest, 1));
  } else {
    for (const lock of head.hair) lock.visible = false;
    const brim = head.surface(0, 0.42, 14), nape = head.surface(Math.PI, 0.42, 14);
    const y = (brim.y + nape.y) / 2 + 0.008, z = (brim.z + nape.z) / 2;
    const profile = [[0.182, -0.03], [0.186, -0.024], [0.128, 0.004], [0.121, 0.02], [0.112, 0.068], [0.078, 0.112], [0.03, 0.134], [0, 0.138]];
    dress.add(shapes.lathe(profile.map(([r, h]) => new Vec2(r, h)), 32).translate(0, y, z), colour, at, 'metal');
    // (the mail coif under it, round the face)
    for (const [r, h] of [[0.182, -0.027], [0.124, 0.015], [0.119, 0.031]]) {
      dress.add(shapes.torus(r, 0.005, 5, 32).rotateX(Math.PI / 2).translate(0, y + h, z), 0xc2924f, at, 'metal');
    }
    for (let k = 0; k < 14; k++) {
      const a = k * TAU / 14;
      dress.add(shapes.sphere(0.006, 7, 4).translate(0.12 * Math.sin(a), y + 0.025, z + 0.12 * Math.cos(a)),
        0xf1c878, at, 'metal');
    }
    dress.add(headShell(head, 9, (a) => lerp(0.55, -0.75, smooth(0.95, 1.4, a))), MAIL, at, 'metal');
  }
}

/** A closed helm on the head's joint, its mail down over the shoulders, a plume if he has one. */
function dressHelm(dress: Dress, j: Joints, { plate, plume }: NonNullable<Look['helm']>): void {
  const helm = [[0.098, -0.012], [0.106, 0.03], [0.112, 0.09], [0.115, 0.14], [0.106, 0.19], [0.078, 0.235], [0.036, 0.268], [0, 0.284]];
  dress.add(shapes.lathe(helm.map(([r, y]) => new Vec2(r, y)), 28).scale(0.92, 1, 1.12), plate, j.head, 'metal');
  // A hinged visor with a recessed eye band, a rolled lip and two banks of vents.
  // Make every fitting from the same sections so it stays seated on the curve.
  const rim = 0xd3a354;
  const front = (a: number, y: number, depth: number, lift = 0): Vec3 =>
    V(Math.sin(a) * (0.116 + lift), y, Math.cos(a) * (depth + lift) + 0.017 * (1 - Math.abs(Math.sin(a))) ** 4);
  const plateRow = (rows: number[][], colour: number) => {
    const visor = rowsSurface(rows.map(([y, d]) => Array.from({ length: 25 }, (_, i) => front((i - 12) * 0.119, y, d))));
    dress.add(visor, colour, j.head, 'metal');
  };
  plateRow([[0.018, 0.116], [0.045, 0.14], [0.093, 0.151], [0.118, 0.145], [0.125, 0.15]], plate);
  plateRow([[0.122, 0.139], [0.151, 0.137]], 0x111923);
  plateRow([[0.148, 0.153], [0.156, 0.151], [0.186, 0.128], [0.198, 0.107]], plate);
  plateRow([[0.145, 0.153], [0.153, 0.155]], rim);
  plateRow([[0.119, 0.152], [0.126, 0.152]], 0x485668);
  plateRow([[0.036, 0.137], [0.044, 0.144]], rim);
  const ridgeLine = [V(0, 0.041, 0.16), V(0, 0.093, 0.171), V(0, 0.132, 0.166), V(0, 0.152, 0.17), V(0, 0.182, 0.15)];
  dress.add(shapes.tube(new shapes.CatmullRom3(ridgeLine), 10, 0.009, 6), rim, j.head, 'metal');
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const a = side * (0.17 + i * 0.167);
      const line = [front(a, 0.057, 0.143, 0.002), front(a, 0.093, 0.151, 0.002), front(a, 0.109, 0.148, 0.002)];
      dress.add(shapes.tube(new shapes.CatmullRom3(line), 5, 0.0048, 6), 0x0d1319, j.head);
    }
    const pivot = side * 0.117;
    dress.add(shapes.cylinder(0.033, 0.033, 0.013, 12).rotateZ(Math.PI / 2).translate(pivot, 0.136, 0.01), 0x404956, j.head, 'metal');
    dress.add(shapes.sphere(0.014, 8, 6).translate(side * 0.128, 0.136, 0.01), rim, j.head, 'metal');
  }
  const ridge = [V(0, 0.172, 0.133), V(0, 0.232, 0.095), V(0, 0.288, 0.012),
    V(0, 0.255, -0.071), V(0, 0.19, -0.12), V(0, 0.09, -0.129)];
  dress.add(shapes.tube(new shapes.CatmullRom3(ridge), 20, 0.008, 6), rim, j.head, 'metal');
  for (let k = 0; k < 12; k++) {
    const a = k * TAU / 12;
    dress.add(shapes.sphere(0.0065, 6, 4).translate(0.116 * Math.sin(a), 0.174, (Math.cos(a) > 0 ? 0.143 : 0.128) * Math.cos(a)), 0xe3bc71, j.head, 'metal');
  }
  for (const y of [0.017, 0.178]) {
    dress.add(shapes.torus(y > 0.1 ? 0.108 : 0.105, 0.007, 5, 24).rotateX(Math.PI / 2)
      .scale(0.94, 1, 1.14).translate(0, y, 0), rim, j.head, 'metal');
  }
  for (const side of [-1, 1]) {
    dress.add(shapes.cylinder(0.022, 0.022, 0.014, 10).rotateZ(Math.PI / 2).translate(side * 0.105, 0.136, 0.01),
      rim, j.head, 'metal');
  }
  const drape = [[0.166, -0.138], [0.152, -0.114], [0.123, -0.085], [0.101, -0.03], [0.101, 0.02]];
  for (let i = 0; i < 4; i++) {
    const y = 0.006 - 0.023 * i;
    dress.add(shapes.torus(0.104 + 0.004 * i, 0.006, 4, 24).rotateX(Math.PI / 2)
      .translate(0, y, 0), i === 3 ? rim : 0x526070, j.head, 'metal');
  }
  dress.add(shapes.lathe(drape.map(([r, y]) => new Vec2(r, y)), 28).scale(1.05, 1, 0.98), plume ? MAIL : 0x525862, j.head,
    'metal', (at, by) => {
      const share = smooth(1.42, 1.56, at.y);
      by(j.head, share);
      by(j.chest, 1 - share);
    });
  if (plume) {
    const tail = shapes.tube(new shapes.CatmullRom3([V(0, 0.27, -0.01), V(0, 0.345, -0.05), V(0, 0.33, -0.15), V(0, 0.22, -0.2)]), 14, 0.03, 8);
    dress.add(tail.scale(0.7, 1, 1), plume, j.head);
    for (let k = -2; k <= 2; k++) {
      const x = k * 0.012;
      const plumeLine = [V(0, 0.279, -0.02), V(x, 0.348, -0.07), V(x * 1.7, 0.316 - 0.015 * k, -0.164),
        V(x * 1.3, 0.189 + 0.024 * k, -0.203 - 0.009 * k)];
      dress.add(shapes.tube(new shapes.CatmullRom3(plumeLine), 10, 0.013, 5), k === 0 ? rim : plume, j.head);
    }
    dress.add(shapes.cylinder(0.038, 0.025, 0.035, 12).translate(0, 0.29, -0.014), rim, j.head, 'metal');
  }
}

/** The way an elbow points as an arm reaches: out and down, a little back. */
const POLE = { L: V(0.55, -1, -0.45), R: V(-0.55, -1, -0.45) };
/** how far a head turns off the chest, and up or down (rad) */
const NECK = { turn: 1.05, up: 0.35, down: 0.5 };
/** how high the hips ride over the rig's, its legs nearly straight (folkGait's figures) */
const HIPS_UP = 0.03;

/** What `id` is built of that's made off the page: their head's shape and face, the hands, the thinner. */
export function readyFolk(id: CastleSpeaker | Livery): Promise<void> {
  const pending = preparations.get(id);
  if (pending) return pending;
  const { head } = LOOKS[id];
  const making = Promise.all([readyLighter(), ...(head ? [readyHead(head, heroDetail()), readyFace(head.who), preloadHands()] : [])])
    .then(() => undefined);
  preparations.set(id, making);
  return making;
}
const preparations = new Map<CastleSpeaker | Livery, Promise<void>>();

/** One of the castle's folk built by `id` (a speaker's, or a livery), a piece a step: their head's made by the workers
 *  first. */
export function* folkSteps(id: CastleSpeaker | Livery, practiceColour?: number, post = 0): Generator<void | PromiseLike<unknown>, Body, undefined> {
  const look: Look = { ...LOOKS[id] };
  if (practiceColour) {
    look.tunic = look.sleeve = practiceColour;
    look.helm = { plate: 0x788693, plume: practiceColour };
  }
  if (id === 'guard' && look.helm) {
    look.helm = { ...look.helm, plume: [0x2f5f9e, 0xb13732, 0xc39a4f, 0x267174, 0x793454, 0xe1ce97, 0x406393, 0x379881][post] };
    look.belt = post % 2 ? 0x583525 : 0x352d29;
  }
  if (post && id === 'page') look.sleeve = 0xb89b63;
  if (post && id === 'cook') {
    look.tunic = look.sleeve = 0x465948;
    look.hat = { kind: 'kerchief', colour: 0x9b553b };
  }
  yield readyFolk(id);
  const kit = createKit(0xffc27a);
  const plain = kit.std({ color: 0xffffff });
  const j = buildHumanoid({ skin: plain }, { neckL: look.helm ? 0.071 : 0.066,
    shoulderW: look.woman ? 0.205 : 0.23 * Math.min(1.06, look.broad) });
  stripRig(j.root);
  j.shoulderL.name = 'left shoulder';
  j.handL.name = 'left wrist';
  j.handR.name = 'right wrist';
  j.head.name = 'head pivot';
  let head: Head | null = null;
  if (look.head) {
    head = yield* headSteps(j.head, kit, look.head.who, look.head);
    buildNeck(j.neck, kit, look.head.who, j.P.neckL, j.head);
    yield;
  }
  const gloved = kit.std({ color: 0x4a2f1b, roughness: 0.6 });
  const skin = look.head ? handSkin(kit, look.head.who) : gloved;
  const size = look.woman ? 0.94 : 1.05;
  const L = buildHand(j.handL, 1, skin, skin, size, skin), R = buildHand(j.handR, -1, skin, skin, size, skin);
  bare(L, true);
  bare(R, true);
  lighten(L.vis);
  lighten(R.vis);
  poseHand(L, 0.45, 0.1);
  poseHand(R, 0.45, 0.1);
  yield;
  const dress = new Dress(j.root);
  dressTrunk(dress, j, look, id);
  dressLimbs(dress, j, look, look.head ? skin.color.getHex() : DARK);
  if (head) dressHead(dress, j, head, look);
  if (look.helm) dressHelm(dress, j, look.helm);
  dress.hang(look.head || practiceColour ? undefined : id + post);
  j.root.scale.setScalar(look.tall);
  yield;
  return bodyOf(j, head, { L, R }, id === 'guard' || id === 'gateSergeant');
}

const wanted = new Vec3(), kept = new Quat(), kneeKept = new Quat(), aim = new Vec3();

/** The body's posing, over its joints. */
function bodyOf(j: Joints, head: Head | null, hands: Body['hands'], onWatch: boolean): Body {
  const gait = new FolkGait(j);
  const gaze = { turn: 0, pitch: 0 };
  const reach = { L: 0, R: 0 };
  const last = { L: V(0, 0, 0), R: V(0, 0, 0) };
  let lean = 0, turn = 0, roll = 0, nod = 0, glance = 0;
  const phase = (j.root.scale.x * 313) % TAU;

  /** the arm of `side` eased to its wrist at `target` (the body's frame), or back to its own swing */
  function arm(side: 'L' | 'R', target: Vec3 | null, dt: number): void {
    if (target) {
      if (reach[side] < 0.002) last[side].copy(target);
      else last[side].lerp(target, 1 - Math.exp(-dt * 48));
    }
    reach[side] = damp(reach[side], target ? 1 : 0, 9, dt);
    if (reach[side] < 0.002) return;
    const shoulder = side === 'L' ? j.shoulderL : j.shoulderR;
    const elbow = side === 'L' ? j.elbowL : j.elbowR;
    kept.copy(shoulder.quaternion);
    kneeKept.copy(elbow.quaternion);
    j.root.localToWorld(wanted.copy(last[side]));
    j.chest.worldToLocal(wanted);
    if (onWatch && side === 'L') {
      wanted.sub(shoulder.position);
      const distance = wanted.length();
      if (distance > 0.415) wanted.multiplyScalar(0.415 / distance);
      wanted.add(shoulder.position);
    }
    reachArm(shoulder, elbow, j.P.upperL, j.P.foreL, wanted, POLE[side], 1, 0.06);
    shoulder.quaternion.slerp(kept, 1 - reach[side]);
    elbow.quaternion.slerp(kneeKept, 1 - reach[side]);
  }

  /** the neck and head eased towards `at` (the ward's frame), or ahead */
  function look(at: Vec3 | null, dt: number): void {
    let toTurn = 0, toPitch = 0;
    if (at) {
      const from = j.head.getWorldPosition(aim);
      const dx = at.x - from.x, dy = at.y - (from.y + 0.1), dz = at.z - from.z;
      const facing = j.root.rotation.y + turn;
      const away = Math.atan2(Math.sin(Math.atan2(dx, dz) - facing), Math.cos(Math.atan2(dx, dz) - facing));
      // (one behind them isn't looked round at: the head comes back ahead)
      toTurn = Math.abs(away) > 2.2 ? 0 : clamp(away, -NECK.turn, NECK.turn);
      toPitch = clamp(-Math.atan2(dy, Math.hypot(dx, dz)), -NECK.up, NECK.down);
    }
    gaze.turn = damp(gaze.turn, toTurn, 5, dt);
    gaze.pitch = damp(gaze.pitch, toPitch, 5, dt);
    if (head) {
      // The eyes lead a turn, then settle forward as the head catches up.
      for (const eye of head.eyes) {
        eye.rotation.y = clamp(toTurn - gaze.turn, -0.21, 0.21);
        eye.rotation.x = clamp(toPitch - gaze.pitch, -0.13, 0.13);
      }
    }
    j.neck.rotation.y += gaze.turn * 0.4;
    j.head.rotation.y += gaze.turn * 0.6;
    j.neck.rotation.x += gaze.pitch * 0.4 - lean * 0.45;
    j.head.rotation.x += gaze.pitch * 0.6;
  }

  function pose(dt: number, t: number, doing: Doing, walks = true): void {
    resetPose(j);
    lean = damp(lean, doing.lean, 6, dt);
    turn = damp(turn, doing.turn, 6, dt);
    roll = damp(roll, doing.roll ?? 0, 10, dt);
    nod = damp(nod, doing.nod ?? 0, 12, dt);
    glance = damp(glance, doing.glance ?? 0, 11, dt);
    if (walks) gait.advance(dt, doing.speed);
    j.body.position.y = walks ? HIPS_UP : -(doing.sink ?? 0);
    if (walks) gait.cycle();
    idle(j, t + phase, 1 - gait.amt);
    const sway = Math.sin(1.12 * t + phase) * (1 - gait.amt);
    j.spine.rotation.z += 0.026 * sway + roll * 0.68;
    j.chest.rotation.z += roll * 0.32 - 0.014 * sway;
    j.head.rotation.z += 0.021 * Math.sin(1.36 * t + phase);
    if (!doing.left) j.elbowL.rotation.x -= 0.09 + 0.058 * sway;
    if (!doing.right) j.elbowR.rotation.x -= 0.09 - 0.058 * sway;
    j.spine.rotation.x += lean * 0.6;
    j.chest.rotation.x += lean * 0.4;
    j.spine.rotation.y += turn * 0.5;
    j.chest.rotation.y += turn * 0.5;
    look(doing.look, dt);
    j.head.rotation.x += nod;
    j.head.rotation.y += glance;
    j.head.rotation.z -= roll * 0.54;
    updateJoints(j.root);
    if (walks) {
      gait.standOrWalk(gait.stands(doing.speed));
      gait.plant(dt, doing.goal);
      updateJoints(j.root);
    }
    arm('L', doing.left, dt);
    arm('R', doing.right, dt);
  }
  return { root: j.root, j, head, hands, gait, pose };
}
