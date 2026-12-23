// The guardians' trunk: the breastplate over two lames, the lantern in it behind its shutters, the collar, the disc on
// its back, the belt and its boss, and what hangs from it before, behind and over the thighs.
import { Vec3, type Geometry, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import {
  band, cutPlate, lapped, rimAlong, rimOf, studs, turned, type Rim, type Spot, type Turned,
} from '../../../form/armour';
import { creased } from '../../../form/creased';
import { together } from '../../../form/forged';
import { placed, tinted, type Pieces } from '../../../form/pieces';
import { ellipsoid, type Shape } from '../../../sdf';
import { lathe } from '../../../shapes';
import { BACK_WIDE, FRONT_WIDE, LANTERN, TABARDS, type Guardian, type GuardianRig } from './rig';
import { along, moved, onto, shaded, stone, swirl } from './stone';
import type { Tones } from './tones';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** the breastplate's face, from its foot up, and how deep it is against its width */
const BREAST: Turned = {
  face: [[0.2, -0.03], [0.292, -0.022], [0.318, 0.05], [0.34, 0.15], [0.338, 0.225], [0.3, 0.285], [0.2, 0.325], [0.04, 0.338]],
  thick: 0, ahead: 0.8, behind: 0.62,
  // (its foot drawn up either side of the breastbone, as a chest's own line)
  fall: (turn, y) => (y < 0.1 ? 0.02 * Math.cos(turn * 2) * Math.max(0, Math.cos(turn)) * (1 - Math.max(0, y) / 0.1) : 0),
};
const RIBS: Turned = {
  face: lapped(-0.215, 0.03, 2, (y) => 0.262 + y * 0.32, 0.021), thick: 0, ahead: 0.78, behind: 0.68,
};
const BELLY: Turned = { face: lapped(-0.04, 0.17, 2, (y) => 0.226 - y * 0.1, 0.021), thick: 0, ahead: 0.8, behind: 0.74 };
const BELT: Turned = {
  face: [[0.262, -0.062], [0.284, -0.055], [0.292, -0.03], [0.285, 0], [0.285, 0.05], [0.29, 0.078], [0.262, 0.088]],
  thick: 0, ahead: 0.79, behind: 0.71,
};
const PELVIS: Turned = { face: [[0.05, -0.2], [0.13, -0.17], [0.2, -0.08], [0.22, -0.03]], thick: 0, ahead: 0.74, behind: 0.7 };
const COLLAR: Turned = {
  face: [[0.172, 0.27], [0.166, 0.32], [0.168, 0.375], [0.16, 0.382]], thick: 0.022, ahead: 0.9, behind: 0.86, arc: [0.98, Math.PI * 2 - 0.98],
};

/** everything on one side of an upright plane through the axis: what a shutter is cut in half by */
const beside = (side: 1 | -1): Shape => ({ distance: (x) => side * x + 0.0012, centre: [0, 0, 0], radius: 9 });

/** Stone swelled out round a disc set in it: a low round of `r` about (0, `y`), as far ahead (or behind) as `z`. */
const seat = (y: number, r: number, z: number): Shape => {
  const [way, out] = [Math.sign(z), Math.abs(z)];
  return {
    distance: (x, up, along) => {
      const [aside, over] = [Math.hypot(x, up - y) - r, along * way - out];
      return Math.max(aside, over, (aside + over + 0.02) * Math.SQRT1_2, 0.1 - along * way);
    },
    centre: [0, y, z / 2], radius: r + out,
  };
};

/** a disc's bevelled ring round the way ahead: how far out and how high (towards +z) its section goes, from its inner
 *  edge out or its outer in (it faces out of the section either way) */
const facing = (profile: Spot[], tones: Vec3Tuple, sides = 28): Geometry => {
  const outward = profile[0][0] < profile[profile.length - 1][0] ? [...profile].reverse() : profile;
  return tinted(creased(lathe(outward, sides).rotateX(Math.PI / 2), 0.4), tones);
};

export function trunk(kind: Guardian, { j, tassets, front, back, shutters }: GuardianRig, tones: Tones): Pieces {
  const deepstone = kind === 'deepstone';
  const { metal } = tones;
  const breast = stone(j.chest, tones, { low: [-0.38, -0.25, -0.26], high: [0.38, 0.38, 0.4], cell: 0.0115, triangles: 4800 }, (b) => {
    b.hide(turned(BREAST), 0.003);
    for (const side of [1, -1]) b.hide(ellipsoid(side * 0.14, 0.19, 0.17, 0.17, 0.095, 0.1), 0.05);
    // (what the lantern's ring and the back's disc are set in: on the bare plate they stood off it as pipe flanges)
    b.hide(seat(LANTERN.y, 0.148, LANTERN.z + 0.004), 0.05).hide(seat(0.03, 0.118, -0.206), 0.04);
    b.in(tones.dark).hide(turned(RIBS), 0.002);
    // (the hollow the lantern sits in, and the throat's, for the chin of its mask)
    b.in(tones.deep).cut(ellipsoid(0, LANTERN.y, 0.34, 0.108, 0.108, 0.13), 0.004);
    b.cut(ellipsoid(0, 0.385, 0.15, 0.12, 0.11, 0.12), 0.02);
    b.stain(ellipsoid(0, 0.36, 0.12, 0.14, 0.09, 0.14), tones.dark, 0.03);
  });
  const collar = stone(j.chest, tones, { low: [-0.21, 0.24, -0.19], high: [0.21, 0.41, 0.19], cell: 0.0085, triangles: 1100 }, (b) => {
    b.hide(turned(COLLAR), 0.002);
  });
  const throat = stone(j.neck, tones, { low: [-0.13, -0.09, -0.13], high: [0.13, 0.13, 0.13], cell: 0.014, triangles: 260 }, (b) => {
    b.in(tones.deep).hide(ellipsoid(0, 0.02, 0, 0.105, 0.09, 0.1), 0.004);
  });
  const belly = stone(j.spine, tones, { low: [-0.28, -0.08, -0.22], high: [0.28, 0.21, 0.24], cell: 0.0115, triangles: 1900 }, (b) => {
    b.in(tones.dark).hide(turned(BELLY), 0.002);
  });
  const belt = stone(j.hips, tones, { low: [-0.33, -0.24, -0.25], high: [0.33, 0.12, 0.27], cell: 0.0115, triangles: 2100, rough: 0.6 }, (b) => {
    b.hide(turned(BELT), 0.002);
    b.in(tones.deep).hide(turned(PELVIS), 0.004);
  });

  /** a rim of a turned plate laid on what was hewn of it */
  const rim = (of: Turned, at: Spot, steps: number, on: { field: (x: number, y: number, z: number) => number }): Rim[] => (
    onto(on.field, rimOf(of, at, steps))
  );
  /** a line of the breastplate's front, from one spot to the next */
  const ahead = (spots: Spot[], per: number): Rim[] => along(breast.field, rimAlong(spots, 0, per, false).map(({ at, out }) => ({
    at: at.setZ(0.33), out,
  })), 0.12);
  const line = (spots: Spot[], per: number, wide: number, closed = false): Geometry => (
    band(ahead(spots, per), wide, 0.0085, metal, { closed })
  );
  const beltRims = [[0.29, 0.068], [0.29, -0.043]].map((at) => rim(BELT, at as Spot, 44, belt));
  const boss: Vec3Tuple = [0, 0.012, 0.232];
  const coil = Array.from({ length: 40 }, (_, i) => {
    const turn = 0.6 + (i / 39) * Math.PI * 4.2;
    const r = 0.008 + 0.034 * (i / 39);
    return { at: V(Math.cos(turn) * r, Math.sin(turn) * r, 0.036), out: V(0, 0, 1) };
  });
  const pieces: Pieces = {
    breast: breast.piece,
    collar: collar.piece,
    throat: throat.piece,
    belly: belly.piece,
    belt: belt.piece,
    'breast swirls': {
      in: 'stone', on: j.chest, twin: j.chest,
      make: () => together([
        swirl(breast.field, { at: [0.158, 0.185, 0.27], out: [0.32, 0.22, 1], reach: 0.078, begin: 2.4, spin: -1, turns: 1.6, tail: 1.2 }, tones.swirl),
        swirl(breast.field, { at: [0.15, 0.1, -0.2], out: [0.5, 0.05, -1], reach: 0.085, begin: 0.4, spin: 1, tail: 1.6 }, tones.swirl),
      ]),
    },
    'breast gold': {
      in: 'metal', on: j.chest,
      make: () => together([
        band(rimOf(COLLAR, [0.168, 0.366], 30, 0.001), 0.018, 0.006, metal, { closed: false }),
        // (the lantern's own ring, and the arch over it)
        placed(facing([[0.093, -0.03], [0.093, 0.024], [0.097, 0.031], [0.105, 0.031], [0.109, 0.022], [0.112, 0.022], [0.115, 0.03], [0.124, 0.03], [0.128, 0.021], [0.128, -0.05]], metal.flat, 32), [0, LANTERN.y, LANTERN.z]),
      ]),
    },
    'breast arches': {
      in: 'metal', on: j.chest, twin: j.chest,
      make: () => line([[0.12, 0.112], [0.15, 0.08], [0.195, 0.066], [0.236, 0.076]], 4, 0.017),
    },
    'back disc': {
      in: 'metal', on: j.chest,
      make: () => placed(together([
        facing([[0.034, -0.03], [0.034, 0.01], [0.04, 0.018], [0.05, 0.018], [0.055, 0.004], [0.072, 0.004], [0.077, 0.018], [0.095, 0.018], [0.101, 0.008], [0.101, -0.06]], metal.flat, 28),
        studs(Array.from({ length: 6 }, (_, i) => ({
          at: V(Math.cos(i / 6 * Math.PI * 2) * 0.087, Math.sin(i / 6 * Math.PI * 2) * 0.087, 0.017), out: V(0, 0, 1),
        })), 1, 0.008, metal),
      ]), [0, 0.03, -0.212], [0, Math.PI, 0]),
    },
    'back light': {
      in: 'slit', on: j.chest, make: () => placed(facing([[0.034, -0.02], [0.03, 0.006], [0.001, 0.014]], [1, 1, 1], 16), [0, 0.03, -0.212], [0, Math.PI, 0]),
    },
    lantern: { in: 'core', on: j.chest, make: () => placed(facing([[0.09, -0.02], [0.075, 0.012], [0.04, 0.03], [0.001, 0.036]], [1, 1, 1], 20), [0, LANTERN.y, LANTERN.z - 0.03]) },
    'belt metal': {
      in: 'metal', on: j.hips,
      make: () => together([
        ...beltRims.map((rims, i) => band(rims, 0.024, 0.011, metal, { seed: i })),
        studs(rim(BELT, [0.285, 0.013], 20, belt), 1, 0.0125, metal, { from: 2, off: 0.001 }),
        placed(facing([[0.05, 0.01], [0.055, 0.034], [0.062, 0.042], [0.076, 0.042], [0.084, 0.032], [0.084, -0.02]], metal.flat, 30), boss),
        band(coil.map(({ at, out }) => ({ at: at.clone().add(V(...boss)), out })), (i) => 0.004 + 0.009 * Math.min(1, i / 9), 0.007, metal, { closed: false }),
      ]),
    },
    'belt boss': { in: 'stone', on: j.hips, make: () => placed(facing([[0.058, 0], [0.052, 0.034], [0.001, 0.036]], tones.dark, 20), boss) },
  };

  // the shutters: a low dome over the light in two halves, a slit between them the light shows through
  const cap: Turned = { face: [[0.093, 0], [0.086, 0.02], [0.056, 0.038], [0.001, 0.044]], thick: 0.013 };
  shutters.forEach((shutter, i) => {
    const side = i ? -1 : 1;
    const half = stone(shutter, tones, { low: [-0.1, -0.1, -0.02], high: [0.1, 0.1, 0.06], cell: 0.0044, triangles: 620, rough: 0.3 }, (b) => {
      b.in(tones.dark).placed([0, 0, 0], [Math.PI / 2, 0, 0]).hide(turned(cap), 0.001);
      b.cut(beside(side), 0.0005);
      b.cut(ellipsoid(0, 0, 0, 0.0135, 0.078, 0.2), 0.0005);
    });
    pieces[`shutter${i}`] = half.piece;
    pieces[`shutter metal${i}`] = {
      in: 'metal', on: shutter,
      make: () => band(onto(half.field, Array.from({ length: 11 }, (_, k) => {
        const y = 0.074 - 0.148 * (k / 10);
        return { at: V(side * (0.006 + 0.0135 * Math.sqrt(Math.max(0, 1 - (y / 0.078) ** 2))), y, 0.05), out: V(0, 0, 1) };
      }), 0.03), 0.009, 0.005, metal, { closed: false, sunk: 0.004 }),
    };
  });

  // what hangs over the legs, each on its own joint
  const hung = TABARDS[kind];
  const half = FRONT_WIDE / 2;
  const apron: Spot[] = deepstone
    ? [[-half, 0.012], [half, 0.012], [half, -hung.front + 0.045], [half * 0.62, -hung.front], [-half * 0.62, -hung.front], [-half, -hung.front + 0.045]]
    : [[-half, 0.012], [half, 0.012], [half * 0.8, -hung.front * 0.78], [0, -hung.front], [-half * 0.8, -hung.front * 0.78]];
  const [wide, long] = [BACK_WIDE / 2, hung.back];
  const tail: Spot[] = [[-wide, 0.012], [wide, 0.012], [wide * 0.94, -long * 0.62], [wide * 0.55, -long * 0.9], [0, -long], [-wide * 0.55, -long * 0.9], [-wide * 0.94, -long * 0.62]];
  /** an outline drawn in towards its middle by `by` */
  const within = (outline: Spot[], by: number): Spot[] => {
    const [cx, cy] = [0, 1].map((axis) => outline.reduce((sum, at) => sum + at[axis], 0) / outline.length);
    return outline.map(([x, y]) => {
      const off = Math.hypot(x - cx, y - cy);
      return [x + ((cx - x) / off) * by * 1.25, y + ((cy - y) / off) * by * 1.25];
    });
  };
  const sheet = (on: typeof front, outline: Spot[], down: number, turn: number) => stone(on, tones, {
    low: [-wide - 0.03, -down - 0.03, -0.045], high: [wide + 0.03, 0.04, 0.045], cell: 0.0088, triangles: 520, rough: 0.3,
  }, (b) => { b.in(tones.dark).placed([0, 0, 0], [0, turn, 0]).hide(cutPlate(outline, 0.03, 0.007), 0.001); });
  const fore = sheet(front, apron, hung.front, 0);
  const aft = sheet(back, tail, long, Math.PI);
  const diamond: Spot[] = [[0, 0.046], [-0.033, 0], [0, -0.046], [0.033, 0]];
  Object.assign(pieces, {
    apron: fore.piece,
    'apron metal': {
      in: 'metal', on: front,
      make: () => together([
        band(rimAlong(within(apron, 0.007)), 0.0135, 0.007, metal),
        band(moved(rimAlong(diamond), [0, deepstone ? -0.105 : -0.12, 0.001]), 0.009, 0.007, metal),
      ]),
    },
    tail: aft.piece,
    'tail metal': {
      in: 'metal', on: back, make: () => band(moved(rimAlong(within(tail, 0.008)), [0, 0, 0], [0, Math.PI, 0]), 0.0155, 0.007, metal),
    },
  } satisfies Pieces);

  // the tassets: two lapped plates round each thigh, their feet drawn down to a point
  const [arcMiddle, arcHalf] = [0.65, 1.02];
  const point = (turn: number, y: number): number => (
    0.055 * Math.max(0, 1 - Math.abs(turn - arcMiddle) / 0.95) * Math.min(1, Math.max(0, -y / 0.12))
  );
  const tiers = [
    { face: [[0.2, -0.228], [0.208, -0.215], [0.199, -0.1], [0.192, -0.02]], foot: [0.207, -0.21] },
    { face: [[0.219, -0.142], [0.228, -0.13], [0.216, -0.05], [0.205, 0.03]], foot: [0.227, -0.125] },
  ].map(({ face, foot }) => ({
    foot: foot as Spot, plate: { face: face as Spot[], thick: 0.021, ahead: 1.06, behind: 1, arc: [arcMiddle - arcHalf, arcMiddle + arcHalf], fall: point } as Turned,
  }));
  const [left, right] = tassets;
  const skirt = stone(left, tones, { low: [-0.12, -0.31, -0.12], high: [0.27, 0.06, 0.28], cell: 0.0088, triangles: 1900, twin: right, rough: 0.35 }, (b) => {
    b.in(shaded(tones.dark, 1.5)).hide(turned(tiers[0].plate), 0.001);
    b.in(tones.slate).hide(turned(tiers[1].plate), 0.001);
  });
  Object.assign(pieces, {
    tassets: skirt.piece,
    'tasset swirls': {
      in: 'stone', on: left, twin: right,
      make: () => swirl(skirt.field, { at: [0.13, -0.055, 0.17], out: [0.62, 0, 0.8], reach: 0.045, begin: 1, spin: -1, tail: 1.5 }, tones.swirl),
    },
    'tasset metal': {
      in: 'metal', on: left, twin: right,
      make: () => together(tiers.flatMap(({ foot, plate }, i) => {
        const rims = onto(skirt.field, rimOf(plate, foot, 14), 0.02);
        return [
          band(rims, 0.017, 0.0075, metal, { closed: false, seed: i }),
          studs([rims[2], rims[7], rims[12]].map(({ at, out }) => ({ at: at.clone().add(V(0, 0.022, 0)), out })), 1, 0.0095, metal),
        ];
      })),
    },
  } satisfies Pieces);
  return pieces;
}
