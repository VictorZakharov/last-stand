// An open book lying on a table or a lectern's desk, as the library lays them open (from play, Kenneth's: "update book
// models, use same as library"): its cover, and each half a block of pages from its outer edge to the spine, curving down
// into the gutter, its printed page over it edge to spine (entities/models/book.ts). Lifted out of world/houses/library.ts
// for the house of records' two lecterns to use as well; the library's own books are built here as they were.
import { Color, DoubleSide, LitMaterial, Mesh, Node, Vec3, type Texture } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { blockGeometry, bookShape, printGeometry, type BookShape } from '../entities/models/book';
import { BOOK_LEATHER, SPINE_OUT, spineShell } from './books';
import { box, pageTexture, pageVariant, showPage, type Mats } from './rooms';
import { lettered } from '../core/lettered';
import { lerp, smooth } from '../util';

/** how thick an open book's cover is (m): its pages lie on it */
export const COVER = 0.012;
/** each board's size, of how wide across the open book is laid: from the spine to its outer edge, and along the spine */
const BOARD = { across: 0.51, deep: 0.7 };

/** An open book laid in `group` alone (`openBook`, `width` across; its own cover's material), opened as book `n` of
 *  size `size` and colour `colour` (as wide across as twice its depth, as deep as it's tall, its pages the very
 *  book's): from its nodes, so the page sets it up from a room built in a worker (#1506). A hinged one's size is its
 *  halves' (`openScale`): given to the whole, a half swung over was sheared by it; and it's the shut book's own size, its
 *  boards and its spine, which is painted as `spine` (the shut book's map): plain and a centimetre bigger, it changed as
 *  it was opened. */
export function openAsOf(group: Node, width: number): (size: Vec3, colour: Color, n: number, spine?: Texture | null) => void {
  const book = group.children[0] as Node;
  const cover = book.getObjectByName('open book cover') as Mesh;
  const prints: Mesh[] = [], leather = new Color(BOOK_LEATHER);
  group.traverse((part) => { if ((part as Mesh).isMesh && part.userData.initial !== undefined) prints.push(part as Mesh); });
  const depth = book.userData.depth as number, hinge = hingeOf(group);
  return (size, colour, n, spine) => {
    if (hinge) {
      const across = (size.z * (1 - SPINE_OUT)) / (width * BOARD.across), deep = size.y / (width * BOARD.deep);
      for (const half of [hinge.left, hinge.right]) half.scale.set(across, half.scale.y, deep);
      hinge.spine.scale.z = size.y;
      hinge.spine.userData.out = size.z * SPINE_OUT;
      const painted = hinge.spine.material as LitMaterial;
      painted.color.copy(colour);
      if (spine) painted.map = spine;
    } else group.scale.set((size.z * 2) / width, 1, size.y / depth);
    // (on the shelf's book's own leather: its colour alone, the book turned a third brighter in the frame it opened)
    (cover.material as LitMaterial).color.copy(colour).multiply(leather);
    for (const print of prints) showPage((print.material as LitMaterial).map!, print.userData.initial, pageVariant(n));
  };
}

/** A hinged book's two halves, each its board and its pages (`right` the one that swings), its spine between them, and how
 *  far over its cover's underside they turn (m: where the two halves' pages meet at their outer edges). */
interface Hinge { left: Node; right: Node; spine: Mesh; ribbon: Node | undefined; high: number; depth: number }
const HALVES = { left: 'open book left', right: 'open book right', spine: 'open book spine' };
const hinges = new WeakMap<Node, Hinge | null>();

/** a hinged book's ribbon in its gutter, built from its foot up and `RIBBON.past` m out over its head (`leftHalf`) */
export const RIBBON = { name: 'library open held book ribbon', past: 0.05 };

/** The hinge of the open book laid alone in `group`, null where it's built in one piece. */
function hingeOf(group: Node): Hinge | null {
  let hinge = hinges.get(group);
  if (hinge !== undefined) return hinge;
  const [left, right, spine] = [HALVES.left, HALVES.right, HALVES.spine].map((name) => group.getObjectByName(name));
  const { hinge: high, depth } = (group.children[0] as Node).userData as { hinge: number; depth: number };
  hinge = left && right && spine ? { left, right, spine: spine as Mesh, ribbon: undefined, high, depth } : null;
  hinges.set(group, hinge);
  return hinge;
}

/** How a book laid alone in `group` is sized off its build (across, its height, down its pages). */
export function openScale(group: Node): Vec3 {
  const hinge = hingeOf(group);
  return hinge ? new Vec3(hinge.left.scale.x, 1, hinge.left.scale.z) : group.scale.clone();
}

/** A ribbon laid in the gutter of the hinged book in `group`, on the half that stays as it shuts. */
export function layRibbon(group: Node, material: LitMaterial, gutter: number): void {
  const { left, depth } = hingeOf(group)!, long = depth + RIBBON.past;
  const ribbon = new Mesh(shapes.box(0.007, 0.0012, long).translate(0, 0, -long / 2), material);
  ribbon.position.set(-0.006, COVER + gutter + 0.002, depth / 2);
  ribbon.name = RIBBON.name;
  left.add(ribbon);
}

/** how far over its cover's underside `group`'s hinge is, `shut` of the way (0 open), `thick` once shut (m) */
export function hingeHigh(group: Node, shut: number, thick: number): number {
  const { high } = hingeOf(group)!;
  return high * lerp(1, thick / (2 * high), shut);
}

/** The hinged book in `group` `shut` of the way (0 lying open, 1 shut, `thick` through): its right half swung about its
 *  spine over onto its left, its boards' backs joined by its spine as it goes. How far over its cover's underside it
 *  turns (m), for a hand that goes with it. */
export function foldBook(group: Node, shut: number, thick: number): number {
  const hinged = hingeOf(group)!, { left, right, spine, high, depth } = hinged;
  const hinge = hingeHigh(group, shut, thick), flat = hinge / high, turn = Math.PI * shut;
  left.scale.y = right.scale.y = flat;
  right.rotation.z = turn;
  right.position.set(hinge * Math.sin(turn), hinge * (1 - Math.cos(turn)), 0);
  // (its ribbon drawn in between its pages as it shuts: past its head in one frame and gone the next, it blinked)
  const ribbon = (hinged.ribbon ??= left.getObjectByName(RIBBON.name) ?? undefined);
  if (ribbon) ribbon.scale.z = lerp(1, (depth * 0.95) / (depth + RIBBON.past), smooth(shut));
  // (its spine, from the left board's back to the right one's, rounding out as it shuts. A plate in the plane of its
  // pages' ends, and hidden while it lay open, those showed as two bright lines in the one frame it was wholly shut: the
  // engine shows a hidden thing a frame late, so it's a sliver under the boards then)
  const wide = 2 * hinge * Math.sin(turn / 2);
  spine.scale.x = Math.max(wide, 0.002);
  spine.scale.y = Math.max((spine.userData.out as number) * Math.sin(turn / 2), 0.0005);
  spine.rotation.z = turn / 2;
  spine.position.set((Math.cos(turn / 2) * wide) / 2, (Math.sin(turn / 2) * wide) / 2, 0);
  return hinge;
}

/** An open book as built: its two halves' blocks of pages (each in its own frame, x from the spine to its outer edge:
 *  models/book.ts), their printed pages, and its shape. */
export interface OpenBook { blocks: Mesh[]; prints: Mesh[]; shape: BookShape }

/** What a lectern's book is drawn with in place of the library's page atlas: the texture of each half's page (a canvas
 *  of 3 by 4 laid as the page reads, its top at the book's far end), the cover's colour, and a ribbon in the gutter. */
export interface OpenBookLook {
  pages?: [Page, Page];
  cover?: number;
  ribbon?: boolean;
  /** in two halves hinged at its spine, to swing open and shut in a reader's hands (`foldBook`), its spine this material
   *  (its own: a shelf's book's, a map on it) */
  hinged?: LitMaterial;
}
type Page = ReturnType<typeof pageTexture>;

/** A book lying open at (x, y, z) turned `turn`, `size` across: its cover, and each half a block of pages from its outer
 *  edge to the spine, curving down into the gutter, its printed page over it edge to spine (models/book.ts). (Two
 *  boxes with a print laid on each left a plain strip and a dark gap at the spine, from play.) `look` draws it with
 *  pages of a canvas of the caller's, left then right, as the lecterns' are written. */
export function openBook(
  g: Node, M: Mats, x: number, y: number, z: number, turn: number, size: number, seed: number, look: OpenBookLook = {},
): OpenBook {
  const b = new Node();
  b.position.set(x, y, z);
  b.rotation.y = turn;
  g.add(b);
  const cover = new LitMaterial({ color: look.cover ?? [0x5a1814, 0x1e3a24, 0x23304e][seed % 3], roughness: look.hinged ? 0.8 : 0.6 });
  // (its parts named: a harness reads his fingers against them)
  const halves = [1, -1].map((sx) => {
    if (!look.hinged) return b;
    const half = new Node();
    half.name = sx > 0 ? HALVES.right : HALVES.left;
    b.add(half);
    box(half, size * BOARD.across, COVER, size * BOARD.deep, sx * size * BOARD.across / 2, 0, 0, cover).name = 'open book cover';
    return half;
  });
  if (look.hinged) {
    const spine = new Mesh(spineShell(), look.hinged);
    spine.name = HALVES.spine;
    spine.castShadow = spine.receiveShadow = true;
    spine.scale.z = size * BOARD.deep;
    spine.userData.out = size * BOARD.across * SPINE_OUT;
    b.add(spine);
  } else box(b, size * BOARD.across * 2, COVER, size * BOARD.deep, 0, 0, 0, cover).name = 'open book cover';
  const shape = bookShape(size), block = blockGeometry(shape), print = printGeometry(shape);
  const blocks: Mesh[] = [], prints: Mesh[] = [];
  for (const sx of [1, -1]) {
    // (the -x half is the +x half turned round the spine: its print's uv turned round with it, so it reads the same way)
    const half = new Mesh(block, M.paper);
    half.name = 'open book half';
    half.position.y = COVER;
    half.rotation.y = sx > 0 ? 0 : Math.PI;
    half.castShadow = half.receiveShadow = true;
    halves[sx > 0 ? 0 : 1].add(half);
    // (its page one of the page atlas's, by the book's seed: each book its own chapter mark and lines, one image for
    // them all, `pageTexture`; or the caller's own canvas)
    const geo = sx > 0 ? print : print.clone();
    if (sx < 0) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 1 - uv.getX(i), 1 - uv.getY(i)); }
    const paper = lettered(M.paper.clone());
    paper.map = look.pages ? look.pages[sx < 0 ? 0 : 1] : pageTexture(sx < 0, seed);
    const page = new Mesh(geo, paper);
    page.receiveShadow = true;
    page.userData.initial = sx < 0;
    half.add(page);
    blocks.push(half);
    prints.push(page);
  }
  if (look.ribbon) {
    // (a red ribbon laid down the gutter and out over the book's foot, a finger's width past it)
    const ribbon = new LitMaterial({ color: 0x9a1a1a, roughness: 0.7, side: DoubleSide });
    const length = shape.depth / 2 + 0.03;
    const tail = new Mesh(shapes.plane(0.014, length), ribbon);
    tail.rotation.x = -Math.PI / 2;
    tail.position.set(0, COVER + shape.gutter + 0.0015, length / 2 - 0.02);
    b.add(tail);
  }
  b.userData.depth = shape.depth;
  b.userData.hinge = COVER + shape.edge;
  if (look.hinged) foldBook(g, 0, 0);
  return { blocks, prints, shape };
}
