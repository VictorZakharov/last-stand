// The boxes a body on the humanoid rig is meshed in (form/pieces.ts): its trunk with its upper arms, its hips with its
// thighs, and each forearm, hand, shin and foot apart, so an arm hanging by a thigh never runs into it. The head is the
// foe's own to box.
import type { Node } from '../../../engine/api/index.ts';
import type { Joints } from '../rig';
import { atRest, boxOf, type FormNet } from './pieces';

/** How a body is cut up (m, at rest): the halves of its boxes, and the triangles each box keeps. */
export interface BodyCuts {
  /** half the trunk's width, and how far it goes behind and ahead */
  trunk: [half: number, back: number, ahead: number];
  /** half the hips' width, and how far they go behind and ahead */
  hips: [half: number, back: number, ahead: number];
  /** an arm below its elbow: its inner and outer sides, and half its depth */
  arm: [inner: number, outer: number, deep: number];
  /** a hand: how far it goes in, out, down, behind and ahead of its joint */
  hand: [inner: number, outer: number, down: number, back: number, ahead: number];
  /** a leg below its knee: its inner and outer sides, and half its depth */
  leg: [inner: number, outer: number, deep: number];
  /** a foot: how far it goes behind and ahead of its joint */
  foot: [back: number, ahead: number];
  /** how far over the elbow the trunk's box ends, and how far under the knee the hips' does */
  over: number;
  /** the neck's height, from its joint */
  neck: number;
  triangles: { trunk: number; hips: number; arm: number; hand: number; shin: number; foot: number };
  /** a hand's cell; the trunk's is 1.7 times it (0.0045) */
  cell?: number;
}

export const limbsOf = (j: Joints): { trunk: Node[]; arms: Node[]; legs: Node[] } => ({
  trunk: [j.hips, j.spine, j.chest, j.neck],
  arms: [j.shoulderL, j.elbowL, j.handL, j.shoulderR, j.elbowR, j.handR],
  legs: [j.thighL, j.kneeL, j.ankleL, j.thighR, j.kneeR, j.ankleR],
});

export function bodyNets(j: Joints, cuts: BodyCuts): Record<string, FormNet> {
  const [neck, elbow, hand, knee, ankle] = atRest(j.root, j.neck, j.elbowL, j.handL, j.kneeL, j.ankleL);
  const { trunk, arms, legs } = limbsOf(j);
  const { over, triangles, cell = 0.0045 } = cuts;
  const [waistY, kneeY, wristY, ankleY] = [elbow.y + over, knee.y - over, hand.y + cell * 3, ankle.y + cell * 9];
  const error = cell * 0.6;
  const lap = cell * 2.6;
  const nets: Record<string, FormNet> = {
    trunk: {
      on: [...trunk, ...arms], box: boxOf([-cuts.trunk[0], waistY - lap, -cuts.trunk[1]], [cuts.trunk[0], neck.y + cuts.neck, cuts.trunk[2]]),
      net: { cell: cell * 1.6, triangles: triangles.trunk, error },
    },
    hips: {
      on: [...trunk, ...legs], box: boxOf([-cuts.hips[0], kneeY, -cuts.hips[1]], [cuts.hips[0], waistY, cuts.hips[2]]),
      net: { cell: cell * 1.6, triangles: triangles.hips, error },
    },
  };
  for (const side of [1, -1] as const) {
    const name = side > 0 ? 'L' : 'R';
    nets[`arm${name}`] = {
      on: arms, box: boxOf([cuts.arm[0], wristY, -cuts.arm[2]], [cuts.arm[1], waistY, cuts.arm[2]], side), net: { cell: cell * 1.3, triangles: triangles.arm, error },
    };
    const [inner, outer, down, back, ahead] = cuts.hand;
    nets[`hand${name}`] = {
      on: arms, box: boxOf([hand.x - inner, hand.y - down, -back], [hand.x + outer, wristY + lap, ahead], side), net: { cell, triangles: triangles.hand, error },
    };
    nets[`shin${name}`] = {
      on: legs, box: boxOf([cuts.leg[0], ankleY, -cuts.leg[2]], [cuts.leg[1], kneeY + lap, cuts.leg[2]], side), net: { cell: cell * 1.3, triangles: triangles.shin, error },
    };
    nets[`foot${name}`] = {
      on: legs, box: boxOf([cuts.leg[0], -0.03, -cuts.foot[0]], [cuts.leg[1], ankleY + lap, cuts.foot[1]], side), net: { cell, triangles: triangles.foot, error },
    };
  }
  return nets;
}
