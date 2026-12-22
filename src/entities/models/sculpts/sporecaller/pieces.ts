// The Sporecaller, built whole on his rig: a tired old wizard under a great mushroom's cap, his beard long and wavy, in
// brown robes the moss has grown over, shelf fungi on his shoulders, seed pods of light on his rope and in his staff.
import { Material, Node, Vec3, type Geometry, type Vec3Tuple } from '../../../../engine/api/index.ts';
import { BodyForm, type Brush } from '../../form/bodyForm';
import { strand } from '../../form/strand';
import { shutHand, openHand, type HandLook } from '../../form/hands';
import { atRest, boxOf, netPieces, placed, type FormNet, type Pieces } from '../../form/pieces';
import type { Arm } from '../../form/robes';
import type { Joints } from '../../rig';
import { ellipsoid } from '../../sdf';
import * as growth from './growth';
import * as head from './head';
import * as robes from './robes';
import { sporecallerRig, type SporecallerRig } from './rig';
import { NAIL, ROPE, SKIN } from './tones';
import { cord } from '../witch/trinkets';

/** His pieces on `rig`, or for the worker on one of their own. */
export const sculpt = (rig: SporecallerRig = sporecallerRig(new Material())): Pieces => sporecallerPieces(rig);

/** How far his cap and his face are tipped back on their joints, which his stoop leans forward (rad). */
const TIPPED = { cap: -0.43, face: -0.27 };
/** and how far down and back the cap sits, pulled down to his brow as a hat is (m) */
const CAP_AT: Vec3Tuple = [0, -0.012, -0.08];
const tipped = (geometry: Geometry, by: number, at: Vec3Tuple = [0, 0, 0]): Geometry => placed(geometry, at, [by, 0, 0]);
const HAND: HandLook = { skin: SKIN, nail: NAIL, stout: 1.12 };

function sporecallerPieces({ j, skirt, cap, staff, podMesh }: SporecallerRig): Pieces {
  const [shoulder, elbow, wrist, face, ankle] = atRest(j.root, j.shoulderL, j.elbowL, j.handL, j.head, j.ankleL);
  const arm: Arm = { x: shoulder.x, shoulder: shoulder.y, elbow: elbow.y, wrist: wrist.y };
  const limbs = [j.handL, j.handR, j.ankleL, j.ankleR, j.elbowL, j.elbowR];
  const around = (at: Vec3, low: Vec3Tuple, high: Vec3Tuple, side: 1 | -1, on: Node[], net: FormNet['net']): FormNet => ({
    on, net, box: boxOf(new Vec3(...low).add(at).toArray(), new Vec3(...high).add(at).toArray(), side),
  });
  const hand = (side: 1 | -1): FormNet => around(wrist, [-0.12, -0.2, -0.13], [0.12, 0.15, 0.13], side, side > 0 ? [j.handL, j.elbowL] : [j.handR, j.elbowR],
    { cell: 0.0036, triangles: 950, error: 0.0018 });
  const foot = (side: 1 | -1): FormNet => around(ankle, [-0.1, -0.08, -0.09], [0.1, 0.06, 0.2], side, [side > 0 ? j.ankleL : j.ankleR],
    { cell: 0.005, triangles: 600, error: 0.002 });
  const at = { in: 'mossy', on: skirt };
  return {
    under: { in: 'robe', on: skirt, make: robes.underSkirt },
    over: { ...at, make: robes.overSkirt },
    skirtMoss: { in: 'robe', on: skirt, make: robes.skirtMoss },
    hemMushrooms: { in: 'wood', on: skirt, make: () => growth.hemMushrooms(robes.overLie) },
    bodice: { in: 'robe', on: [j.hips, j.spine, j.chest], make: () => robes.bodice(0.78, 0.987) },
    mantle: { in: 'mossy', on: j.chest, make: robes.mantle },
    underMantle: { in: 'mossy', on: j.chest, make: robes.underMantle },
    mantleMoss: { in: 'robe', on: j.chest, make: robes.mantleMoss },
    cowl: { in: 'robe', on: j.chest, make: robes.cowl },
    shelves: { in: 'wood', on: j.chest, make: () => growth.shelves(robes.mantleLie) },
    sleeveL: { in: 'mossy', on: [j.shoulderL, j.elbowL], make: () => robes.sleeve(arm, 1) },
    sleeveR: { in: 'mossy', on: [j.shoulderR, j.elbowR], make: () => robes.sleeve(arm, -1) },
    ...netPieces('flesh', [j.head], () => head.headForm(j, TIPPED.face), {
      face: { on: [j.head], box: boxOf([-0.16, face.y - 0.17, -0.17], [0.16, face.y + 0.22, 0.25]), net: { cell: 0.004, triangles: 2600, error: 0.001 } },
    }),
    beard: { in: 'hair', on: j.head, make: () => tipped(head.beard(), TIPPED.face) },
    tufts: { in: 'hair', on: j.head, make: () => tipped(head.tufts(), TIPPED.face) },
    ...netPieces('flesh', limbs, () => limbsForm(j, limbs), { handL: hand(1), handR: hand(-1), footL: foot(1), footR: foot(-1) }),
    eyes: { in: 'eye', on: j.head, make: () => tipped(head.eyes(), TIPPED.face) },
    cap: { in: 'cap', on: cap, make: () => tipped(head.cap(), TIPPED.cap, CAP_AT) },
    gills: { in: 'robe', on: cap, make: () => tipped(head.gills(), TIPPED.cap, CAP_AT) },
    spots: { in: 'spots', on: cap, make: () => tipped(head.spots(), TIPPED.cap, CAP_AT) },
    veil: { in: 'robe', on: j.head, make: head.veil },
    rope: { in: 'wood', on: j.hips, make: () => cord(growth.ROPE_AT.wide, growth.ROPE_AT.deep, 0.0125, 14, ROPE).translate(0, growth.ROPE_AT.y, growth.ROPE_AT.ahead) },
    podStrings: { in: 'wood', on: j.hips, make: growth.podStrings },
    pods: { in: 'pod', on: j.hips, make: growth.pods },
    staff: { in: 'wood', on: staff, make: growth.staff },
    stavePod: { in: 'pod', on: podMesh, make: growth.stavePod },
  };
}

/** His hands (the right shut round his staff, the left hanging open) and his bare feet. */
function limbsForm(j: Joints, bones: Node[]): BodyForm {
  const form = new BodyForm(j.root, bones);
  form.size = 0.5;
  form.sided(j.handL, 1, SKIN, (b) => openHand(b.placed([0, 0, 0], [0, 1.0, 0]), HAND));
  form.sided(j.handR, -1, SKIN, (b) => shutHand(b.placed([0, 0, 0], [0, Math.PI / 2, 0]), HAND));
  // (his forearms, up into the sleeves: without them each hand hung by itself in its cuff)
  const [{ y: elbow }, { y: wrist }] = atRest(j.root, j.elbowL, j.handL);
  const long = elbow - wrist;
  form.pair(j.elbowL, j.elbowR, (b) => b.hide(strand([[0, -long * 0.3, 0], [0, -long * 0.6, 0], [0, -long, 0]], [0.034, 0.03, 0.021]), 0.014), SKIN);
  form.pair(j.ankleL, j.ankleR, foot, SKIN);
  return form;
}

/** A bare foot, its sole 5 cm under its joint. */
function foot(b: Brush): void {
  b.hide(strand([[0, 0.05, -0.012], [0, -0.004, -0.008]], [0.032, 0.034]), 0.02);
  b.hide(ellipsoid(0, -0.022, -0.026, 0.03, 0.03, 0.034), 0.02);
  b.hide(strand([[0, -0.006, 0.02], [0.004, -0.024, 0.075], [0.004, -0.032, 0.105]], [0.034, 0.031, 0.022]), 0.02);
  [[-0.026, 0.128, 0.0165], [-0.006, 0.132, 0.0125], [0.012, 0.127, 0.012], [0.028, 0.119, 0.0112], [0.042, 0.108, 0.0105]].forEach(([x, z, r]) => {
    b.in(SKIN).hide(strand([[x * 0.8, -0.034, z - 0.04], [x, -0.05 + r, z]], [r * 0.95, r]), 0.006);
    b.in(NAIL).hide(ellipsoid(x, -0.048 + r * 1.75, z + r * 0.35, r * 0.6, r * 0.3, r * 0.6), 0.001);
  });
  b.cut(ellipsoid(0, -2.0495, 0, 4, 2, 4), 0.003);
}
