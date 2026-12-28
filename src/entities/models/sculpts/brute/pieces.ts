// The Cinder Brute, built whole on its rig: a hulking giant of lava under a cracked black crust, glowing red in its seams and its
// open heart, with a ram's horns, tusks on a great underlip, a forged pauldron, a strap, a belt and broken shackles.
import { Material, Node, type Geometry, type Vec3Tuple } from '../../../../engine/api/index.ts';
import * as shapes from '../../../../engine/api/shapes/index.ts';
import type { BodyForm } from '../../form/bodyForm';
import { atRest, boxOf, netPieces, type FormNet, type Pieces } from '../../form/pieces';
import { bruteForm, fissured, rocky } from './body';
import * as gear from './gear';
import { eye, jawForm } from './head';
import { ARM, bruteRig, type BruteRig } from './rig';

/** Its pieces on `rig`, or for the worker on one of their own. */
export const sculpt = (rig: BruteRig = bruteRig(new Material())): Pieces => brutePieces(rig);

/** how far ahead of the chest its heart stands (m) */
const HEART = 0.247;

function brutePieces({ j, jaw, face, chains }: BruteRig): Pieces {
  const trunk = [j.hips, j.spine, j.chest, j.neck];
  const arms = [[j.shoulderL, j.elbowL], [j.shoulderR, j.elbowR]];
  const legs = [[j.thighL, j.kneeL, j.ankleL], [j.thighR, j.kneeR, j.ankleR]];
  const bones = [...trunk, j.head, ...arms.flat(), j.handL, j.handR, ...legs.flat(), ...face.brows];
  const [spine, head, shoulder, elbow, hand, thigh, jawAt] = atRest(j.root, j.spine, j.head, j.shoulderL, j.elbowL, j.handL, j.thighL, jaw);
  const net = (on: Node[], low: Vec3Tuple, high: Vec3Tuple, side: 1 | -1, cell: number, triangles: number, error = 0.0028): FormNet => (
    { on, box: boxOf(low, high, side), net: { cell, triangles, error } }
  );
  const x = shoulder.x;
  const nets = (): Record<string, FormNet> => {
    const sides = [1, -1] as const;
    return {
      trunk: net(trunk, [-0.6, 0.62, -0.44], [0.6, 1.75, 0.44], 1, 0.0145, 2100, 0.006),
      ...Object.fromEntries(sides.flatMap((side, i) => [
        [`arm${i}`, net(arms[i], [x - 0.25, hand.y + 0.03, -0.28], [x + 0.31, shoulder.y + 0.32, 0.28], side, 0.013, 1000, 0.0055)],
        [`leg${i}`, net(legs[i], [thigh.x - 0.24, -0.12, -0.24], [thigh.x + 0.26, thigh.y + 0.18, 0.35], side, 0.013, 1050, 0.0055)],
      ])),
      ...Object.fromEntries(sides.map((side, i) => [
        `hand${i}`, net([i ? j.handR : j.handL], [x - 0.29, hand.y - 0.45, -0.29], [x + 0.29, hand.y + 0.1, 0.29], side, 0.0092, 1050, 0.0045),
      ])),
    };
  };
  let made: BodyForm | null = null;
  const body = (): BodyForm => (made ??= bruteForm(j, bones, face));
  const on = (material: string, node: Node, make: () => Geometry): Pieces[string] => ({ in: material, on: node, make });
  return {
    ...netPieces('stone', bones, body, {
      ...nets(),
      head: net([j.head, ...face.brows], [-0.24, head.y - 0.14, head.z - 0.2], [0.24, head.y + 0.28, head.z + 0.28], 1, 0.0078, 2100, 0.0034),
    }),
    ...netPieces('stone', [jaw], () => Object.assign(jawForm(j, jaw, (x, y, z) => rocky(x, y, z, 0.45)), { mapped: fissured }), {
      jaw: net([jaw], [-0.24, jawAt.y - 0.2, jawAt.z - 0.16], [0.24, jawAt.y + 0.1, jawAt.z + 0.28], 1, 0.0085, 1000, 0.003),
    }),
    belt: { in: 'leather', on: trunk.slice(0, 3), make: () => gear.belt(body().fieldOn(trunk), spine.y) },
    buckle: on('iron', j.spine, () => gear.buckle(0.29)),
    apron: on('iron', j.hips, () => gear.apron(1)),
    backApron: on('iron', j.hips, () => gear.apron(-1)),
    pauldron: on('iron', j.shoulderL, gear.pauldron),
    shackle: { in: 'iron', on: j.elbowL, twin: j.elbowR, make: () => gear.shackle(elbow.y - hand.y > 0 ? -ARM.foreL + 0.08 : 0) },
    ...Object.fromEntries(chains.flatMap((list, s) => list.map((node, i) => [`link${s}${i}`, on('iron', node, () => gear.link(i % 2 === 1))]))),
    horns: on('horn', j.head, gear.horns),
    tusks: on('horn', jaw, gear.tusks),
    backCrags: on('stone', j.chest, gear.backCrags),
    crownCrags: on('stone', j.head, gear.crownCrags),
    shoulderCrags: on('stone', j.shoulderR, gear.shoulderCrags),
    heartRing: on('stone', j.chest, () => gear.heartRing(HEART)),
    heart: on('stone', j.chest, () => gear.heart(HEART - 0.012)),
    // (the fire in its mouth, over its lower jaw)
    mouth: on('heat', jaw, () => shapes.sphere(1, 12, 6).scale(0.078, 0.011, 0.066).translate(0, -0.024, 0.066)),
    eyes: { in: 'eye', on: j.head, twin: j.head, make: eye },
  };
}
