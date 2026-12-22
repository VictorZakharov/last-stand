// The Ossuary Twins' joints: two tall skeletons on one rig in each one's measures, and Slab's own, the stone in his
// hand. Built in metres for the game (`unit` 1), and a third as large for the sculpt, whose kit works in a man's
// measures (form/resized.ts). Apart from their pieces, which the fight's server never loads (headless/swap's lay.ts).
import { Node, Vec3, type Geometry, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import * as shapes from '../../../../../engine/api/shapes/index.ts';
import { joint } from '../../../rig';

/** how much larger they stand than they're sculpted */
export const GROWN = 3;

/** A twin's measures (m): the height of its hips, its shoulders and its skull; how thick its bones are; its width; its
 *  arm's two bones; its skull's size against a man's; its hand's length and its foot's height. */
export interface TwinFrame {
  hip: number; shoulder: number; skull: number; thick: number; wide: number; upper: number; fore: number;
  head: number; hand: number; foot: number;
}
export const SLAB: TwinFrame = {
  hip: 2.1, shoulder: 4.3, skull: 4.85, thick: 0.21, wide: 1.45, upper: 1.25, fore: 1.15, head: 3.6, hand: 0.66,
  foot: 0.26,
};
export const RELIQUARY: TwinFrame = {
  hip: 2.4, shoulder: 4.7, skull: 5.25, thick: 0.12, wide: 0.95, upper: 1.35, fore: 1.25, head: 3.1, hand: 0.6,
  foot: 0.22,
};

/** how far the chest's joint is over the hips (m), and the shoulders' under the trunk's top */
const WAIST = 0.35;
const DROP = 0.05;
/** where the jaw is hinged on the skull's joint (m, a man's skull) */
const JAW: Vec3Tuple = [0, 0.002, 0.015];

export interface Stand { on: Node; geometry: Geometry }

/** the skulls on a rope at a twin's hip */
export const BELT_SKULLS = 4;
/** how a rope of skulls hangs round the hips (m): how low it hangs at its ends and at each knot (a slack loop, a skull
 *  a knot, each clear of the next), and from where to where round them its own kind's and the other's go (rad from
 *  ahead; the other's behind) */
const DIPS = [0, 0.2, 0.33, 0.33, 0.2, 0];
const ROUND = { own: [0.42, 2.12], other: [2.02, 3.66] };

/** A twin's two ropes of skulls: each kind's joint at its middle on the belt, its loop, and a joint a knot (all in the
 *  rope's space), the way each knot's skull faces (rad). */
export interface HipRope { on: Node; loop: Vec3[]; knots: Node[]; facing: number[] }

/** A twin's joints, each pair's left first (+x), and where its parts are (m): the trunk's height over the chest's
 *  joint, the spine's depth, the belt's height and radius, how far out its hips are. */
export interface TwinRig {
  root: Node; body: Node; chest: Node; neck: Node; skull: Node; jaw: Node;
  thigh: Node[]; shin: Node[]; shoulder: Node[]; elbow: Node[]; hand: Node[];
  span: number; spineZ: number; beltY: number; beltR: number; hipX: number;
  /** its ropes of skulls: its own kind's, and its brother's, behind */
  ropes: { own: HipRope; other: HipRope };
  /** every joint, in one order whatever the rig's size */
  nodes: Node[];
  /** what a server lays in the sculpt's stead */
  stand: () => Stand[];
}

/** A rope of skulls on `body`, on its `side`, from the belt at the height `y`, round the oval `hips`: tied at `tied` of
 *  that oval, where the belt's rope goes. */
function hipRope(
  body: Node, side: number, y: number, hips: [number, number], [from, to]: number[], unit: number, tied: number
): HipRope {
  const at = (share: number, dip: number): Vec3 => {
    const turn = from + (to - from) * share;
    const out = share === 0 || share === 1 ? tied : 1;
    return new Vec3(side * Math.sin(turn) * hips[0] * out, y - dip * unit, Math.cos(turn) * hips[1] * out);
  };
  const middle = at(0.5, 0);
  const on = joint(body, ...middle.toArray());
  const shares = Array.from({ length: BELT_SKULLS }, (_, i) => (i + 0.5) / BELT_SKULLS);
  const loop = [0, ...shares, 1].map((share, i) => at(share, DIPS[i]).sub(middle));
  return {
    on, loop, knots: loop.slice(1, -1).map((place) => joint(on, ...place.toArray())),
    facing: shares.map((share, i) => side * (from + (to - from) * share) + (i % 2 ? 0.25 : -0.25)),
  };
}

/** The joints of `frame` at rest, `unit` of their size: its skulls hang on its `side` (1 its left), round `hips` (the
 *  oval's half width and depth, m), tied to the belt at `tied` of it. */
export function twinRig(frame: TwinFrame, unit: number, side: 1 | -1, hips: [number, number], tied: number): TwinRig {
  const f = Object.fromEntries(
    Object.entries(frame).map(([name, value]) => [name, value * unit])
  ) as unknown as TwinFrame;
  const root = new Node();
  const body = joint(root, 0, 0, 0);
  const hipX = 0.32 * f.wide;
  const span = f.shoulder - f.hip - WAIST * unit;
  const spineZ = -0.27 * f.wide;
  const thigh = [1, -1].map((side) => joint(body, side * hipX, f.hip, 0));
  const shin = thigh.map((node) => joint(node, 0, -f.hip / 2, 0));
  const chest = joint(body, 0, f.hip + WAIST * unit, 0);
  const neck = joint(chest, 0, span + DROP * unit, spineZ + 0.12 * f.wide);
  const skull = joint(neck, 0, f.skull - f.shoulder, 0.06 * unit);
  const jaw = joint(skull, ...JAW.map((value) => value * f.head) as Vec3Tuple);
  const shoulder = [1, -1].map((side) => joint(chest, side * 0.6 * f.wide, span - DROP * unit, 0));
  const elbow = shoulder.map((node) => joint(node, 0, -f.upper, 0));
  const hand = elbow.map((node) => joint(node, 0, -f.fore, 0));
  const [wide, deep] = hips.map((value) => value * unit);
  const ropes = {
    own: hipRope(body, side, f.hip + 0.85 * hipX - 0.03 * unit, [wide, deep], ROUND.own, unit, tied),
    other: hipRope(body, side, f.hip + 0.85 * hipX - 0.03 * unit, [wide, deep], ROUND.other, unit, tied),
  };
  const limb = (on: Node, top: number, foot: number, long: number): Stand => (
    { on, geometry: shapes.cylinder(top, foot, long, 7).translate(0, -long / 2, 0) }
  );
  const stand = (): Stand[] => [
    { on: body, geometry: shapes.sphere(hipX * 1.3, 8, 6).translate(0, f.hip + hipX * 0.3, 0) },
    { on: chest, geometry: shapes.cylinder(f.wide * 0.5, f.wide * 0.34, span * 0.95, 10).translate(0, span * 0.5, 0) },
    limb(neck, f.thick * 0.6, f.thick * 0.6, 0.3 * unit),
    { on: skull, geometry: shapes.sphere(0.105 * f.head, 10, 8).translate(0, 0.07 * f.head, 0.03 * f.head) },
    ...thigh.map((on) => limb(on, f.thick * 0.75, f.thick * 0.6, f.hip / 2)),
    ...shin.map((on) => limb(on, f.thick * 0.7, f.thick * 0.5, f.hip / 2)),
    ...shoulder.map((on) => limb(on, f.thick * 0.8, f.thick * 0.6, f.upper)),
    ...elbow.map((on) => limb(on, f.thick * 0.6, f.thick * 0.5, f.fore)),
    ...hand.map((on) => limb(on, f.hand * 0.22, f.hand * 0.12, f.hand)),
  ];
  return {
    root, body, chest, neck, skull, jaw, thigh, shin, shoulder, elbow, hand, span, spineZ, hipX,
    beltY: f.hip + 0.85 * hipX, beltR: 1.28 * hipX, ropes, stand,
    nodes: [
      root, body, chest, neck, skull, jaw, ...thigh, ...shin, ...shoulder, ...elbow, ...hand,
      ropes.own.on, ...ropes.own.knots, ropes.other.on, ...ropes.other.knots,
    ],
  };
}

/** Slab's joints: the twins', and the stone's, at its grip in his left hand. */
export interface SlabRig extends TwinRig { stone: Node }

/** where the grip lies in his shut hand (m), and the stone ahead of it, its back over his knuckles: half its width, its
 *  top, its foot, its depth, and how far ahead of the grip its middle is */
const GRIP: Vec3Tuple = [0.02, -0.3, -0.115];
export const STONE = { half: 0.56, top: 0.74, foot: -1.2, deep: 0.25, ahead: 0.38 };

export function slabRig(unit = 1): SlabRig {
  const rig = twinRig(SLAB, unit, -1, [0.82, 0.62], 0.93);
  const stone = joint(rig.hand[0], ...GRIP.map((value) => value * unit) as Vec3Tuple);
  const { half, top, foot, deep, ahead } = STONE;
  return {
    ...rig, stone, nodes: [...rig.nodes, stone],
    stand: () => [...rig.stand(), {
      on: stone,
      geometry: shapes.box(half * 2 * unit, (top - foot) * unit, deep * unit)
        .translate(0, (top + foot) / 2 * unit, ahead * unit),
    }],
  };
}
