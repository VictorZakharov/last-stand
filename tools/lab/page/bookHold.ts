// tools/lab `scholar`'s read of Brother Hollis's hands against the open book he reads (standing, the open book in his
// hands; sat, the one on his table): every knuckle and fingertip of both hands, each a round as thick as its finger,
// against the book's solids, its cover and each half's block of pages (models/book.ts: in a half's frame, from the
// spine out along x, from the cover up to the page's top, across its depth). From play: "fingers go through the book"
// (his fingertips up through the pages by the gutter, and his forearm's linen lying along the gutter: his palms were
// aimed inside the cover); the round 2 check read one point a hand, a fixed way down it, which missed it.
import { Maths, Mesh, Node, Quat, Vec3, type Mat4 } from './sceneApi.ts';
import type { Scholar } from '../../../src/entities/models/scholar';
import { bookShape, pageHeight } from '../../../src/entities/models/book';
import { G } from '../../../src/state';
import { bookSolids } from '../../../src/world/books';

/** how far into the open book a finger may go (m) */
export const INTO_BOOK_MOST = 0.002;

/** The open book's solids: each a mesh and how deep a point is in it (m; less than 0 outside it). */
interface Solid { mesh: Mesh; depth(local: Vec3, scale: Vec3): number }

/** `book`'s cover and halves as solids. */
function solidsOf(book: Node): Solid[] {
  const solids: Solid[] = [];
  book.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    const box = m.geometry.boundingBox!;
    if (m.name === 'open book cover') {
      solids.push({ mesh: m, depth: (p, s) => boxDepth(p, box.min, box.max, s) });
    } else if (m.name === 'open book half') {
      const shape = bookShape(box.max.x / 0.49), half = box.max.x;
      solids.push({ mesh: m, depth: (p, s) => {
        const top = pageHeight(shape, Maths.clamp(p.x / half, 0, 1));
        return boxDepth(p, new Vec3(0, 0, -shape.depth / 2), new Vec3(half, top, shape.depth / 2), s);
      } });
    }
  });
  return solids;
}

/** How deep `p` is in the box `min`..`max` (its frame, scaled by `s` into the world's metres): its least way out
 *  inside it, less than 0 by its furthest way off outside. */
export function boxDepth(p: Vec3, min: Vec3, max: Vec3, s: Vec3): number {
  const ins = [(p.x - min.x) * s.x, (max.x - p.x) * s.x, (p.y - min.y) * s.y, (max.y - p.y) * s.y, (p.z - min.z)
    * s.z, (max.z - p.z) * s.z];
  const least = Math.min(...ins);
  return least >= 0 ? least : -Math.max(...ins.map((d) => -d));
}

/** His knuckles and fingertips (world), each with its finger's thickness. */
export function fingerPoints(s: Scholar): { at: Vec3; r: number; what: string }[] {
  const points: { at: Vec3; r: number; what: string }[] = [];
  s.hands.forEach((hand, h) => {
    for (const [k, digit] of [...hand.f, hand.thumb].entries()) {
      const at = digit.j.map((j) => j.getWorldPosition(new Vec3()));
      // (its tip: its last bone's length on from its last knuckle, the way that knuckle turns it, as each bone runs
      // down its joint's -y. Taken the way the bone before points, a thumb bent at its last joint to lie along a book's
      // board read 25 mm off it)
      at.push(digit.j[digit.j.length - 1].localToWorld(new Vec3(0, -digit.len[digit.len.length - 1], 0)));
      const what = `${h ? 'right' : 'left'} ${k === hand.f.length ? 'thumb' : `finger ${k + 1}`}`;
      at.forEach((p, i) => points.push({ at: p, r: digit.r, what: i === at.length - 1 ? `${what}'s tip`
        : `${what}'s knuckle ${i + 1}` }));
    }
  });
  return points;
}

/** an open half's cover, under its pages (m) */
const BOARD = 0.005;
/** past this share of the way to a book's middle from either of its faces, a thing is through it */
const THROUGH = 0.7;

/** How deep a point (the world's) is in `book` as it stands now, shut or open (m): from the face it's nearest, or,
 *  past its middle, from the nearest of its edges, as what goes right through an open half 17 mm thick is never more
 *  than 8 from a face. */
export function insideOf(book: Node): (at: Vec3) => number {
  book.updateMatrixWorld(true);
  const placed: { inverse: Mat4; depth: (p: Vec3) => number }[] = [];
  const place = (mesh: Mesh, depth: (p: Vec3, scale: Vec3) => number): void => {
    const scale = new Vec3();
    mesh.matrixWorld.decompose(new Vec3(), new Quat(), scale);
    placed.push({ inverse: mesh.matrixWorld.clone().invert(), depth: (p) => depth(p, scale) });
  };
  book.traverse((node) => {
    const mesh = node as Mesh;
    if (mesh.isMesh && mesh.name === 'open book half') place(mesh, inHalf(mesh));
  });
  const shut = book as Mesh;
  if (!placed.length && shut.isMesh) {
    const half = boxOf(shut).max;
    // (thick x, tall y, deep z: a unit box at its size)
    place(shut, (p, s) => throughOr(
      Math.min(half.x - p.x, p.x + half.x) * s.x, 2 * half.x * s.x,
      Math.min((half.y - Math.abs(p.y)) * s.y, (half.z - Math.abs(p.z)) * s.z),
    ));
  }
  const local = new Vec3();
  return (at) => placed.reduce((deepest, { inverse, depth }) => (
    Math.max(deepest, depth(local.copy(at).applyMatrix4(inverse)))), -Infinity);
}

/** How deep a point (its own) is in an open book's half with its cover: from its spine out along x, up to its page. */
function inHalf(mesh: Mesh): (p: Vec3, scale: Vec3) => number {
  const wide = boxOf(mesh).max.x, shape = bookShape(wide / 0.49);
  return (p, s) => {
    const top = pageHeight(shape, Maths.clamp(p.x / wide, 0, 1)), under = -BOARD / s.y;
    return throughOr(
      Math.min(top - p.y, p.y - under) * s.y, (top - under) * s.y,
      Math.min(p.x * s.x, (wide - p.x) * s.x, (shape.depth / 2 - Math.abs(p.z)) * s.z),
    );
  };
}

const boxOf = (mesh: Mesh) => {
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  return mesh.geometry.boundingBox!;
};

/** How deep a thing is, `fromFace` from the nearest face of a book `thick` and `fromEdge` from its nearest edge. */
function throughOr(fromFace: number, thick: number, fromEdge: number): number {
  if (fromFace < 0 || fromEdge < 0) return Math.min(fromFace, fromEdge);
  return fromFace > (THROUGH * thick) / 2 ? fromEdge : Math.min(fromFace, fromEdge);
}

/** How far his fingers go into `book`'s solids now (m), and what of each went deepest. */
export function intoBook(s: Scholar, book: Node): { fingers: number; fat: string } {
  s.root.updateMatrixWorld(true);
  book.updateMatrixWorld(true);
  const solids = solidsOf(book).map((solid) => {
    const scale = new Vec3();
    solid.mesh.matrixWorld.decompose(new Vec3(), new Quat(), scale);
    return { ...solid, inverse: solid.mesh.matrixWorld.clone().invert(), scale };
  });
  const local = new Vec3();
  let fingers = 0, fat = '';
  for (const { at, r, what } of fingerPoints(s)) {
    for (const { mesh, inverse, scale, depth } of solids) {
      const into = depth(local.copy(at).applyMatrix4(inverse), scale) + r;
      if (into <= fingers) continue;
      fingers = into;
      fat = `${what} in the ${mesh.name.replace('open book ', '')}`;
    }
  }
  return { fingers, fat };
}

/** The book he reads now: the open one in his hands while it's shown, else the one on his table. */
export function bookRead(s: Scholar, standing: boolean): Node | null {
  if (!standing) return s.book.blocks[0]?.parent ?? null;
  const open = G.scene.getObjectByName('library open held book');
  return open?.visible ? open : null;
}

/** how far toward the spine his right palm must be as he grips a shut book (a share of its depth from its middle: 1 at
 *  its spine, -1 at its fore-edge), and how far a finger may go into it (m). From play: "have him grab from other
  * side of
 *  book": his hand round its fore-edge's bottom corner, its pages to him */
export const GRAB = { spine: 0.4, into: 0.003 };

/** His right hand on the shut book `held` (a unit box scaled to its size: thick x, tall y, deep
 *  z, its spine +z): how near its spine his palm is (`GRAB.spine`'s share), and how far his fingers go into it (m) and
 *  which. */
export function grabRead(s: Scholar, held: Node): { side: number; into: number; at: string } {
  s.root.updateMatrixWorld(true);
  held.updateMatrixWorld(true);
  const inverse = held.matrixWorld.clone().invert(), scale = new Vec3();
  held.matrixWorld.decompose(new Vec3(), new Quat(), scale);
  const hand = s.hands[1];
  // (his palm: a little down from his wrist, among his fingers' first knuckles)
  const palm = hand.f.reduce((sum, d) => sum.add(d.j[0].getWorldPosition(new Vec3())),
    new Vec3()).divideScalar(hand.f.length);
  const side = palm.clone().applyMatrix4(inverse).z / 0.5;
  let into = 0, at = '';
  const min = new Vec3(-0.5, -0.5, -0.5), max = new Vec3(0.5, 0.5, 0.5);
  for (const p of fingerPoints(s)) {
    if (!p.what.startsWith('right')) continue;
    const d = boxDepth(p.at.clone().applyMatrix4(inverse), min, max, scale) + p.r;
    if (d > into) { into = d;
      at = p.what; }
  }
  return { side, into, at };
}

/** How deep a hand is in a book (m; less than 0: how far its nearest finger is off it), which of its fingers, and where
 *  in the book (shares of its size from its middle). */
export interface FingersIn {
  into: number;
  at: string;
  where: Vec3;
}

/** How deep the hand on his `side` is in the shut book `held` (one standing by its own axes, or one of his table's,
 *  built lying: its thickness its y), by its boards, its spine and its pages, which are set in from them at its foot
 *  (against its whole box, a fingertip in that hollow read 8 mm deep in it). */
export function fingersInBook(s: Scholar, held: Node, side: 'left' | 'right'): FingersIn {
  s.root.updateMatrixWorld(true);
  held.updateMatrixWorld(true);
  const inverse = held.matrixWorld.clone().invert(), scale = new Vec3();
  held.matrixWorld.decompose(new Vec3(), new Quat(), scale);
  const lies = scale.y < scale.x;
  const solids = lies ? bookSolids().map(layDown) : bookSolids();
  const worst = { into: -Infinity, at: '', where: new Vec3() };
  for (const p of fingerPoints(s)) {
    if (!p.what.startsWith(side)) continue;
    const inBook = p.at.clone().applyMatrix4(inverse);
    // (within the whole book by its deepest part, and never deeper than it is under the book's own faces)
    const whole = boxDepth(inBook, new Vec3(-0.5, -0.5, -0.5), new Vec3(0.5, 0.5, 0.5), scale);
    const part = Math.max(...solids.map(([min, max]) => distanceInto(inBook, min, max, scale)));
    const into = (part > 0 ? whole : part) + p.r;
    if (into <= worst.into) continue;
    worst.into = into;
    worst.at = p.what;
    worst.where.copy(inBook);
  }
  return worst;
}

/** A box of a standing book's as it is in one built lying: its height along x, its thickness up. */
function layDown([min, max]: [Vec3, Vec3]): [Vec3, Vec3] {
  return [new Vec3(min.y, min.x, min.z), new Vec3(max.y, max.x, max.z)];
}

/** How deep `p` is in the box `min`..`max` (its frame, scaled by `s` into the world's metres), or less than 0 by its
 *  whole way to it outside (`boxDepth` gives its furthest off along one axis, short of that past a corner). */
function distanceInto(p: Vec3, min: Vec3, max: Vec3, s: Vec3): number {
  const inside = boxDepth(p, min, max, s);
  if (inside >= 0) return inside;
  return -p.clone().clamp(min, max).sub(p).multiply(s).length();
}

/** how far each pad of the hand holding a shut book may be off its surface or into it (m): his thumb's and his
 *  fingers' tips on its boards, from the moment his pinch closes to his letting go */
export const PADS_MOST = 0.002;

/** His right hand's pads on the shut book `held` (a unit box scaled to its size): the furthest of his fingertips
 * and his
 *  thumb's tip off its surface or into it (m, its pad's round taken off), and which. `goesRound`: his thumb on its way
 *  from under a book to its spine or back, and left out. */
export function padsRead(s: Scholar, held: Node, goesRound: boolean): { off: number; at: string } {
  s.root.updateMatrixWorld(true);
  held.updateMatrixWorld(true);
  const inverse = held.matrixWorld.clone().invert(), scale = new Vec3();
  held.matrixWorld.decompose(new Vec3(), new Quat(), scale);
  const min = new Vec3(-0.5, -0.5, -0.5), max = new Vec3(0.5, 0.5, 0.5);
  let off = 0, at = '';
  for (const p of fingerPoints(s)) {
    if (!p.what.startsWith('right') || !p.what.endsWith("'s tip")) continue;
    if (goesRound && p.what === "right thumb's tip") continue;
    // (its pad off the surface: out of the book its distance to it, in it its depth, less its round)
    const gap = Math.abs(-boxDepth(p.at.clone().applyMatrix4(inverse), min, max, scale) - p.r);
    if (gap > off) { off = gap;
      at = p.what.replace("'s tip", "'s pad"); }
  }
  return { off, at };
}

/** how far off a book's board a thumb's pad may be and bear it yet (m) */
const THUMB_BEARS = 0.005;
/** Whether his right thumb is on a board of the shut book `held` (its thickness its x), his fingers on the other:
 * on its
 *  face, not beside its spine or past an end of it. */
export function thumbOnBoard(s: Scholar, held: Node): boolean {
  s.root.updateMatrixWorld(true);
  held.updateMatrixWorld(true);
  const scale = new Vec3();
  held.matrixWorld.decompose(new Vec3(), new Quat(), scale);
  const thumb = fingerPoints(s).find(({ what }) => what === "right thumb's tip")!;
  const at = thumb.at.clone().applyMatrix4(held.matrixWorld.clone().invert());
  const off = (Math.abs(at.x) - 0.5) * scale.x - thumb.r;
  return Math.abs(off) < THUMB_BEARS && Math.abs(at.y) < 0.5 && Math.abs(at.z) < 0.5;
}

/** how squarely an open book's pages read to him (cosines, at least): each page's top away from his chest (along his
 *  forward: a page held up before him tilts its top up and away, one on his table lies with it away) and its lines
 *  running left to right to his eyes (along his right). From play: "Fix upside down book": he read it upside down. */
export const PAGE_FACING = { away: 0.2, right: 0.5 };

/** how far a half of an open book may be swung about its spine and its page still be there to read (rad) */
const READS_TILL = 0.5;
/** An open book's printed pages (the meshes laid on its halves' tops), but for one swung over as he opens or shuts
 * it. */
export function printsOf(book: Node): Mesh[] {
  const prints: Mesh[] = [];
  book.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh || m.parent?.name !== 'open book half' || m.name === 'open book half') return;
    const swung = m.parent.parent!.name === 'open book right' ? m.parent.parent!.rotation.z : 0;
    if (swung < READS_TILL) prints.push(m);
  });
  return prints;
}

/** How each printed page reads to him: the least, over `prints`, of its top's way (its texture's top, as the page is
 *  printed: v up) along his forward and its lines' way (u) along his right. */
export function pageFacing(s: Scholar, prints: Mesh[]): { away: number; right: number } {
  s.root.updateMatrixWorld(true);
  const turn = s.root.getWorldQuaternion(new Quat());
  const forward = new Vec3(0, 0, 1).applyQuaternion(turn), right = new Vec3(-1, 0, 0).applyQuaternion(turn);
  let away = Infinity, rightward = Infinity;
  for (const print of prints) {
    print.updateMatrixWorld(true);
    const pos = print.geometry.attributes.position, uv = print.geometry.attributes.uv;
    // (the middle of its points at each end of its texture, each way: its top less its foot, its lines' ends less
    // their starts)
    const ends = [new Vec3(), new Vec3(), new Vec3(), new Vec3()], counts = [0, 0, 0, 0];
    const at = new Vec3();
    for (let i = 0; i < pos.count; i++) {
      at.fromBufferAttribute(pos, i).applyMatrix4(print.matrixWorld);
      const u = uv.getX(i), v = uv.getY(i);
      if (v > 0.75) { ends[0].add(at);
        counts[0]++; } else if (v < 0.25) { ends[1].add(at);
        counts[1]++; }
      if (u > 0.75) { ends[2].add(at);
        counts[2]++; } else if (u < 0.25) { ends[3].add(at);
        counts[3]++; }
    }
    if (counts.some((c) => !c)) continue;
    ends.forEach((e, i) => e.divideScalar(counts[i]));
    away = Math.min(away, ends[0].sub(ends[1]).normalize().dot(forward));
    rightward = Math.min(rightward, ends[2].sub(ends[3]).normalize().dot(right));
  }
  return { away, right: rightward };
}

/** `book` turned half round about its pages' facing for a moment, as `read` reads it (a canary: read upside down). */
export function turnedRound<T>(book: Node, read: () => T): T {
  const was = book.quaternion.clone();
  book.quaternion.multiply(new Quat().setFromAxisAngle(new Vec3(0, 1, 0), Math.PI));
  book.updateMatrixWorld(true);
  try { return read(); } finally { book.quaternion.copy(was);
    book.updateMatrixWorld(true); }
}
