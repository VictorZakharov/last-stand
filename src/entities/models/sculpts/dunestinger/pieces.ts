// The Dunestinger, sculpted whole on its rig: a scorpion the size of a cart stood up on two legs, plated in rust-red shell,
// a tail of beads arched over its head with venom in its sting, two great pincers. Its parts are body.ts and shell.ts,
// each in its joint's own frame.
import { Material, type Node } from '../../../../engine/api/index.ts';
import { BodyForm } from '../../form/bodyForm';
import { bodyNets, limbsOf } from '../../form/bodyNets';
import { smooth } from '../../form/cloth';
import { atRest, boxOf, netPieces, type FormNet, type Pieces } from '../../form/pieces';
import { noise3 } from '../../shapes';
import { arm, eye, headOf, leg, littleEye, trunk } from './body';
import { dunestingerRig, type StingerRig } from './rig';
import * as shell from './shell';

/** Its pieces on `rig`, or for the worker on one of their own. */
export const sculpt = (rig: StingerRig = dunestingerRig(new Material())): Pieces => stingerPieces(rig);

function stingerPieces({ j, jaw, pincerL, pincerR, tail, small }: StingerRig): Pieces {
  const { trunk: middle, arms, legs } = limbsOf(j);
  const bones = [...middle, j.head, ...arms, ...legs];
  const [head] = atRest(j.root, j.head);
  const cut = bodyNets(j, {
    trunk: [0.6, 0.37, 0.3], hips: [0.32, 0.3, 0.25], arm: [0.26, 0.58, 0.15], hand: [0.2, 0.26, 0.62, 0.14, 0.14], leg: [0, 0.32, 0.15],
    foot: [0.12, 0.29], over: 0.09, neck: 0.12, triangles: { trunk: 4200, hips: 1700, arm: 620, hand: 1150, shin: 620, foot: 760 }, cell: 0.0088,
  });
  const nets: Record<string, FormNet> = {
    ...cut, head: { on: [j.head], box: boxOf([-0.25, head.y - 0.06, head.z - 0.17], [0.25, head.y + 0.24, head.z + 0.24]), net: { cell: 0.0072, triangles: 4200, error: 0.0016 } },
  };
  return {
    ...netPieces('shell', bones, () => stingerForm(j, bones), nets),
    eyes: { in: 'eye', on: j.head, twin: j.head, make: eye },
    littleEyes: { in: 'eye', on: j.head, twin: j.head, make: littleEye },
    nippers: { in: 'horn', on: jaw, make: shell.nippers },
    // (laid with their backs up, and arched over its head by the pose: their backs are its outside there, so turned over)
    ...Object.fromEntries(tail.map((node, i) => [`link${i}`, { in: 'horn', on: node, make: () => shell.link(i).rotateZ(Math.PI) }])),
    ...Object.fromEntries(tail.map((node, i) => [`thorns${i}`, { in: 'horn', on: node, make: () => shell.linkThorns(i).rotateZ(Math.PI) }])),
    bulb: { in: 'horn', on: tail[tail.length - 1], make: () => shell.bulb().rotateZ(Math.PI) },
    hook: { in: 'horn', on: tail[tail.length - 1], make: () => shell.stingHook().rotateZ(Math.PI) },
    venom: { in: 'venom', on: tail[tail.length - 1], make: () => shell.venom().rotateZ(Math.PI) },
    fingers: { in: 'horn', on: pincerL, twin: pincerR, make: shell.finger },
    palmTeeth: { in: 'horn', on: j.handL, twin: j.handR, make: shell.palmTeeth },
    foreLegs: { in: 'horn', on: small[0], twin: small[1], make: () => shell.smallLeg(1) },
    hindLegs: { in: 'horn', on: small[2], twin: small[3], make: () => shell.smallLeg(-1) },
    shoulderThorns: { in: 'horn', on: j.chest, twin: j.chest, make: shell.shoulderThorns },
    elbowThorns: { in: 'horn', on: j.elbowL, twin: j.elbowR, make: shell.elbowThorn },
    kneeThorns: { in: 'horn', on: j.kneeL, twin: j.kneeR, make: shell.kneeThorn },
  };
}

function stingerForm(j: StingerRig['j'], bones: Node[]): BodyForm {
  const form = new BodyForm(j.root, bones);
  form.size = 1.3;
  headOf(form, j);
  trunk(form, j);
  arm(form, j.shoulderL, j.elbowL, j.handL, 1);
  arm(form, j.shoulderR, j.elbowR, j.handR, -1);
  leg(form, j.thighL, j.kneeL, j.ankleL, 1);
  leg(form, j.thighR, j.kneeR, j.ankleR, -1);
  const coarse = noise3(97), fine = noise3(41);
  const hipY = j.P.hipY;
  /** the rings of its belly, ahead alone */
  const ring = (x: number, y: number, z: number): number => (y > hipY - 0.1 && y < hipY + 0.34
    ? Math.max(0, Math.cos(((y - hipY) / 0.085) * Math.PI * 2)) ** 3 * smooth(0.02, 0.1, z) * smooth(0.3, 0.22, Math.abs(x)) : 0);
  form.lumps = (x, y, z) => ring(x, y, z) * 0.012 + (coarse(x * 18, y * 18, z * 18) - 0.5) * 0.004 + (fine(x * 52, y * 52, z * 52) - 0.5) * 0.0022;
  form.mottle = (x, y, z, out) => {
    const light = (0.78 + coarse(x * 9, y * 9, z * 9) * 0.34 + (fine(x * 34, y * 34, z * 34) - 0.5) * 0.24) * (1 - ring(x, y, z) * 0.45);
    out.set(light, light * 0.98, light * 0.96);
  };
  return form;
}
