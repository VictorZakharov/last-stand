// Odo the merchant (world/houses/merchant.ts stands him in his shop; his trade is ui/merchant.ts): a stocky, cheerful
// travelling trader, drawn to read nothing like the library's Brother Hollis (from review: "why Odo looks like
// librarian?": both had a grey beard, spectacles, a felt cap and an oxblood front over brown): a saffron shirt with its
// sleeves rolled to the elbow over bare forearms, a teal waistcoat, a short tan apron, a broad teal hat with two plumes,
// and a curled moustache.
// His head and his body in its clothes are grown for him off the page (person/), and he isn't shown till he has them. His
// rig and his hands' joints are the heroes' own, which that body follows; his hat and what he holds are made here.
// What he does is his day (`odoLife.ts`: his tasks round the shop behind his counter, his glances, serving whoever
// comes in, where he goes and stands); here he's posed from it each frame: walked on the heroes' gait as every folk
// figure is (folkGait.ts: the walk cycle swings his body and the leg IK plants his feet), his trunk bent and turned,
// his head on what he looks at, his arms from their rest (hanging, or on the counter at his desk) to where his hands
// are wanted, and the things he handles moved into and out of his hands.
// A trade made earns a nod (`odoNods`).
import {
  CatmullRom3, DoubleSide, Geometry, Mat4, Material, Mesh, Node, Outline, Quat, Vec3,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { createKit } from '../../core/materials';
import { cloth as clothMaps, felt as feltMaps, leather as leatherMaps, pbrMaterialMaps } from '../../core/textures';
import { buildHumanoid, reachArm, updateJoints, type Joints } from './rig';
import { FolkGait } from './folkGait';
import { hatHolds, hatOn } from './odoHat';
import type { FootShape, LegIK } from './ik';
import { stripRig } from './shapes';
import type { SpeechPose } from '../../audio/hollis/poses';
import type { GrownHead } from './person/growing';
import { headSpot } from './person/headSpot';
import { digitsOnRound } from './person/roundHand';
import { Worn } from './person/worn';
import { built } from './steps';
import { buildHand, type Hand, jointsOf, loosen, poseHand, roundSeat, wrapRound, type Digit, type HandJoints, type Round } from './hands';
import { clamp, damp, lerp, smooth } from '../../util';
import { OdoLife, handTurn, ledgerFloor, ledgerHighest, type OdoScene, type OdoShop, type Thing } from './odoLife';

/** how high his hips ride over the rig's (m: his legs nearly straight over feet on the floor) */
const BODY_Y = 0.03;
/** how much larger his head and hat are than they're made, as Bertram's is (keeper.ts), over fuller sleeves */
const HEAD_SIZE = 1.25;
/** how far his feet reach from the rig's ankles (m): the riding boots his walk, his stand and his way down to a crate were
 *  made on */
const FEET: FootShape = { sole: 0.086, toe: 0.178496, heel: 0.075 };
/** how much larger his hands' joints stand than a hero's */
const HAND_SIZE = 1.08;

/** how quickly his hands, his trunk and his gaze follow what his day asks of them (per s) */
const FOLLOW = { hands: 16, trunk: 8, gaze: 6, things: 12 };
/** Room for the cuffs and forearms beside his waistcoat as he turns to the stock crate (m). */
const HANG_OUT = 0.3;
/** Lowered (`Doing.crouch`), how far forward his hips tip and back they sit over his heels (rad and m a metre lowered):
 *  a man going down to a crate bends at the knees and the hips, his back near straight over them. Bent at the waist
 *  alone, he stooped over the crate with his head hung under his shoulders, from play: "that neck does not look
 *  healthy" */
const CROUCH = { hinge: 0.8, back: 0.8 };
/** the most his head tips off his chest down or up (rad, his neck and head together): what's left of a look down is his
 *  eyes' (from play, his chin was on his chest over the crate, his neck folded) */
const NECK_MOST = { down: 0.36, up: 0.3 };
/** the most he looks down (rad off level: at 0.9 the jars on the crate below him were 20 degrees under his look), and
 *  the most his eyes turn down in their sockets (0.4 with his head as it was made: larger, his eyes further before
 *  him, the jars were 16 degrees under his look) */
const LOOK_DOWN_MOST = 1.35, EYES_DOWN_MOST = 0.46;
/** how near his arm's full length its reach eases short (`reachArm`'s `soft`, a share of the arm) */
const ARM_SOFT = 0.08;
/** how many times a hand over his ledger or by a jar is solved again to lie clear of it, and how near it is clear (m): four
 *  passes left the heel of his own palm 15 mm in a jar on the crate as his arm came down beside it */
const LIFT_PASSES = 8, LIFT_CLEAR = 0.0005;
/** how far over his ledger a hand is laid (m): each point of it is read by the bone that moves it most, and the skin as
 *  drawn, blended between two, lay up to 2 mm lower as he wrote */
const LEDGER_MARGIN = 0.001;
/** past this far from the camera he's posed every other frame (m) */
export const ODO_FAR = 7;

export interface Odo {
  say(pose: SpeechPose): void;
  /** the head grown for him put on once it's compiled (person/worn.ts); `closeUp`: he's pictured */
  wear(grown: GrownHead, closeUp?: boolean): Promise<void>;
  /** his head once it has come, and his face now */
  readonly worn: Worn;
  /** his root: the shop's group is its parent, his place and facing his day's */
  root: Node;
  /** Place him at work before the first frame inside, including on a quick re-entry. */
  openShop(lived?: (dt: number) => void): void;
  /** his day stepped and his pose for the frame; `far` (the camera past `ODO_FAR`) poses him every other frame */
  update(dt: number, scene: OdoScene, far?: boolean): void;
  /** his day (the lab reads and steers it) */
  readonly life: OdoLife;
  /** what he holds of his own (the lab reads them) */
  readonly parts: Mesh[];
  /** whether the last update posed him (a far one may not: the lab reads his feet when it did) */
  readonly posed: boolean;
  /** his joints and his hands (the lab reads his arms against his body and the counter, his hands against what they
   *  hold) */
  readonly joints: Joints;
  readonly hands: { L: HandJoints; R: HandJoints };
  /** the heroes' leg IK that walks him (folkGait.ts: the lab reads his feet as `lab feet` reads a hero's) */
  readonly legs: LegIK;
  /** his gait: whatever else poses him walks him on it too (a visit to the chessboard), never on one of its own */
  readonly gait: FolkGait;
}

const UP_Y = new Vec3(0, 1, 0), FACE_Z = new Vec3(0, 0, 1);

/** how near a jar on the crate or the shelf his wrist must be for his hand to be kept out of it, and how far off its
 *  glass it's kept (m: its skin is read at points 4 mm apart, and between them it came 2.2 mm into a jar's neck); and
 *  what no jar is as wide as */
const JAR_NEAR = 0.3, JAR_MARGIN = 0.005, JAR_WIDEST = 0.15;
/** how near a jar his hand's grip place must be to it for his hand to be let be on it (m) */
const ON_GRIP = 0.02;

/** A jar's radius at `y` over its foot, from its lathe's profile and its stopper (`dressJar`: 0.03 to 0.21 m up; 0
 *  past its ends). */
function latheRadius(jar: { obj: Node }, y: number): number {
  const points = ((jar.obj as Mesh).geometry as Geometry).parameters.points;
  let r = 0;
  for (let k = 1; k < points.length; k++) {
    const a = points[k - 1], b = points[k];
    if (y < Math.min(a.y, b.y) || y > Math.max(a.y, b.y)) continue;
    r = Math.max(r, b.y === a.y ? Math.max(a.x, b.x) : a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y));
  }
  return y > points[points.length - 1].y && y <= 0.21 ? Math.max(r, 0.03) : r;
}

/** His hand pinching a coin: the thumb's pad against the index and middle fingers' pads, the fingers bent at their
 *  middle joints and nearly straight at the last, the ring and little fingers curled loosely under; never the coin
 *  stuck to a flat open palm. */
function coinGrip(h: HandJoints, close = 1): void {
  poseHand(h, 0, 0.12);
  const bends: [number, number, number][] = [[0.62, 0.62, 0.18], [0.7, 0.66, 0.2], [0.95, 1.1, 0.7], [1.05, 1.15, 0.75]];
  h.f.forEach((f, i) => {
    const [a, b, c] = bends[i];
    const grip = i < 2 ? close : 1;
    f.j[0].rotation.set(lerp(0.4, a, grip), 0, h.s * (i - 1.2) * 0.04);
    f.j[1].rotation.set(lerp(0.46, b, grip), 0, 0);
    f.j[2].rotation.set(c, 0, 0);
  });
  h.thumb.j[0].rotation.set(lerp(0.57, 0.7, close), h.s * lerp(0.75, 0.85, close), -h.s * 0.3);
  h.thumb.j[0].rotateY(h.s * -1.3);
  h.thumb.j[1].rotation.set(0.22, 0, 0);
  h.thumb.j[2].rotation.set(0.12, 0, 0);
}

/** His writing hand holding a pen as a pen is held (a tripod grip): the pen pinched between the thumb's pad and the
 *  index finger's tip, resting on the middle finger's side, the ring and little fingers curled under; not a hand
 *  hanging limp with the quill through its wrist (from play: "not how you hold pen"). */
function penGrip(h: HandJoints): void {
  poseHand(h, 0, 0.1);
  const bends: [number, number, number][] = [[0.5, 0.42, 0.22], [0.72, 0.85, 0.45], [1.05, 1.25, 0.8], [1.15, 1.3, 0.85]];
  h.f.forEach((f, i) => {
    const [a, b, c] = bends[i];
    f.j[0].rotation.set(a, 0, h.s * (i - 1.2) * 0.05);
    f.j[1].rotation.set(b, 0, 0);
    f.j[2].rotation.set(c, 0, 0);
  });
  // (the thumb across to meet the index finger's tip, its pad on the pen)
  h.thumb.j[0].rotation.set(0.62, h.s * 0.72, -h.s * 0.38);
  h.thumb.j[0].rotateY(h.s * -1.3);
  h.thumb.j[1].rotation.set(0.32, 0, 0);
  h.thumb.j[2].rotation.set(0.2, 0, 0);
}

import { coinGeometry } from './coin';
export { coinGeometry };

/** a trade made: the next frame he nods (ui/screens/merchant/merchant.ts) */
let nodAsked = false;
export const odoNods = (): void => { nodAsked = true; };
/** whether his trade is open (ui/screens/merchant/merchant.ts tells him; world/houses/merchant.ts reads it for his day) */
let tradeOpen = false;
export const odoTrades = (on: boolean): void => { tradeOpen = on; };
export const odoTrading = (): boolean => tradeOpen;

const V = (x: number, y: number, z: number) => new Vec3(x, y, z);

export { oval, rowsSurface } from './rowSurface';

/** A tube round a curve through `pts` (a cord, a seam), `r` thick. */
export const cord = (pts: Vec3[], r: number, closed = false, segs = 48) =>
  shapes.tube(new CatmullRom3(pts, closed), segs, r, 6, closed);

/**
 * Odo, at work in `shop`.
 */
export function buildOdo(shop: OdoShop): Odo {
  return built(odoSteps(shop));
}

/** the shop's plan he was first built on: his portrait's built on it too (ui/guide/folkPortraits.ts) */
let firstShop: OdoShop | null = null;
/** The plan of the shop Odo stands in, once it's built (null before). */
export const odoShop = (): OdoShop | null => firstShop;

/** Himself, dressed, with nothing to do yet: his rig, his head, his hands, and how he speaks. His shop works him from
 *  `odoSteps`; out of doors his errand does (world/odoErrand.ts). */
export function* odoFigure(gloves = false) {
  const kit = createKit(0xffc27a);
  const tex = (maps: ReturnType<typeof feltMaps>, ns = 1) => {
    const m = pbrMaterialMaps(maps, 1, ns);
    return { map: m.map, normalMap: m.normalMap, roughnessMap: m.roughnessMap, normalScale: m.normalScale };
  };
  const iron = kit.std({ color: 0x4a4a4e, metalness: 0.85, roughness: 0.45 });
  const thread = kit.std({ color: 0xcdb88a, roughness: 0.9 });
  const hatFelt = kit.rim({ color: 0x1f5a62, roughness: 1, ...tex(feltMaps(), 0.8), side: DoubleSide }, 0x3a8a90, 0.3);
  const silk = kit.std({ color: 0xa42936, roughness: 0.66, ...tex(clothMaps(), 0.6), side: DoubleSide });
  const stone = kit.std({ color: 0x29cbb6, roughness: 0.21, metalness: 0.38, emissive: 0x06342e });
  const feather = kit.rim({ color: 0xf0c020, roughness: 0.85, side: DoubleSide }, 0xffe060, 0.4);
  // (bright enough to read in the candlelight: at full metalness it took the room's dark and showed nothing)
  const gold = kit.std({ color: 0xf2c454, metalness: 0.75, roughness: 0.35, emissive: 0x3a2a08 });
  const quillMat = kit.std({ color: 0xece4d4, roughness: 0.8, side: DoubleSide });

  // --- the rig, standing, stocky: a broad chest and a round belly (its stand-in capsules stripped at once) ---
  const j: Joints = buildHumanoid({ skin: hatFelt }, { chestW: 0.25, chestD: 0.16, waistW: 0.22 });
  stripRig(j.root);
  for (const [name, o] of Object.entries(j)) if (o instanceof Node && !o.name) o.name = `odo ${name}`;

  // --- his hat, shaped round where his head goes ---
  yield;
  const spot = headSpot(j.head, { size: HEAD_SIZE });
  const hat = new Set<Node>(yield* hatOn(spot.place, hatFelt, silk, feather, gold, stone, thread));
  yield;

  // The shop needs only joints. On his errand the gloves share the joints that bend his hands.
  const hide = gloves ? kit.std({ color: 0x5a3a20, roughness: 0.8, ...tex(leatherMaps(), 1), side: DoubleSide }) : null;
  const pair: [Hand, Hand] | null = hide ? [
    buildHand(j.handL, 1, hide, hide, HAND_SIZE), buildHand(j.handR, -1, hide, hide, HAND_SIZE),
  ] : null;
  if (pair) for (const hand of pair) hand.vis.visible = false;
  const handL = pair?.[0] ?? jointsOf(j.handL, 1, HAND_SIZE);
  const handR = pair?.[1] ?? jointsOf(j.handR, -1, HAND_SIZE);
  const parts: Mesh[] = [];
  const add = (geo: Geometry, mat: Material, on: Node, name: string, cast = true): Mesh => {
    const m = new Mesh(geo, mat);
    m.name = `odo ${name}`;
    m.castShadow = cast; m.receiveShadow = true;
    on.add(m);
    parts.push(m);
    return m;
  };
  const worn = new Worn({
    who: 'odo', root: j.root, head: j.head, spot, hat: { pieces: hat, holds: hatHolds(spot.place) },
    body: { joints: j, hands: [handL, handR], sole: FEET.sole },
  });
  // (his neck and head turned to what he looks at before they're tipped to it, so bent over and looking aside his
  // head stays square on his neck: tipped first, then turned, it rolled to the side, about 45 degrees bent over the
  // crate, from play)
  j.neck.rotation.order = 'YXZ';
  j.head.rotation.order = 'YXZ';
  // The shop and dispatch use his own gait. Outside with the smith his walker supplies one.
  let gait: FolkGait | undefined;
  return { j, spot, handL, handR, parts, add, worn, gold, iron, quillMat, pair, hide, feet: FEET,
    height: BODY_Y, get gait() { return gait ??= new FolkGait(j, FEET); } };
}

/** `buildOdo` a piece at a time (models/steps.ts), so the boot paints between them, as the scholar's is (#838). */
export function* odoSteps(shop: OdoShop): Generator<void, Odo, undefined> {
  firstShop ??= shop;
  const { j, spot, handL, handR, parts, add, worn, gold, iron, quillMat, gait } = yield* odoFigure();
  const P = j.P;

  yield;
  // --- what he holds of his own: a coin from his scale, a quill as he writes (at no size while not held: a hidden mesh
  // compiles nothing in the room's warm-up, and would at his first use of it) ---
  // (its faces along its own z: pinched by them, `placeCoin`)
  const coin = add(coinGeometry().rotateX(Math.PI / 2), gold, j.handR, 'coin', false);
  // (a gem of his own as the bowl's, held in the coin's place, the bowl left full meanwhile: on a geometry of its own,
  // as a guide's portrait of him disposes his geometries, and sharing the bowl's that disposed the bowl gem's mesh in
  // the engine under it, whose draw still named it: Kenneth's lilac blob on the counter)
  const bowlGem = shop.gem.obj as Mesh;
  const heldGem = new Mesh(bowlGem.geometry.clone(), bowlGem.material);
  heldGem.quaternion.copy(bowlGem.quaternion);
  heldGem.name = 'odo gem';
  heldGem.scale.setScalar(0.001);
  j.handR.add(heldGem);
  // (the quill: its nib at its origin, its shaft along +y, the vane from a third of the way up; placed each frame
  // between his fingertips and over the web of his hand, `placeQuill`)
  const quill = new Node();
  j.handL.add(quill);
  add(shapes.cylinder(0.0022, 0.0016, 0.21, 6).translate(0, 0.105, 0), quillMat, quill, 'quill shaft', false);
  add(shapes.cone(0.0016, 0.012, 6).rotateX(Math.PI).translate(0, 0.006, 0), iron, quill, 'quill nib', false);
  {
    const vane = new Outline();
    vane.moveTo(0, 0.07); vane.quadraticCurveTo(0.024, 0.13, 0.004, 0.21); vane.lineTo(-0.004, 0.21);
    vane.quadraticCurveTo(-0.014, 0.13, 0, 0.07);
    add(shapes.flat(vane, 8), quillMat, quill, 'quill vane', false);
  }

  // --- his day, and his pose from it a frame at a time ---
  const life = new OdoLife(shop);
  /** a digit's tip (its pad, a little short of its end) in the frame of the hand joint `on` */
  const tipIn = (on: Node, d: Digit, out: Vec3) => {
    const last = d.j[d.j.length - 1];
    return on.worldToLocal(last.localToWorld(out.set(0, -d.len[d.len.length - 1] * 0.85, 0)));
  };
  const tipOf = (d: Digit, out: Vec3) => tipIn(j.handL, d, out);
  const thumbPad = new Vec3(), fingerPad = new Vec3(), knuckle = new Vec3(), eyeAt = new Vec3();
  /** The coin between his right thumb's pad and his index and middle fingers' as they hold it now: its faces against
   *  the pads, its rim standing out past the fingertips. */
  const placeCoin = () => {
    j.handR.updateWorldMatrix(true, true);
    tipIn(j.handR, handR.f[0], fingerPad).lerp(tipIn(j.handR, handR.f[1], tipT), 0.35);
    tipIn(j.handR, handR.thumb, thumbPad);
    const across = axis.subVectors(fingerPad, thumbPad).normalize();
    // (out: from the index finger's knuckle toward the pinch, the way the fingers point)
    j.handR.worldToLocal(handR.f[0].j[0].getWorldPosition(knuckle));
    // (on the fingers' pads, its face against them and the thumb pressing it there, its rim out past the fingertips:
    // placed between the thumb's tip and the fingers' it lay in the palm, 4 cm from any fingertip)
    const out = knuckle.subVectors(fingerPad, knuckle).normalize();
    coin.position.copy(fingerPad).addScaledVector(across, -0.004).addScaledVector(out, 0.013);
    // (its face the way his palm faces, a little toward the thumb: held up, to his eye. Fixed in his hand, it turns
    // as his hand turns; turned to his eye every frame, it hung still in the air as he twisted his hand, from play)
    const face = eyeAt.set(0, 0, -1).addScaledVector(across, -0.35).normalize();
    coin.quaternion.setFromUnitVectors(FACE_Z, face);
  };
  const pinch = new Vec3(), web = new Vec3(), tipT = new Vec3(), axis = new Vec3();
  /** The quill laid in his writing hand as he holds it now: pinched between his thumb's and index finger's tips, its
   *  shaft back over the web of his hand, its nib 3 cm past his fingertips. */
  const placeQuill = () => {
    j.handL.updateWorldMatrix(true, true);
    // (along the index finger, as a pen lies in a hand: at its tip's pad, the thumb's side of it, and back over its
    // knuckle toward the web; placed between the thumb's tip and the finger's, it stood clear of the hand, the thumb
    // short of the finger)
    tipOf(handL.f[0], pinch);
    pinch.lerp(tipOf(handL.thumb, tipT), 0.5);
    pinch.lerp(tipOf(handL.f[1], tipT), 0.2);
    // (the web: between the index finger's knuckle and the thumb's middle joint, out on the thumb's side of the hand
    // and a little to the palm's: laid back over the hand's back (+z), the shaft went in above the knuckles and out
    // under the palm, from play)
    j.handL.worldToLocal(handL.f[0].j[0].getWorldPosition(web));
    web.lerp(j.handL.worldToLocal(handL.thumb.j[1].getWorldPosition(tipT)), 0.55);
    web.x += -handL.s * 0.012;
    web.z -= 0.006;
    axis.subVectors(web, pinch).normalize();
    quill.position.copy(pinch).addScaledVector(axis, -0.03);
    quill.quaternion.setFromUnitVectors(UP_Y, axis);
  };
  // (the nib's place in his hand's frame as he holds the pen: his day places the hand by it)
  penGrip(handL);
  placeQuill();
  life.penNib.copy(quill.position);
  // (and the coin's in his right hand's frame as he pinches one: his day places that hand by it)
  coinGrip(handR);
  placeCoin();
  life.coinPinch.copy(coin.position);
  // (each jar seated where his left hand's fingers wrap round its belly, `wrapRound`: its axis across his palm, each
  // finger round it at the jar's own radius where it lies along it)
  const hold = shop.stock.hold, firstJar = shop.stock.jars[0];
  const jarUp = new Vec3(0, 1, 0).applyQuaternion(firstJar.grip.turn);
  const jarRound: Round = {
    radiusAt: (x) => latheRadius(firstJar, hold.belly + x * handL.vis.scale.x * Math.sign(jarUp.x)),
    r: latheRadius(firstJar, hold.belly), cy: hold.cy, gap: hold.gap,
  };
  const jarSeat = roundSeat(handL, jarRound, new Vec3());
  const jarGrip = jarSeat.clone().addScaledVector(jarUp, -hold.belly);
  const { eyes } = spot;
  const sides = [
    { s: 1, goal: life.doing.L, shoulder: j.shoulderL, elbow: j.elbowL, hand: j.handL, fingers: handL, at: new Vec3(), turn: new Quat(), w: 0, counter: 0, curl: 0.15, onJar: null as number[] | null },
    { s: -1, goal: life.doing.R, shoulder: j.shoulderR, elbow: j.elbowR, hand: j.handR, fingers: handR, at: new Vec3(), turn: new Quat(), w: 0, counter: 0, curl: 0.15, onJar: null as number[] | null },
  ];
  /** his legs: the heroes' walk, as every folk figure's (folkGait.ts). On a heel-to-toe walker of his own (odoLife.ts's
   *  `Walker`'s feet, his ankles reached to them), from play: "Use the Same Walking Animations as Player Characters for
   *  All NPCs" (#933); his walker still moves his body, its feet only setting his pace */
  const legsOf = [j.thighL, j.kneeL, j.ankleL, j.thighR, j.kneeR, j.ankleR];
  const ankleL = new Vec3(), ankleR = new Vec3();
  const trunk = { bend: 0, crouch: 0, twist: 0 };
  let clock = 0, lookYaw = 0, lookPitch = 0, nod = 0, frame = 0, owed = 0;
  const lookAt = new Vec3(0, 1.4, 2), neckAt = new Vec3(), tmp = new Vec3(), target = new Vec3();
  const base = new Vec3(), baseTurn = new Quat(), pole = new Vec3(), poleHang = new Vec3();
  const qa = new Quat(), qb = new Quat(), qp = new Quat();
  const UP = new Vec3(0, 1, 0);
  const downArm = new Vec3(0, -1, 0), bendAxis = new Vec3(), correction = new Quat();
  const setHand = (hand: Node, turn: Quat, free: boolean) => {
    hand.parent!.getWorldQuaternion(qp);
    j.root.getWorldQuaternion(qa);
    hand.quaternion.copy(qp.invert().multiply(qa).multiply(turn));
    // Let a free palm follow the forearm through a change of rest. Limit only the bend, keeping its roll
    // (palm up or down). A grip or a fingertip placed on a prop instead needs its authored orientation.
    if (free) {
      bendAxis.copy(downArm).applyQuaternion(hand.quaternion);
      const angle = bendAxis.angleTo(downArm);
      if (angle > 0.85) {
        correction.setFromUnitVectors(bendAxis, downArm);
        hand.quaternion.premultiply(qa.identity().slerp(correction, 1 - 0.85 / angle));
      }
    }
  };
  const chestLocal = (v: Vec3) => j.chest.worldToLocal(j.root.localToWorld(v));
  // (his hands over his ledger, read by their skin: the knuckles and fingertips as rounds as thick as each finger
  // cleared the pages and the drawn skin, its pads and the heel of the palm, still went 5 to 9 mm into them)
  const toShop = new Mat4(), onBone = new Mat4(), point = new Vec3(), wristAt = new Vec3();
  const moved = new Vec3(), away = new Vec3();
  /** How far and which way (`out`, the shop's frame) `hand` (its joint `joint`) must move to lie on his ledger and on
   *  the jars on the crate and the shelf, not in them (m; 0 where it's clear): up off the ledger, out from a jar's axis.
   *  A hand laid on the counter where the ledger lies, or moved from one way of resting to another across it, went in
   *  under its pages (#1068: "the palm and fingers sink below the pages"); and a hand reaching round a jar came a few
   *  centimetres into its belly before it closed on it, and held it so (from play: "fingers through the glass"). */
  const intoWhatHeTouches = (hand: HandJoints, joint: Node, shopG: Node, out: Vec3): number => {
    const book = shop.book;
    joint.updateWorldMatrix(true, true);
    toShop.copy(shopG.matrixWorld).invert();
    wristAt.setFromMatrixPosition(joint.matrixWorld).applyMatrix4(toShop);
    const nearBook = Math.hypot(wristAt.x - book.at.x, wristAt.z - book.at.z) < book.size + 0.3;
    // (a jar until it's in a hand: as it's taken, his hand is kept out of it where it still stands, so the hold he closes
    // on it is clear)
    // (and one his hand is on the grip of, wrapped round it, is let be: his fingers close on two sides of it, and pushing
    // the hand off one pushed it into the other)
    const inHand = (jar: Thing) => jar.obj.parent === j.handL || jar.obj.parent === j.handR;
    const gripped = (jar: Thing) => point.copy(jar.grip.pos).applyMatrix4(joint.matrixWorld).applyMatrix4(toShop)
      .distanceTo(jar.at.pos) < ON_GRIP;
    const jars = shop.stock.jars.filter((jar) => !inHand(jar) && !gripped(jar)
      && Math.hypot(wristAt.x - jar.at.pos.x, wristAt.z - jar.at.pos.z) < JAR_NEAR);
    if (!nearBook && !jars.length) return 0;
    // (by the skin of the hands he's seen with: by any other's, nothing kept his palm out of the ledger's pages and his
    // hand went through a jar on the crate)
    const own = worn.real?.body;
    if (!own) return 0;
    let most = 0;
    const highest = ledgerHighest(book) + LEDGER_MARGIN;
    for (const { bone, at, middle, reach } of own.skinOfHand(hand === handL ? 0 : 1)) {
      onBone.multiplyMatrices(toShop, bone.matrixWorld);
      // (a finger nowhere near either is let by whole)
      point.copy(middle).applyMatrix4(onBone);
      const round = reach * own.size, nearJar = (jar: Thing) =>
        Math.hypot(point.x - jar.at.pos.x, point.z - jar.at.pos.z) < JAR_WIDEST + round;
      if (!(nearBook && point.y - round < highest) && !jars.some(nearJar)) continue;
      for (const p of at) {
        point.copy(p).applyMatrix4(onBone);
        if (nearBook && point.y < highest) {
          const lift = ledgerFloor(book, point.x, point.z) + LEDGER_MARGIN - point.y;
          if (lift > most) { most = lift; out.set(0, 1, 0); }
        }
        for (const jar of jars) {
          const dx = point.x - jar.at.pos.x, dz = point.z - jar.at.pos.z, off = Math.hypot(dx, dz);
          const into = latheRadius(jar, point.y - jar.at.pos.y) + JAR_MARGIN - off;
          if (into > most && off > 1e-4) { most = into; out.set(dx / off, 0, dz / off); }
        }
      }
    }
    return most;
  };
  const holdsJar = (s: number) => shop.stock.jars.some((jar) => jar.held === (s > 0 ? 'L' : 'R'));
  const rootLocalOfChest = (v: Vec3) => j.root.worldToLocal(j.chest.localToWorld(v));

  function pose(dt: number): void {
    clock += dt;
    const d = life.doing, w = life.walker, shopG = j.root.parent;
    j.root.position.set(w.x, 0, w.z);
    j.root.rotation.set(0, w.yaw, 0);
    // (stood in his place as the shop is come into: his feet set under him there, never slid)
    const placed = life.settled;
    if (placed) { gait.place(); gait.speed = w.speed; nod = 0; }
    gait.advance(dt, w.speed);
    const k = (rate: number) => placed ? 1 : 1 - Math.exp(-rate * dt);
    const follow = (from: number, to: number, rate: number) => placed ? to : damp(from, to, rate, dt);
    trunk.bend = follow(trunk.bend, d.bend, FOLLOW.trunk);
    trunk.crouch = follow(trunk.crouch, d.crouch, FOLLOW.trunk);
    trunk.twist = follow(trunk.twist, d.twist, FOLLOW.trunk);
    if (nodAsked) { nodAsked = false; nod = 1; }
    nod = Math.max(0, nod - dt / 1.3);
    const nodding = Math.max(d.nod, nod > 0 ? Math.sin(Math.PI * (1 - nod)) ** 2 : 0);
    const breath = Math.sin(clock * Math.PI * 2 / 4);

    // --- the trunk bent and turned, swung by his walk; his legs under it ---
    // (his body too: the leg IK leans it into his walk, from its rest each frame)
    for (const o of [j.body, j.hips, j.spine, j.chest, j.neck, j.head, ...legsOf]) o.rotation.set(0, 0, 0);
    // (his hips a little lower as he walks: a stride's feet are further from them than his legs reach standing tall)
    const striding = Math.min(1, gait.speed / 0.5) * 0.04;
    j.body.position.set(0, BODY_Y - trunk.crouch - striding, -trunk.crouch * CROUCH.back);
    // (tipped forward as he goes down)
    j.hips.rotation.set(trunk.crouch * CROUCH.hinge, 0, 0);
    j.spine.rotation.set(0.04 + trunk.bend * 0.65 + breath * 0.006, trunk.twist * 0.4, 0);
    j.chest.rotation.set(0.02 + trunk.bend * 0.35 - breath * 0.01, trunk.twist * 0.6, 0);
    // (the walk: his hips turning with each step and his chest against them, his weight going from foot to foot, his
    // feet planted by the leg IK, stood a hip's width apart as he stands and stepped round as he turns on the spot)
    gait.cycle();
    gait.standOrWalk(gait.stands(Math.hypot(w.wantX, w.wantZ)));
    gait.plant(dt, { x: w.wantX, z: w.wantZ });
    updateJoints(j.root);

    // --- the head on what he looks at: his chest, neck and head share the turn ---
    lookAt.lerp(d.look, k(FOLLOW.gaze * 1.5));
    // (from between his eyes, as he last stood: from his neck, a jar low before him bent over the crate was 20 degrees
    // under his look, his eyes 15 cm before his neck)
    eyes[0].getWorldPosition(neckAt).add(eyes[1].getWorldPosition(tmp)).multiplyScalar(0.5);
    j.root.worldToLocal(neckAt);
    tmp.subVectors(lookAt, neckAt);
    const yaw = clamp(Math.atan2(tmp.x, tmp.z), -1.9, 1.9), pitch = clamp(Math.atan2(tmp.y, Math.hypot(tmp.x, tmp.z)), -LOOK_DOWN_MOST, 0.6);
    lookYaw = follow(lookYaw, yaw, FOLLOW.gaze);
    lookPitch = follow(lookPitch, pitch, FOLLOW.gaze);
    const chestYaw = clamp(lookYaw - trunk.twist, -1.9, 1.9);
    j.chest.rotation.y += chestYaw * 0.22;
    // (his head tipped to the look less what his trunk's lean already tips it, and no further than his neck bends
    // easily, his eyes taking the rest: tipped by the whole look on top of his lean, his head hung under his shoulders
    // over the crate, from play)
    j.chest.updateWorldMatrix(true, false);
    j.root.getWorldQuaternion(qa).invert();
    tmp.set(0, 1, 0).applyQuaternion(j.chest.getWorldQuaternion(qb)).applyQuaternion(qa);
    // (his lean along his look: looking aside, his lean forward tips his look none)
    const lean = Math.atan2(tmp.z, tmp.y) * Math.cos(lookYaw);
    // (his head takes most of a look down, his eyes the rest; 0.04 his head's tip at rest)
    const down = -lookPitch, tipped = clamp(down * 0.85 - lean + 0.04, -NECK_MOST.up, NECK_MOST.down);
    j.neck.rotation.set(tipped * 0.4, chestYaw * 0.2, 0);
    j.head.rotation.set(tipped * 0.6 + nodding * 0.32, chestYaw * 0.5, -chestYaw * 0.03);
    const eyeX = clamp(down - lean - tipped + 0.04, -0.15, EYES_DOWN_MOST);
    for (const e of eyes) e.rotation.set(eyeX, 0, 0);
    updateJoints(j.root);

    // --- the arms: from their rest to where his hands are wanted ---
    const front = life.toMe(tmp.set(w.x, 0, shop.counter.near + 0.12)).z;
    // (where his ankles are, along him: each arm swings with the other side's leg)
    j.root.worldToLocal(j.ankleL.getWorldPosition(ankleL));
    j.root.worldToLocal(j.ankleR.getWorldPosition(ankleR));
    for (const side of sides) {
      const { s, goal } = side;
      // (each arm swings with the other side's leg, a little bent at the elbow)
      const footAhead = (ankleR.z - ankleL.z) * 0.35 * s;
      // Stagger the two arms, lifting over the lip before laying the palms flat. Carry the elbow around
      // with the wrist instead of swapping its pole as soon as a task or a rest changes.
      const dir = d.onCounter ? 1 : -1;
      side.counter = placed ? +d.onCounter : clamp(side.counter + dir * dt / (s > 0 ? 0.62 : 0.72), 0, 1);
      const counter = smooth(side.counter);
      rootLocalOfChest(base.set(s * HANG_OUT, 0.18 - 0.535 + 0.06 * Math.abs(footAhead), 0.04 + footAhead));
      handTurn(V(0, -1, 0.12), V(-s, 0, 0.15), baseTurn);
      if (counter > 0) {
        base.lerp(tmp.set(s > 0 ? 0.19 : -0.16, shop.counter.top + 0.035 + breath * 0.002, front), counter);
        base.y += 0.19 * Math.sin(Math.PI * counter);
        baseTurn.slerp(handTurn(V(-0.3 * s, -0.05, 1), V(0, -1, 0.05), qb), counter);
      }
      poleHang.set(s * 0.46, 0, -1).lerp(tmp.set(s, -0.5, -0.6), counter);
      side.w = follow(side.w, goal.w, FOLLOW.hands * 0.7);
      const wt = life.serving ? side.w : smooth(clamp(side.w, 0, 1));
      target.copy(base).lerp(goal.at, wt);
      // Lift and go round the belly on the way to a task from his side.
      const way = Math.sin(Math.PI * wt) * (1 - counter);
      target.y += (life.serving ? 0.135 : 0.09) * way;
      target.x += s * (life.serving ? 0.05 : 0.12) * way;
      target.z += (life.serving ? -0.035 : 0.07) * way;
      qb.copy(baseTurn).slerp(goal.turn, wt);
      const free = !holdsJar(s) && (s > 0 ? !d.quill : !d.pinch && !shop.dust.duster.held && !shop.blade.dagger.held)
        && (!goal.w || (life.serving && !goal.round));
      const ease = k(FOLLOW.hands);
      side.at.lerp(target, placed ? 1 : Math.min(ease, 1.85 * dt / Math.max(1e-6, side.at.distanceTo(target))));
      side.turn.slerp(qb, placed ? 1 : Math.min(ease, 7 * dt / Math.max(1e-6, side.turn.angleTo(qb))));
      pole.copy(poleHang).lerp(tmp.set(s * 0.8, -0.7, -0.4), (1 - counter) * wt).normalize();
      // Keep the elbow behind the reach, then give it room beside his ribs as he lifts the coin.
      if (s < 0 && d.pinch === 'coin') pole.lerp(tmp.set(-0.55, -0.24, -1), wt).normalize();
      if (s < 0 && life.serving && d.onCounter) pole.lerp(tmp.set(-0.22, -1, -0.35), wt).normalize();
      reachArm(side.shoulder, side.elbow, P.upperL, P.foreL, chestLocal(tmp.copy(side.at)), pole, 1, ARM_SOFT);
      side.elbow.updateWorldMatrix(true, false);
      setHand(side.hand, side.turn, free);
      if (side.s > 0 && d.quill) {
        penGrip(side.fingers);
        placeQuill();
      } else if (side.s < 0 && d.pinch) {
        coinGrip(side.fingers, d.pinch === 'coin' ? goal.curl : 1);
        placeCoin();
      } else if (goal.round > 0 || holdsJar(s)) {
        // (round a jar's belly, as it closes on one, holds one or lets one go)
        wrapRound(side.fingers, jarRound);
        // (his own hand's digits on it: as they're found once, his own bones standing in his hand's place)
        const own = worn.real?.body;
        if (own) {
          side.onJar ??= digitsOnRound(own, s > 0 ? 0 : 1, side.fingers, side.hand, jarRound);
          for (const [n, { j: [root] }] of [side.fingers.thumb, ...side.fingers.f].entries()) root.rotation.x += side.onJar[n];
        }
        if (!holdsJar(s)) loosen(side.fingers, 1 - goal.round);
      } else {
        side.curl = follow(side.curl, lerp(0.18, goal.curl, Math.max(wt, counter)), 24);
        poseHand(side.fingers, side.curl + 0.18 * goal.drum, lerp(0.15, goal.spread, wt), 0, clock, goal.drum);
      }
      // (over his ledger, the hand laid on its pages and lifted over its edges: as it was, a hand coming to rest on the
      // counter where the ledger lies went in under its pages, and slid through it from one way of resting to the next)
      // (solved again until it's clear, as the arm's reach doesn't put the wrist exactly where it's asked)
      moved.set(0, 0, 0);
      for (let pass = 0; pass < LIFT_PASSES && shopG; pass++) {
        const into = intoWhatHeTouches(side.fingers, side.hand, shopG, away);
        if (into <= LIFT_CLEAR) break;
        // (the way, in the shop's frame, into his root's: turned by his facing alone)
        moved.addScaledVector(away.applyAxisAngle(UP, -w.yaw), into);
        reachArm(side.shoulder, side.elbow, P.upperL, P.foreL, chestLocal(tmp.copy(side.at).add(moved)), pole, 1, ARM_SOFT);
        side.elbow.updateWorldMatrix(true, false);
        setHand(side.hand, side.turn, free);
      }
      if (moved.lengthSq() && side.s > 0 && d.quill) placeQuill();
      else if (moved.lengthSq() && side.s < 0 && d.pinch) placeCoin();
    }

    // --- the things he handles: into his hand as he takes one, laid where he puts it ---
    const ease = k(FOLLOW.things);
    for (const t of life.things) {
      const hand = t.held === 'L' ? j.handL : t.held === 'R' ? j.handR : shopG;
      if (!hand || !shopG) continue;
      if (t.obj.parent !== hand) {
        hand.updateWorldMatrix(true, false);
        hand.attach(t.obj);
      }
      const want = t.held ? t.grip : t.at;
      t.obj.position.lerp(want.pos, ease);
      t.obj.quaternion.slerp(want.turn, ease);
    }
    life.settled = false;
    if (shopG) life.shopWorld.copy(shopG.matrixWorld);
    // (held, the coin and the quill at their size; at none otherwise)
    coin.scale.setScalar(d.coin ? 1 : 0.001);
    heldGem.scale.setScalar(d.gem ? 1 : 0.001);
    heldGem.position.copy(coin.position);
    quill.scale.setScalar(d.quill ? 1 : 0.001);
  }

  let posed = false;
  function update(dt: number, scene: OdoScene, far = false): void {
    life.update(dt, scene);
    owed += dt;
    frame++;
    posed = !far || frame % 2 === 0;
    if (!posed) return;
    pose(owed);
    worn.frame(owed);
    owed = 0;
  }

  function openShop(lived?: (dt: number) => void): void {
    frame = owed = 0;
    for (const jar of shop.stock.jars) jar.grip.pos.copy(jarGrip);
    life.arrive(lived);
    pose(0);
    // (his own body stood with him: left as it was, its hands were in the jars at his shelf for a frame)
    worn.frame(0);
    posed = true;
  }

  // An unattached model (including a guide portrait) has no business moving the shop's props.
  pose(0);
  return { root: j.root, say: (pose) => worn.say(pose), wear: (grown, closeUp) => worn.wear(grown, closeUp), worn, openShop, update, life, parts, joints: j, hands: { L: handL, R: handR }, legs: gait.legs, gait, get posed() { return posed; } };
}
