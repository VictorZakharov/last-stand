// The Stag of Ash, built whole on its rig: a great red deer of charred timber, embers in its cracks, a mane of split
// staves alight at their ends, and vast antlers of burnt branch with a flame at every tine.
import type { Geometry, Node, Vec3Tuple } from '../../../../../engine/api/index.ts';
import type { BodyForm } from '../../../form/bodyForm';
import { atRest, boxOf, netPieces, type FormNet, type Pieces } from '../../../form/pieces';
import * as horns from './antlers';
import { stagForm } from './body';
import { ear, eye, noseForm, standEar } from './head';
import { neckMane, trunkMane } from './mane';
import { LEGS, STAKE_LENGTH, stagRig, type StagRig } from './rig';

/** Its pieces on `rig`, or for the worker on one of their own. */
export const sculpt = (rig: StagRig = stagRig()): Pieces => stagPieces(rig);

function stagPieces(rig: StagRig): Pieces {
  const { root, body, neck, head, antlers, legs, hooves, stakes } = rig;
  const bones = [body, neck, head, ...legs.flat()];
  let made: BodyForm | null = null;
  const form = (): BodyForm => (made ??= stagForm(rig));
  const on = (material: string, node: Node, make: () => Geometry): Pieces[string] => ({ in: material, on: node, make });
  const both = (material: string, node: Node, make: () => Geometry): Pieces[string] => ({ in: material, on: node, twin: node, make });
  const net = (nodes: Node[], low: Vec3Tuple, high: Vec3Tuple, cell: number, triangles: number, error: number, side: 1 | -1 = 1): FormNet => (
    { on: nodes, box: boxOf(low, high, side), net: { cell, triangles, error } }
  );
  const uppers = legs.flatMap((chain) => chain.slice(0, 2));
  const [skull] = atRest(root, head);
  const legNets = legs.map((chain, i): [string, FormNet] => {
    const [hip, middle] = atRest(root, chain[0], chain[1]);
    const { hind, side } = LEGS[i];
    const x = Math.abs(hip.x);
    const top = middle.y + 0.12;
    const [back, front] = hind ? [-2.4, -0.55] : [0.35, 2.1];
    return [`leg${i}`, net([body, ...chain], [x - 0.42, 0.05, back], [x + 0.42, top, front], 0.03, 3000, 0.007, side)];
  });
  const [stifle] = atRest(root, legs[2][1]);
  const [elbow] = atRest(root, legs[0][1]);
  const foot = Math.min(stifle.y, elbow.y);
  return {
    ...netPieces('wood', bones, form, {
      head: net([neck, head], [-0.55, skull.y - 0.5, skull.z - 0.62], [0.55, skull.y + 0.75, skull.z + 1.45], 0.0205, 6500, 0.0045),
    }),
    ...netPieces('char', bones, form, {
      // (to where its head's net begins and no higher: lying over one another, the two flickered in patches)
      trunk: net([body, neck, ...uppers], [-1.15, foot, -2.75], [1.15, skull.y - 0.36, 2.75], 0.048, 9000, 0.009),
      ...Object.fromEntries(legNets),
    }),
    ...netPieces('splint', [head], () => noseForm(rig), {
      nose: net([head], [-0.24, skull.y - 0.28, skull.z + 0.98], [0.24, skull.y + 0.1, skull.z + 1.36], 0.0125, 1400, 0.002),
    }),
    ears: both('wood', head, () => standEar(ear())),
    eyes: both('eye', head, eye),
    neckMane: on('splint', neck, () => neckMane(form().fieldOn([body, neck]))),
    trunkMane: on('splint', body, () => trunkMane(form().fieldOn([body, neck]))),
    stumps: on('wood', head, horns.stumps),
    antlers: on('wood', antlers, horns.antlers),
    antlerFlames: on('flame', antlers, horns.antlerFlames),
    ...Object.fromEntries(hooves.map((node, i) => [`hoof${i}`, on('splint', node, horns.hoof)])),
    ...Object.fromEntries(stakes.flatMap((node, i) => [
      [`stake${i}`, on('wood', node, () => horns.stake(STAKE_LENGTH, i))],
      [`stakeFlames${i}`, on('flame', node, () => horns.stakeFlames(STAKE_LENGTH, i))],
    ])),
  };
}
