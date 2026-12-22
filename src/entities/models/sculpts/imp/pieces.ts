// The Voidling, sculpted whole on its rig: a small plum-coloured imp with a big round head, great slanted eyes, a crooked
// grin with a fang at either side, a bat's ears and wings, short ridged horns and a spade at the end of its tail. Its
// parts are head.ts, body.ts and wing.ts, each in its joint's own frame.
import { Material, Node, Vec3 } from '../../../../engine/api/index.ts';
import * as shapes from '../../../../engine/api/shapes/index.ts';
import { BodyForm } from '../../form/bodyForm';
import { atRest, boxOf, enlarged, netPieces, placed, type FormNet, type Pieces } from '../../form/pieces';
import { spikes, type Spike } from '../../form/spikes';
import type { Joints } from '../../rig';
import { noise3 } from '../../shapes';
import { arm, leg, tail as tailOf, trunk } from './body';
import { armVeinPlace, veinPlace } from './glow';
import { EYE, fangs, headOf, horns, jawForm } from './head';
import { impRig, type ImpRig } from './rig';
import { HORN } from './tones';
import { membrane, wingBones } from './wing';

/** Its pieces on `rig`, or for the worker on one of their own. */
export const sculpt = (rig: ImpRig = impRig(new Material())): Pieces => impPieces(rig);

function impPieces({ j, jaw, wingL, wingR, tail }: ImpRig): Pieces {
  const bones = [
    j.hips, j.spine, j.chest, j.neck, j.head, j.shoulderL, j.elbowL, j.handL, j.shoulderR, j.elbowR, j.handR,
    j.thighL, j.kneeL, j.ankleL, j.thighR, j.kneeR, j.ankleR, ...tail,
  ];
  return bigHeaded(j, jaw, {
    ...netPieces('flesh', bones, () => impForm(j, tail, bones), bodyNets(j, tail)),
    ...netPieces('flesh', [jaw], () => jawForm(j, jaw), { jaw: jawNet(j, jaw) }),
    fangs: { in: 'flesh', on: jaw, make: fangs },
    horns: { in: 'horn', on: j.head, make: horns },
    eyes: { in: 'eye', on: j.head, twin: j.head, make: () => placed(shapes.sphere(1, 14, 10).scale(...EYE.size), EYE.at, EYE.turn) },
    // (a slit, on the ball's front, looking a little in and down under the brow)
    pupils: { in: 'pupil', on: j.head, twin: j.head, make: () => placed(shapes.sphere(1, 8, 8).scale(0.0058, 0.0165, 0.004).translate(-0.004, 0, 0.0245), EYE.at, EYE.turn) },
    glints: { in: 'glint', on: j.head, twin: j.head, make: () => placed(shapes.sphere(0.0042, 6, 5).translate(0.006, 0.0095, 0.0245), EYE.at, EYE.turn) },
    ...Object.fromEntries(Object.entries(SPINES).map(([on, list]) => [`${on}Spines`, {
      in: 'horn', on: j[on as keyof typeof SPINES], make: () => spikes(list, ...HORN),
    }])),
    barb: { in: 'horn', on: tail[6], make: () => spikes(BARB, ...HORN) },
    wingBones: { in: 'horn', on: wingL, twin: wingR, make: wingBones },
    membrane: { in: 'membrane', on: wingL, twin: wingR, make: membrane },
  });
}

/** its head against the size it's sculpted at, grown down and ahead from the back of its crown (its horns stay where they
 *  were): a small imp's, big on a short neck */
const HEAD = { by: 1.2, from: new Vec3(0, 0.19, -0.03) };

/** `pieces` with everything on its head and its jaw at `HEAD`'s size. */
function bigHeaded(j: Joints, jaw: Node, pieces: Pieces): Pieces {
  const [head] = atRest(j.root, j.head);
  const about = (name: string, on: Node | Node[]): Vec3 | null => {
    if (name === 'head' || name === 'jaw') return HEAD.from.clone().add(head);
    if (on === j.head) return HEAD.from;
    return on === jaw ? HEAD.from.clone().sub(jaw.position) : null;
  };
  return Object.fromEntries(Object.entries(pieces).map(([name, piece]) => {
    const from = about(name, piece.on);
    return [name, from ? enlarged(piece, HEAD.by, from) : piece];
  }));
}

const spine = (y: number, z: number, long: number): Spike => ({ at: [0, y, z], way: [0, 0.55, -1], long: long * 0.62, r: long * 0.2, hook: [0, long * 0.2, 0], segments: 3, taper: 0.7 });
/** the spines down its back, by the joint each row stands on */
const SPINES = {
  head: [spine(0.2, -0.06, 0.036), spine(0.165, -0.088, 0.042), spine(0.12, -0.104, 0.046)],
  neck: [spine(0.055, -0.056, 0.046), spine(0.01, -0.062, 0.05)],
  chest: [spine(0.15, -0.088, 0.066), spine(0.112, -0.09, 0.07), spine(0.075, -0.09, 0.064), spine(0.038, -0.088, 0.056), spine(0, -0.082, 0.048)],
  spine: [spine(0.11, -0.068, 0.046), spine(0.07, -0.068, 0.042), spine(0.03, -0.066, 0.038)],
};
const BARB: Spike[] = [
  { at: [0, 0, -0.09], way: [0, 0, -1], long: 0.085, r: 0.021, segments: 4, taper: 0.8 },
  ...[1, -1].map((side): Spike => ({ at: [0, 0, -0.112], way: [side, 0.1, 0.25], long: 0.042, r: 0.0165, hook: [0, 0, 0.016], taper: 0.75 })),
];

/** The body laid on `j` and its tail, the jaw left out (it's a form of its own: `jawForm`). */
function impForm(j: Joints, tail: Node[], bones: Node[]): BodyForm {
  const form = new BodyForm(j.root, bones);
  form.size = 0.62;
  headOf(form, j);
  trunk(form, j);
  arm(form, j.shoulderL, j.elbowL, j.handL, 1);
  arm(form, j.shoulderR, j.elbowR, j.handR, -1);
  leg(form, j.thighL, j.kneeL, j.ankleL, 1);
  leg(form, j.thighR, j.kneeR, j.ankleR, -1);
  tailOf(form, j.hips, tail);
  const coarse = noise3(43);
  const fine = noise3(89);
  form.lumps = (x, y, z) => (coarse(x * 40, y * 34, z * 40) - 0.5) * 0.0016 + (fine(x * 110, y * 74, z * 110) - 0.5) * 0.0006;
  form.mottle = (x, y, z, out) => {
    const stain = coarse(x * 22 + 9, y * 17, z * 22);
    // (darker down its back, freckled)
    const back = Math.max(0, Math.min(1, 0.5 - z * 7));
    const freckle = Math.max(0, fine(x * 95, y * 95 + 5, z * 95) - 0.7) * 0.9;
    const light = (0.86 + stain * 0.32) * (1 - back * 0.42) - freckle;
    out.set(light, light * (0.9 + stain * 0.2), light);
  };
  form.mapped = veinPlace;
  return form;
}

/** The box its jaw is meshed in. */
function jawNet(j: Joints, jaw: Node): FormNet {
  const [{ y, z }] = atRest(j.root, jaw);
  return { box: boxOf([-0.12, y - 0.08, z - 0.09], [0.12, y + 0.05, z + 0.16]), on: [jaw], net: { cell: 0.0034, triangles: 1700, error: 0.0006 } };
}

/** The boxes its body is meshed in (m, the body at rest). */
function bodyNets(j: Joints, tail: Node[]): Record<string, FormNet> {
  const [head, elbow, hand, knee, ankle] = atRest(j.root, j.head, j.elbowL, j.handL, j.kneeL, j.ankleL);
  const neckY = head.y + 0.05;
  const waistY = elbow.y + 0.05;
  const kneeY = knee.y - 0.06;
  const ankleY = ankle.y + 0.04;
  const wristY = hand.y + 0.014;
  const arms = [j.shoulderL, j.elbowL, j.handL, j.shoulderR, j.elbowR, j.handR];
  const legs = [j.hips, j.thighL, j.kneeL, j.ankleL, j.thighR, j.kneeR, j.ankleR, tail[0]];
  // (the head apart from the neck, which its jaw's room would be cut out of)
  const upper = [j.neck, j.chest, j.spine, j.hips, ...arms];
  const nets: Record<string, FormNet> = {
    head: { on: [j.head], box: boxOf([-0.29, head.y - 0.06, -0.14], [0.29, head.y + 0.24, 0.15]), net: { cell: 0.0038, triangles: 6400, error: 0.0007 } },
    trunk: { on: upper, box: boxOf([-0.225, waistY - 0.006, -0.13], [0.225, neckY + 0.006, 0.13]), net: { cell: 0.0062, triangles: 1500, error: 0.003 } },
    hips: { on: [j.chest, j.spine, ...legs], box: boxOf([-0.195, kneeY, -0.13], [0.195, waistY, 0.12]), net: { cell: 0.0068, triangles: 1100, error: 0.0035 } },
    tail: { on: [j.hips, ...tail], box: boxOf([-0.05, 0.46, -0.79], [0.05, 0.58, -0.124]), net: { cell: 0.0068, triangles: 500, error: 0.003 } },
  };
  for (const side of [1, -1] as const) {
    const name = side > 0 ? 'L' : 'R';
    nets[`arm${name}`] = {
      on: arms, mapped: armVeinPlace, box: boxOf([0.108, wristY, -0.06], [0.22, waistY, 0.06], side), net: { cell: 0.0054, triangles: 360, error: 0.003 },
    };
    nets[`hand${name}`] = {
      on: arms, mapped: armVeinPlace, box: boxOf([0.05, hand.y - 0.23, -0.15], [0.27, wristY + 0.005, 0.1], side), net: { cell: 0.0038, triangles: 780, error: 0.002 },
    };
    nets[`shin${name}`] = { on: legs, box: boxOf([0.04, ankleY, -0.07], [0.18, kneeY + 0.006, 0.06], side), net: { cell: 0.0056, triangles: 320, error: 0.003 } };
    nets[`foot${name}`] = { on: legs, box: boxOf([0.04, ankle.y - 0.062, -0.07], [0.18, ankleY + 0.006, 0.17], side), net: { cell: 0.0042, triangles: 600, error: 0.0022 } };
  }
  return nets;
}

