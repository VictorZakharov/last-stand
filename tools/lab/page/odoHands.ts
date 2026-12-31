// tools/lab `odo`'s read of Odo's hands as drawn: every point of a hand's skin and nails, in the shop's frame, for the
// checks of what his hands meet (his ledger, `odoLedger.ts`; the jars, the scale and the gems' bowl, `odoTouch.ts`).
// They are his own body's (entities/models/person/dressed.ts), blended as it draws them. The scholar's read of
// his book (`bookHold.ts`) reads knuckles and tips as rounds as thick as each finger: a
// round's foot stands past a bent tip's pad by up to 9 mm, and read so a hand lying on the pages read as into them.
import { Mat4, Node, SkinnedMesh, Vec3 } from './sceneApi.ts';
import type { Odo } from '../../../src/entities/models/merchant';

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

/** Every point of his own body's hand on `side` as it's drawn (world), its
 * nails with it; none while he wears no body. */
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

/** Odo's hands' skin as drawn now, in the shop's frame: `hands` names which ('L', 'R' or both). */
export function handSkin(odo: Odo, hands: 'L' | 'R' | 'both' = 'both'): HandPoint[] {
  const shop = odo.root.parent!;
  shop.updateMatrixWorld(true);
  const toShop = shop.matrixWorld.clone().invert();
  const sides = (['L', 'R'] as const).filter((side) => hands === 'both' || hands === side);
  const points = sides.flatMap((side) => {
    const own = bodysHand(odo, side);
    if (!own.length) throw new Error(`his ${side === 'L' ? 'left' : 'right'} hand has no skin shown to read`);
    return own;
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
