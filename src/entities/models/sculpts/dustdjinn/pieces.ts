// The Dust Djinn, sculpted whole on its rig: a broad violet strongman risen out of a whirl of sand, a crest of it
// for hair, grinning, a ball of sand spinning between its hands. Its parts are body.ts and gear.ts, each in its joint's own frame.
import { Material, type Node } from '../../../../engine/api/index.ts';
import * as shapes from '../../../../engine/api/shapes/index.ts';
import { BodyForm } from '../../form/bodyForm';
import { bodyNets, limbsOf } from '../../form/bodyNets';
import { atRest, boxOf, netPieces, type Pieces } from '../../form/pieces';
import { noise3 } from '../../shapes';
import { arm, beard, crest, eye, headOf, horns, teeth, trunk } from './body';
import * as gear from './gear';
import { dustdjinnRig, type DjinnRig } from './rig';

/** Its pieces on `rig`, or for the worker on one of their own. */
export const sculpt = (rig: DjinnRig = dustdjinnRig(new Material())): Pieces => djinnPieces(rig);

function djinnPieces({ j, whirl, gusts, crest: hair, orbCore, ring }: DjinnRig): Pieces {
  const { trunk: middle, arms } = limbsOf(j);
  // (its legs' joints are the rig's, and nothing hangs on them)
  const bones = [...middle, j.head, ...arms, j.thighL, j.kneeL, j.ankleL, j.thighR, j.kneeR, j.ankleR];
  const [head, hips] = atRest(j.root, j.head, j.hips);
  const { trunk: upper, armL, armR, handL, handR } = bodyNets(j, {
    trunk: [0.37, 0.18, 0.18], hips: [0.2, 0.16, 0.16], arm: [0.17, 0.35, 0.09], hand: [0.13, 0.12, 0.24, 0.14, 0.12], leg: [0, 0.1, 0.1],
    foot: [0.1, 0.1], over: 0.07, neck: 0.11, triangles: { trunk: 3600, hips: 0, arm: 520, hand: 1050, shin: 0, foot: 0 }, cell: 0.0048,
  });
  return {
    ...netPieces('skin', bones, () => djinnForm(j, bones), {
      head: { on: [j.head], box: boxOf([-0.2, head.y - 0.02, -0.16], [0.2, head.y + 0.36, 0.18]), net: { cell: 0.0045, triangles: 6200, error: 0.0009 } },
      trunk: upper, armL, armR, handL, handR,
      waist: { on: middle, box: boxOf([-0.2, hips.y - 0.11, -0.16], [0.2, upper.box.min.y + 0.006, 0.16]), net: { cell: 0.0076, triangles: 900, error: 0.003 } },
    }),
    eyes: { in: 'eye', on: j.head, twin: j.head, make: eye },
    teeth: { in: 'jewel', on: j.head, make: teeth },
    beard: { in: 'cloth', on: j.head, make: beard },
    gem: { in: 'jewel', on: j.head, make: gear.jewel },
    setting: { in: 'jewel', on: j.head, make: gear.setting },
    earRings: { in: 'jewel', on: j.head, twin: j.head, make: gear.earRing },
    circlet: { in: 'jewel', on: j.head, make: gear.circlet },
    crest: { in: 'cloth', on: hair, make: crest },
    horns: { in: 'cloth', on: j.head, make: horns },
    collar: { in: 'jewel', on: j.chest, make: gear.collar },
    bracers: { in: 'jewel', on: j.elbowL, twin: j.elbowR, make: gear.bracer },
    armRings: { in: 'jewel', on: j.shoulderL, twin: j.shoulderR, make: gear.armRing },
    sash: { in: 'cloth', on: j.hips, make: gear.sash },
    whirl: { in: 'cloth', on: whirl, make: gear.whirl },
    gust0: { in: 'cloth', on: gusts[0], make: () => gear.gust(0) },
    gust1: { in: 'cloth', on: gusts[1], make: () => gear.gust(1) },
    core: { in: 'orb', on: orbCore, make: () => shapes.sphere(0.052, 16, 12) },
    swirl: { in: 'cloth', on: orbCore, make: gear.swirl },
    grains: { in: 'cloth', on: ring, make: gear.grains },
  };
}

function djinnForm(j: DjinnRig['j'], bones: Node[]): BodyForm {
  const form = new BodyForm(j.root, bones);
  form.size = 0.9;
  headOf(form, j);
  trunk(form, j);
  arm(form, j.shoulderL, j.elbowL, j.handL, 1);
  arm(form, j.shoulderR, j.elbowR, j.handR, -1);
  const coarse = noise3(31);
  form.mottle = (x, y, z, out) => {
    const light = 0.86 + coarse(x * 13, y * 13, z * 13) * 0.28;
    out.set(light, light, light);
  };
  return form;
}
