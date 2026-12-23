// The Ossuary Cantor's joints: a body with no legs floating over its hem, its ribs on two hinges at the spine, a bell
// for a heart, a skull with its jaw on a neck of its own, a halo behind it, and two arms, the left's hand round a
// crozier. Apart from its pieces, which the fight's server never loads (headless/swap/entities/models/form/lay.ts).
import { Euler, Node, Quat, Vec3, type Geometry, type Material,
  type Vec3Tuple } from '../../../../../engine/api/index.ts';
import * as shapes from '../../../../../engine/api/shapes/index.ts';
import { joint } from '../../../rig';

/** Its measures (m): the hem's height, the waist's, the heart's, the shoulders' and how far out they are, the skull's;
 *  the arm's two bones. */
export const HEM_Y = 0.55;
export const WAIST_Y = 3.0;
export const HEART_Y = 3.95;
export const SHOULDER_Y = 4.75;
export const SHOULDER_X = 0.64;
export const SKULL_Y = 5.35;
export const UPPER = 1.35;
export const FORE = 1.3;
/** where its back runs behind its middle (m): what its ribs hang from */
export const SPINE_Z = -0.34;
/** how far off its middle each side's ribs are hinged (m) */
export const HINGE_X = 0.06;

/** how far off its wrist the crozier stands with its arm at rest: in towards its middle, and ahead (m) */
export const GRIP: Vec3Tuple = [-0.122, 0, 0.33];
/** the turns of that arm's joints at rest (`animate` in cantor.ts), the shoulder's, the elbow's, the wrist's: undone,
 *  the crozier stands upright in its hand */
const ARM_AT_REST: Vec3Tuple[] = [[-0.35, 0, 0.18], [-0.75, 0, 0], [0.6, 0, 0]];
/** how far its top leans out from the head (rad) */
const LEAN = -0.06;
/** the crozier's crook: where its bend begins over the hand, how wide it is, which way it's turned (rad: 0 in towards
 *  the head, a quarter turn ahead), how far it goes round (rad). (Turned in, its bell hung before the face.) */
export const CROOK = { from: 3.05, r: 0.29, turned: 2.05, round: Math.PI * 1.22 };

/** A point of the crook at `share` of its way round (m, the crozier's space). */
export function crookAt(share: number): Vec3 {
  const round = share * CROOK.round;
  const aside = -(1 - Math.cos(round)) * CROOK.r;
  return new Vec3(aside * Math.cos(CROOK.turned), CROOK.from + Math.sin(round) * CROOK.r * 1.1,
    -aside * Math.sin(CROOK.turned));
}

export interface CantorRig {
  root: Node;
  body: Node;
  hem: Node;
  /** its ribs, the left side's and the right's, each swinging open about the spine */
  ribs: Node[];
  heart: Node;
  neck: Node;
  skull: Node;
  jaw: Node;
  halo: Node;
  /** the crozier's arm first (+x), then the conducting one */
  shoulder: Node[];
  elbow: Node[];
  hand: Node[];
  crozier: Node;
  /** the bell hung from its crook */
  lamp: Node;
  /** what a server lays in the sculpt's stead */
  stand: () => { on: Node; geometry: Geometry }[];
}

/** The Cantor's joints, at rest. (Its skin is its pieces' own.) */
export function cantorRig(_skin: Material): CantorRig {
  const root = new Node();
  const body = joint(root, 0, 0, 0);
  const hem = joint(body, 0, HEM_Y + 0.05, 0);
  const ribs = [1, -1].map((side) => joint(body, side * HINGE_X, 0, SPINE_Z));
  const heart = joint(body, 0, HEART_Y + 0.25, 0.02);
  const neck = joint(body, 0, SHOULDER_Y + 0.1, -0.12);
  const skull = joint(neck, 0, SKULL_Y - SHOULDER_Y - 0.1, 0.06);
  const jaw = joint(skull, 0, 0.006, 0.045);
  const halo = joint(neck, 0, SKULL_Y - SHOULDER_Y + 0.15, -0.6);
  const shoulder = [1, -1].map((side) => joint(body, side * SHOULDER_X, SHOULDER_Y, -0.02));
  const elbow = shoulder.map((node) => joint(node, 0, -UPPER, 0));
  const hand = elbow.map((node) => joint(node, 0, -FORE, 0));
  const crozier = joint(hand[0]);
  const turned = ARM_AT_REST.reduce((sum, turn) => sum.multiply(new Quat().setFromEuler(new Euler(...turn))),
    new Quat()).invert();
  crozier.position.set(...GRIP).applyQuaternion(turned);
  crozier.quaternion.copy(turned).multiply(new Quat().setFromEuler(new Euler(0, 0, LEAN)));
  const lamp = joint(crozier, ...crookAt(1).toArray());
  const stand = (): { on: Node; geometry: Geometry }[] => [
    { on: body, geometry: shapes.cylinder(0.7, 1.75, 2.6, 12).translate(0, 1.75, 0) },
    { on: body, geometry: shapes.cylinder(0.8, 0.85, 1.9, 12).translate(0, 3.95, 0) },
    { on: neck, geometry: shapes.cylinder(0.12, 0.14, 0.6, 6).translate(0, 0.2, 0) },
    { on: skull, geometry: shapes.sphere(0.34, 10, 8).translate(0, 0.16, 0.05) },
    ...shoulder.map((on) => ({ on, geometry: shapes.cylinder(0.24, 0.3, UPPER, 8).translate(0, -UPPER / 2, 0) })),
    ...elbow.map((on) => ({ on, geometry: shapes.cylinder(0.2, 0.09, FORE, 6).translate(0, -FORE / 2, 0) })),
    ...hand.map((on) => ({ on, geometry: shapes.sphere(0.2, 6, 5).translate(0, -0.2, 0) })),
  ];
  return { root, body, hem, ribs, heart, neck, skull, jaw, halo, shoulder, elbow, hand, crozier, lamp, stand };
}
