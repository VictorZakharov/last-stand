// The guardians' arms and legs, each plate fixed to its own joint, laid for the left and mirrored for the right: the
// pauldron with its guard standing by the neck, lames down the upper arm, the elbow's cop, a great vambrace with a cuff,
// a fist of stone; two lames to a thigh, a pointed plate over the knee, a greave in three lames, a stepped sabaton.
import { Vec3, type Geometry, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import {
  band, cutPlate, lapped, rimAlong, rimOf, studs, turned, type Rim, type Spot, type Turned,
} from '../../../form/armour';
import { together } from '../../../form/forged';
import type { Pieces } from '../../../form/pieces';
import { strand } from '../../../form/strand';
import { capsule, ellipsoid } from '../../../sdf';
import type { Guardian, GuardianRig } from './rig';
import { along, hewn, moved, onto, shaded, stone, swirl } from './stone';
import type { Tones } from './tones';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
const HALF = Math.PI / 2;

/** where the pauldron sits on its shoulder, and how it leans */
const PAULDRON: { at: Vec3Tuple; turn: Vec3Tuple } = { at: [0.045, -0.02, 0], turn: [0, 0, -0.36] };
const DOME: Turned = {
  face: [[0.236, -0.05], [0.25, -0.04], [0.254, -0.015], [0.244, 0.03], [0.22, 0.092], [0.172, 0.148], [0.105, 0.185], [0.001, 0.2]],
  thick: 0.03, ahead: 0.98, behind: 0.96,
  // (its foot drawn down before and behind, up over the arm)
  fall: (turn, y) => 0.03 * Math.cos(turn * 2) * Math.max(0, 1 - Math.max(0, y) / 0.12),
};
/** the guard standing on its inner side, by the neck */
const GUARD: Turned = {
  face: [[0.17, 0.08], [0.176, 0.16], [0.206, 0.25], [0.202, 0.257]], thick: 0.03, ahead: 1.05, behind: 0.95, arc: [-HALF - 0.85, -HALF + 0.85],
  // (its ends let down into the dome)
  fall: (turn) => 0.2 * (1 - Math.cos(turn + HALF)),
};
const VAMBRACE: Turned = {
  face: [[0.1, -0.348], [0.137, -0.344], [0.146, -0.322], [0.142, -0.29], [0.136, -0.27], [0.135, -0.19], [0.126, -0.1], [0.108, -0.045], [0.07, -0.03]],
  thick: 0, ahead: 0.98, behind: 0.96,
  fall: (turn, y) => (y < -0.24 ? 0.035 * Math.max(0, Math.cos(turn - HALF)) * ((-0.24 - y) / 0.1) : 0),
};
const CUISSE: Turned = { face: lapped(-0.4, -0.01, 2, (y) => 0.122 + (y + 0.2) * 0.05, 0.019), thick: 0, ahead: 1.1, behind: 1 };
/** a lame's foot drawn down to a point ahead, by `by`, from `from` up to nothing at `to` */
const peaked = (by: number, from: number, to: number) => (turn: number, y: number): number => (
  by * Math.max(0, 1 - Math.abs(turn) / 0.95) * Math.min(1, Math.max(0, (to - y) / (to - from)))
);
const GREAVE: Turned[] = [
  { face: [[0.108, -0.192], [0.138, -0.188], [0.143, -0.17], [0.131, -0.09], [0.14, -0.04], [0.128, -0.028]], thick: 0, ahead: 1.1, behind: 0.98, fall: peaked(0.045, -0.19, -0.1) },
  { face: [[0.1, -0.33], [0.112, -0.325], [0.119, -0.19]], thick: 0, ahead: 1.08, behind: 0.98 },
  { face: [[0.1, -0.44], [0.136, -0.436], [0.139, -0.41], [0.115, -0.33], [0.124, -0.3], [0.11, -0.293]], thick: 0, ahead: 1.12, behind: 1, fall: peaked(-0.035, -0.29, -0.36) },
];
/** how far a leg's plates stand out from the body's middle */
const LEG_OUT = 0.018;
const KNEE: Spot[] = [[0, 0.135], [0.058, 0.07], [0.082, 0.03], [0.06, -0.045], [0, -0.1], [-0.06, -0.045], [-0.082, 0.03], [-0.058, 0.07]];

export function limbs(kind: Guardian, { j }: GuardianRig, tones: Tones): Pieces {
  const deepstone = kind === 'deepstone';
  const { metal } = tones;
  const [dark, slate, deep] = [tones.dark, tones.slate, tones.deep];

  // ---- the arm
  const lames: Turned = { face: lapped(-0.325, -0.09, 2, (y) => 0.118 + (y + 0.325) * 0.13, 0.02), thick: 0, ahead: 1, behind: 1 };
  const under: Turned = {
    face: [[0.212, -0.165], [0.222, -0.152], [0.21, -0.06], [0.2, -0.01]], thick: 0.022, ahead: 0.92, behind: 0.92, arc: [HALF - 1.75, HALF + 1.75],
  };
  const pauldron = stone(j.shoulderL, tones, { low: [-0.24, -0.24, -0.28], high: [0.33, 0.28, 0.28], cell: 0.0112, triangles: 3700, twin: j.shoulderR }, (b) => {
    const seated = b.placed(PAULDRON.at, PAULDRON.turn);
    seated.in(slate).hide(turned(DOME), 0.002);
    if (deepstone) seated.in(shaded(slate, 1.25)).hide(turned(GUARD), 0.006);
    seated.in(dark).hide(turned(under), 0.001);
  });
  const upper = stone(j.shoulderL, tones, { low: [-0.17, -0.36, -0.18], high: [0.2, -0.06, 0.18], cell: 0.0112, triangles: 1500, twin: j.shoulderR }, (b) => {
    b.in(shaded(dark, 1.35)).placed([0.012, 0, 0]).hide(turned(lames), 0.001);
  });
  const elbow = stone(j.elbowL, tones, { low: [-0.13, -0.13, -0.18], high: [0.14, 0.12, 0.13], cell: 0.011, triangles: 800, twin: j.elbowR }, (b) => {
    b.in(deep).hide(ellipsoid(0, 0, -0.004, 0.104, 0.1, 0.104), 0.002);
    // (the cop over its point, behind)
    b.in(slate).placed([0.012, 0.0, -0.03], [-HALF - 0.12, 0, 0]).hide(turned({ face: [[0.104, 0.0], [0.108, 0.02], [0.09, 0.066], [0.05, 0.105], [0.001, 0.125]], thick: 0.02 }), 0.001);
  });
  const fore = stone(j.elbowL, tones, { low: [-0.18, -0.4, -0.18], high: [0.19, -0.01, 0.18], cell: 0.0108, triangles: 1800, twin: j.elbowR }, (b) => {
    b.hide(turned(VAMBRACE), 0.002);
  });
  const fist = stone(j.handL, tones, { low: [-0.15, -0.23, -0.14], high: [0.13, 0.03, 0.13], cell: 0.0076, triangles: 2200, twin: j.handR }, (b) => {
    b.in(slate).hide(hewn([0, -0.075, 0.004], [0.09, 0.078, 0.062], 0.03), 0.004);
    b.in(dark).hide(ellipsoid(0, 0, 0, 0.09, 0.05, 0.085), 0.006);
    for (let k = 0; k < 4; k++) {
      const x = (k - 1.5) * 0.0465;
      const low = 0.004 * Math.abs(k - 1.4);
      b.in(slate);
      // (the knuckle, the finger's first bone down the fist's end, its middle one back along the palm)
      b.hide(ellipsoid(x, -0.142 + low, 0.058, 0.0245, 0.027, 0.027), 0.003);
      b.hide(capsule(V(x, -0.166 + low, 0.046), V(x, -0.176 + low, 0.004), 0.0238), 0.002);
      b.hide(capsule(V(x, -0.163 + low, -0.036), V(x, -0.118 + low, -0.064), 0.0232), 0.002);
    }
    b.in(shaded(slate, 1.1)).hide(strand([[-0.088, -0.045, -0.012], [-0.106, -0.095, -0.05], [-0.062, -0.128, -0.09], [-0.012, -0.136, -0.094]], [0.034, 0.031, 0.027, 0.023]), 0.003);
  });
  /** the line of gold over the guard: up the dome from its foot ahead, over the guard's top and down behind */
  const guardLine = (): Rim[] => {
    const [from, to] = GUARD.arc!;
    const up = (turn: number): Rim[] => along(pauldron.field, moved([0.006, 0.05, 0.095].map((y) => {
      const above = DOME.face.findIndex(([, high], i) => i > 2 && high >= y);
      const [[r0, y0], [r1, y1]] = [DOME.face[above - 1], DOME.face[above]];
      const r = r0 + (r1 - r0) * ((y - y0) / (y1 - y0));
      return { at: V(Math.sin(turn) * r, y, Math.cos(turn) * r), out: V(Math.sin(turn) * 0.8, 0.6, Math.cos(turn) * 0.8) };
    }), PAULDRON.at, PAULDRON.turn), 0.06);
    const over = moved(rimOf(GUARD, [0.203, 0.24], 14, 0.002), PAULDRON.at, PAULDRON.turn);
    const [ends, starts] = [up(from), up(to)];
    return over[0].at.distanceTo(ends[0].at) < over[0].at.distanceTo(starts[0].at)
      ? [...ends, ...over, ...starts.reverse()] : [...starts, ...over, ...ends.reverse()];
  };
  const seated = (rims: Rim[]): Rim[] => onto(pauldron.field, moved(rims, PAULDRON.at, PAULDRON.turn), 0.02);
  const cuff = (y: number, steps: number): Rim[] => onto(fore.field, rimOf(VAMBRACE, [0.144, y], steps), 0.03);

  const pieces: Pieces = {
    pauldron: pauldron.piece, upper: upper.piece, elbow: elbow.piece, vambrace: fore.piece, fist: fist.piece,
    'shoulder swirls': {
      in: 'stone', on: j.shoulderL, twin: j.shoulderR,
      make: () => together([
        swirl(pauldron.field, { at: [0.2, 0.05, 0.155], out: [0.75, 0.42, 0.62], reach: 0.098, begin: 0.6, spin: 1, turns: 1.7, tail: 1.6 }, tones.swirl),
        swirl(pauldron.field, { at: [0.17, 0.06, -0.16], out: [0.6, 0.45, -0.75], reach: 0.08, begin: 2.2, spin: -1, turns: 1.5, tail: 1.5 }, tones.swirl),
      ]),
    },
    'shoulder metal': {
      in: 'metal', on: j.shoulderL, twin: j.shoulderR,
      make: () => together([
        band(seated(rimOf(DOME, [0.252, -0.022], 40)), 0.03, 0.011, metal),
        studs(seated(rimOf(DOME, [0.245, 0.02], 16)), 1, 0.0135, metal, { off: 0.001 }),
        ...(deepstone ? [band(guardLine(), 0.02, 0.009, metal, { closed: false })] : []),
      ]),
    },
    'arm swirls': {
      in: 'stone', on: j.elbowL, twin: j.elbowR,
      make: () => together([
        swirl(fore.field, { at: [0.09, -0.165, 0.09], out: [0.66, 0, 0.75], reach: 0.06, begin: 1.2, spin: 1, turns: 1.6, tail: 1.2 }, tones.swirl),
        swirl(fore.field, { at: [0.08, -0.16, -0.1], out: [0.6, 0, -0.8], reach: 0.055, begin: 4, spin: -1, tail: 1.3 }, tones.swirl),
      ]),
    },
    'arm metal': {
      in: 'metal', on: j.elbowL, twin: j.elbowR,
      make: () => together([
        band(cuff(-0.322, 30), 0.042, 0.011, metal),
        studs(cuff(-0.276, 9), 1, 0.0115, metal, { off: 0.001 }),
        band(moved(rimOf({ face: [], thick: 0 }, [0.108, 0.02], 20, 0.001), [0.012, 0, -0.03], [-HALF - 0.12, 0, 0]), 0.018, 0.008, metal),
      ]),
    },
  };

  // ---- the leg
  const thigh = stone(j.thighL, tones, { low: [-0.15, -0.44, -0.18], high: [0.19, 0.03, 0.19], cell: 0.0118, triangles: 1500, twin: j.thighR }, (b) => {
    b.in(shaded(slate, 0.85)).placed([LEG_OUT, 0, 0.006]).hide(turned(CUISSE), 0.001);
  });
  const shin = stone(j.kneeL, tones, { low: [-0.16, -0.47, -0.17], high: [0.18, 0.17, 0.22], cell: 0.0104, triangles: 3000, twin: j.kneeR }, (b) => {
    const seat = b.placed([LEG_OUT, 0, 0.004]);
    seat.in(deep).hide(ellipsoid(0, 0.0, 0, 0.108, 0.1, 0.112), 0.002);
    GREAVE.forEach((lame, k) => seat.in(k === 1 ? dark : slate).hide(turned(lame), 0.001));
    seat.in(shaded(slate, 1.1)).placed([0, 0, 0.158], [-0.06, 0, 0]).hide(cutPlate(KNEE, 0.034, 0.012, 0.13), 0.001);
  });
  const foot = stone(j.ankleL, tones, { low: [-0.13, -0.19, -0.17], high: [0.16, 0.06, 0.29], cell: 0.0104, triangles: 1500, twin: j.ankleR }, (b) => {
    const seat = b.placed([LEG_OUT * 0.6, 0, 0]);
    seat.in(shaded(dark, 1.2)).hide(hewn([0, -0.152, 0.058], [0.108, 0.023, 0.196], 0.012), 0.001);
    seat.in(shaded(slate, 1.15)).hide(hewn([0, -0.093, 0.16], [0.09, 0.044, 0.083], 0.022), 0.001);
    seat.in(shaded(slate, 0.9)).hide(hewn([0, -0.078, 0.066], [0.1, 0.062, 0.055], 0.02), 0.001);
    seat.in(slate).hide(hewn([0, -0.05, -0.03], [0.104, 0.082, 0.098], 0.03), 0.001);
  });
  const leg = (rims: Rim[]): Rim[] => moved(rims, [LEG_OUT, 0, 0.004]);
  /** the light in a crack down the greave's front: a jagged line, thin at its ends */
  const crack = (): Geometry => {
    const zigzag: Spot[] = [[0.052, -0.13], [0.034, -0.162], [0.058, -0.196], [0.036, -0.232], [0.056, -0.268], [0.04, -0.305], [0.056, -0.332]];
    const spots = rimAlong(zigzag, 0, 4, false);
    const rims = onto(shin.field, spots.map(({ at: { x, y } }) => ({ at: V(x + LEG_OUT, y, 0.14), out: V(0.25, 0, 1).normalize() })), 0.06);
    return band(rims, (i) => 0.002 + 0.01 * Math.sin((i / (rims.length - 1)) * Math.PI) ** 0.5, 0.0045, metal, { closed: false });
  };
  Object.assign(pieces, {
    thigh: thigh.piece, shin: shin.piece, foot: foot.piece,
    'thigh swirls': {
      in: 'stone', on: j.thighL, twin: j.thighR,
      make: () => swirl(thigh.field, { at: [0.13, -0.285, 0.04], out: [1, 0, 0.35], reach: 0.05, begin: 1, spin: -1, tail: 1.2 }, tones.swirl),
    },
    'shin swirls': {
      in: 'stone', on: j.kneeL, twin: j.kneeR,
      make: () => together([
        swirl(shin.field, { at: [0.122, -0.115, 0.075], out: [0.8, 0, 0.6], reach: 0.044, begin: 2, spin: 1, tail: 1.2 }, tones.swirl),
        swirl(shin.field, { at: [0.118, -0.375, 0.07], out: [0.8, 0, 0.62], reach: 0.05, begin: 0.4, spin: -1, tail: 1.4 }, tones.swirl),
        swirl(shin.field, { at: [0.05, -0.375, -0.11], out: [0.3, 0, -1], reach: 0.045, begin: 0.4, spin: 1, tail: 1 }, tones.swirl),
      ]),
    },
    'shin metal': {
      in: 'metal', on: j.kneeL, twin: j.kneeR,
      make: () => {
        const inner = KNEE.map(([x, y]): Spot => [x * 0.88, 0.015 + (y - 0.015) * 0.9]);
        return together([
          band(moved(rimAlong(inner, 0.13, 2), [LEG_OUT, 0, 0.162], [-0.06, 0, 0]), 0.013, 0.007, metal),
          ...(deepstone ? [] : [band(onto(shin.field, leg(rimOf(GREAVE[0], [0.137, -0.182], 26)), 0.02), 0.024, 0.008, metal)]),
        ]);
      },
    },
    ...(deepstone && { 'shin light': { in: 'slit', on: j.kneeL, twin: j.kneeR, make: crack } }),
  } satisfies Pieces);
  return pieces;
}
