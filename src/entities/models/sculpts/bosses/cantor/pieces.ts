// The Ossuary Cantor, built whole on its rig: a tall old priest of bone floating over a torn hem in three layers of
// heavy cloth, candles crowning its skull, a halo of little skulls behind it, a bell for a heart, a crozier in one
// hand.
import { Material, type Geometry, type Node, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import { atRest, boxOf, netPieces, type FormNet, type Pieces } from '../../../form/pieces';
import * as bones from './bones';
import * as crown from './crown';
import * as gear from './gear';
import { cantorRig, SPINE_Z, type CantorRig } from './rig';
import * as robes from './robes';
import * as skull from './skull';

/** Its pieces on `rig`, or for the worker on one of their own. */
export const sculpt = (rig: CantorRig = cantorRig(new Material())): Pieces => cantorPieces(rig);

function cantorPieces(rig: CantorRig): Pieces {
  const { root, body, hem, ribs, heart, neck, halo, shoulder, elbow, hand, crozier, lamp } = rig;
  const [head, jaw, throat, elbowL, wristL, elbowR, wristR, staff, low] = atRest(
    root, rig.skull, rig.jaw, neck, elbow[0], hand[0], elbow[1], hand[1], crozier, hem,
  );
  const net = (on: Node[], low: Vec3Tuple, high: Vec3Tuple, cell: number, triangles: number,
    error = 0.005): FormNet => (
    { on, box: boxOf(low, high), net: { cell, triangles, error } }
  );
  const fixed = (material: string, node: Node, make: () => Geometry): Pieces[string] => (
    { in: material, on: node, make: material === 'bone' ? () => gear.unlit(make()) : make }
  );
  /** a forearm's box: from the wrist to past the elbow */
  const fore = (x: number, wrist: number, top: number): [Vec3Tuple, Vec3Tuple] =>
    [[x - 0.2, wrist - 0.06, -0.22], [x + 0.2, top + 0.16, 0.2]];
  return {
    under: fixed('cloth', body, robes.underRobe),
    robe: fixed('cloth', body, robes.robe),
    mantle: fixed('cloth', body, robes.mantle),
    ...netPieces('cloth', [body], () => robes.cowlForm(rig), {
      cowl: net([body], [-1.1, 4.3, -1.1], [1.1, 5.4, 0.8], 0.034, 1700, 0.01),
    }),
    sleeveL: { in: 'cloth', on: [shoulder[0], elbow[0]], make: () => robes.sleeve(1) },
    sleeveR: { in: 'cloth', on: [shoulder[1], elbow[1]], make: () => robes.sleeve(-1) },
    tatters: fixed('cloth', hem, () => robes.tatters(low.y)),
    lining: fixed('cloth', body, robes.lining),
    belt: fixed('cloth', body, robes.belt),
    ...netPieces('bone', [rig.skull], () => skull.skullForm(rig), {
      skull: net([rig.skull], [-0.31, head.y - 0.2, head.z - 0.36], [0.31, head.y + 0.52, head.z + 0.42], 0.0105, 4500,
        0.0026),
    }),
    ...netPieces('bone', [rig.jaw], () => skull.jawForm(rig), {
      jaw: net([rig.jaw], [-0.26, jaw.y - 0.32, jaw.z - 0.14], [0.26, jaw.y + 0.1, jaw.z + 0.36], 0.0108, 1800, 0.0026),
    }),
    upperTeeth: fixed('bone', rig.skull, skull.upperTeeth),
    lowerTeeth: fixed('bone', rig.jaw, skull.lowerTeeth),
    ...Object.fromEntries([0, 1].map((k) => [`crack${k}`, fixed('bone', rig.skull, () => skull.cracks(rig)[k])])),
    eyes: { in: 'eye', on: rig.skull, twin: rig.skull, make: skull.eyeLight },
    circlet: fixed('iron', rig.skull, crown.circlet),
    candles: fixed('candle', rig.skull, crown.candles),
    haloRings: fixed('iron', halo, crown.haloRings),
    haloSkulls: fixed('bone', halo, crown.haloSkulls),
    haloLights: fixed('eye', halo, crown.haloLights),
    ...netPieces('bone', [neck], () => bones.neckForm(rig), {
      neck: net([neck], [-0.2, throat.y - 0.24, throat.z - 0.42], [0.2, throat.y + 0.6, throat.z + 0.22], 0.014, 1200,
        0.004),
    }),
    ...netPieces('bone', [body], () => bones.trunkForm(rig), {
      trunk: net([body], [-0.72, 2.6, SPINE_Z - 0.36], [0.72, 4.96, 0.62], 0.02, 2300, 0.007),
    }),
    ...netPieces('bone', ribs, () => bones.cageForm(rig), {
      ribsL: net([ribs[0]], [-0.06, 3.4, SPINE_Z - 0.24], [0.76, 4.92, 0.62], 0.017, 3300, 0.005),
      ribsR: net([ribs[1]], [-0.76, 3.4, SPINE_Z - 0.24], [0.06, 4.92, 0.62], 0.017, 3300, 0.005),
    }),
    ...netPieces('bone', [elbow[0], crozier], () => bones.gripArmForm(rig), {
      foreL: net([elbow[0]], ...fore(elbowL.x, wristL.y, elbowL.y), 0.0145, 900, 0.004),
      grip: net([crozier], [staff.x - 0.45, staff.y - 0.5, staff.z - 0.5],
        [staff.x + 0.45, staff.y + 0.5, staff.z + 0.5], 0.0125, 2100, 0.003),
    }),
    ...netPieces('bone', [elbow[1], hand[1]], () => bones.openArmForm(rig), {
      foreR: net([elbow[1]], ...fore(elbowR.x, wristR.y, elbowR.y), 0.0145, 900, 0.004),
      open: net([hand[1]], [wristR.x - 0.62, wristR.y - 0.85, -0.3], [wristR.x + 0.4, wristR.y + 0.1, 0.36], 0.0125,
        2100, 0.003),
    }),
    crozierBone: fixed('bone', crozier, gear.crozierBone),
    crozierBands: fixed('iron', crozier, gear.crozierBands),
    beltSkull: fixed('bone', body, gear.beltSkull),
    heartBell: fixed('bronze', heart, gear.heartBell),
    heartChain: fixed('bronze', heart, () => gear.unlit(gear.heartChain())),
    heartClapper: fixed('heart', heart, gear.heartClapper),
    lampBell: fixed('bronze', lamp, gear.lampBell),
    lampClapper: fixed('lantern', lamp, gear.lampClapper),
  };
}
