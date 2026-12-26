// tools/lab `odo`'s read of Odo's hands as drawn: every point of a hand's skin and nails, in the shop's frame, for the
// checks of what his hands meet (his ledger, `odoLedger.ts`; the jars, the scale and the gems' bowl, `odoTouch.ts`).
// The hands are skinned by dual quaternions (models/dualQuaternion.ts, the engine's too), so their points are blended
// so here. The scholar's read of his book (`bookHold.ts`) reads knuckles and tips as rounds as thick as each finger: a
// round's foot stands past a bent tip's pad by up to 9 mm, and read so a hand lying on the pages read as into them.
// In the body grown for him (entities/models/person/dressed.ts), its own hands are read, not the hidden ones they follow.
import { Mat4, Node, Quat, SkinnedMesh, Vec3, Vec4 } from './sceneApi.ts';
import type { Odo } from '../../../src/entities/models/merchant';
import type { Hand } from '../../../src/entities/models/hands';

/** A point of a hand's skin (the shop's frame), and what it is. */
export interface HandPoint { at: Vec3; what: string }

/** The deepest a hand went into something, and where. */
export interface Into { depth: number; at: string }

/** Nothing gone into. */
export const intoNothing = (): Into => ({ depth: 0, at: 'none' });

/** Whether `object` and everything over it is shown. */
function shown(object: Node): boolean {
  for (let o: Node | null = object; o; o = o.parent) {
    if (!o.visible) return false;
  }
  return true;
}

/** What bone `bone` of `hand` is, in words: its palm, or a digit's segment. */
function boneName(hand: Hand, bone: Node): string {
  if (bone === hand.vis) return 'palm';
  const digits = [...hand.f, hand.thumb];
  for (const [k, digit] of digits.entries()) {
    const segment = digit.j.indexOf(bone as Node);
    if (segment < 0) continue;
    const name = k === hand.f.length ? 'thumb' : `finger ${k + 1}`;
    return `${name}'s segment ${segment + 1}`;
  }
  return 'another bone';
}

/** A bone's matrix as a dual quaternion: its turn, its move (dual part) and its scale, as the shader takes it. */
interface Dual { real: Quat; dual: Quat; scale: number }

/** `matrix` (a turn, a move and an even scale) as a dual quaternion, as the shader reads it (`dqsAdd`: its scale
 *  its first column's length, its turn its 3x3 over that). */
function dualOf(matrix: Mat4): Dual {
  const e = matrix.elements;
  const scale = Math.hypot(e[0], e[1], e[2]);
  const turn = new Mat4().set(
    e[0] / scale, e[4] / scale, e[8] / scale, 0,
    e[1] / scale, e[5] / scale, e[9] / scale, 0,
    e[2] / scale, e[6] / scale, e[10] / scale, 0,
    0, 0, 0, 1,
  );
  const real = new Quat().setFromRotationMatrix(turn);
  const dual = new Quat(e[12], e[13], e[14], 0).multiply(real);
  dual.set(dual.x * 0.5, dual.y * 0.5, dual.z * 0.5, dual.w * 0.5);
  return { real, dual, scale };
}

/** Vertex `i` of `mesh` in the world, its bones blended as dual quaternions (dualQuaternion.ts `dqsBlend`), each of
 *  `duals` a bone's. */
function dualSkinned(mesh: SkinnedMesh, duals: Dual[], i: number): Vec3 {
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
  // (from nothing: a Vector4 starts at w 1)
  const real = new Vec4(0, 0, 0, 0);
  const dual = new Vec4(0, 0, 0, 0);
  let scale = 0;
  let weights = 0;
  const pivot = duals[skinIndex.getComponent(i, 0)].real;
  for (let k = 0; k < 4; k++) {
    const weight = skinWeight.getComponent(i, k);
    if (!weight) continue;
    const bone = duals[skinIndex.getComponent(i, k)];
    const side = bone.real.dot(pivot) < 0 ? -weight : weight;
    real.add(new Vec4(bone.real.x, bone.real.y, bone.real.z, bone.real.w).multiplyScalar(side));
    dual.add(new Vec4(bone.dual.x, bone.dual.y, bone.dual.z, bone.dual.w).multiplyScalar(side));
    scale += bone.scale * weight;
    weights += weight;
  }
  const size = real.length();
  const turn = new Quat(real.x / size, real.y / size, real.z / size, real.w / size);
  const moved = new Quat(dual.x / size, dual.y / size, dual.z / size, dual.w / size);
  // (the move: twice the dual part by the turn's conjugate)
  const move = moved.multiply(turn.clone().conjugate());
  const at = new Vec3().fromBufferAttribute(position, i).applyMatrix4(mesh.bindMatrix);
  const moveBy = new Vec3(move.x, move.y, move.z).multiplyScalar(2);
  at.multiplyScalar(scale / weights).applyQuaternion(turn).add(moveBy);
  return at.applyMatrix4(mesh.bindInverseNow()).applyMatrix4(mesh.matrixWorld);
}

/** how far from its hand's joint a point of its skin may be (m): past it, the skin wasn't placed as it's drawn */
const SKIN_REACH = 0.25;

/** One of his body's bones that is of a hand: which hand's, and which digit's segment (the first is his thumb). */
const OF_A_HAND = /(?:^|\s)(?:hand|finger(\d)-(\d))\.([LR])$/;

/** The points of a mesh of his body that are of his hand on `side`: each its number and the bone that moves it most. */
interface OwnPoints { mesh: SkinnedMesh; points: { at: number; what: string }[] }
const ownPoints = new WeakMap<SkinnedMesh, Record<'L' | 'R', OwnPoints>>();

/** Which of `mesh`'s points are of either hand, found once: its body has some 60,000. */
function pointsOfHands(mesh: SkinnedMesh): Record<'L' | 'R', OwnPoints> {
  const known = ownPoints.get(mesh);
  if (known) return known;
  const found = { L: { mesh, points: [] }, R: { mesh, points: [] } } as Record<'L' | 'R', OwnPoints>;
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
  for (let at = 0; at < position.count; at++) {
    let most = 0;
    for (let k = 1; k < 4; k++) if (skinWeight.getComponent(at, k) > skinWeight.getComponent(at, most)) most = k;
    const named = OF_A_HAND.exec(mesh.skeleton.bones[skinIndex.getComponent(at, most)].name);
    if (!named) continue;
    const [, digit, segment, side] = named;
    const part = !digit ? 'palm' : `${digit === '1' ? 'thumb' : `finger ${Number(digit) - 1}`}'s segment ${segment}`;
    const what = `his ${side === 'L' ? 'left' : 'right'} hand's skin by ${part}`;
    found[side as 'L' | 'R'].points.push({ at, what });
  }
  ownPoints.set(mesh, found);
  return found;
}

/** Which of his body's bones are of a leg. */
const OF_A_LEG = /(?:^|\s)(thigh|shin|foot|toes?)\.([LR])$/;
/** one in so many of a leg's points is read: they stand a few millimetres apart */
const LEG_EVERY = 5;
const legPoints = new WeakMap<SkinnedMesh, { at: number; what: string }[]>();

/** Which of `mesh`'s points are of either leg, one in `LEG_EVERY` of them, found once. */
function pointsOfLegs(mesh: SkinnedMesh): { at: number; what: string }[] {
  const known = legPoints.get(mesh);
  if (known) return known;
  const found: { at: number; what: string }[] = [];
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
  for (let at = 0; at < position.count; at += LEG_EVERY) {
    let most = 0;
    for (let k = 1; k < 4; k++) if (skinWeight.getComponent(at, k) > skinWeight.getComponent(at, most)) most = k;
    const named = OF_A_LEG.exec(mesh.skeleton.bones[skinIndex.getComponent(at, most)].name);
    if (named) found.push({ at, what: `his ${named[2] === 'L' ? 'left' : 'right'} ${named[1]}` });
  }
  legPoints.set(mesh, found);
  return found;
}

/** His legs as drawn now, breeches and boots, in the shop's frame. */
export function legSkin(odo: Odo): HandPoint[] {
  const points: HandPoint[] = [], body = odo.worn.real?.body;
  if (!body) throw new Error('he wears no body of his own: no legs to read');
  const shop = odo.root.parent!;
  shop.updateMatrixWorld(true);
  body.skeleton.update();
  const toShop = shop.matrixWorld.clone().invert(), toWhere = new Mat4();
  odo.root.traverse((node) => {
    const mesh = node as SkinnedMesh;
    if (mesh.skeleton !== body.skeleton || !shown(mesh)) return;
    toWhere.multiplyMatrices(toShop, mesh.matrixWorld);
    for (const { at, what } of pointsOfLegs(mesh)) {
      points.push({ at: mesh.getVertexPosition(at, new Vec3()).applyMatrix4(toWhere), what });
    }
  });
  if (!points.length) throw new Error('no point of his legs was found to read');
  return points;
}

/** Every point of his own body's hand on `side` as it's drawn (world); none while he wears no body. */
function bodysHand(odo: Odo, side: 'L' | 'R'): HandPoint[] {
  const points: HandPoint[] = [], body = odo.worn.real?.body;
  if (!body) return points;
  // (as his bones stand now: a frame followed undrawn left them where the last one drawn had them)
  body.skeleton.update();
  odo.root.traverse((node) => {
    const mesh = node as SkinnedMesh;
    if (mesh.skeleton !== body.skeleton || !shown(mesh)) return;
    for (const { at, what } of pointsOfHands(mesh)[side].points) {
      points.push({ at: mesh.getVertexPosition(at, new Vec3()).applyMatrix4(mesh.matrixWorld), what });
    }
  });
  return points;
}

/** Every point of `hand`'s skin and nails as drawn (world), named by the hand and the bone that moves it most, each
 *  checked to be on the hand (within `SKIN_REACH` of its joint): a read can't pass by points it put elsewhere. */
function skinPoints(hand: Hand, side: string): HandPoint[] {
  const points: HandPoint[] = [];
  const joint = hand.vis.getWorldPosition(new Vec3());
  for (const mesh of [hand.skin, hand.bareSkin, hand.glove, hand.nails]) {
    if (!mesh || !shown(mesh)) continue;
    // (each bone's matrix as three's skinning makes it: where the bone is now, from where it was bound)
    const duals = mesh.skeleton.bones.map((bone, b) => {
      return dualOf(new Mat4().multiplyMatrices(bone.matrixWorld, mesh.skeleton.boneInverses[b]));
    });
    const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
    const part = mesh === hand.nails ? 'nail' : 'skin';
    for (let i = 0; i < position.count; i++) {
      let most = 0;
      for (let k = 1; k < 4; k++) if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, most)) most = k;
      const bone = mesh.skeleton.bones[skinIndex.getComponent(i, most)];
      const at = dualSkinned(mesh, duals, i);
      const what = `his ${side} hand's ${part} by ${boneName(hand, bone)}`;
      if (!(at.distanceTo(joint) < SKIN_REACH)) {
        throw new Error(`${what} read ${at.distanceTo(joint).toFixed(2)} m off his hand`);
      }
      points.push({ at, what });
    }
  }
  if (!points.length) throw new Error(`his ${side} hand has no skin shown to read`);
  return points;
}

/** Odo's hands' skin as drawn now, in the shop's frame: `hands` names which ('L', 'R' or both). */
export function handSkin(odo: Odo, hands: 'L' | 'R' | 'both' = 'both'): HandPoint[] {
  const shop = odo.root.parent!;
  shop.updateMatrixWorld(true);
  const toShop = shop.matrixWorld.clone().invert();
  const sides = (['L', 'R'] as const).filter((side) => hands === 'both' || hands === side);
  const points = sides.flatMap((side) => {
    const own = bodysHand(odo, side);
    return own.length ? own : skinPoints(odo.hands[side], side === 'L' ? 'left' : 'right');
  });
  for (const point of points) point.at.applyMatrix4(toShop);
  return points;
}

/** The deepest of `points` into a solid (`depthOf`: how deep a point of the shop's frame is in it, 0 or less outside),
 *  `where` saying more of the point. */
export function deepestOf(
  points: HandPoint[], depthOf: (at: Vec3) => number, where = (_at: Vec3) => '',
): Into {
  let deepest = intoNothing();
  for (const point of points) {
    const depth = depthOf(point.at);
    if (depth > deepest.depth) deepest = { depth, at: `${point.what}${where(point.at)}` };
  }
  return deepest;
}
