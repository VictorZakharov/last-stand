// Odo the merchant (world/houses/merchant.ts stands him in his shop; his trade is ui/merchant.ts): a stocky, cheerful
// travelling trader, drawn to read nothing like the library's Brother Hollis (from review: "why Odo looks like
// librarian?": both had a grey beard, spectacles, a felt cap and an oxblood front over brown): a saffron shirt with its
// sleeves rolled to the elbow over bare forearms, a teal waistcoat with brass buttons, a wide belt hung with pouches, a
// coin purse and a ring of keys, a short tan apron, a broad teal hat with two plumes, and a curled moustache.
// His fuller face is shaped over the ranger's sculpt. His rig and hands are the heroes' own.
// What he does is his day (`odoLife.ts`: his tasks round the shop behind his counter, his glances, serving whoever
// comes in, where he goes and stands); here he's posed from it each frame: walked on the heroes' gait as every folk
// figure is (folkGait.ts: the walk cycle swings his body and the leg IK plants his feet), his trunk bent and turned,
// his head on what he looks at, his arms from their rest (hanging, or on the counter at his desk) to where his hands
// are wanted, and the things he handles moved into and out of his hands.
// A trade made earns a nod (`odoNods`).
import {
  CatmullRom3, Color, DoubleSide, Ellipse, floats, Geometry, LitMaterial, Mat4, Material, Mesh, Node, Outline, Quat,
  Vec2, Vec3, mergeGeometries,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { createKit } from '../../core/materials';
import { cloth as clothMaps, felt as feltMaps, leather as leatherMaps, wool as woolMaps, pbrMaterialMaps } from '../../core/textures';
import { buildHumanoid, reachArm, updateJoints, type Joints } from './rig';
import { FolkGait } from './folkGait';
import { groomOdo } from './odoFace';
import { odoBrocade } from './odoBrocade';
import type { LegIK } from './ik';
import { stripRig } from './shapes';
import { buildNeck, handSkin, headSteps, toGroup, HERO_HEADS, type Head } from './head';
import { speakingMouth } from './speakingMouth';
import type { SpeechPose } from '../../audio/hollis/poses';
import { built } from './steps';
import { buildHand, bare, loosen, poseHand, roundSeat, wrapRound, type Digit, type Hand, type Round } from './hands';
import { clamp, damp, lerp, mulberry, smooth } from '../../util';
import { OdoLife, handTurn, ledgerFloor, ledgerHighest, type OdoScene, type OdoShop, type Thing } from './odoLife';

/** how high his hips ride over the rig's (m: his legs nearly straight over feet on the floor) */
const BODY_Y = 0.03;
/** how quickly his hands, his trunk and his gaze follow what his day asks of them (per s) */
const FOLLOW = { hands: 16, trunk: 8, gaze: 6, things: 12 };
/** how far apart the points of a hand's skin read against his ledger are kept, on each bone (m: `ledgerPoints`) */
const SKIN_SPACING = 0.004;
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
 *  the most his eyes turn down in their sockets */
const LOOK_DOWN_MOST = 1.35, EYES_DOWN_MOST = 0.4;
/** how near his arm's full length its reach eases short (`reachArm`'s `soft`, a share of the arm) */
const ARM_SOFT = 0.08;
/** how many times a hand over his ledger is solved again to lie on it, and how near it's clear (m) */
const LIFT_PASSES = 4, LIFT_CLEAR = 0.0005;
/** past this far from the camera he's posed every other frame (m) */
export const ODO_FAR = 7;

export interface Odo {
  say(pose: SpeechPose): void;
  /** his root: the shop's group is its parent, his place and facing his day's */
  root: Node;
  /** Place him at work before the first frame inside, including on a quick re-entry. */
  openShop(): void;
  /** his day stepped and his pose for the frame; `far` (the camera past `ODO_FAR`) poses him every other frame */
  update(dt: number, scene: OdoScene, far?: boolean): void;
  /** his day (the lab reads and steers it) */
  readonly life: OdoLife;
  /** his meshes (the lab reads them) */
  readonly parts: Mesh[];
  /** whether the last update posed him (a far one may not: the lab reads his feet when it did) */
  readonly posed: boolean;
  /** his joints and his hands (the lab reads his arms against his body and the counter, his hands against what they
   *  hold) */
  readonly joints: Joints;
  readonly hands: { L: Hand; R: Hand };
  /** the heroes' leg IK that walks him (folkGait.ts: the lab reads his feet as `lab feet` reads a hero's) */
  readonly legs: LegIK;
}

const UP_Y = new Vec3(0, 1, 0), FACE_Z = new Vec3(0, 0, 1);

/** how near a jar on the crate or the shelf his wrist must be for his hand to be kept out of it, and how far off its
 *  glass it's kept (m: its skin is read at points 4 mm apart, and between them it came 2.2 mm into a jar's neck) */
const JAR_NEAR = 0.3, JAR_MARGIN = 0.005;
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

/** The points of a hand's skin a bone moves most, in its frame. */
interface LedgerPoint { bone: Node; at: Vec3[] }

/** `hand`'s drawn skin as points on its bones, no two on a bone nearer than `SKIN_SPACING`: placed by their bones
 *  alone each frame, they're the skin as drawn where one bone moves it (the pads, the palm), to a millimetre where two
 *  share it at a knuckle. */
function ledgerPoints(hand: Hand): LedgerPoint[] {
  const points: LedgerPoint[] = [];
  for (const mesh of [hand.skin, hand.bareSkin, hand.glove]) {
    if (!mesh?.visible) continue;
    const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
    const kept = new Map<number, Vec3[]>();
    const at = new Vec3(), toBone = new Mat4();
    for (let i = 0; i < position.count; i++) {
      let best = 0;
      for (let k = 1; k < 4; k++) if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, best)) best = k;
      const b = skinIndex.getComponent(i, best);
      toBone.multiplyMatrices(mesh.skeleton.boneInverses[b], mesh.bindMatrix);
      at.fromBufferAttribute(position, i).applyMatrix4(toBone);
      let near = kept.get(b);
      if (!near) {
        kept.set(b, near = []);
        points.push({ bone: mesh.skeleton.bones[b], at: near });
      }
      if (near.some((p) => p.distanceTo(at) < SKIN_SPACING)) continue;
      near.push(at.clone());
    }
  }
  return points;
}

/** His hand pinching a coin: the thumb's pad against the index and middle fingers' pads, the fingers bent at their
 *  middle joints and nearly straight at the last, the ring and little fingers curled loosely under; never the coin
 *  stuck to a flat open palm. */
function coinGrip(h: Hand, close = 1): void {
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
function penGrip(h: Hand): void {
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

/** A surface of rows of points (each row the same count, its first and last points the same for a closed one), its
 *  faces wound out when each row runs the way the right hand's fingers curl round the rows' direction (bottom to top). */
export function rowsSurface(rows: Vec3[][], rep = 1): Geometry {
  const n = rows[0].length, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const down = new Array<number>(n).fill(0);
  rows.forEach((row, j) => {
    let across = 0;
    row.forEach((p, i) => {
      if (i > 0) across += p.distanceTo(row[i - 1]);
      if (j > 0) down[i] += p.distanceTo(rows[j - 1][i]);
      pos.push(p.x, p.y, p.z);
      uv.push(across * rep, down[i] * rep);
    });
  });
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < n; i++) {
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new Geometry();
  g.setAttribute('position', floats(pos, 3));
  g.setAttribute('uv', floats(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** a superellipse's point at angle `a` (0 ahead, +x at a quarter turn), `w` across and `d` deep, its sides squared by `p` */
export function oval(a: number, w: number, d: number, p = 2.4): [number, number] {
  const s = Math.sin(a), c = Math.cos(a);
  return [w * Math.sign(s) * Math.abs(s) ** (2 / p), d * Math.sign(c) * Math.abs(c) ** (2 / p)];
}

/** A tube round a curve through `pts` (a cord, a seam), `r` thick. */
export const cord = (pts: Vec3[], r: number, closed = false, segs = 48) =>
  shapes.tube(new CatmullRom3(pts, closed), segs, r, 6, closed);

/** A sleeve's piece on a joint (hanging along -y): a lathe through `profile` ([radius, y], bottom to top), with soft
 *  folds round it. */
export function sleeve(profile: [number, number][], folds: number, seed: number): Geometry {
  const ph = mulberry(seed)() * 6;
  const g = shapes.lathe(profile.map(([r, y]) => new Vec2(r, y)), 24);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z);
    const f = 1 + folds * Math.sin(a * 5 + ph + y * 11) * clamp(-y / 0.2, 0.3, 1);
    p.setXYZ(i, x * f, y, z * f);
  }
  g.computeVertexNormals();
  return g;
}

/** A geometry made in the face's frame (mm) moved into the head group's (m). */
export function inHead(g: Geometry): Geometry {
  const p = g.attributes.position, v = new Vec3();
  for (let i = 0; i < p.count; i++) {
    toGroup(p.getX(i), p.getY(i), p.getZ(i), v);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

interface Mats {
  shirt: Material; waistcoat: Material; apron: Material; belt: Material; pouch: Material;
  arm: Material; brass: Material; iron: Material; trousers: Material; boot: Material;
  bootCuff: Material; sole: Material; thread: Material; gold: Material; stone: Material; silk: Material; trim: Material;
}
type Add = (g: Geometry, m: Material, on: Node, name: string, cast?: boolean) => Mesh;

/**
 * Odo, at work in `shop`. His head and hands are the heroes': build him once their workers have made them
 * (`preloadHeads`, `preloadHands`), or they're sculpted here on the page.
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
export interface OdoFigure {
  j: Joints; head: Head; handL: Hand; handR: Hand; parts: Mesh[]; add: Add; say(pose: SpeechPose): void;
  gold: Material; iron: Material; quillMat: Material; /** his gloves' leather, where he was built with them */ hide: Material;
}
/** `gloves`: his hands built with a pair of thick leather ones too, on or off (`bare`), for his errand. */
export function* odoFigure(gloves = false): Generator<void, OdoFigure, undefined> {
  const kit = createKit(0xffc27a);
  const tex = (maps: ReturnType<typeof woolMaps>, ns = 1) => {
    const m = pbrMaterialMaps(maps, 1, ns);
    return { map: m.map, normalMap: m.normalMap, roughnessMap: m.roughnessMap, normalScale: m.normalScale };
  };
  // (his palette is a market's, not the library's: saffron, teal and tan, where Hollis wears brown and oxblood)
  const shirt = kit.rim({ color: 0xd8962a, roughness: 1, ...tex(clothMaps(), 1.2), side: DoubleSide }, 0xf0b850, 0.3);
  const waistcoat = kit.rim({ roughness: 0.85, ...tex(feltMaps(), 0.9), map: odoBrocade() }, 0x3a8a90, 0.3);
  // (a soft, worn leather: its grain faint, the full map read as noise from across the room)
  const apron = kit.std({ color: 0x9a6234, roughness: 0.62, ...tex(leatherMaps(), 0.45), side: DoubleSide });
  const belt = kit.std({ color: 0x3a2412, roughness: 0.55, ...tex(leatherMaps(), 1) });
  const pouch = kit.std({ color: 0x7a4a24, roughness: 0.65, ...tex(leatherMaps(), 1.1) });
  // (his forearms the same skin as his hands: lighter and pinker, they met them at the wrist in a seam)
  const arm = handSkin(kit, 'ranger');
  const brass = kit.std({ color: 0xd0a850, metalness: 0.9, roughness: 0.32 });
  const iron = kit.std({ color: 0x4a4a4e, metalness: 0.85, roughness: 0.45 });
  // (breeches of a mid-brown wool and tall riding boots: near black, in the shop's light his legs read as one dark column)
  const trousers = kit.std({ color: 0x74603f, roughness: 0.95, ...tex(woolMaps(), 0.7) });
  const boot = kit.std({ color: 0x4e2e18, roughness: 0.48, ...tex(leatherMaps(), 0.6) });
  const bootCuff = kit.std({ color: 0x7e5230, roughness: 0.55, ...tex(leatherMaps(), 0.6) });
  const sole = kit.std({ color: 0x1c140e, roughness: 0.8 });
  const thread = kit.std({ color: 0xcdb88a, roughness: 0.9 });
  const hatFelt = kit.rim({ color: 0x1f5a62, roughness: 1, ...tex(feltMaps(), 0.8), side: DoubleSide }, 0x3a8a90, 0.3);
  const silk = kit.std({ color: 0xa42936, roughness: 0.66, ...tex(clothMaps(), 0.6), side: DoubleSide });
  const trim = kit.std({ color: 0x388781, roughness: 0.75, ...tex(feltMaps(), 0.6), side: DoubleSide });
  const stone = kit.std({ color: 0x29cbb6, roughness: 0.21, metalness: 0.38, emissive: 0x06342e });
  const feather = kit.rim({ color: 0xf0c020, roughness: 0.85, side: DoubleSide }, 0xffe060, 0.4);
  // (bright enough to read in the candlelight: at full metalness it took the room's dark and showed nothing)
  const gold = kit.std({ color: 0xf2c454, metalness: 0.75, roughness: 0.35, emissive: 0x3a2a08 });
  const quillMat = kit.std({ color: 0xece4d4, roughness: 0.8, side: DoubleSide });

  // --- the rig, standing, stocky: a broad chest and a round belly ---
  const j: Joints = buildHumanoid({ skin: shirt }, { chestW: 0.25, chestD: 0.16, waistW: 0.22 });
  stripRig(j.root);
  for (const [name, o] of Object.entries(j)) if (o instanceof Node && !o.name) o.name = `odo ${name}`;
  const P = j.P;

  // --- the head: the ranger's bearded face, his hair and beard darkened, his hair under his hat ---
  yield;
  const head: Head = yield* headSteps(j.head, kit, HERO_HEADS.ranger.who, HERO_HEADS.ranger);
  yield;
  buildNeck(j.neck, kit, 'ranger', P.neckL, j.head);
  const darken = (m: Material | Material[] | undefined, k: number) => {
    const s = (Array.isArray(m) ? m[0] : m) as LitMaterial | undefined;
    s?.color.multiplyScalar(k);
  };
  // (the locks over the crown under his hat; what shows below its band a dark brown, as his beard's tufts)
  if (head.hair[1]) head.hair[1].visible = false;
  darken(head.crop?.material, 0.7);
  for (const b of head.beards.slice(1)) darken(b.material, 0.7);
  // (a ruddy, weathered face: a man on the roads)
  (head.face.material as LitMaterial).color.multiply(new Color(1.04, 0.94, 0.86));
  yield* groomOdo(head);
  yield* dressHead(head, hatFelt, silk, feather, gold, stone, thread);
  yield;
  seatEars(head);
  yield;
  const lips = speakingMouth(head, 'odo', rowsSurface);
  const jaw = new Node();
  jaw.name = 'odo jaw';
  head.group.add(jaw);
  for (const part of head.beards) jaw.add(part);
  const whiskers = head.group.getObjectByName('odo whiskers');
  const say = (pose: SpeechPose) => {
    lips(pose);
    jaw.position.y = -0.0038 * pose.open;
    jaw.rotation.x = 0.019 * pose.open;
    if (whiskers) {
      whiskers.position.y = 0.0016 * pose.brow + 0.0007 * pose.smile;
      whiskers.position.z = 0.001 * pose.round;
    }
  };
  yield;

  // --- the hands: the heroes' own, bare ---
  const skin = handSkin(kit, 'ranger');
  const hide = gloves ? kit.std({ color: 0x5a3a20, roughness: 0.8, ...tex(leatherMaps(), 1), side: DoubleSide }) : skin;
  const handL = buildHand(j.handL, 1, hide, hide, 1.08, skin), handR = buildHand(j.handR, -1, hide, hide, 1.08, skin);
  bare(handL, true); bare(handR, true);
  yield;

  // --- his clothes ---
  const parts: Mesh[] = [];
  const add: Add = (geo, mat, on, name, cast = true) => {
    const m = new Mesh(geo, mat);
    m.name = `odo ${name}`;
    m.castShadow = cast; m.receiveShadow = true;
    on.add(m);
    parts.push(m);
    return m;
  };
  yield* dressBody(j, add, { shirt, waistcoat, apron, belt, pouch, arm, brass, iron, trousers, boot, bootCuff, sole, thread,
    gold, stone, silk, trim });
  return { j, head, handL, handR, parts, add, say, gold, iron, quillMat, hide };
}

/** `buildOdo` a piece at a time (models/steps.ts), so the boot paints between them, as the scholar's is (#838). */
export function* odoSteps(shop: OdoShop): Generator<void, Odo, undefined> {
  firstShop ??= shop;
  const { j, head, handL, handR, parts, add, say, gold, iron, quillMat } = yield* odoFigure();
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
  // (his neck and head turned to what he looks at before they're tipped to it, so bent over and looking aside his
  // head stays square on his neck: tipped first, then turned, it rolled to the side, about 45 degrees bent over the
  // crate, from play)
  j.neck.rotation.order = 'YXZ';
  j.head.rotation.order = 'YXZ';
  const eyes = head.eyes;
  const sides = [
    { s: 1, goal: life.doing.L, shoulder: j.shoulderL, elbow: j.elbowL, hand: j.handL, fingers: handL, at: new Vec3(), turn: new Quat(), w: 0, counter: 0, curl: 0.15 },
    { s: -1, goal: life.doing.R, shoulder: j.shoulderR, elbow: j.elbowR, hand: j.handR, fingers: handR, at: new Vec3(), turn: new Quat(), w: 0, counter: 0, curl: 0.15 },
  ];
  /** his legs: the heroes' walk, as every folk figure's (folkGait.ts). On a heel-to-toe walker of his own (odoLife.ts's
   *  `Walker`'s feet, his ankles reached to them), from play: "Use the Same Walking Animations as Player Characters for
   *  All NPCs" (#933); his walker still moves his body, its feet only setting his pace */
  const gait = new FolkGait(j);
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
  const skinOf = new Map<Hand, LedgerPoint[]>();
  /** How far and which way (`out`, the shop's frame) `hand` (its joint `joint`) must move to lie on his ledger and on
   *  the jars on the crate and the shelf, not in them (m; 0 where it's clear): up off the ledger, out from a jar's axis.
   *  A hand laid on the counter where the ledger lies, or moved from one way of resting to another across it, went in
   *  under its pages (#1068: "the palm and fingers sink below the pages"); and a hand reaching round a jar came a few
   *  centimetres into its belly before it closed on it, and held it so (from play: "fingers through the glass"). */
  const intoWhatHeTouches = (hand: Hand, joint: Node, shopG: Node, out: Vec3): number => {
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
    let points = skinOf.get(hand);
    if (!points) skinOf.set(hand, points = ledgerPoints(hand));
    let most = 0;
    const highest = ledgerHighest(book);
    for (const { bone, at } of points) {
      onBone.multiplyMatrices(toShop, bone.matrixWorld);
      for (const p of at) {
        point.copy(p).applyMatrix4(onBone);
        if (nearBook && point.y < highest) {
          const lift = ledgerFloor(book, point.x, point.z) - point.y;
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
    owed = 0;
  }

  function openShop(): void {
    frame = owed = 0;
    for (const jar of shop.stock.jars) jar.grip.pos.copy(jarGrip);
    life.arrive();
    pose(0);
    posed = true;
  }

  // An unattached model (including a guide portrait) has no business moving the shop's props.
  pose(0);
  return { root: j.root, say, openShop, update, life, parts, joints: j, hands: { L: handL, R: handR }, legs: gait.legs, get posed() { return posed; } };
}
/** His clothes on the rig: a teal waistcoat over a stocky chest and belly, buttoned in brass, his saffron shirt's
 *  collar bound with a silk cravat; a wide belt with a brass buckle, two pouches, a coin purse and a ring of keys; a short tan
 *  leather apron from the belt to above his knees; knee breeches and tall riding boots under; his shirt's sleeves rolled
 *  up to just above the elbow, round elbows and bare forearms below. Nothing hangs past his hips but the apron: no coat
 *  skirt, no bib (both read as a habit). */
function* dressBody(j: Joints, add: Add, M: Mats): Generator<void, void, undefined> {
  const N = 40;
  /** the body's section at a height: across, deep, how deep its folds, how far the belly comes forward */
  const ring = (y: number, w: number, d: number, fold: number, belly: number, seed: number) => {
    const row: Vec3[] = [];
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      const [x, z] = oval(a, w, d);
      const f = 1 + fold * (Math.sin(a * 7 + seed) * 0.6 + Math.sin(a * 13 + seed * 2) * 0.4) * (0.6 + 0.4 * Math.cos(a));
      row.push(V(x * f, y, z * f + belly * Math.max(0, Math.cos(a)) ** 2));
    }
    return row;
  };
  // --- the waistcoat's body: the chest, up over the shoulders, where the shirt takes over at the neck ---
  const chestRows: [number, number, number, number, number][] = [
    // y, across, deep, folds, belly
    [-0.1, 0.209, 0.159, 0.006, 0.066], [-0.04, 0.215, 0.164, 0.009, 0.061],
    [0, 0.215, 0.163, 0.008, 0.047], [0.05, 0.224, 0.167, 0.006, 0.028],
    [0.103, 0.239, 0.168, 0.005, 0.01], [0.149, 0.248, 0.16, 0.004, 0.004],
    [0.181, 0.25, 0.147, 0.004, 0], [0.209, 0.231, 0.127, 0.003, 0],
    [0.228, 0.194, 0.109, 0.002, 0], [0.242, 0.155, 0.098, 0, 0], [0.258, 0.105, 0.085, 0, 0],
  ];
  // A constant number of repeats around him keeps the front seam closed as the panels taper.
  const panel = (rows: typeof chestRows, seed: number, up: number) => {
    const g = rowsSurface(rows.map(([y, w, d, f, b]) => ring(y, w, d, f, b, seed)));
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, 5 * (i % (N + 1)) / N, (g.attributes.position.getY(i) + up) * 3.6);
    }
    return g;
  };
  add(panel(chestRows, 1.3, j.chest.position.y), M.waistcoat, j.chest, 'waistcoat chest');
  // Gather the neckcloth over the waistcoat. Close the weave on the nape so it runs across the front folds.
  const neckRows: [number, number, number, number, number][] = [
    [0.232, 0.127, 0.106, 0, 0], [0.242, 0.123, 0.113, 0.016, 0], [0.253, 0.118, 0.112, 0.02, 0],
    [0.261, 0.103, 0.093, 0.01, 0], [0.267, 0.104, 0.096, 0.023, 0], [0.273, 0.092, 0.089, 0.01, 0],
    [0.288, 0.081, 0.082, 0.016, 0], [0.294, 0.077, 0.075, 0.012, 0], [0.299, 0.065, 0.068, 0, 0],
  ];
  const neck = neckRows.map(([y, w, d, f, b]) => {
    const row = ring(y, w, d, f, b, 0.4);
    return [...row.slice(N / 2, N), ...row.slice(0, N / 2 + 1)];
  });
  add(rowsSurface(neck, 1.2), M.silk, j.chest, 'neckcloth');
  const waistRows: [number, number, number, number, number][] = [
    [-0.128, 0.225, 0.19, 0.004, 0.027], [-0.127, 0.239, 0.207, 0.006, 0.032],
    [-0.126, 0.244, 0.209, 0.006, 0.034], [-0.119, 0.249, 0.214, 0.008, 0.037],
    [-0.092, 0.252, 0.214, 0.011, 0.048], [-0.061, 0.245, 0.202, 0.01, 0.054],
    [-0.045, 0.241, 0.196, 0.004, 0.057], [0.005, 0.235, 0.19, 0.005, 0.074],
    [0.022, 0.24, 0.193, 0.012, 0.084], [0.052, 0.238, 0.194, 0.01, 0.086],
    [0.092, 0.23, 0.188, 0.009, 0.083], [0.134, 0.221, 0.177, 0.01, 0.073],
    [0.175, 0.216, 0.169, 0.008, 0.06], [0.21, 0.207, 0.154, 0.005, 0.044],
  ];
  add(panel(waistRows, 2.1, 0), M.waistcoat, j.spine, 'waistcoat belly');
  const front = (rows: [number, number, number, number, number][], y: number) => {
    const at = rows.findIndex((r) => r[0] >= y), hi = rows[Math.max(0, at)], lo = rows[Math.max(0, at - 1)];
    const t = hi === lo ? 0 : (y - lo[0]) / (hi[0] - lo[0]);
    return { w: lerp(lo[1], hi[1], t), d: lerp(lo[2], hi[2], t), b: lerp(lo[4], hi[4], t) };
  };
  /** a point on the body's front at (x, y), `lift` off it, in the chest's frame (y over -0.1) or the spine's */
  const onFront = (rows: [number, number, number, number, number][], x: number, y: number, lift: number) => {
    const { w, d, b } = front(rows, y);
    const a = Math.asin(clamp(Math.abs(x) / w, 0, 1) ** 1.2), [, z] = oval(a, w, d);
    return V(x, y, z + b * Math.cos(a) ** 2 + lift);
  };
  yield;
  // A gathered silk neckcloth drawn through a jewelled slide. The folds widen above the knot.
  const chestAt = (x: number, y: number, lift = 0.008) => onFront(chestRows, x, y, lift);
  const braid: Geometry[] = [], facings: Geometry[] = [];
  const folds: Vec3[][] = [];
  for (let k = 0; k <= 13; k++) {
    const t = k / 13, y = lerp(0.11, 0.253, t), w = 0.012 + 0.068 * t;
    const row: Vec3[] = [];
    for (let i = 0; i <= 24; i++) {
      const u = (i - 12) / 12;
      const roll = Math.sin(u * 11 + t * 2) * 0.005 + Math.cos(t * 17 + u * 4) * 0.003;
      row.push(chestAt(w * u, y, 0.009 + (0.011 + roll) * (1 - u * u)));
    }
    folds.push(row);
  }
  add(rowsSurface(folds, 1.4), M.silk, j.chest, 'cravat');
  const pin = chestAt(0, 0.19, 0.027);
  const pinned = (g: Geometry) => g.rotateX(-0.36).translate(pin.x, pin.y, pin.z);
  braid.push(pinned(shapes.torus(0.019, 0.004, 5, 8).scale(1, 1.18, 1)));
  add(pinned(shapes.sphere(0.017, 10, 6).scale(1, 1.22, 0.55)), M.stone, j.chest, 'cravat pin', false);
  // Broad folded revers, piped on both edges. The tip of the notch turns over the shoulder into the collar.
  for (const s of [-1, 1]) {
    const lapel = [
      [0.087, 0.002, 0.015], [0.115, 0.006, 0.05], [0.14, 0.018, 0.089], [0.169, 0.033, 0.125],
      [0.186, 0.042, 0.147], [0.188, 0.044, 0.107], [0.199, 0.05, 0.14], [0.221, 0.062, 0.131],
      [0.243, 0.073, 0.1], [0.254, 0.077, 0.09],
    ];
    const rows = lapel.map(([y, a, b]) => Array.from({ length: 7 }, (_, i) =>
      chestAt(s * lerp(a, b, i / 6), y, 0.011 + 0.009 * Math.sin(Math.PI * i / 6))));
    braid.push(cord(rows.map(r => r[0]), 0.003, false, 17));
    braid.push(cord(rows.map(r => r[6]), 0.0025, false, 29));
    facings.push(rowsSurface(s < 0 ? rows.map(r => r.reverse()) : rows, 1.7));
    const welt = (u: number, dy: number) => chestAt(s * (0.083 + u * 0.101), 0.068 + u * 0.023 + dy, 0.011);
    const pocket = [-0.013, -0.009, 0.006, 0.009].map(dy =>
      Array.from({ length: 7 }, (_, i) => welt(i / 6, dy)));
    braid.push(cord(pocket[3], 0.002, false, 8));
    facings.push(rowsSurface(s < 0 ? pocket.map(r => r.reverse()) : pocket));
  }
  add(mergeGeometries(facings), M.trim, j.chest, 'lapels and pocket welts');
  yield;
  // A double watch chain from the button to the pocket, the drop of each link following his chest.
  for (const drop of [0.036, 0.058]) {
    const link = (t: number) => chestAt(0.144 * t, 0.083 + 0.003 * t - drop * Math.sin(t * Math.PI), 0.017);
    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      const p = link(t), d = link(t + 0.002).sub(p);
      braid.push(shapes.torus(0.0047, 0.00155, 4, 8).scale(1.32, 0.8, 1).rotateX(i % 2 ? 0.8 : -0.3)
        .rotateZ(Math.atan2(d.y, d.x)).translate(p.x, p.y, p.z));
    }
  }
  const button = shapes.sphere(0.011, 10, 6).scale(1, 1, 0.58);
  for (const y of [0.083, 0.021]) {
    const p = chestAt(0, y, 0.015);
    braid.push(button.clone().translate(p.x, p.y, p.z));
  }
  add(mergeGeometries(braid), M.gold, j.chest, 'watch chain, braid and buttons', false);
  // The lower fastenings span the overlap so the waist can twist independently of the chest.
  const toggles: Geometry[] = [];
  for (const y of [0.155, 0.081]) {
    const tab = [-0.04, 0, 0.04].map(x => onFront(waistRows, x, y, 0.008));
    toggles.push(cord(tab, 0.0035, false, 6));
    for (const p of [tab[0], tab[2]]) toggles.push(button.clone().translate(p.x, p.y, p.z));
  }
  add(mergeGeometries(toggles), M.gold, j.spine, 'waist clasps', false);
  yield;
  // --- the belt: wide, stitched along both edges, a brass buckle with its tongue and a keeper; two pouches, a coin
  // purse and a ring of keys hung from it ---
  const BELT = -0.02;
  const hem = [-0.117, -0.098].map(y => {
    const { w, d, b } = front(waistRows, y);
    return cord(ring(y, w + 0.003, d + 0.003, 0.009, b, 2.1).slice(0, -1), 0.0023, true, 56);
  });
  add(mergeGeometries(hem), M.gold, j.spine, 'hem braid', false);
  // Bind the leather and stitching to the same waist section, including the turned edges.
  const strap = (dy: number, lift: number) => {
    const { w, d, b } = front(waistRows, BELT + dy);
    return ring(BELT + dy, w + lift, d + lift, 0, b, 0);
  };
  add(rowsSurface([strap(-0.033, 0), strap(-0.03, 0.007), strap(0, 0.009), strap(0.03, 0.007),
    strap(0.033, 0)], 2), M.belt, j.spine, 'belt');
  for (const dy of [-0.024, 0.024]) {
    add(cord(strap(dy, 0.009).slice(0, -1), 0.0013, true, 96), M.thread, j.spine, 'belt stitch', false);
  }
  {
    const at = onFront(waistRows, 0, BELT, 0.012);
    const buckle = shapes.torus(0.03, 0.006, 6, 4).rotateZ(Math.PI / 4).scale(1.2, 0.9, 1);
    add(buckle, M.brass, j.spine, 'buckle', false).position.copy(at);
    add(shapes.box(0.05, 0.005, 0.004), M.brass, j.spine, 'buckle tongue', false).position.copy(at).add(V(0.012, 0, 0.003));
    // (the belt's end through its keeper, past the buckle)
    add(shapes.box(0.06, 0.05, 0.006), M.belt, j.spine, 'belt end', false).position.copy(onFront(waistRows, 0.06, BELT, 0.016));
    add(shapes.box(0.012, 0.062, 0.01), M.belt, j.spine, 'belt keeper', false).position.copy(onFront(waistRows, 0.075, BELT, 0.02));
  }
  // (a pouch on each hip, hung from the belt on two loops: its body rounded, a flap stitched round its edge and shut with
  // a brass stud)
  for (const s of [1, -1]) {
    const at = onFront(waistRows, s * 0.205, BELT - 0.075, 0.03);
    const pouchGroup = new Node();
    pouchGroup.position.copy(at);
    pouchGroup.rotation.y = s * 0.72;
    j.spine.add(pouchGroup);
    add(shapes.sphere(1, 14, 10).scale(0.05, 0.058, 0.026), M.pouch, pouchGroup, 'pouch');
    const flap = new Outline();
    flap.moveTo(-0.05, 0.03); flap.lineTo(0.05, 0.03); flap.lineTo(0.05, 0.0); flap.quadraticCurveTo(0, -0.04, -0.05, 0.0);
    flap.lineTo(-0.05, 0.03);
    add(shapes.extrude(flap, { depth: 0.004, bevelEnabled: false }), M.belt, pouchGroup, 'pouch flap', false).position.set(0, 0.018, 0.022);
    const edge = new Ellipse(0, 0.006, 0.043, 0.032, Math.PI * 1.05, Math.PI * 1.95).getPoints(14)
      .map((p) => V(p.x, p.y + 0.018, 0.0275));
    add(cord(edge, 0.0012, false, 24), M.thread, pouchGroup, 'pouch stitch', false);
    add(shapes.sphere(0.0055, 8, 6), M.brass, pouchGroup, 'pouch stud', false).position.set(0, -0.012, 0.028);
    for (const lx of [-0.028, 0.028]) {
      add(shapes.box(0.012, 0.05, 0.006), M.belt, pouchGroup, 'pouch loop', false).position.set(lx, 0.055, 0.004);
    }
  }
  {
    // (a round coin purse at his right front, drawn shut by a cord tied off in two tassels)
    const purse = add(shapes.sphere(0.04, 14, 10).scale(1, 1.15, 0.8), M.pouch, j.spine, 'purse');
    purse.position.copy(onFront(waistRows, -0.11, BELT - 0.08, 0.03));
    const neck = purse.position.clone().add(V(0, 0.04, 0));
    add(shapes.torus(0.016, 0.003, 5, 14).rotateX(Math.PI / 2), M.thread, j.spine, 'purse cord', false).position.copy(neck);
    add(shapes.cylinder(0.012, 0.018, 0.016, 10), M.pouch, j.spine, 'purse neck', false).position.copy(neck).add(V(0, 0.008, 0));
    for (const dx of [-0.008, 0.006]) {
      const tassel = add(shapes.cylinder(0.0018, 0.003, 0.04, 5).translate(0, -0.02, 0), M.thread, j.spine, 'purse tassel', false);
      tassel.position.copy(neck).add(V(dx, -0.002, 0.012));
      tassel.rotation.z = dx * 18;
    }
    // (a ring of keys at his left front)
    const ringAt = onFront(waistRows, 0.11, BELT - 0.05, 0.03);
    add(shapes.torus(0.022, 0.003, 5, 16), M.iron, j.spine, 'key ring', false).position.copy(ringAt);
    for (let k = 0; k < 3; k++) {
      const key = add(shapes.box(0.008, 0.06, 0.003).translate(0, -0.03, 0), M.iron, j.spine, 'key', false);
      key.position.copy(ringAt).add(V((k - 1) * 0.012, -0.018, 0.004));
      key.rotation.z = (k - 1) * 0.3;
      const bow = add(shapes.torus(0.007, 0.002, 4, 10), M.iron, j.spine, 'key bow', false);
      bow.position.copy(key.position).add(V(0, -0.002, 0));
    }
  }
  yield;
  // --- the apron: a short apron of soft leather from the belt to above his knees, flaring a little at its hem, bound
  // in darker leather round its edge, stitched inside it, a pocket on it, tied at his sides ---
  {
    /** a point of the apron: `u` across it (-1 his right edge to 1 his left), `t` up it (0 its hem to 1 its top),
     *  `lift` off its face */
    const apronAt = (u: number, t: number, lift = 0): Vec3 => {
      const y = lerp(-0.34, 0.053, t), w = lerp(0.265, 0.239, t), d = lerp(0.198, 0.183, t), half = lerp(0.205, 0.18, t);
      const x = u * half, a = Math.asin(clamp(x / (w + 0.01), -1, 1)), [, z] = oval(a, w, d);
      const flare = 0.035 * (1 - t) ** 2, wave = 0.006 * Math.sin(u * 5.5 + 0.7) * (1 - t);
      return V(x, y, z + lerp(0.03, 0.06, t) * Math.cos(a) ** 2 + 0.02 + flare + wave + lift);
    };
    const sheet = (u0: number, u1: number, t0: number, t1: number, lift: number, cols: number, rows: number) => {
      const out: Vec3[][] = [];
      for (let k = 0; k <= rows; k++) {
        const row: Vec3[] = [];
        for (let i = 0; i <= cols; i++) row.push(apronAt(lerp(u0, u1, i / cols), lerp(t0, t1, k / rows), lift));
        out.push(row);
      }
      return out;
    };
    add(rowsSurface(sheet(-1, 1, 0, 1, 0, 12, 12), 1.5), M.apron, j.hips, 'apron');
    // (its binding: down one side, along the hem, up the other)
    const bound: Vec3[] = [];
    for (let k = 10; k >= 0; k--) bound.push(apronAt(-1, k / 10, 0.002));
    for (let i = 1; i <= 12; i++) bound.push(apronAt(-1 + (2 * i) / 12, 0, 0.002));
    for (let k = 1; k <= 10; k++) bound.push(apronAt(1, k / 10, 0.002));
    add(cord(bound, 0.004, false, 96), M.belt, j.hips, 'apron binding', false);
    const stitch: Vec3[] = [];
    for (let k = 10; k >= 0; k--) stitch.push(apronAt(-0.9, lerp(0.07, 0.94, k / 10), 0.0025));
    for (let i = 1; i <= 12; i++) stitch.push(apronAt(-0.9 + (1.8 * i) / 12, 0.07, 0.0025));
    for (let k = 1; k <= 10; k++) stitch.push(apronAt(0.9, lerp(0.07, 0.94, k / 10), 0.0025));
    add(cord(stitch, 0.0012, false, 120), M.thread, j.hips, 'apron stitch', false);
    // (a pocket on his left, stitched on three sides, open at its top, its lip bound)
    add(rowsSurface(sheet(0.1, 0.62, 0.34, 0.6, 0.004, 4, 4), 1.5), M.apron, j.hips, 'apron pocket', false);
    const pocketSeam = [apronAt(0.12, 0.6, 0.006), apronAt(0.12, 0.36, 0.006), apronAt(0.6, 0.36, 0.006), apronAt(0.6, 0.6, 0.006)];
    add(cord(pocketSeam, 0.0012, false, 30), M.thread, j.hips, 'pocket stitch', false);
    add(cord([apronAt(0.1, 0.6, 0.006), apronAt(0.36, 0.605, 0.006), apronAt(0.62, 0.6, 0.006)], 0.003, false, 12), M.belt, j.hips, 'pocket lip', false);
    // (its ties: from each top corner round his hips under the belt)
    for (const s of [1, -1]) {
      const from = apronAt(s, 0.97, 0);
      const tie = [from, V(s * 0.218, from.y - 0.005, from.z - 0.056), V(s * 0.224, from.y - 0.01, 0)];
      add(cord(tie, 0.006, false, 12), M.apron, j.hips, 'apron tie', false);
    }
  }
  yield;
  // --- breeches: a seat round his hips, each thigh full, creased and seamed down its outside, a round knee, buckled
  // in a band below it; tall riding boots over the calf, their tops turned down, soled and heeled ---
  {
    /** a ring of the breeches' seat: like the body's, with the seat's fullness behind */
    const seatRing = (y: number, w: number, d: number, back: number) => {
      const row = ring(y, w, d, 0.012, Math.min(0.01, d), 5.1);
      return row.map((p) => {
        const a = Math.atan2(p.x, p.z);
        return V(p.x, p.y, p.z - back * Math.max(0, -Math.cos(a)) ** 2);
      });
    };
    // (its fullness behind low, under the waistcoat's hem: higher, it stood out through the hem as his hips turned)
    // Close the underside and curve the cloth into the two thighs. A wide, open last row left a
    // shelf under the hem when seen from behind the counter.
    const seat: [number, number, number, number][] = [
      [-0.174, 0, 0, 0], [-0.173, 0.087, 0.061, 0.012], [-0.165, 0.154, 0.104, 0.026],
      [-0.146, 0.192, 0.13, 0.04], [-0.118, 0.216, 0.151, 0.049],
      [-0.09, 0.229, 0.169, 0.036], [-0.055, 0.23, 0.181, 0.016],
      [-0.012, 0.225, 0.183, 0.004], [0.06, 0.214, 0.173, 0],
    ];
    add(rowsSurface(seat.map(([y, w, d, back]) => seatRing(y, w, d, back)), 1.2), M.trousers, j.hips, 'breeches seat');
    // (the seam up the back of the seat)
    add(cord(seat.slice(1).map(([y, , d, back]) => V(0, y, -d - back - 0.001)), 0.002, false, 20),
      M.trousers, j.hips, 'seat seam', false);
  }
  for (const [thigh, knee, ankle, s] of [[j.thighL, j.kneeL, j.ankleL, 1], [j.thighR, j.kneeR, j.ankleR, -1]] as const) {
    const T = j.P.thighL;
    // (the thigh: full at the top, where it reaches up into the seat, narrowing to the knee, its folds deeper behind)
    const thighProfile: [number, number][] = [
      [0.069, -T + 0.022], [0.08, -T + 0.066], [0.077, -T + 0.086], [0.085, -T + 0.11],
      [0.089, -0.29], [0.101, -0.22], [0.111, -0.16], [0.115, -0.105], [0.111, -0.04], [0.098, 0.05],
    ];
    const leg = sleeve(thighProfile, 0.04, 1 + s);
    leg.scale(1, 1, 1.19);
    add(leg, M.trousers, thigh, 'breeches thigh');
    const radius = (y: number) => {
      for (let i = 1; i < thighProfile.length; i++) {
        const [r0, y0] = thighProfile[i - 1], [r1, y1] = thighProfile[i];
        if (y <= y1) return lerp(r0, r1, clamp((y - y0) / (y1 - y0), 0, 1));
      }
      return thighProfile[thighProfile.length - 1][0];
    };
    const seam: Vec3[] = [];
    for (let k = 0; k <= 10; k++) { const y = lerp(0.03, -T + 0.04, k / 10); seam.push(V(s * (radius(y) + 0.002), y, 0)); }
    add(cord(seam, 0.002, false, 20), M.trousers, thigh, 'breeches seam', false);
    // (the knee: a round of cloth over the joint, so a bent knee is cloth and not a gap between two tubes)
    add(shapes.sphere(0.07, 16, 12).scale(1, 1, 1.05), M.trousers, knee, 'breeches knee').position.set(0, 0.005, 0.006);
    add(sleeve([[0.066, -0.12], [0.068, -0.06], [0.072, 0.0], [0.074, 0.04]], 0.03, 3 + s), M.trousers, knee, 'breeches calf');
    // (the band buckled below the knee)
    add(shapes.cylinder(0.069, 0.068, 0.03, 18), M.belt, knee, 'knee band').position.y = -0.085;
    add(shapes.box(0.004, 0.026, 0.022), M.brass, knee, 'knee buckle', false).position.set(s * 0.07, -0.085, 0);
    // (the boot's shaft over the calf to below the knee, creased at the ankle; its top turned down in a paler cuff)
    const S = j.P.shinL;
    add(sleeve([[0.05, -S - 0.02], [0.049, -S + 0.05], [0.056, -S + 0.14], [0.064, -0.24], [0.068, -0.16], [0.07, -0.12]], 0.02, 9 + s), M.boot, knee, 'boot shaft');
    add(sleeve([[0.071, -0.175], [0.078, -0.165], [0.08, -0.12], [0.075, -0.104]], 0.015, 11 + s), M.bootCuff, knee, 'boot cuff');
    // (the foot: its upper and toe over a sole cut to a foot's outline, a heel under it)
    add(shapes.sphere(1, 16, 12).scale(0.05, 0.046, 0.115), M.boot, ankle, 'boot foot').position.set(0, -0.034, 0.045);
    add(shapes.sphere(1, 14, 10).scale(0.046, 0.034, 0.06), M.boot, ankle, 'boot toe').position.set(0, -0.05, 0.12);
    const print = new Outline();
    print.moveTo(0, -0.075);
    print.bezierCurveTo(0.036, -0.075, 0.038, -0.03, 0.034, 0.0);
    print.bezierCurveTo(0.03, 0.04, 0.052, 0.09, 0.05, 0.13);
    print.bezierCurveTo(0.046, 0.18, -0.046, 0.18, -0.05, 0.13);
    print.bezierCurveTo(-0.052, 0.09, -0.03, 0.04, -0.034, 0.0);
    print.bezierCurveTo(-0.038, -0.03, -0.036, -0.075, 0, -0.075);
    // (the outline in x and z, extruded up: laid flat with its top up)
    const soleGeo = shapes.extrude(print, { depth: 0.012, bevelEnabled: false, curveSegments: 6 }).rotateX(Math.PI / 2);
    add(soleGeo, M.sole, ankle, 'boot sole').position.set(0, -0.074, 0);
    add(shapes.box(0.066, 0.026, 0.064), M.sole, ankle, 'boot heel').position.set(0, -0.073, -0.04);
  }
  yield;
  // --- the sleeves: the shirt's, full and gathered, rolled up in a soft band that sits just above the elbow; a round
  // elbow and his bare forearm below, shaped as an arm is (wider by the elbow, flatter toward the wrist), in his
  // hands' skin. The roll on the elbow's own joint stood out as a hard cylinder pinched in at every bend ---
  for (const [shoulder, elbow, s] of [[j.shoulderL, j.elbowL, 1], [j.shoulderR, j.elbowR, -1]] as const) {
    const U = j.P.upperL;
    add(sleeve([[0.056, -U + 0.045], [0.072, -U + 0.066], [0.078, -U + 0.08], [0.074, -U + 0.093],
      [0.082, -0.178], [0.084, -0.154], [0.076, -0.137], [0.081, -0.118], [0.079, -0.094],
      [0.084, -0.049], [0.085, -0.008], [0.077, 0.026], [0.061, 0.047], [0.034, 0.058], [0, 0.061]], 0.084, 5 + s),
      M.shirt, shoulder, 'sleeve');
    add(sleeve([[0.036, -U + 0.025], [0.041, -U + 0.012], [0.053, -U + 0.01], [0.066, -U + 0.017],
      [0.07, -U + 0.028], [0.068, -U + 0.034], [0.074, -U + 0.042], [0.073, -U + 0.057],
      [0.062, -U + 0.069]], 0.04, 7 + s),
      M.shirt, shoulder, 'sleeve roll');
    // A narrow garter holds the linen above each elbow. Both bands sit in the gathered part of the sleeve.
    const garter = sleeve([[0.075, -0.158], [0.087, -0.153], [0.086, -0.148], [0.082, -0.134],
      [0.085, -0.123], [0.078, -0.119]], 0.084, 5 + s);
    add(garter, M.trim, shoulder, 'sleeve garter', false);
    const edging = [-0.15, -0.126].map(y => sleeve([[0.087, y - 0.002], [0.088, y], [0.087, y + 0.002]], 0.084, 5 + s));
    add(mergeGeometries(edging), M.gold, shoulder, 'garter braid', false);
    // (the elbow: the upper arm's end under the roll, a small round filling the bend's crease, and the point of the
    // elbow behind, the forearm's own bone, so it turns with the forearm. A ball the arm's width round the joint read as
    // a ball stuck on the arm, from play)
    add(sleeve([[0.036, -U - 0.004], [0.039, -U + 0.01], [0.043, -U + 0.03]], 0, 17 + s), M.arm, shoulder, 'upper arm end');
    add(shapes.sphere(0.035, 14, 10), M.arm, elbow, 'elbow').position.set(0, 0.002, 0.004);
    const fore = -j.P.foreL;
    // (the forearm: the muscle at its top swelling out toward the thumb's side, tapering to a flat wrist, its top closed
    // and running up under the upper arm's end so no join shows bent or straight)
    const forearm = sleeve([[0.016, fore - 0.023], [0.028, fore - 0.012], [0.03, fore + 0.017],
      [0.034, fore + 0.065], [0.041, fore * 0.56], [0.049, fore * 0.32], [0.048, -0.045],
      [0.042, -0.005], [0.034, 0.022], [0.016, 0.034], [0, 0.036]], 0, 13 + s);
    forearm.scale(1, 1, 0.84);
    {
      const fp = forearm.attributes.position;
      for (let i = 0; i < fp.count; i++) {
        const y = fp.getY(i), z = fp.getZ(i), swell = Math.exp(-(((y + 0.06) / 0.07) ** 2));
        fp.setX(i, fp.getX(i) - s * 0.006 * swell);
        // (the point of the elbow, the ulna's end, swelling out of the back of the forearm's top: a separate round
        // stuck there read as a knob)
        const point = Math.exp(-(((y - 0.004) / 0.022) ** 2)) * Math.max(0, -z / 0.036) ** 2;
        fp.setZ(i, z - 0.011 * point);
      }
      forearm.computeVertexNormals();
    }
    add(forearm, M.arm, elbow, 'forearm');
    if (s === -1) {
      const wrap = sleeve([[0.03, fore + 0.031], [0.035, fore + 0.033], [0.036, fore + 0.05],
        [0.038, fore + 0.054], [0.039, fore + 0.068], [0.034, fore + 0.071]], 0, 0);
      add(wrap.scale(1, 1, 0.86), M.bootCuff, elbow, 'wrist wrap');
      const studs = Array.from({ length: 10 }, (_, i) => {
        const a = i * Math.PI / 5;
        return shapes.sphere(0.003, 6, 4).translate(Math.sin(a) * 0.037, fore + 0.052, Math.cos(a) * 0.032);
      });
      add(mergeGeometries(studs), M.gold, elbow, 'wrist studs', false);
    }
  }
}

/** his ear's thickness through it, and how far back its top leans (m, rad) */
const EAR = { thick: 0.011, tilt: 0.22 };

/**
 * His ears made his own, solid, where the heroes' stand (the heroes' are thin cards flared off the skull, their edges
 * and their join hidden by hair: with Odo's hair under his hat they showed as paper leaves standing off his head, from
 * the front and from behind, from play). Each is a rounded body the size of the hero's ear, `EAR.thick` through, its
 * inner side sunk into the skull so no edge shows from any side: its outline narrowing to a lobe at the bottom, a
 * rolled rim round the top and back, a bowl hollowed in its face, its top leaning back and its back edge standing out
 * a little from the head.
 */
function seatEars(head: Head): void {
  const ears: Mesh[] = [];
  (head.group.parent ?? head.group).traverse((o) => { if ((o as Mesh).isMesh && o.name === 'ear') ears.push(o as Mesh); });
  for (const ear of ears) {
    ear.geometry.computeBoundingBox();
    const box = ear.geometry.boundingBox!;
    const s = Math.sign(box.min.x + box.max.x);
    const root = Math.min(Math.abs(box.min.x), Math.abs(box.max.x));
    const cy = (box.min.y + box.max.y) / 2, cz = (box.min.z + box.max.z) / 2;
    const hy = (box.max.y - box.min.y) / 2, hz = (box.max.z - box.min.z) / 2;
    const geo = shapes.sphere(1, 28, 18);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i);
      const y = p.getY(i), z = p.getZ(i);
      // (the bowl hollowed in its face, above the middle and toward the front; the rim round it left standing)
      const bowl = Math.exp(-(((y + 0.05) / 0.48) ** 2) - (((z + 0.1) / 0.42) ** 2));
      if (x > 0) x = Math.max(-0.25, x * (1 - 1.55 * bowl));
      // (narrower at the bottom, to a lobe)
      const across = 0.6 + 0.4 * smooth(clamp((y + 1) / 1.4, 0, 1));
      const dy = y * hy, dz = z * hz * across;
      const ty = dy * Math.cos(EAR.tilt) + dz * Math.sin(EAR.tilt), tz = dz * Math.cos(EAR.tilt) - dy * Math.sin(EAR.tilt);
      // (its inner side sunk in the skull, its back edge standing out from the head)
      const out = root + EAR.thick * (0.3 + 0.5 * x) + Math.max(0, -tz) * 0.22;
      p.setXYZ(i, s * out, cy + ty, cz + tz);
    }
    geo.computeVertexNormals();
    // (the skin's colours, as the head's ear has them: its material reads them)
    geo.setAttribute('color', floats(new Array(p.count * 3).fill(1), 3));
    // (a mirrored winding on the right: x flipped by the sign keeps the sphere's faces outward on the left only)
    if (s < 0) {
      const index = geo.index!;
      for (let i = 0; i < index.count; i += 3) {
        const a = index.getX(i + 1);
        index.setX(i + 1, index.getX(i + 2));
        index.setX(i + 2, a);
      }
      geo.computeVertexNormals();
    }
    ear.geometry = geo;
  }
}

/** His hat in the face's frame (mm). */
function* dressHead(head: Head, hatFelt: Material, band: Material, feather: Material,
  gold: Material, stone: Material, thread: Material): Generator<void> {
  const G = head.group;
  const put = (geo: Geometry, mat: Material, name: string, cast = true) => {
    const m = new Mesh(inHead(geo), mat);
    m.name = `odo ${name}`;
    m.castShadow = cast;
    G.add(m);
    return m;
  };
  // --- the hat: its crown over the head from the band at the brow, its brim turned up a little at the edge ---
  const CZ = -14, BASE = 186;
  const crown = shapes.lathe([[92, BASE], [96, BASE + 20], [94, BASE + 50], [86, BASE + 72], [60, BASE + 84], [0, BASE + 86]]
    .map(([r, y]) => new Vec2(r, y)), 32);
  crown.scale(1, 1, 1.18).translate(0, 0, CZ);
  // (a dent down the middle of its top, and pinched in at either side of the front, as a felt hat is shaped by the
  // hand that puts it on)
  {
    const p = crown.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), x = p.getX(i), z = p.getZ(i) - CZ;
      if (y > BASE + 60) p.setY(i, y - 10 * Math.exp(-((x / 28) ** 2)) * smooth(clamp((y - BASE - 60) / 26, 0, 1)));
      const pinch = 0.11 * Math.exp(-(((z - 62) / 42) ** 2)) * smooth(clamp((y - BASE - 32) / 36, 0, 1));
      p.setX(i, x * (1 - pinch));
    }
  }
  put(crown, hatFelt, 'hat crown');
  // The front lifts clear of his eyes and the left edge curls up to frame the stone. The braid follows the
  // very same curve as the brim, even on the underside where his customers see it.
  const brimAt = (a: number, r: number) => {
    const t = clamp((r - 89) / 101, 0, 1), side = Math.sin(a), front = Math.cos(a);
    const curl = (4 + 64 * Math.max(0, side) ** 3 - 8 * front) * t ** 3;
    return V(r * side, BASE - 2 - 10 * Math.sin(t * Math.PI) + curl, CZ + 1.08 * r * front);
  };
  const circle = (r: number) => Array.from({ length: 57 }, (_, i) => brimAt(i * Math.PI / 28, r));
  put(rowsSurface([89, 110, 135, 150, 165, 174, 182, 187, 190].map(circle), 0.0015), hatFelt, 'hat brim');
  put(cord(circle(190).slice(0, -1), 3.6, true, 72), band, 'brim welt', false);
  const trim = [cord(circle(187).slice(0, -1), 1.65, true, 72)];
  const sash = (r: number, y: number) => Array.from({ length: 49 }, (_, i) => {
    const a = i * Math.PI / 24;
    return V(r * Math.sin(a), BASE + y + 3 * Math.sin(a + y * 0.12), CZ + 1.18 * r * Math.cos(a));
  });
  put(rowsSurface([[95, 0], [100, 5], [99, 12], [102, 17], [99, 22], [100, 31], [95, 33]]
    .map(([r, y]) => sash(r, y)), 0.002), band, 'pleated hat silk');
  for (const y of [5, 30]) trim.push(cord(sash(101, y).slice(0, -1), 1.7, true, 48));
  const pin = V(70, BASE + 18, 73);
  const atPin = (g: Geometry) => g.rotateY(0.73).translate(pin.x, pin.y, pin.z);
  trim.push(atPin(shapes.torus(16, 3, 5, 12)));
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    trim.push(atPin(shapes.sphere(3.6, 6, 4).translate(19 * Math.sin(a), 19 * Math.cos(a), 1)));
  }
  put(atPin(shapes.sphere(13, 8, 5).scale(1, 1, 0.58).translate(0, 0, 3)), stone, 'turquoise hat pin');
  put(mergeGeometries(trim), gold, 'hat braid and setting', false);
  yield;
  // Two swept plumes pinned together. Each vane tapers independently and breaks at a few barbs.
  const shafts: Geometry[] = [];
  for (const [i, material] of [feather, thread].entries()) {
    const spine = new CatmullRom3([pin, V(108, 265, 42), V(150, 322 - i * 29, -5),
      V(182 + i * 23, 352 - i * 42, -88), V(211 + i * 32, 329 - i * 57, -185 + i * 49)]);
    const vanes: Geometry[] = [];
    for (const side of [-1, 1]) {
      const rows: Vec3[][] = [];
      for (let k = 0; k <= 44; k++) {
        const t = k / 44, centre = spine.getPointAt(t);
        const across = new Vec3().crossVectors(spine.getTangentAt(t), V(0.3, 0.35, 1)).normalize();
        const notch = (k + side * 2 + i) % 9 === 0 ? 0.48 : 1;
        const w = side * (22 - 6 * i) * Math.sin(Math.PI * t) ** 0.67;
        const edge = centre.clone().addScaledVector(across, w * notch).addScaledVector(spine.getTangentAt(t), Math.abs(w) * 0.75);
        const ridge = centre.clone().lerp(edge, 0.56);
        ridge.z += 3 * Math.sin(t * Math.PI);
        rows.push(side === 1 ? [centre, ridge, edge] : [edge, ridge, centre]);
      }
      vanes.push(rowsSurface(rows));
    }
    put(mergeGeometries(vanes), material, 'plume');
    shafts.push(shapes.tube(spine, 24, 1.45, 5));
  }
  put(mergeGeometries(shafts), gold, 'plume shafts', false);
}
