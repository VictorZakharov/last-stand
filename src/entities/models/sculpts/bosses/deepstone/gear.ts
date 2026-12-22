// What grows on the guardians and hangs from them: the crystals out of their backs, shoulders and forearms, the
// lanterns at the Guardian's belt on their chains, and the stone a Sentinel tears up to throw.
import { Vec3, type Geometry, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import * as shapes from '../../../../../engine/api/shapes/index.ts';
import { crystals, type Crystal } from '../../../form/crystals';
import { chain, together } from '../../../form/forged';
import { placed, tinted, type Pieces } from '../../../form/pieces';
import { ellipsoid } from '../../../sdf';
import { lathe, taperTube } from '../../../shapes';
import { LANTERN_HANG, type Guardian, type GuardianRig } from './rig';
import { hewn, stone } from './stone';
import { BLUE, VIOLET, type Tones } from './tones';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** a cluster: a great crystal at `at` along `way`, and lesser ones about its foot, each leaning its own way */
function cluster(at: Vec3Tuple, way: Vec3Tuple, long: number, r: number, lesser: [Vec3Tuple, number][] = []): Crystal[] {
  return [
    { at, way, long, r, foot: 0.1, neck: 0.66 },
    ...lesser.map(([lean, share]): Crystal => ({
      at: at.map((value, axis) => value + lean[axis] * r * 0.9) as Vec3Tuple,
      way: way.map((value, axis) => value + lean[axis] * 0.42) as Vec3Tuple, long: long * share, r: r * (0.35 + share * 0.5), foot: 0.1, neck: 0.62,
    })),
  ];
}

export function gear(kind: Guardian, { j, lanterns, held }: GuardianRig, tones: Tones): Pieces {
  const deepstone = kind === 'deepstone';
  const { metal } = tones;
  const blue = (list: Crystal[], seed: number): Geometry => crystals(list, { ...BLUE, glow: [0.25, 0.95], seed });
  const violet = (list: Crystal[], seed: number): Geometry => crystals(list, { ...VIOLET, glow: [0.25, 0.95], seed });
  const pieces: Pieces = {
    'arm crystals': {
      in: 'blue', on: j.elbowL, twin: j.elbowR,
      make: () => blue([
        ...cluster([0.118, -0.16, 0.012], [0.92, 0.4, -0.1], 0.17, 0.034, [[[0.1, -1, 0.5], 0.62], [[0, 0.5, -1], 0.45]]),
      ], 31),
    },
    'shoulder crystals': {
      in: 'blue', on: j.shoulderL, twin: j.shoulderR,
      make: () => blue(cluster([0.15, 0.105, -0.05], [0.72, 0.6, -0.36], deepstone ? 0.23 : 0.19, 0.04, [[[0.5, -0.2, -1], 0.6]]), 33),
    },
  };
  if (deepstone) {
    pieces['back crystals'] = {
      in: 'blue', on: j.chest, twin: j.chest,
      make: () => blue(cluster([0.13, 0.2, -0.13], [0.34, 0.87, -0.36], 0.58, 0.072, [[[0.6, 0, -1], 0.52], [[-1, 0, -0.5], 0.4]]), 35),
    };
    pieces['back violets'] = {
      in: 'violet', on: j.chest, twin: j.chest,
      make: () => violet(cluster([0.2, 0.18, -0.135], [0.7, 0.66, -0.4], 0.43, 0.06, [[[0.3, 0.3, -1], 0.6]]), 37),
    };
    pieces['shoulder violets'] = {
      in: 'violet', on: j.shoulderL, twin: j.shoulderR,
      make: () => violet(cluster([0.055, 0.135, -0.06], [0.5, 0.75, -0.42], 0.27, 0.05, [[[-0.7, 0, -0.5], 0.66]]), 39),
    };
  }

  // the arms its lanterns hang from, bracketed to the belt (they hung from nothing, clear of it)
  if (lanterns.length) {
    pieces['lantern arms'] = {
      in: 'metal', on: j.hips, twin: j.hips,
      make: () => {
        const { x, y, z } = LANTERN_HANG;
        const arm = taperTube([V(x - 0.075, 0.012, z), V(x - 0.03, 0.034, z), V(x, 0.03, z), V(x + 0.004, y + 0.012, z)],
          (t) => 0.0115 - 0.004 * t, 9, 6);
        const plate = placed(shapes.box(0.016, 0.062, 0.05).toNonIndexed(), [x - 0.07, 0.012, z], [0, 0.2, 0]);
        return together([tinted(arm, metal.flat), tinted(plate, metal.flat)]);
      },
    };
  }

  // a lantern: a roof and a floor of gold, six posts, a crystal of its light within, hung on links from the belt
  lanterns.forEach((hang, i) => {
    const post = (k: number): Geometry => {
      const turn = (k / 6) * Math.PI * 2;
      return placed(tinted(shapes.box(0.0075, 0.078, 0.0075).toNonIndexed(), metal.flat), [Math.sin(turn) * 0.0305, -0.133, Math.cos(turn) * 0.0305], [0, turn, 0]);
    };
    pieces[`lantern metal${i}`] = {
      in: 'metal', on: hang,
      make: () => together([
        chain([V(0, 0.006, 0), V(0, -0.068, 0)], 0.03, 0.0042, metal.worn),
        tinted(flatSided([[0.034, -0.098], [0.043, -0.096], [0.041, -0.088], [0.022, -0.074], [0.01, -0.066], [0.001, -0.064]]), metal.flat),
        tinted(flatSided([[0.001, -0.196], [0.018, -0.194], [0.036, -0.184], [0.041, -0.176], [0.034, -0.17]]), metal.flat),
        ...Array.from({ length: 6 }, (_, k) => post(k)),
      ]),
    };
    pieces[`lantern light${i}`] = {
      in: 'core', on: hang, make: () => flatSided([[0.001, -0.17], [0.02, -0.156], [0.024, -0.13], [0.018, -0.108], [0.001, -0.096]]),
    };
  });

  // the stone in a Sentinel's fist: torn up in one lump, its light in its cracks, crystals out of it
  if (held) {
    const lump = stone(held, tones, { low: [-0.2, -0.18, -0.21], high: [0.2, 0.18, 0.21], cell: 0.015, triangles: 700 }, (b) => {
      b.in(tones.dark).placed([0, 0, 0], [0.4, 0.3, 0.2]).hide(hewn([0, 0, 0], [0.14, 0.12, 0.15], 0.075), 0.004);
      b.placed([0.05, 0.03, 0.02], [0.9, 1.2, 0.4]).hide(ellipsoid(0, 0, 0, 0.12, 0.1, 0.13), 0.01);
    });
    pieces['held stone'] = lump.piece;
    pieces['held crystals'] = {
      in: 'blue', on: held,
      make: () => blue([[0.3, 0.9, 0.3], [-0.9, 0.2, 0.5], [0.5, -0.7, -0.6]].map((way): Crystal => (
        { at: way.map((value) => value * 0.09) as Vec3Tuple, way: way as Vec3Tuple, long: 0.15, r: 0.045, foot: 0.1 }
      )), 41),
    };
    pieces['held light'] = {
      in: 'slit', on: held,
      make: () => together([[0.3, 0.2], [1.2, 1.4], [-0.6, 2.4]].map(([x, z]) => placed(shapes.box(0.29, 0.012, 0.22).toNonIndexed(), [0, 0, 0], [x, z, 0.5]))),
    };
  }
  return pieces;
}

/** a six-sided turned piece, each side flat */
function flatSided(profile: [number, number][]): Geometry {
  const cut = lathe(profile, 6).toNonIndexed();
  cut.computeVertexNormals();
  return cut;
}

