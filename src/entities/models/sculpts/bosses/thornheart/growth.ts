// What grows on the Elder Thornheart (m): a crown of great branches in leaf and in yellow blossom, moss heaped over its
// shoulders with ivy trailing from it, a rope of moss knotted round its waist over a skirt of it, bracket fungi over its
// hip, the heart in its cage of roots and the thorns that ring it.
import { Vec3, type Geometry, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import { mulberry } from '../../../../../util';
import type { Tone } from '../../../form/bodyForm';
import { litAt } from '../../../form/eyes';
import { sprigs } from '../../../form/moss';
import { shelf } from '../../../form/fungi';
import { met } from '../../../form/laid';
import { locks, type Lock } from '../../../form/locks';
import { placed, stood, tinted } from '../../../form/pieces';
import { mixed } from '../../../form/robes';
import { lathe, taperTube } from '../../../shapes';
import type { Field } from '../../../surfaceNets';
import { boughs, ivyLeaf, joined, mossy, POINTED, type Bough, type Cushion } from '../../barkhulk/growth';
import { MOSS, MOSS_TIPS, PALE, WOOD } from '../../barkhulk/tones';
import { HOLLOW } from './body';
import { CROWN } from './crown';

const crown = (): Bough => boughs(CROWN, 3, POINTED, 0.075);
export const crownWood = (): Geometry => joined(crown().wood);
export const crownLeaves = (): Geometry => joined(crown().leaves);

const PETAL: Tone = [0.6, 0.72, 0.06];
const PETAL_ROOT: Tone = [0.32, 0.4, 0.02];
/** Its blossoms (the head's space): where each is and the way it looks. */
const BLOSSOMS: [Vec3Tuple, Vec3Tuple][] = [
  [[0.004, 0.6, -0.065], [0.05, 0.6, 1]], [[0.245, 0.45, -0.01], [0.3, 0.3, 1]], [[-0.262, 0.455, -0.005], [-0.3, 0.35, 1]],
  [[0.5, 0.3, 0.06], [0.5, 0.3, 1]], [[-0.605, 0.32, 0.03], [-0.5, 0.4, 1]], [[0.19, 0.55, -0.26], [0.3, 0.5, -1]], [[-0.17, 0.54, -0.28], [-0.3, 0.5, -1]],
];
/** A blossom of three rings of petals, its face up along +y. */
function blossom(r: number): Geometry {
  const petals: Geometry[] = [];
  for (const [count, out, up, long] of [[10, 0.0, 0.2, 1], [8, 0.02, 0.75, 0.72], [5, 0.0, 1.25, 0.42]]) {
    for (let k = 0; k < count; k++) {
      const turn = ((k + out * 9) / count) * Math.PI * 2;
      const petal = lathe([[0.001, 0], [0.2 * r, 0.36 * long * r], [0.23 * r, 0.7 * long * r], [0.001, long * r]], 4).scale(1, 1, 0.42);
      tinted(petal, PETAL);
      const { position, color, uv } = petal.attributes;
      for (let i = 0; i < position.count; i++) {
        const share = position.getY(i) / (long * r);
        color.setXYZ(i, ...mixed(PETAL_ROOT, PETAL, share));
        uv.setXY(i, 0, litAt(0.05 + 0.2 * share));
      }
      petals.push(petal.rotateX(Math.PI / 2 - up).rotateY(turn));
    }
  }
  return joined(petals);
}
export const blossoms = (): Geometry => joined(BLOSSOMS.map(([at, way], i) => stood(blossom(0.052 + 0.006 * (i % 3)), at, way, i)));

const MANTLE: Cushion[] = [
  [[0.24, 0.32, -0.08], [0.2, 0.1, 0.19]], [[-0.24, 0.32, -0.08], [0.2, 0.1, 0.19]], [[0.0, 0.36, -0.2], [0.21, 0.11, 0.14]],
  [[0.17, 0.23, -0.235], [0.17, 0.15, 0.09]], [[-0.16, 0.22, -0.24], [0.18, 0.15, 0.09]],
];
const SHOULDER: Cushion[] = [
  [[0.02, 0.105, 0.01], [0.19, 0.105, 0.18]], [[0.13, 0.045, 0.02], [0.105, 0.11, 0.15]], [[0.06, 0.04, -0.12], [0.13, 0.12, 0.09]],
  [[0.04, 0.05, 0.12], [0.14, 0.09, 0.08]],
];
const TOP: Cushion[] = [[[0, 0.215, -0.045], [0.12, 0.034, 0.1]], [[0.01, 0.13, -0.12], [0.11, 0.09, 0.055]]];
export const mantle = mossy(MANTLE, 1900, 5, 0.034, 5);
export const shoulderMoss = mossy(SHOULDER, 1100, 9, 0.034, 5);
export const crownMoss = mossy(TOP, 200, 13);

/** The ivy trailing from the moss on a shoulder, and a sprig of it winding down the forearm. */
export function shoulderIvy(): Geometry {
  const random = mulberry(37);
  return joined(Array.from({ length: 30 }, (_, i) => {
    const turn = -0.55 + (i / 29) * 3.4;
    const down = random();
    const at = new Vec3(0.05 + Math.sin(turn) * 0.2, 0.0 - down * 0.13 + 0.03 * Math.sin(i * 2.1), Math.cos(turn) * 0.2);
    return ivyLeaf(at, turn, 0.062 + random() * 0.03, random);
  }));
}
export function armIvy(): Geometry {
  const random = mulberry(43);
  return joined(Array.from({ length: 22 }, (_, i) => {
    const turn = 0.5 + (i / 21) * 3.6 + (random() - 0.5) * 0.3;
    const y = -0.05 - (i / 21) * 0.33;
    const r = 0.165 - 0.05 * (i / 21) ** 2;
    return ivyLeaf(new Vec3(0.015 + Math.sin(turn) * r, y, Math.cos(turn) * r), turn, 0.05 + random() * 0.026, random);
  }));
}

const BELT_Y = 0.12;
/** A place round its waist (the hips' space): `turn` round from ahead, `off` m out from its hide, `y` high. */
export type Waist = (turn: number, off: number, y: number) => Vec3;
const AROUND = 48;
/** Its waist as its body `field` is at the belt's height (`hips` their joint in the field's space): on a round of its
 *  own the rope sank into the belly. */
export function waistOf(field: Field, hips: Vec3): Waist {
  const reach = (turn: number): number => Math.max(...[-0.035, 0, 0.035].map((up) => {
    const middle = new Vec3(0, BELT_Y + up, 0).add(hips);
    const from = middle.clone().add(new Vec3(Math.sin(turn) * 0.6, 0, Math.cos(turn) * 0.6));
    return met(field, from, middle)?.distanceTo(middle) ?? 0.25;
  }));
  let far = Array.from({ length: AROUND }, (_, i) => reach((i / AROUND) * Math.PI * 2));
  // (bridging the grooves between its roots)
  for (let pass = 0; pass < 3; pass++) {
    far = far.map((own, i) => Math.max(own, (far[(i + 1) % AROUND] + far[(i + AROUND - 1) % AROUND]) / 2));
  }
  return (turn, off, y) => {
    const at = ((turn / (Math.PI * 2)) * AROUND + AROUND) % AROUND;
    const [low, share] = [Math.floor(at), at % 1];
    const r = far[low] * (1 - share) + far[(low + 1) % AROUND] * share + off;
    return new Vec3(Math.sin(turn) * r, y, Math.cos(turn) * r);
  };
}
/** Its rope of moss: three strands twisted round one another, tied before it, two ends hanging. */
export function belt(round: Waist): Geometry {
  const ahead = round(0, 0, 0).z;
  const strands = [0, 1, 2].map((k) => {
    const points = Array.from({ length: 49 }, (_, i) => {
      const turn = (i / 48) * Math.PI * 2;
      const twist = turn * 7 + (k / 3) * Math.PI * 2;
      return round(turn, 0.032 + 0.021 * Math.cos(twist), BELT_Y + 0.026 * Math.sin(twist));
    });
    return tinted(taperTube(points, () => 0.03, 60, 5), k === 1 ? MOSS_TIPS[2] : MOSS);
  });
  const tie = (points: Vec3Tuple[], r: number, tone: Tone): Geometry => (
    tinted(taperTube(points.map(([x, y, z]) => new Vec3(x, y, ahead + z)), (t) => r * (1 - 0.35 * t), 10, 6), tone)
  );
  const knot = [
    tie([[-0.05, BELT_Y + 0.03, 0.045], [0.0, BELT_Y + 0.02, 0.075], [0.05, BELT_Y - 0.03, 0.047]], 0.036,
      MOSS_TIPS[2]),
    tie([[0.05, BELT_Y + 0.03, 0.043], [0.0, BELT_Y, 0.08], [-0.05, BELT_Y - 0.03, 0.045]], 0.034, MOSS),
    tie([[0.02, BELT_Y - 0.02, 0.06], [0.05, BELT_Y - 0.11, 0.055], [0.045, BELT_Y - 0.22, 0.03]], 0.031, MOSS_TIPS[2]),
    tie([[-0.02, BELT_Y - 0.02, 0.06], [-0.045, BELT_Y - 0.09, 0.055], [-0.06, BELT_Y - 0.17, 0.035]], 0.031, MOSS),
  ];
  const rope = joined([...strands, ...knot]);
  return joined([rope, sprigs(rope, { count: 900, long: 0.026, wide: 0.008, stand: 0.5, root: MOSS, tips: MOSS_TIPS, seed: 3 })]);
}
/** The skirt under it: moss hanging in tongues, longest before it, ivy among them. */
export function skirt(round: Waist): Geometry {
  const random = mulberry(53);
  const list: Lock[] = [];
  const leaves: Geometry[] = [];
  for (let i = 0; i < 120; i++) {
    const turn = (i / 120) * Math.PI * 2 + random() * 0.08;
    const [s, c] = [Math.sin(turn), Math.cos(turn)];
    const long = (0.13 + 0.09 * Math.max(0, c) ** 3) * (0.65 + random() * 0.7);
    const from = round(turn, 0.02 + random() * 0.016, BELT_Y - 0.02);
    const to = round(turn + (random() - 0.5) * 0.12, 0.012, BELT_Y - 0.03 - long);
    list.push({
      from: from.toArray() as Vec3Tuple, to: to.toArray() as Vec3Tuple, out: [s, 0.1, c], wide: 0.017 + random() * 0.014, bulge: 0.012, wave: 0.012,
      hook: (random() - 0.5) * 0.6,
    });
    if (i % 5 === 0) leaves.push(ivyLeaf(round(turn, 0.04, BELT_Y - 0.07 - random() * 0.07), turn, 0.055 + random() * 0.025, random));
  }
  const tips = [MOSS_TIPS[2], MOSS, MOSS_TIPS[0]];
  return joined([locks(list, { root: [0.03, 0.045, 0.006], tips, seed: 21, steps: 5, waves: 0.8 }), ...leaves]);
}

/** Brackets up its left flank over the belt: how far round from ahead (rad), how high (the spine's space), how wide. */
const BRACKETS: [turn: number, y: number, r: number][] = [
  [0.98, 0.21, 0.145], [1.24, 0.15, 0.13], [0.7, 0.14, 0.12], [1.1, 0.295, 0.105],
];
/** Each with over half of it and its stalk in its body `field` (`spine` its joint there): stood by it, they hung in the
 *  air. */
export const brackets = (field: Field, spine: Vec3): Geometry => joined(BRACKETS.map(([turn, y, r], i) => {
  const way = new Vec3(Math.sin(turn), 0, Math.cos(turn));
  const middle = new Vec3(0, y, 0).add(spine);
  const far = met(field, middle.clone().addScaledVector(way, 0.6), middle)?.distanceTo(middle) ?? 0.28;
  const at = way.clone().multiplyScalar(far - r * 0.24);
  return placed(shelf(r), [at.x, y, at.z], [way.z * 0.14, i * 2, -way.x * 0.14]);
}));

/** Its heart: a ball of light turning in on itself (its own joint's space), bright along a spiral. */
export function heart(): Geometry {
  const r = 0.128;
  const [rows, cols] = [34, 40];
  const profile = Array.from({ length: rows + 1 }, (_, k): [number, number] => {
    const up = (k / rows) * 2.05;
    return [Math.max(0.0005, Math.sin(up) * r), Math.cos(up) * r];
  });
  // (its pole ahead)
  const ball = tinted(lathe(profile.reverse(), cols), 1).rotateX(Math.PI / 2);
  const { position, color, uv } = ball.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i) / r, position.getY(i) / r, position.getZ(i) / r];
    const out = Math.acos(Math.min(1, Math.max(-1, z)));
    const arm = 0.5 + 0.5 * Math.cos(out * 13 - Math.atan2(y, x));
    const light = Math.min(1, arm ** 2 * (1 - 0.25 * out) + 0.75 * Math.max(0, 1 - out * 3.2));
    color.setXYZ(i, ...mixed([0.17, 0.2, 0.006], [0.75, 0.74, 0.12], light));
    uv.setXY(i, 0, litAt(0.03 + 0.3 * light));
  }
  return ball;
}

/** The roots across it (the chest's space), each from the hollow's rim over the heart to the rim again. */
const CAGE: [from: number, to: number, off: number, r: number][] = [
  [-2.4, 0.5, 0.3, 0.0205], [2.55, -0.62, -0.2, 0.018], [-1.3, 1.75, -0.28, 0.019], [0.95, 3.05, 0.45, 0.0155], [-0.25, -2.95, 0.62, 0.0145],
];
export const cage = (): Geometry => joined(CAGE.map(([from, to, off, r], i) => {
  const { at, half } = HOLLOW;
  const rim = (turn: number): Vec3 => new Vec3(at[0] + Math.sin(turn) * half[0] * 1.2, at[1] + Math.cos(turn) * half[1] * 1.2, HOLLOW.front - 0.045);
  const [a, b] = [rim(from), rim(to)];
  const aside = new Vec3(-(b.y - a.y), b.x - a.x, 0).normalize();
  const points = Array.from({ length: 9 }, (_, k) => {
    const t = k / 8;
    const lift = Math.sin(t * Math.PI);
    const point = a.clone().lerp(b, t).addScaledVector(aside, off * half[0] * lift);
    const [x, y] = [(point.x - at[0]) / 0.165, (point.y - at[1]) / 0.165];
    // (over the ball, whatever its beat)
    // (each end sunk in the rim, where its cut shows from no side)
    if (k > 0 && k < 8) point.z = Math.max(HOLLOW.front - 0.005, at[2] + 0.165 * Math.sqrt(Math.max(0, 1 - x * x - y * y)) + 0.004 * i);
    return point;
  });
  return tinted(taperTube(points, (t) => r * (1.3 - 0.45 * Math.sin(t * Math.PI)), 16, 6), i % 2 ? PALE : WOOD);
}));

/** A thorn of the ring round it: a curved blade along +y, green at its foot and pale at its point. */
export function thorn(): Geometry {
  const long = 0.36;
  const points = Array.from({ length: 6 }, (_, k) => {
    const t = k / 5;
    return new Vec3(0, (t - 0.5) * long, 0.075 * Math.sin(t * Math.PI) - 0.037);
  });
  const blade = tinted(taperTube(points, (t) => 0.0165 * (0.08 + 0.92 * Math.min(1, t / 0.3) ** 0.7) * (1 - 0.94 * Math.max(0, (t - 0.3) / 0.7) ** 1.5), 12, 6), 1).scale(1, 1, 1.2);
  const { position, color, uv } = blade.attributes;
  for (let i = 0; i < position.count; i++) {
    const share = position.getY(i) / long + 0.5;
    color.setXYZ(i, ...mixed([0.13, 0.22, 0.02], [0.55, 0.68, 0.16], share));
    uv.setXY(i, 0, litAt(0.06 + 0.2 * share));
  }
  return blade;
}

