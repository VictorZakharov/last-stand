// Reliquary of the Ossuary Twins, built whole on its joints: a tall stooped skeleton in a hooded robe, a casket held
// before it and five skulls circling that. Sculpted in a man's measures on a third of its rig and grown onto it
// (form/resized.ts).
import type { Geometry, Node, Vec3Tuple } from '../../../../../engine/api/index.ts';
import { BoneHead } from '../../../form/boneFace';
import { atRest, boxOf, netPieces, type FormNet, type Pieces } from '../../../form/pieces';
import { resized } from '../../../form/resized';
import { ropePieces } from '../twinslab/pieces';
import { GROWN } from '../twinslab/rig';
import * as body from './body';
import * as goods from './casket';
import { circlet, FACE } from './head';
import { reliquaryRig, type ReliquaryRig } from './rig';
import * as robes from './robes';
import { ROPE } from './tones';

/** Its pieces on `rig`, or for the worker on one of their own. */
export function sculpt(rig: ReliquaryRig = reliquaryRig()): Pieces {
  const small = reliquaryRig(1 / GROWN);
  return resized(reliquaryPieces(small), small.nodes, rig.nodes, GROWN);
}

function reliquaryPieces(rig: ReliquaryRig): Pieces {
  const { root, chest, neck, skull, jaw, thigh, shin, shoulder, elbow, hand, beltY } = rig;
  const bones = [rig.body, chest, neck, ...thigh, ...shin, ...shoulder, ...elbow, ...hand];
  const [breast, throat, crown, chin, hip, knee, arm, bend, wrist] = atRest(
    root, chest, neck, skull, jaw, thigh[0], shin[0], shoulder[0], elbow[0], hand[0],
  );
  const head = new BoneHead(FACE, rig, body.aged);
  const net = (
    on: Node[], low: Vec3Tuple, high: Vec3Tuple, cell: number, triangles: number, error = 0.002, side: 1 | -1 = 1
  ): FormNet => (
    { on, box: boxOf(low, high, side), net: { cell, triangles, error } }
  );
  const limbs = Object.fromEntries(([1, -1] as const).flatMap((side): [string, FormNet][] => {
    const [i, name] = side > 0 ? [0, 'L'] : [1, 'R'];
    return [
      [`humerus${name}`, net([shoulder[i]], [
        arm.x - 0.07, bend.y - 0.03, -0.07,
      ], [arm.x + 0.07, arm.y + 0.055, 0.07], 0.0068, 320, 0.003, side)],
      [`forearm${name}`, net([elbow[i]], [
        bend.x - 0.07, wrist.y - 0.02, -0.07,
      ], [bend.x + 0.07, bend.y + 0.045, 0.07], 0.0052, 460, 0.0024, side)],
      [`hand${name}`, net([hand[i]], [
        wrist.x - 0.16, wrist.y - 0.27, -0.15,
      ], [wrist.x + 0.16, wrist.y + 0.04, 0.17], 0.004, 2300, 0.0016, side)],
      [`thigh${name}`, net([thigh[i]], [
        hip.x - 0.09, knee.y - 0.035, -0.09,
      ], [hip.x + 0.12, hip.y + 0.055, 0.09], 0.0064, 460, 0.0026, side)],
      [`leg${name}`, net(
        [shin[i]], [knee.x - 0.1, -0.02, -0.13], [knee.x + 0.13, knee.y + 0.04, 0.23], 0.0048, 2200, 0.0018, side
      )],
    ];
  }));
  const fixed = (material: string, on: Node, make: () => Geometry): Pieces[string] => ({ in: material, on, make });
  const worn = (material: string, on: Node[], make: () => Geometry): Pieces[string] => ({ in: material, on, make });
  const robe = [rig.body, chest, ...thigh];
  const sleeves = Object.fromEntries(([1, -1] as const).flatMap((side): [string, Pieces[string]][] => {
    const [i, name] = side > 0 ? [0, 'L'] : [1, 'R'];
    const on = [shoulder[i], elbow[i]];
    return [
      [`sleeve${name}`, worn('cloth', on, () => robes.sleeve(side))],
      [`sleeveBand${name}`, worn('cloth', on, () => robes.sleeveBand(side))],
      [`sleeveRow${name}`, worn('thread', on, () => robes.sleeveRow(side))],
    ];
  }));
  return {
    ...netPieces('bone', bones, () => body.bodyForm(rig, bones), {
      cage: net([chest], [-0.23, breast.y - 0.14, -0.22], [0.23, breast.y + 0.7, 0.16], 0.0074, 4200, 0.0036),
      neck: net([neck], [
        -0.09, throat.y - 0.05, throat.z - 0.11,
      ], [0.09, throat.y + 0.21, throat.z + 0.07], 0.0054, 1050, 0.0022),
      pelvis: net([rig.body], [-0.19, hip.y - 0.14, -0.14], [0.19, hip.y + 0.15, 0.12], 0.0085, 420, 0.005),
      ...limbs,
    }),
    ...netPieces('bone', [skull], () => head.skullForm(), {
      skull: net(
        [skull], [-0.115, crown.y - 0.05, crown.z - 0.12], [0.115, crown.y + 0.19, crown.z + 0.17], 0.0047, 5000, 0.0014
      ),
    }),
    ...netPieces('bone', [jaw], () => head.jawForm(), {
      jaw: net(
        [jaw], [-0.09, chin.y - 0.135, chin.z - 0.045], [0.09, chin.y + 0.04, chin.z + 0.15], 0.0043, 1500, 0.0017
      ),
    }),
    upperTeeth: fixed('bone', skull, () => head.upperTeeth()),
    lowerTeeth: fixed('bone', jaw, () => head.lowerTeeth()),
    marks: fixed('bone', skull, () => head.marks()),
    eyes: { in: 'eye', on: skull, twin: skull, make: () => head.eyeLight() },
    thirdEye: fixed('eye', skull, () => head.eyeLight('third')),
    circlet: fixed('bronze', skull, () => circlet(head.at)),
    hood: fixed('cloth', skull, robes.hood),
    lining: fixed('cloth', skull, robes.lining),
    hoodBands: fixed('cloth', skull, robes.hoodBands),
    hoodRows: fixed('thread', skull, robes.hoodRows),
    robe: worn('cloth', robe, robes.robe),
    robeBands: worn('cloth', robe, robes.robeBands),
    robeRows: worn('thread', robe, robes.robeRows),
    apron: worn('cloth', [rig.body, ...thigh], robes.apron),
    cape: fixed('cloth', chest, robes.cape),
    capeBands: fixed('cloth', chest, robes.capeBands),
    capeRows: fixed('thread', chest, robes.capeRows),
    upperTier: fixed('cloth', chest, robes.upperTier),
    lowerTiers: fixed('cloth', rig.body, robes.lowerTiers),
    ...sleeves,
    beads: fixed('bone', chest, goods.beads),
    medal: fixed('bronze', chest, goods.medal),
    belt: fixed('hide', rig.body, () => goods.belt(beltY)),
    ...ropePieces(rig.ropes, ROPE),
    casket: fixed('bronze', rig.casket, goods.casket),
    relic: fixed('bone', rig.casket, goods.relic),
    relicLight: fixed('glow', rig.casket, goods.relicLight),
    ...Object.fromEntries(rig.skulls.flatMap((on, i): [string, Pieces[string]][] => [
      [`circling${i}`, fixed('bone', on, goods.orbiter)], [`circlingLight${i}`, fixed('eye', on, goods.orbiterLight)],
    ])),
  };
}
