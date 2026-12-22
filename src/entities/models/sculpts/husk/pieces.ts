// The Hollow Husk, sculpted whole on its rig: a gruff old skeleton woken by the crystals in its ribs, more of them
// growing out of its right shoulder and back, a torn brown shawl, linen round one shin, a rope and a
// loincloth on its hips, a broken shackle and its chain on one wrist. Everything is laid in its joint's own frame (m, before the model's scale): +x its
// left, +y up, +z ahead, a limb hanging down -y, its palms turned back and in.
import { Material, Node, Vec3, type Vec3Tuple } from '../../../../engine/api/index.ts';
import * as shapes from '../../../../engine/api/shapes/index.ts';
import type { BodyForm } from '../../form/bodyForm';
import { strand } from '../../form/strand';
import { atRest, boxOf, netPieces, placed, stood, tinted, type FormNet, type Pieces } from '../../form/pieces';
import type { Joints } from '../../rig';
import { lathe, taperTube } from '../../shapes';
import { huskForm } from './body';
import { eyeLight, jawForm, lowerTeeth, marks, upperTeeth } from './head';
import { bound } from './linen';
import { loincloth, mantle, rope, shard, shawl } from './rags';
import { ROPE, huskRig, type HuskRig } from './rig';
import { ROPE as ROPE_TONE } from './tones';

/** Its pieces on `rig`, or for the worker on one of their own. */
export const sculpt = (rig: HuskRig = huskRig(new Material())): Pieces => huskPieces(rig);

function huskPieces({ j, jaw, chain, strips }: HuskRig): Pieces {
  const bones = [
    j.hips, j.spine, j.chest, j.neck, j.head, j.shoulderL, j.elbowL, j.handL, j.shoulderR, j.elbowR, j.handR,
    j.thighL, j.kneeL, j.ankleL, j.thighR, j.kneeR, j.ankleR,
  ];
  let laid: BodyForm | null = null;
  const body = (): BodyForm => (laid ??= huskForm(j, bones));
  const hipsY = j.P.hipY + ROPE.y;
  const [before, behind] = [strips[3], strips[4]];
  return {
    ...netPieces('bone', bones, body, bodyNets(j)),
    ...netPieces('bone', [jaw], () => jawForm(j, jaw), { jaw: jawNet(j, jaw) }),
    upperTeeth: { in: 'bone', on: j.head, make: upperTeeth },
    lowerTeeth: { in: 'bone', on: jaw, make: lowerTeeth },
    marks: { in: 'bone', on: j.head, make: () => marks(j) },
    eyes: { in: 'eye', on: j.head, twin: j.head, make: eyeLight },
    ...crystals(j),
    ...shackle(j, chain),
    shawl: {
      in: 'cloth', on: [j.chest, strips[0], strips[1], strips[2], j.shoulderL, j.shoulderR],
      make: () => shawl().translate(...atRest(j.root, j.chest)[0].toArray()),
    },
    ...netPieces('cloth', [j.chest], () => mantle(j, [j.chest]), { mantle: mantleNet(j) }),
    clothBefore: { in: 'cloth', on: [before], make: () => loincloth(1, hipsY, ROPE.ahead + 0.006, 0.21, 0.47, 0, 4) },
    clothBehind: { in: 'cloth', on: [behind], make: () => loincloth(-1, hipsY, ROPE.behind + 0.006, 0.23, 0.44, 0, 5) },
    legLinen: bandage(j),
    ...Object.fromEntries([0, 1, 2, 3].map((strand) => [`rope${strand}`, {
      in: 'cloth', on: j.hips,
      make: () => {
        const points = rope(ROPE.y + (strand > 1 ? 0.022 : 0), ROPE.wide, ROPE.ahead, ROPE.behind, strand > 1 ? 0.022 : -0.014)[strand % 2].map((p) => new Vec3(...p));
        return tinted(taperTube(points, () => 0.0112, 40, 4), ROPE_TONE);
      },
    }])),
    // (its knot, and its two ends swinging with the cloth before)
    knot: { in: 'cloth', on: before, make: () => tinted(shapes.torus(0.013, 0.0085, 5, 9), ROPE_TONE).translate(0.035, -0.012, 0.016) },
    ...Object.fromEntries([[0.022, 0.17], [0.047, 0.215]].map(([x, long], i) => [`end${i}`, {
      in: 'cloth', on: before,
      make: () => tinted(taperTube(Array.from({ length: 7 }, (_, k) => new Vec3(
        x + 0.006 * Math.sin(k * 1.4 + i), -0.015 - (long * k) / 6, 0.026 + 0.004 * Math.sin(k * 1.1),
      )), (t) => 0.0078 + (t > 0.93 ? 0.004 : 0), 12, 5), ROPE_TONE),
    }])),
  };
}

/** Its linen, wound round its left shin as round a leg: laid on the two bones, it sank between them. */
function bandage(j: Joints): Pieces[string] {
  return {
    in: 'cloth', on: [j.kneeL],
    make: () => {
      const [at] = atRest(j.root, j.kneeL);
      const down = (y: number): Vec3 => at.clone().add(new Vec3(0.013, y, 0.007));
      const leg = strand([down(-0.08).toArray(), down(-0.22).toArray(), down(-0.4).toArray()], [0.043, 0.043, 0.036]);
      return bound((x, y, z) => leg.distance(x, y, z), down(-0.13), down(-0.35), 7, 0.05, 0.3);
    },
  };
}

/** The box its shawl's shoulders are meshed in. */
function mantleNet(j: Joints): FormNet {
  const [{ y, z }] = atRest(j.root, j.chest);
  return { box: boxOf([-0.3, y + 0.05, z - 0.21], [0.3, y + 0.37, z + 0.135]), on: [j.chest], net: { cell: 0.0085, triangles: 2200, error: 0.003 } };
}

/** The box its jaw is meshed in. */
function jawNet(j: Joints, jaw: Node): FormNet {
  const [{ y, z }] = atRest(j.root, jaw);
  return { box: boxOf([-0.09, y - 0.128, z - 0.075], [0.09, y + 0.06, z + 0.155]), on: [jaw], net: { cell: 0.0038, triangles: 1100, error: 0.0014 } };
}

/** The boxes its skeleton is meshed in (m, the body at rest). */
function bodyNets(j: Joints): Record<string, FormNet> {
  const [head, neck, chest, hips, shoulder, elbow, hand, thigh, knee, ankle] = atRest(
    j.root, j.head, j.neck, j.chest, j.hips, j.shoulderL, j.elbowL, j.handL, j.thighL, j.kneeL, j.ankleL,
  );
  const nets: Record<string, FormNet> = {
    skull: { on: [j.head], box: boxOf([-0.13, head.y - 0.03, -0.15], [0.13, head.y + 0.3, 0.16]), net: { cell: 0.0044, triangles: 3600, error: 0.0012 } },
    neck: { on: [j.neck], box: boxOf([-0.08, neck.y - 0.05, -0.21], [0.08, head.y + 0.08, 0.06]), net: { cell: 0.0046, triangles: 1000, error: 0.0018 } },
    cage: { on: [j.chest, j.spine], box: boxOf([-0.25, chest.y - 0.2, -0.185], [0.25, neck.y + 0.05, 0.17]), net: { cell: 0.0054, triangles: 5600, error: 0.0024 } },
    pelvis: { on: [j.hips], box: boxOf([-0.18, hips.y - 0.12, -0.15], [0.18, hips.y + 0.15, 0.11]), net: { cell: 0.0062, triangles: 1300, error: 0.003 } },
  };
  for (const side of [1, -1] as const) {
    const name = side > 0 ? 'L' : 'R';
    const [upper, lower, palm] = side > 0 ? [j.shoulderL, j.elbowL, j.handL] : [j.shoulderR, j.elbowR, j.handR];
    const [femur, shank, foot] = side > 0 ? [j.thighL, j.kneeL, j.ankleL] : [j.thighR, j.kneeR, j.ankleR];
    const limb = (node: Node, low: Vec3Tuple, high: Vec3Tuple, triangles: number, cell = 0.0055, error = 0.0024): FormNet => (
      { on: [node], box: boxOf(low, high, side), net: { cell, triangles, error } }
    );
    nets[`humerus${name}`] = limb(upper, [shoulder.x - 0.07, elbow.y - 0.03, -0.07], [shoulder.x + 0.07, shoulder.y + 0.06, 0.07], 460);
    nets[`forearm${name}`] = limb(lower, [elbow.x - 0.07, hand.y - 0.015, -0.07], [elbow.x + 0.07, elbow.y + 0.045, 0.07], 620, 0.0048);
    nets[`hand${name}`] = limb(palm, [hand.x - 0.17, hand.y - 0.28, -0.17], [hand.x + 0.13, hand.y + 0.04, 0.12], 1700, 0.0038, 0.0018);
    nets[`thigh${name}`] = limb(femur, [thigh.x - 0.09, knee.y - 0.03, -0.08], [thigh.x + 0.12, thigh.y + 0.06, 0.09], 560, 0.006);
    nets[`shin${name}`] = limb(shank, [knee.x - 0.08, ankle.y - 0.03, -0.08], [knee.x + 0.08, knee.y + 0.03, 0.08], 620, 0.0052);
    nets[`foot${name}`] = limb(foot, [ankle.x - 0.1, -0.02, -0.11], [ankle.x + 0.12, ankle.y + 0.04, 0.22], 1300, 0.0042, 0.002);
  }
  return nets;
}

/** the crystals: the joint each stands on ('c'hest, right 's'houlder, right 'e'lbow), where (m), which way, and its
 *  length and width (m) */
const CRYSTALS: ['c' | 's' | 'e', Vec3Tuple, Vec3Tuple, number, number][] = [
  ['s', [-0.012, 0.012, 0.0], [-0.62, 1, 0.12], 0.25, 0.062], ['s', [-0.026, -0.004, -0.02], [-1, 0.62, -0.25], 0.19, 0.05],
  ['s', [0.024, 0.018, -0.022], [-0.12, 1, -0.3], 0.2, 0.052], ['s', [-0.018, -0.012, 0.022], [-0.9, 0.5, 0.75], 0.12, 0.038],
  ['c', [-0.012, 0.19, -0.105], [0.08, 0.9, -0.75], 0.34, 0.072], ['c', [-0.075, 0.18, -0.11], [-0.2, 0.75, -1], 0.24, 0.056],
  ['c', [0.052, 0.17, -0.112], [0.35, 0.8, -0.9], 0.25, 0.056], ['c', [-0.13, 0.19, -0.095], [-0.45, 1, -0.6], 0.2, 0.05],
  ['c', [-0.045, 0.1, -0.115], [-0.25, 0.35, -1], 0.19, 0.05], ['c', [0.03, 0.08, -0.112], [0.2, 0.15, -1], 0.15, 0.044],
  ['c', [-0.105, 0.09, -0.108], [-0.6, 0.3, -1], 0.13, 0.04],
  // (the heart of it, among its ribs)
  ['c', [0.012, -0.03, 0.0], [0.12, 1, 0.1], 0.2, 0.066], ['c', [-0.03, 0.0, 0.012], [-0.5, 0.9, 0.25], 0.13, 0.046],
  ['c', [0.045, 0.0, 0.004], [0.62, 0.8, 0.15], 0.12, 0.044], ['c', [0.0, 0.0, -0.025], [-0.1, 0.8, -0.6], 0.12, 0.042],
  ['e', [-0.02, -0.075, -0.012], [-1, 0.35, -0.35], 0.13, 0.04], ['e', [-0.014, -0.12, -0.016], [-0.8, 0.1, -0.7], 0.08, 0.028],
];

function crystals(j: Joints): Pieces {
  const stands = { c: j.chest, s: j.shoulderR, e: j.elbowR };
  return Object.fromEntries(CRYSTALS.map(([on, at, way, long, wide], i) => [`crystal${i}`, {
    in: 'crystal', on: stands[on], make: () => stood(shard(long, wide, 31 + i * 7), at, way, i * 1.3),
  }]));
}

/** A broken shackle on the left wrist, its chain swinging free. */
function shackle(j: Joints, chain: Node[]): Pieces {
  const y = -j.P.foreL + 0.045;
  const cuff: [number, number][] = [[0.032, -0.0175], [0.0405, -0.0185], [0.0425, -0.016], [0.0425, 0.016], [0.0405, 0.0185], [0.032, 0.0175]];
  const rivets = [0.9, -0.9, 2.2, -2.2].map((turn, i) => [`rivet${i}`, {
    in: 'iron', on: j.elbowL,
    make: () => placed(shapes.sphere(0.0052, 6, 4), [Math.sin(turn) * 0.0425, y, Math.cos(turn) * 0.0425]),
  }]);
  const links = chain.map((link, i) => [`link${i}`, {
    in: 'iron', on: link,
    make: () => placed(shapes.torus(0.021, 0.0062, 5, 10).scale(0.78, 1.5, 1), [0, -0.028, 0], [0, i % 2 ? Math.PI / 2 : 0, 0]),
  }]);
  return {
    cuff: { in: 'iron', on: j.elbowL, make: () => placed(lathe(cuff, 16), [0, y, 0]) },
    hasp: { in: 'iron', on: j.elbowL, make: () => placed(shapes.box(0.02, 0.026, 0.018), [0, y, -0.045]) },
    ...Object.fromEntries(rivets),
    ...Object.fromEntries(links),
  };
}
