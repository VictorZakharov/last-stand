// Slab of the Ossuary Twins, built whole on his joints: the stoutest of skeletons, his grave's stone for a club.
// Sculpted in a man's measures on a third of his rig and grown onto it (form/resized.ts).
import type { Geometry, Node, Vec3Tuple } from '../../../../../engine/api/index.ts';
import { BoneHead } from '../../../form/boneFace';
import { atRest, boxOf, netPieces, type FormNet, type Pieces } from '../../../form/pieces';
import { resized } from '../../../form/resized';
import * as body from './body';
import * as gear from './gear';
import { FACE } from './head';
import { GROWN, slabRig, type HipRope, type SlabRig } from './rig';
import * as stone from './stone';
import { ROPE } from './tones';

/** His pieces on `rig`, or for the worker on one of their own. */
export function sculpt(rig: SlabRig = slabRig()): Pieces {
  const small = slabRig(1 / GROWN);
  return resized(slabPieces(small), small.nodes, rig.nodes, GROWN);
}

/** where the ring of his chain hangs from his belt's height on the body's joint: at his left side, clear of his loincloth
 *  and his thighs (m, grown; models/twins.ts's `RING`) */
export const RING: Vec3Tuple = [0.78, -0.14, 0.28];

/** The ropes of skulls and their cords, each on its own joint. */
export function ropePieces(ropes: { own: HipRope; other: HipRope }, tone = ROPE): Pieces {
  const drop = 0.034;
  return Object.fromEntries(Object.entries(ropes).flatMap(([name, { on, loop, knots }]) => [
    [`${name}Rope`, { in: 'hide', on, make: () => gear.beltLoop(loop, tone) }],
    ...knots.map((knot, i) => [`${name}Cord${i}`, { in: 'hide', on: knot, make: () => gear.cord(drop, tone) }]),
  ]));
}

function slabPieces(rig: SlabRig): Pieces {
  const { root, chest, neck, skull, jaw, thigh, shin, shoulder, elbow, hand, beltY } = rig;
  const bones = [rig.body, chest, neck, ...thigh, ...shin, ...shoulder, ...elbow, ...hand];
  const [breast, throat, crown, chin, hip, knee, arm, bend, wrist, grip] = atRest(
    root, chest, neck, skull, jaw, thigh[0], shin[0], shoulder[0], elbow[0], hand[0], rig.stone,
  );
  const head = new BoneHead(FACE, rig, body.aged);
  const net = (
    on: Node[], low: Vec3Tuple, high: Vec3Tuple, cell: number, triangles: number, error = 0.0026, side: 1 | -1 = 1
  ): FormNet => (
    { on, box: boxOf(low, high, side), net: { cell, triangles, error } }
  );
  const limbs = Object.fromEntries(([1, -1] as const).flatMap((side): [string, FormNet][] => {
    const [i, name] = side > 0 ? [0, 'L'] : [1, 'R'];
    return [
      [`humerus${name}`, net([shoulder[i]], [
        arm.x - 0.1, bend.y - 0.05, -0.1,
      ], [arm.x + 0.1, arm.y + 0.085, 0.1], 0.0074, 640, 0.0024, side)],
      [`forearm${name}`, net([elbow[i]], [
        bend.x - 0.09, wrist.y - 0.02, -0.09,
      ], [bend.x + 0.09, bend.y + 0.06, 0.09], 0.0062, 760, 0.0024, side)],
      [`hand${name}`, net([hand[i]], [
        wrist.x - 0.21, wrist.y - 0.31, -0.19,
      ], [wrist.x + 0.17, wrist.y + 0.05, 0.17], 0.0046, 2200, 0.0019, side)],
      [`thigh${name}`, net([thigh[i]], [
        hip.x - 0.12, knee.y - 0.055, -0.12,
      ], [hip.x + 0.17, hip.y + 0.085, 0.13], 0.0078, 760, 0.0026, side)],
      [`leg${name}`, net(
        [shin[i]], [knee.x - 0.14, -0.02, -0.17], [knee.x + 0.24, knee.y + 0.05, 0.33], 0.0062, 2700, 0.0021, side
      )],
    ];
  }));
  const fixed = (material: string, on: Node, make: () => Geometry): Pieces[string] => ({ in: material, on, make });
  const both = (
    material: string, pair: Node[], make: () => Geometry
  ): Pieces[string] => ({ in: material, on: pair[0], twin: pair[1], make });
  const waist = [rig.body, ...thigh];
  const ring = gear.ringPlace(RING, beltY, GROWN);
  return {
    ...netPieces('bone', bones, () => body.bodyForm(rig, bones), {
      cage: net([chest], [-0.34, breast.y - 0.15, -0.3], [0.34, breast.y + 0.72, 0.22], 0.0076, 6400, 0.003),
      neck: net(
        [neck], [-0.12, throat.y - 0.06, throat.z - 0.16], [0.12, throat.y + 0.24, throat.z + 0.09], 0.0062, 1300, 0.002
      ),
      pelvis: net([rig.body], [-0.26, hip.y - 0.19, -0.2], [0.26, hip.y + 0.2, 0.16], 0.009, 600, 0.0052),
      ...limbs,
    }),
    ...netPieces('bone', [skull], () => head.skullForm(), {
      skull: net(
        [skull], [-0.18, crown.y - 0.06, crown.z - 0.15], [0.18, crown.y + 0.24, crown.z + 0.22], 0.0064, 3700, 0.002
      ),
    }),
    ...netPieces('bone', [jaw], () => head.jawForm(), {
      jaw: net([jaw], [-0.14, chin.y - 0.17, chin.z - 0.06], [0.14, chin.y + 0.05, chin.z + 0.2], 0.0056, 1300, 0.0022),
    }),
    upperTeeth: fixed('bone', skull, () => head.upperTeeth()),
    lowerTeeth: fixed('bone', jaw, () => head.lowerTeeth()),
    marks: fixed('bone', skull, () => head.marks()),
    eyes: { in: 'eye', on: skull, twin: skull, make: () => head.eyeLight() },
    pauldron: both('iron', shoulder, gear.pauldron),
    bracer: both('iron', elbow, gear.bracer),
    cop: both('iron', shin, gear.kneeCop),
    copStrap: both('hide', shin, gear.kneeStrap),
    harness: { in: 'hide', on: chest, twin: chest, make: gear.harness },
    buckles: { in: 'iron', on: chest, twin: chest, make: gear.buckles },
    ...netPieces('hide', [chest], () => gear.yokeForm(root, chest), {
      yoke: net([chest], [-0.3, breast.y + 0.57, -0.26], [0.3, breast.y + 0.69, -0.16], 0.0066, 320, 0.0026),
    }),
    yokeIron: fixed('iron', chest, gear.yokeIron),
    yokeSkulls: fixed('bone', chest, gear.yokeSkulls),
    yokeLights: fixed('eye', chest, gear.yokeLights),
    ...netPieces('cloth', [chest], () => gear.shawlForm(root, chest), {
      shawl: net([chest], [-0.3, breast.y + 0.36, -0.24], [-0.04, breast.y + 0.72, 0.25], 0.0088, 1000, 0.004),
    }),
    shawlBefore: fixed('cloth', chest, () => gear.shawlFall(1)),
    shawlBehind: fixed('cloth', chest, () => gear.shawlFall(-1)),
    ...netPieces('cloth', [rig.body], () => gear.beltForm(root, rig.body, beltY), {
      belt: net([rig.body], [-0.29, beltY - 0.07, -0.24], [0.29, beltY + 0.07, 0.23], 0.009, 860, 0.004),
    }),
    beltRope: fixed('hide', rig.body, () => gear.beltRope(beltY)),
    ring: fixed('iron', rig.body, () => gear.chainRing(ring)),
    ringLoop: fixed('hide', rig.body, () => gear.ringLoop(ring, beltY)),
    ragsUnder: { in: 'cloth', on: waist, make: () => gear.loincloth(beltY, 0) },
    ragsOver: { in: 'cloth', on: waist, make: () => gear.loincloth(beltY, 1) },
    ...ropePieces(rig.ropes),
    ...netPieces('stone', [rig.stone], () => stone.stoneForm(root, rig.stone), {
      stone: {
        ...net([rig.stone], [
          grip.x - 0.21, grip.y - 0.42, grip.z + 0.06,
        ], [grip.x + 0.21, grip.y + 0.27, grip.z + 0.19], 0.0062, 2350, 0.0024),
        crease: 0.5,
      },
    }),
    embers: fixed('stone', rig.stone, stone.embers),
    ironwork: fixed('iron', rig.stone, stone.ironwork),
  };
}
