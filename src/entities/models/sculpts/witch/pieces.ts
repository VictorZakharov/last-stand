// The Rift Witch, built whole on her rig: a tall skeleton floating over a torn hem, her horned skull deep in a pointed
// hood, tusks round her neck and a pair of horns on each shoulder, and an orb held between her long bare hands of bone.
import { Material, mergeGeometries, Vec3, type Geometry } from '../../../../engine/api/index.ts';
import * as shapes from '../../../../engine/api/shapes/index.ts';
import { BodyForm } from '../../form/bodyForm';
import { vertebra } from '../../form/bones';
import { atRest, boxOf, netPieces, type FormNet, type Pieces } from '../../form/pieces';
import { bothSides, spikes } from '../../form/spikes';
import { eye, hoodForm, hoodStitch, horns, marks, skullForm, teethRows } from './head';
import { handsForm } from './hands';
import type { Arm } from '../../form/robes';
import * as robes from './robes';
import { ORB_AT, witchRig, type WitchRig } from './rig';
import { BONE, BONES, CORD, HORN } from './tones';
import { charms, cord, hungBones, necklace, tusks } from './trinkets';

/** Her pieces on `rig`, or for the worker on one of their own. */
export const sculpt = (rig: WitchRig = witchRig(new Material())): Pieces => witchPieces(rig);

function witchPieces({ j, skirt, ribbons, orb, orbCore, ringA, ringB }: WitchRig): Pieces {
  const [shoulder, elbow, wrist, head] = atRest(j.root, j.shoulderL, j.elbowL, j.handL, j.head);
  // (her sleeves end halfway down her forearms)
  const arm: Arm = { x: shoulder.x, shoulder: shoulder.y, elbow: elbow.y, wrist: wrist.y + 0.085 };
  const hands = [j.elbowL, j.handL, j.elbowR, j.handR];
  const headNet = (low: Vec3, high: Vec3, net: FormNet['net']): FormNet => (
    { on: [j.head], box: boxOf(low.add(head).toArray(), high.add(head).toArray()), net }
  );
  const handNet = (side: 1 | -1): FormNet => ({
    on: side > 0 ? [j.elbowL, j.handL] : [j.elbowR, j.handR], net: { cell: 0.0036, triangles: 1800, error: 0.0016 },
    box: boxOf([shoulder.x - 0.17, wrist.y - 0.27, -0.18], [shoulder.x + 0.14, wrist.y + 0.17, 0.14], side),
  });
  const joined = (parts: Geometry[]): Geometry => mergeGeometries(parts)!;
  return {
    under: { in: 'robe', on: skirt, make: robes.underSkirt },
    middle: { in: 'robe', on: skirt, make: robes.middleSkirt },
    over: { in: 'robe', on: skirt, make: robes.overSkirt },
    overBands: { in: 'robe', on: skirt, make: () => joined(robes.skirtBands()) },
    bodice: { in: 'robe', on: [j.hips, j.spine, j.chest], make: () => robes.bodice(1.11, 1.335) },
    mantle: { in: 'robe', on: j.chest, make: robes.mantle },
    underMantle: { in: 'robe', on: j.chest, make: robes.underMantle },
    collar: { in: 'robe', on: j.chest, make: robes.collar },
    mantleBand: { in: 'robe', on: j.chest, make: robes.mantleBand },
    sleeveL: { in: 'robe', on: [j.shoulderL, j.elbowL], make: () => robes.sleeve(arm, 1) },
    sleeveR: { in: 'robe', on: [j.shoulderR, j.elbowR], make: () => robes.sleeve(arm, -1) },
    cuffL: { in: 'robe', on: [j.shoulderL, j.elbowL], make: () => robes.cuff(arm, 1) },
    cuffR: { in: 'robe', on: [j.shoulderR, j.elbowR], make: () => robes.cuff(arm, -1) },
    ...Object.fromEntries(ribbons.map((node, i) => [`ribbon${i}`, {
      in: 'robe', on: node, make: () => robes.ribbon([0.6, 0.72, 0.5][i], i + 1),
    }])),
    ...netPieces('robe', [j.head], () => hoodForm(j), {
      hood: headNet(new Vec3(-0.21, -0.1, -0.33), new Vec3(0.21, 0.34, 0.11), { cell: 0.0062, triangles: 3900, error: 0.0018 }),
    }),
    ...netPieces('bone', [j.head], () => skullForm(j), {
      skull: headNet(new Vec3(-0.1, -0.01, -0.06), new Vec3(0.1, 0.225, 0.14), { cell: 0.003, triangles: 3400, error: 0.0007 }),
    }),
    ...netPieces('bone', hands, () => handsForm(j, hands), { handL: handNet(1), handR: handNet(-1) }),
    ...netPieces('bone', [j.neck], () => neckForm(j), {
      neck: { on: [j.neck], box: boxOf([-0.06, head.y - 0.16, -0.1], [0.06, head.y + 0.05, 0.07]), net: { cell: 0.0044, triangles: 560, error: 0.002 } },
    }),
    hoodStitch: { in: 'robe', on: j.head, make: () => hoodStitch(j) },
    marks: { in: 'bone', on: j.head, make: () => marks(j) },
    teeth: { in: 'bone', on: j.head, make: () => teethRows(j) },
    horns: { in: 'bone', on: j.head, make: horns },
    shoulderHorns: { in: 'bone', on: j.chest, make: () => spikes(bothSides([
      {
        at: [0.17, 0.196, -0.016], way: [0.62, 0.78, -0.1], long: 0.225, r: 0.033, hook: [0.1, -0.03, -0.045], curl: [0.02, -0.085, -0.02],
        segments: 11, sides: 8, taper: 0.62,
      },
      {
        at: [0.205, 0.142, -0.012], way: [0.82, 0.57, 0], long: 0.155, r: 0.025, hook: [0.05, -0.01, -0.03], curl: [0.015, -0.06, -0.015],
        segments: 10, sides: 8, taper: 0.62,
      },
    ]), ...HORN) },
    eyes: { in: 'eye', on: j.head, twin: j.head, make: eye },
    tusks: { in: 'bone', on: j.chest, make: () => tusks(robes.mantleLie) },
    necklace: { in: 'gem', on: j.chest, make: () => necklace(robes.mantleLie) },
    sash: { in: 'robe', on: j.hips, make: robes.sash },
    belt: { in: 'gem', on: j.hips, make: () => cord(0.158, 0.138, 0.0085, 17, CORD).translate(0, 0.088, 0) },
    charms: { in: 'gem', on: j.hips, make: charms },
    hungBones: { in: 'bone', on: j.hips, make: hungBones },
    core: { in: 'orb', on: orbCore, make: () => shapes.sphere(0.066, 16, 12) },
    shell: { in: 'shell', on: orb, make: () => shapes.sphere(0.094, 20, 16).translate(...ORB_AT) },
    ring: { in: 'orb', on: ringA, make: () => shapes.torus(0.15, 0.0034, 4, 40) },
    outerRing: { in: 'hem', on: ringB, make: () => shapes.torus(0.185, 0.0026, 4, 44) },
  };
}

/** Her neck: the bones of her back, up into her hood. */
function neckForm(j: WitchRig['j']): BodyForm {
  const form = new BodyForm(j.root, [j.neck]);
  form.size = 0.4;
  const b = form.on(j.neck, BONE);
  for (let i = 0; i < 6; i++) vertebra(b, [0, 0.128 - i * 0.033, 0.012 - 0.005 * i], 0.025, 0.036, BONES);
  return form;
}
