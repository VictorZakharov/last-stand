// The Mossback, sculpted whole on its rig: a grumpy boar-headed brute the wood has half grown over. Its hide (hide.ts)
// and the moss on it (moss.ts) are two forms, one laid over the other.
import { Material, Node, type Geometry } from '../../../../engine/api/index.ts';
import { BodyForm, formSimplifier } from '../../form/bodyForm';
import { mossStrands, sprigs } from '../../form/moss';
import { atRest, boxOf, netPieces, type FormNet, type Pieces } from '../../form/pieces';
import type { Joints } from '../../rig';
import { noise3 } from '../../shapes';
import { beard, eye, forelock, headOf, jawForm, tusks } from './head';
import { arm, leg, trunk } from './hide';
import { caps, ferns, HANGING, mossForm, stems, stones } from './moss';
import { mossbackRig, type MossbackRig } from './rig';
import { MOSS_DEEP, MOSS_TIPS } from './tones';

/** Its pieces on `rig`, or for the worker on one of their own. */
export const sculpt = (rig: MossbackRig = mossbackRig(new Material())): Pieces => mossbackPieces(rig);

function mossbackPieces({ j, jaw }: MossbackRig): Pieces {
  const bones = [
    j.hips, j.spine, j.chest, j.neck, j.head, j.shoulderL, j.elbowL, j.handL, j.shoulderR, j.elbowR, j.handR,
    j.thighL, j.kneeL, j.ankleL, j.thighR, j.kneeR, j.ankleR,
  ];
  const grown = [j.chest, j.spine, j.head, j.shoulderL, j.shoulderR, j.elbowL, j.elbowR, j.kneeL, j.kneeR];
  let carpet: Geometry | null = null;
  const moss = (): Geometry => (carpet ??= mossForm(j, grown).mesh(boxOf([-0.62, 0.3, -0.62], [0.62, 2, 0.25]), { cell: 0.019, triangles: 2000, error: 0.012 }, formSimplifier()));
  const hang = (strands: keyof typeof HANGING, seed: number) => (): Geometry => mossStrands(HANGING[strands], MOSS_DEEP, MOSS_TIPS, seed, 0.03);
  return {
    ...netPieces('hide', bones, () => hideForm(j, bones), bodyNets(j)),
    ...netPieces('hide', [jaw], () => jawForm(j, jaw), { jaw: jawNet(j, jaw) }),
    tusks: { in: 'stone', on: jaw, make: tusks },
    eyes: { in: 'eye', on: j.head, twin: j.head, make: eye },
    moss: { in: 'moss', on: grown, make: () => moss().clone() },
    sprigs: { in: 'moss', on: grown, make: () => sprigs(moss(), { count: 3800, long: 0.05, wide: 0.0085, stand: 0.42, root: MOSS_DEEP, tips: MOSS_TIPS, seed: 17 }) },
    beard: { in: 'moss', on: jaw, make: beard },
    forelock: { in: 'moss', on: j.head, make: forelock },
    hipMoss: { in: 'moss', on: j.hips, make: hang('hips', 4) },
    seatMoss: { in: 'moss', on: j.hips, make: hang('seat', 8) },
    backMoss: { in: 'moss', on: j.chest, make: hang('back', 5) },
    armMoss: { in: 'moss', on: j.elbowL, twin: j.elbowR, make: hang('forearm', 6) },
    ferns: { in: 'moss', on: j.chest, make: ferns },
    stems: { in: 'moss', on: j.chest, make: stems },
    stones: { in: 'stone', on: j.chest, make: stones },
    caps: { in: 'shroom', on: j.chest, make: caps },
  };
}

function hideForm(j: Joints, bones: Node[]): BodyForm {
  const form = new BodyForm(j.root, bones);
  form.size = 1.6;
  headOf(form, j);
  trunk(form, j);
  arm(form, j.shoulderL, j.elbowL, j.handL, 1);
  arm(form, j.shoulderR, j.elbowR, j.handR, -1);
  leg(form, j.thighL, j.kneeL, j.ankleL, 1);
  leg(form, j.thighR, j.kneeR, j.ankleR, -1);
  const coarse = noise3(47);
  const fine = noise3(83);
  // (an elephant's hide, creased across the limbs. Its warts, each a triangle or two of these nets, read as holes)
  form.lumps = (x, y, z) => (coarse(x * 11, y * 26, z * 11) - 0.5) * 0.0065 + (fine(x * 26, y * 62, z * 26) - 0.5) * 0.005;
  form.mottle = (x, y, z, out) => {
    const stain = coarse(x * 8 + 9, y * 8, z * 8);
    const light = 0.7 + stain * 0.5 + (fine(x * 40, y * 40 + 5, z * 40) - 0.5) * 0.3;
    out.set(light, light * (0.96 + stain * 0.05), light * (0.92 + stain * 0.08));
  };
  return form;
}

function jawNet(j: Joints, jaw: Node): FormNet {
  const [{ y, z }] = atRest(j.root, jaw);
  return { box: boxOf([-0.19, y - 0.16, z - 0.1], [0.19, y + 0.07, z + 0.27]), on: [jaw], net: { cell: 0.008, triangles: 1000, error: 0.003 } };
}

/** The boxes its hide is meshed in: the arms apart from the trunk they hang against, the hump left to the moss. */
function bodyNets(j: Joints): Record<string, FormNet> {
  const [head, hand, knee, ankle] = atRest(j.root, j.head, j.handL, j.kneeL, j.ankleL);
  const legs = [j.hips, j.thighL, j.kneeL, j.ankleL, j.thighR, j.kneeR, j.ankleR];
  const kneeY = knee.y - 0.1;
  const ankleY = ankle.y + 0.08;
  const wristY = hand.y + 0.05;
  const nets: Record<string, FormNet> = {
    head: { on: [j.head, j.neck], box: boxOf([-0.25, head.y - 0.12, head.z - 0.16], [0.25, head.y + 0.33, head.z + 0.29]), net: { cell: 0.0068, triangles: 3000, error: 0.0024 } },
    trunk: { on: [j.chest, j.spine, ...legs], box: boxOf([-0.42, kneeY, -0.36], [0.42, 1.52, 0.33]), net: { cell: 0.015, triangles: 2300, error: 0.007 } },
  };
  for (const side of [1, -1] as const) {
    const name = side > 0 ? 'L' : 'R';
    const own = side > 0 ? [j.shoulderL, j.elbowL, j.handL] : [j.shoulderR, j.elbowR, j.handR];
    nets[`arm${name}`] = { on: own, box: boxOf([0.14, wristY, -0.19], [0.52, 1.5, 0.19], side), net: { cell: 0.013, triangles: 760, error: 0.006 } };
    nets[`hand${name}`] = { on: own, box: boxOf([0.14, hand.y - 0.38, -0.28], [0.54, wristY + 0.014, 0.17], side), net: { cell: 0.0085, triangles: 1150, error: 0.0035 } };
    nets[`shin${name}`] = { on: legs, box: boxOf([0.0, ankleY, -0.15], [0.28, kneeY + 0.016, 0.16], side), net: { cell: 0.013, triangles: 320, error: 0.007 } };
    nets[`foot${name}`] = { on: legs, box: boxOf([0.0, -0.045, -0.14], [0.28, ankleY + 0.014, 0.27], side), net: { cell: 0.0095, triangles: 560, error: 0.0045 } };
  }
  return nets;
}
