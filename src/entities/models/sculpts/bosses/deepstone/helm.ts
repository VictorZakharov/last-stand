// The guardians' helm: a skull of slate under cheek plates that wrap round to its back, a mask folded to a ridge down its
// middle with a dark recess either side, two narrow eyes under a heavy brow, and a crest: the Guardian's tall, a horn
// either side and a blue stone set in it, the Sentinel's a low comb from its brow over to its nape.
import { floats, Geometry, Vec3 } from '../../../../../engine/api/index.ts';
import { band, cutPlate, rimAlong, rimOf, turned, type Rim, type Spot, type Turned } from '../../../form/armour';
import { litAt } from '../../../form/eyes';
import { together } from '../../../form/forged';
import type { Pieces } from '../../../form/pieces';
import { ellipsoid, type Shape } from '../../../sdf';
import type { Guardian, GuardianRig } from './rig';
import { moved, onto, shaded, stone } from './stone';
import type { Tones } from './tones';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** the mask from ahead: its chin's point up to under the brow */
const MASK: Spot[] = [[0, -0.092], [0.036, -0.058], [0.07, -0.01], [0.093, 0.05], [0.097, 0.17], [-0.097, 0.17], [-0.093, 0.05], [-0.07, -0.01], [-0.036, -0.058]];
/** how far ahead the mask's fold stands, and how it falls back to its sides */
const fold = (x: number, y: number): number => 0.196 - 0.62 * Math.abs(x) - 0.12 * Math.max(0, 0.02 - y);
/** the recess either side of its middle slat, his left's: from under the eye down to the chin */
const RECESS: Spot[] = [[0.0115, -0.064], [0.019, -0.058], [0.05, 0.03], [0.069, 0.108], [0.027, 0.1]];

/** A front cut to `outline` whose face lies at `ahead`(x, y), `deep` thick, its edge chamfered. */
function prow(outline: Spot[], ahead: (x: number, y: number) => number, deep: number, cut: number, lean = 0.8): Shape {
  const flat = cutPlate(outline, 9, 0);
  return {
    distance: (x, y, z) => {
      const out = (z - ahead(x, y)) * lean;
      const edge = flat.distance(x, y, -4);
      return Math.max(edge, out, -out - deep, (edge + out + cut) * Math.SQRT1_2, (edge - out - deep + cut) * Math.SQRT1_2);
    },
    centre: [0, 0.1, 0.1], radius: 0.6,
  };
}

/** What's cut out of the mask either side of its slat: `deep` in from its face. */
const recess = (deep: number): Shape => {
  const flat = cutPlate(RECESS, 9, 0);
  return {
    distance: (x, y, z) => Math.max(flat.distance(Math.abs(x), y, -4), (fold(x, y) - deep - z) * 0.8), centre: [0, 0, 0.15], radius: 0.4,
  };
};

const SKULL: Turned = {
  face: [[0.112, -0.055], [0.124, 0], [0.13, 0.09], [0.126, 0.17], [0.108, 0.235], [0.07, 0.28], [0.001, 0.3]], thick: 0, ahead: 1.05, behind: 1.12,
};
const CHEEK: Turned = {
  face: [[0.134, -0.068], [0.143, -0.055], [0.15, 0.03], [0.15, 0.12], [0.142, 0.17]], thick: 0.02, ahead: 1.04, behind: 1.1, arc: [0.6, 2.35],
};

const BROW: Spot[] = [[0, 0.104], [0.05, 0.13], [0.106, 0.15], [0.116, 0.186], [0.09, 0.214], [0, 0.222], [-0.09, 0.214], [-0.116, 0.186], [-0.106, 0.15], [-0.05, 0.13]];
const browed = (x: number, y: number): number => 0.208 - 0.66 * Math.abs(x) - 0.3 * Math.max(0, y - 0.15);
const CREST: Spot[] = [[0, 0.122], [0.05, 0.17], [0.083, 0.222], [0.078, 0.258], [0.052, 0.318], [0.032, 0.39], [0.001, 0.462], [-0.032, 0.39], [-0.052, 0.318], [-0.078, 0.258], [-0.083, 0.222], [-0.05, 0.17]];
const crested = (x: number, y: number): number => 0.23 - 0.36 * Math.abs(x) - 0.42 * (y - 0.12);
const LOW_CREST: Spot[] = [[0, 0.122], [0.038, 0.165], [0.05, 0.215], [0.03, 0.262], [0, 0.31], [-0.03, 0.262], [-0.05, 0.215], [-0.038, 0.165]];
/** a horn, his left, from ahead: its root on the brow, its point up and out */
const HORN: Spot[] = [[0.078, 0.128], [0.112, 0.15], [0.146, 0.182], [0.176, 0.268], [0.205, 0.382], [0.158, 0.325], [0.118, 0.255], [0.088, 0.225]];
const horned = (x: number, y: number): number => 0.14 - 0.5 * (x - 0.09) - 0.3 * (y - 0.15);

/** a line of spots on a front `ahead` of its joint */
const along = (spots: Spot[], ahead: (x: number, y: number) => number, per = 1, closed = false, off = 0): Rim[] => (
  rimAlong(spots, 0, per, closed).map(({ at }) => {
    const h = 0.004;
    const out = V(ahead(at.x - h, at.y) - ahead(at.x + h, at.y), ahead(at.x, at.y - h) - ahead(at.x, at.y + h), 2 * h).normalize();
    return { at: at.setZ(ahead(at.x, at.y) + off), out };
  })
);
/** an outline drawn in by `by` towards `middle` */
const within = (outline: Spot[], [cx, cy]: Spot, by: number): Spot[] => outline.map(([x, y]) => {
  const off = Math.hypot(x - cx, y - cy);
  return [x + ((cx - x) / off) * by, y + ((cy - y) / off) * by];
});

export function helm(kind: Guardian, { j }: GuardianRig, tones: Tones): Pieces {
  const deepstone = kind === 'deepstone';
  const { metal } = tones;
  const shell = stone(j.head, tones, { low: [-0.18, -0.09, -0.27], high: [0.18, 0.4, 0.24], cell: 0.0088, triangles: 2800, rough: 0.7 }, (b) => {
    const back = b.placed([0, 0, -0.012]);
    back.in(tones.dark).hide(turned(SKULL), 0.002);
    for (const side of [1, -1]) {
      const at = side > 0 ? CHEEK : { ...CHEEK, arc: [-CHEEK.arc![1], -CHEEK.arc![0]] as [number, number] };
      back.in(tones.slate).hide(turned(at), 0.001);
    }
    // (a comb over the skull from the brow to the nape: the Sentinel's crest, low behind the Guardian's)
    const [half, out] = deepstone ? [0.02, 0.022] : [0.017, 0.062];
    back.in(shaded(tones.slate, 0.9)).hide({
      distance: (x, y, z) => {
        const r = Math.hypot(y - 0.14, z * 0.93) - (0.152 + out * Math.min(1, Math.max(0, (y + 0.05) / 0.2)));
        return Math.max(r, Math.abs(x) - half, 0.06 - y, (r + Math.abs(x) - half + 0.012) * Math.SQRT1_2);
      },
      centre: [0, 0.18, 0], radius: 0.3,
    }, 0.01);
  });
  const face = stone(j.head, tones, {
    low: [-0.12, -0.11, 0.03], high: [0.12, 0.2, 0.22], cell: 0.0054, triangles: 2500, rough: 0.4,
  }, (b) => {
    b.hide(prow(MASK, fold, 0.11, 0.004, 0.7), 0.001);
    b.in(shaded(tones.deep, 0.8)).cut(recess(0.018), 0.004);
    // (the eyes' openings, dark under the brow)
    for (const side of [1, -1]) {
      b.in(tones.deep).placed([side * 0.05, 0.118, fold(0.05, 0.118)], [0, side * 0.55, side * 0.34]).cut(ellipsoid(0, 0, 0, 0.044, 0.023, 0.018), 0.001);
    }
  });
  const crest = stone(j.head, tones, {
    low: [-0.22, 0.08, 0.02], high: [0.22, deepstone ? 0.48 : 0.34, 0.26], cell: 0.0062, triangles: deepstone ? 3000 : 1600, rough: 0.35,
  }, (b) => {
    b.hide(prow(BROW, browed, 0.05, 0.008), 0.001);
    b.hide(prow(deepstone ? CREST : LOW_CREST, crested, 0.045, 0.008), 0.009);
    if (deepstone) for (const side of [1, -1]) {
      const outline = side > 0 ? HORN : HORN.map(([x, y]): Spot => [-x, y]);
      b.hide(prow(outline, (x, y) => horned(side * x, y), 0.042, 0.008), 0.009);
    }
  });
  const cheekRim = (from: Spot): Rim[] => moved(rimOf({ ...CHEEK, thick: 0 }, from, 12), [0, 0, -0.012]);
  const gem: Spot[] = [[0, 0.055], [-0.032, 0], [0, -0.055], [0.032, 0]];
  const seat: Spot[] = gem.map(([x, y]) => [x, y + 0.258]);
  const sided = (make: () => Geometry): Pieces[string] => ({ in: 'metal', on: j.head, twin: j.head, make });
  const pieces: Pieces = {
    skull: shell.piece,
    mask: face.piece,
    crest: crest.piece,
    eyes: {
      in: 'slit', on: j.head, twin: j.head,
      make: () => {
        // (low and proud of the mask: close up under the brow, they were hidden from the camera over them)
        const spots: Spot[] = [[0.016, 0.092], [0.034, 0.0985], [0.052, 0.107], [0.069, 0.118], [0.086, 0.132]];
        const widths = [0.005, 0.025, 0.029, 0.023, 0.004];
        return band(along(spots, fold, 1, false, 0.003), (i) => widths[i] * 0.9, 0.006, metal, { closed: false });
      },
    },
    ridge: {
      in: 'metal', on: j.head,
      make: () => band(onto(face.field, along([[0, 0.12], [0, 0.03], [0, -0.084]], () => 0.2, 3), 0.03), 0.0145, 0.009, metal, { closed: false }),
    },
    'helm metal': sided(() => together([
      // (along the brow's foot; the cheek plate's front edge and its foot; the horn's outer edge)
      band(along(within([BROW[0], BROW[1], BROW[2], BROW[3], BROW[4]], [0, 0.19], 0.008), browed, 1), 0.0125, 0.0075, metal, { closed: false }),
      band([
        ...[0.165, 0.11, 0.05, -0.01, -0.052].map((y): Rim => moved([rimOf({ ...CHEEK, thick: 0 }, [0.152, y], 40)[5]], [0, 0, -0.012])[0]),
        ...cheekRim([0.143, -0.055]).slice(2),
      ], 0.014, 0.008, metal, { closed: false }),
      ...(deepstone ? [band(along(within(HORN.slice(0, 7), [0.13, 0.24], 0.0085), horned, 1), 0.0125, 0.0075, metal, { closed: false })] : []),
    ])),
    'crest metal': {
      in: 'metal', on: j.head,
      make: () => together([
        band(along(within(deepstone ? CREST : LOW_CREST, [0, 0.23], 0.0085), crested, 1, true), 0.0135, 0.008, metal),
        ...(deepstone ? [band(along(seat, crested, 1, true, 0.001), 0.013, 0.012, metal)] : []),
        ...(deepstone ? [] : [band(Array.from({ length: 16 }, (_, i): Rim => {
          const turn = 0.86 + (i / 15) * 1.72;
          const out = V(0, Math.sin(turn), Math.cos(turn));
          return { at: V(0, 0.14 + out.y * 0.213, out.z * 0.229 - 0.012), out };
        }), 0.02, 0.006, metal, { closed: false })]),
      ]),
    },
  };
  if (deepstone) {
    pieces['crest stone'] = {
      in: 'blue', on: j.head,
      make: () => {
        const middle = V(0, 0.258, crested(0, 0.258) + 0.017);
        const corners = seat.map(([x, y]) => V(x * 0.86, 0.258 + (y - 0.258) * 0.86, crested(x, y) + 0.002));
        return facets(corners, middle);
      },
    };
  }
  return pieces;
}

/** A cut stone: flat facets from its rim up to its middle, its light a crystal's (form/crystals.ts). */
function facets(corners: Vec3[], middle: Vec3): Geometry {
  const [positions, colours, uvs]: number[][] = [[], [], []];
  corners.forEach((corner, k) => {
    const shade = [0.75, 1.1, 0.9, 1.25][k % 4];
    for (const [at, light] of [[corner, 0.4], [corners[(k + 1) % corners.length], 0.4], [middle, 1]] as const) {
      positions.push(at.x, at.y, at.z);
      colours.push(0.2 * shade, 0.62 * shade, 0.8 * shade);
      uvs.push(0.3, litAt(light * shade));
    }
  });
  const cut = new Geometry();
  cut.setAttribute('position', floats(positions, 3));
  cut.setAttribute('color', floats(colours, 3));
  cut.setAttribute('uv', floats(uvs, 2));
  cut.setIndex(positions.map((_, k) => k).slice(0, positions.length / 3));
  cut.computeVertexNormals();
  return cut;
}
