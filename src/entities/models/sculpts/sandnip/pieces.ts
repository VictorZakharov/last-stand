// The Sandnip, sculpted whole on its rig: a small upright scarab, its turquoise wing cases edged with gold, great round
// eyes under a toothed shovel of a brow, a forked horn, a pair of nippers. Its parts are head.ts, body.ts and shell.ts,
// each in its joint's own frame.
import { Material } from '../../../../engine/api/index.ts';
import { BodyForm } from '../../form/bodyForm';
import { bodyNets, limbsOf } from '../../form/bodyNets';
import { atRest, boxOf, netPieces, type Pieces } from '../../form/pieces';
import { smooth } from '../../form/cloth';
import { spikes, type Spike } from '../../form/spikes';
import { noise3 } from '../../shapes';
import { arm, leg, trunk } from './body';
import { eye, feelers, headOf, horn, nippers } from './head';
import { sandnipRig, type SandnipRig } from './rig';
import { wing, wingCase } from './shell';
import { HORN } from './tones';

/** Its pieces on `rig`, or for the worker on one of their own. */
export const sculpt = (rig: SandnipRig = sandnipRig(new Material())): Pieces => sandnipPieces(rig);

/** the teeth down a digger's forearm and the spur on its shin (the left's) */
const TEETH: Spike[] = [0, 1, 2].map((i): Spike => ({
  at: [0.036 - i * 0.003, -0.07 - i * 0.045, 0], way: [1, -0.35, 0.1], long: 0.05 - i * 0.006, r: 0.0135, hook: [0, -0.014, 0], sides: 7, segments: 4, taper: 0.8,
}));
const SPURS: Spike[] = [0, 1].map((i): Spike => ({ at: [0.018, -0.1 - i * 0.055, -0.012], way: [0.8, -0.3, -0.7], long: 0.036, r: 0.0095, sides: 6, segments: 3, taper: 0.8 }));

function sandnipPieces({ j, jaw, shellL, shellR, wingL, wingR }: SandnipRig): Pieces {
  const { trunk: middle, arms, legs } = limbsOf(j);
  const bones = [...middle, j.head, ...arms, ...legs];
  const [head] = atRest(j.root, j.head);
  return {
    ...netPieces('flesh', bones, () => sandnipForm(j, bones), {
      head: { on: [j.head], box: boxOf([-0.15, head.y - 0.03, -0.14], [0.15, head.y + 0.21, 0.175]), net: { cell: 0.0042, triangles: 4200, error: 0.0009 } },
      ...bodyNets(j, {
        trunk: [0.24, 0.17, 0.2], hips: [0.2, 0.14, 0.17], arm: [0.1, 0.25, 0.07], hand: [0.09, 0.09, 0.2, 0.12, 0.09], leg: [0.03, 0.19, 0.07],
        foot: [0.1, 0.18], over: 0.055, neck: 0.125, triangles: { trunk: 2300, hips: 1000, arm: 340, hand: 620, shin: 300, foot: 460 },
      }),
    }),
    eyes: { in: 'eye', on: j.head, twin: j.head, make: eye },
    nippers: { in: 'horn', on: jaw, make: nippers },
    horn: { in: 'horn', on: j.head, make: horn },
    feelers: { in: 'horn', on: j.head, make: feelers },
    teeth: { in: 'horn', on: j.elbowL, twin: j.elbowR, make: () => spikes(TEETH, ...HORN) },
    spurs: { in: 'horn', on: j.kneeL, twin: j.kneeR, make: () => spikes(SPURS, ...HORN) },
    cases: { in: 'shell', on: shellL, twin: shellR, make: wingCase },
    wings: { in: 'membrane', on: wingL, twin: wingR, make: wing },
  };
}

function sandnipForm(j: SandnipRig['j'], bones: ConstructorParameters<typeof BodyForm>[1]): BodyForm {
  const form = new BodyForm(j.root, bones);
  form.size = 0.62;
  headOf(form, j);
  trunk(form, j);
  arm(form, j.shoulderL, j.elbowL, j.handL, 1);
  arm(form, j.shoulderR, j.elbowR, j.handR, -1);
  leg(form, j.thighL, j.kneeL, j.ankleL, 1);
  leg(form, j.thighR, j.kneeR, j.ankleR, -1);
  const coarse = noise3(61);
  const hipY = j.P.hipY;
  /** the rings round its belly: a groove every 5 cm, none past its shoulders' shield */
  const ring = (y: number): number => (y > hipY - 0.08 && y < hipY + 0.29 ? Math.max(0, Math.cos(((y - hipY) / 0.052) * Math.PI * 2)) ** 3 : 0);
  form.lumps = (x, y, z) => ring(y) * 0.007 * smooth(0.175, 0.14, Math.hypot(x, z)) + (coarse(x * 45, y * 45, z * 45) - 0.5) * 0.0012;
  form.mottle = (x, y, z, out) => {
    const groove = 1 - ring(y) * 0.5 * smooth(0.175, 0.14, Math.hypot(x, z));
    const light = (0.86 + coarse(x * 24, y * 24, z * 24) * 0.3) * groove;
    out.set(light, light * 0.99, light * 0.97);
  };
  return form;
}
