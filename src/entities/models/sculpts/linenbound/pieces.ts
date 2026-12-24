// The Linenbound, sculpted whole on its rig: a broad old warrior wound in linen from crown to toe, amber eyes in the gap,
// a jewelled collar, a circlet and an apron, loose ends of linen trailing from its head, wrists and back. Its parts are
// body.ts and gear.ts, each in its joint's own frame.
import { Material, type Geometry, type Node, type Vec3Tuple } from '../../../../engine/api/index.ts';
import { BodyForm } from '../../form/bodyForm';
import { bodyNets, limbsOf } from '../../form/bodyNets';
import { eyeball, eyeParts } from '../../form/eyes';
import { atRest, boxOf, netPieces, placed, type Pieces } from '../../form/pieces';
import { arm, headOf, leg, trunk, wrapped } from './body';
import * as gear from './gear';
import { linenboundRig, type LinenRig } from './rig';

/** Its pieces on `rig`, or for the worker on one of their own. */
export const sculpt = (rig: LinenRig = linenboundRig(new Material())): Pieces => linenboundPieces(rig);

const EYE = { at: [0.043, 0.137, 0.072] as Vec3Tuple, turn: [0.02, 0.16, 0] as Vec3Tuple };
const eye = (): Geometry => placed(eyeball({
  r: 0.031, iris: 0.8, pupil: 0.42, parts: eyeParts([1.0, 0.5, 0.06], 1, [0.36, 0.2, 0.07]), glint: 0.26,
}), EYE.at, EYE.turn);

function linenboundPieces({ j, strips, apron }: LinenRig): Pieces {
  const { trunk: middle, arms, legs } = limbsOf(j);
  const bones = [...middle, j.head, ...arms, ...legs];
  const [head] = atRest(j.root, j.head);
  const [crown, wristL, wristR, back] = strips;
  return {
    ...netPieces('linen', bones, () => linenForm(j, bones), {
      head: { on: [j.head], box: boxOf([-0.145, head.y - 0.03, -0.16], [0.145, head.y + 0.29, 0.17]), net: { cell: 0.0046, triangles: 4600, error: 0.001 } },
      ...bodyNets(j, {
        trunk: [0.36, 0.18, 0.19], hips: [0.24, 0.16, 0.17], arm: [0.14, 0.33, 0.09], hand: [0.12, 0.12, 0.27, 0.16, 0.12], leg: [0.02, 0.2, 0.1],
        foot: [0.1, 0.22], over: 0.08, neck: 0.12, triangles: { trunk: 4200, hips: 2300, arm: 750, hand: 950, shin: 800, foot: 600 }, cell: 0.0052,
      }),
    }),
    eyes: { in: 'eye', on: j.head, twin: j.head, make: eye },
    collar: { in: 'jewel', on: j.chest, make: gear.collar },
    circlet: { in: 'jewel', on: j.head, make: gear.circlet },
    sun: { in: 'jewel', on: j.head, make: gear.sun },
    gem: { in: 'jewel', on: j.head, make: gear.gem },
    armBands: { in: 'jewel', on: j.shoulderL, twin: j.shoulderR, make: gear.armBand },
    belt: { in: 'jewel', on: j.hips, make: gear.belt },
    apron: { in: 'cloth', on: apron, make: gear.apron },
    crownEnd: { in: 'cloth', on: crown, make: () => gear.looseEnd(0.4, 0.052, 3) },
    crownEnd2: { in: 'cloth', on: crown, make: () => gear.looseEnd(0.26, 0.046, 8, [-0.05, 0.01, 0.0]) },
    wristEndL: { in: 'cloth', on: wristL, make: () => gear.looseEnd(0.36, 0.048, 5) },
    wristEndR: { in: 'cloth', on: wristR, make: () => gear.looseEnd(0.25, 0.048, 12) },
    backEnd: { in: 'cloth', on: back, make: () => gear.looseEnd(0.55, 0.06, 17) },
  };
}

function linenForm(j: LinenRig['j'], bones: Node[]): BodyForm {
  const form = new BodyForm(j.root, bones);
  form.size = 0.9;
  headOf(form, j);
  trunk(form, j);
  arm(form, j.shoulderL, j.elbowL, j.handL, 1);
  arm(form, j.shoulderR, j.elbowR, j.handR, -1);
  leg(form, j.thighL, j.kneeL, j.ankleL, 1);
  leg(form, j.thighR, j.kneeR, j.ankleR, -1);
  wrapped(form);
  return form;
}
