// The Hollow Colossus, built whole on the Brute's rig: a giant of charcoal rock with a geode for a heart, amethysts
// crowning its head and maned down its back, a ram's horns, tusks, forged iron on one shoulder and chains on its wrists.
import { Material, Node, Vec3, type Geometry, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import { met } from '../../../form/laid';
import { atRest, boxOf, netPieces, type FormNet, type Pieces } from '../../../form/pieces';
import { seamLight } from '../../../form/seams';
import { ARM } from '../../brute/rig';
import { ellipsoid } from '../../../sdf';
import type { Field } from '../../../surfaceNets';
import { BELT, colossusForm, rockOf, seamJoints } from './body';
import * as growth from './crystals';
import * as gear from './gear';
import { eye, gum, horns, jawForm, lowerLid, mouth, tusks, upperLid } from './head';
import { colossusRig, type ColossusRig } from './rig';
import { LIGHT } from './tones';

/** Its pieces on `rig`, or for the worker on one of their own. */
export const sculpt = (rig: ColossusRig = colossusRig(new Material())): Pieces => colossusPieces(rig);

/** the angle two of its rock's faces meet by for the ridge between them to be an edge (rad) */
const CREASE = 0.3;

function colossusPieces({ j, jaw, face, chains, orbiters }: ColossusRig): Pieces {
  const trunk = [j.hips, j.spine, j.chest, j.neck];
  const arms = [[j.shoulderL, j.elbowL], [j.shoulderR, j.elbowR]];
  const legs = [[j.thighL, j.kneeL, j.ankleL], [j.thighR, j.kneeR, j.ankleR]];
  const bones = [...trunk, j.head, ...arms.flat(), j.handL, j.handR, ...legs.flat(), ...face.brows];
  const [hips, spine, chest, head, shoulder, hand, thigh, jawAt] = atRest(
    j.root, j.hips, j.spine, j.chest, j.head, j.shoulderL, j.handL, j.thighL, jaw,
  );
  const net = (on: Node[], low: Vec3Tuple, high: Vec3Tuple, side: 1 | -1, cell: number, triangles: number, error = 0.003): FormNet => (
    { on, box: boxOf(low, high, side), net: { cell, triangles, error }, crease: CREASE }
  );
  const x = shoulder.x;
  const limbs = Object.fromEntries(([1, -1] as const).flatMap((side, i): [string, FormNet][] => [
    [`arm${i}`, net(arms[i], [x - 0.27, hand.y + 0.03, -0.3], [x + 0.33, shoulder.y + 0.34, 0.3], side, 0.0138, 2600)],
    [`leg${i}`, net(legs[i], [thigh.x - 0.26, -0.12, -0.26], [thigh.x + 0.28, thigh.y + 0.18, 0.36], side, 0.0138, 2700)],
    [`hand${i}`, net([i ? j.handR : j.handL], [x - 0.32, hand.y - 0.5, -0.32], [x + 0.32, hand.y + 0.1, 0.32],
      side, 0.0098, 2700, 0.0022)],
  ]));
  let made: ReturnType<typeof colossusForm> | null = null;
  const body = (): ReturnType<typeof colossusForm> => (made ??= colossusForm(j, bones, face));
  const on = (material: string, node: Node, make: () => Geometry): Pieces[string] => ({ in: material, on: node, make });
  /** a strap's joint by its height: the hips, the spine or the chest */
  const hung = (y: number): [number, number][] => {
    const up = Math.min(1, Math.max(0, (y - spine.y - 0.12) / (chest.y - spine.y)));
    return [[1, 1 - up], [2, up]];
  };
  const upper = trunk.slice(0, 3);
  // (the strap goes over its shoulder and across the geode's mouth, not down into it)
  const hulls = [ellipsoid(0, 0.1, -0.045, 0.418, 0.25, 0.29), ellipsoid(0, -0.16, 0.015, 0.34, 0.27, 0.253)];
  const strapped = (): Field => {
    const under = body().form.fieldOn([...trunk, j.shoulderL]);
    return (px, py, pz) => (
      Math.min(under(px, py, pz), ...hulls.map((hull) => hull.distance(px - chest.x, py - chest.y, pz - chest.z)))
    );
  };
  /** (thinner than the crack it lies in, for the rock to stand dark either side of it) */
  const lightOf = (part: ReturnType<typeof seamJoints>[number][0]): Geometry => {
    const lines = body().seams.get(part)!.map((seam) => ({ ...seam, r: seam.r * 0.44 }));
    return seamLight(lines, 0.005, LIGHT, 0.14, { ends: 0.25, per: 1.5 });
  };
  const waist = (): Field => body().form.fieldOn([...trunk, j.thighL, j.thighR]);
  /** how far out its waist is, ahead or behind, under its belt's middle */
  const beltAt = (ahead: 1 | -1): number => {
    const middle = new Vec3(0, spine.y + BELT, 0);
    return Math.abs(met(waist(), new Vec3(0, middle.y, ahead * 0.6), middle)?.z ?? 0.23);
  };
  const tasset = (ahead: 1 | -1): Geometry =>
    gear.tassets(ahead, spine.y + BELT - 0.036 - hips.y, beltAt(ahead) + 0.01);
  return {
    ...netPieces('stone', bones, () => body().form, {
      trunk: net(trunk, [-0.62, 0.6, -0.46], [0.62, 1.78, 0.46], 1, 0.0135, 7800, 0.0026), ...limbs,
      head: net([j.head, ...face.brows], [-0.26, head.y - 0.14, head.z - 0.22], [0.26, head.y + 0.32, head.z + 0.28],
        1, 0.0072, 5400, 0.0013),
    }),
    ...netPieces('stone', [jaw], () => jawForm(j, jaw, rockOf(j)), {
      jaw: net([jaw], [-0.26, jawAt.y - 0.24, jawAt.z - 0.18], [0.26, jawAt.y + 0.1, jawAt.z + 0.3],
        1, 0.007, 2300, 0.0014),
    }),
    horns: on('horn', j.head, horns),
    tusks: on('horn', jaw, tusks),
    gums: { in: 'stone', on: jaw, twin: jaw, make: gum },
    upperLid: { in: 'stone', on: face.lids![0], twin: face.lids![1], make: upperLid },
    lowerLid: { in: 'stone', on: j.head, twin: j.head, make: lowerLid },
    mouth: { in: 'stone', on: j.head, twin: j.head, make: mouth },
    eyes: { in: 'eye', on: j.head, twin: j.head, make: eye },
    crown: on('crystal', j.head, growth.crown),
    mane: on('crystal', j.chest, growth.mane),
    geode: on('crystal', j.chest, growth.geode),
    heart: on('heat', j.chest, growth.heart),
    ...Object.fromEntries(seamJoints(j).map(([part, left, right]) => [
      `light_${part}`, { in: 'heat', on: left, twin: right, make: () => lightOf(part) },
    ])),
    ...Object.fromEntries(orbiters.map((orbiter, k) => [`shard${k}`, on('crystal', orbiter, () => growth.shard(k + 1))])),
    pauldron: on('iron', j.shoulderL, gear.pauldron),
    shoulderSpikes: on('horn', j.shoulderL, gear.shoulderSpikes),
    belt: { in: 'leather', on: upper, make: () => gear.belt(waist(), spine.y + BELT, () => [[1, 1]]) },
    strap: { in: 'leather', on: upper, make: () => gear.strap(strapped(), chest.y + 0.02, hung) },
    strapRing: on('iron', j.chest, () => gear.strapRing(strapped(), chest.y + 0.02, chest)),
    buckle: on('iron', j.spine, () => gear.buckle(beltAt(1) + 0.044).translate(0, BELT, 0)),
    buckleGem: on('crystal', j.spine, () => gear.buckleGem(beltAt(1) + 0.044).translate(0, BELT, 0)),
    tassets: on('iron', j.hips, () => tasset(1)),
    backTassets: on('iron', j.hips, () => tasset(-1)),
    beltChains: { in: 'iron', on: j.hips, twin: j.hips, make: gear.beltChains },
    shackle: { in: 'iron', on: j.elbowL, twin: j.elbowR, make: () => gear.shackle(-ARM.foreL + 0.078) },
    ...Object.fromEntries(chains.flatMap((list, s) => list.map((node, i) => [`link${s}${i}`, on('iron', node, () => gear.link(i % 2 === 1))]))),
  };
}
