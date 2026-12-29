// The books on a room's shelves (the library's, world/houses/library.ts, the living room's, world/homeFurniture.ts, and
// the rooms' kit's bookcases and the house of records' ledgers, world/rooms.ts and world/houses/records.ts):
// one book's model (boards round a block of pages, a rounded spine the whole height), its spines painted on a few
// canvases and each book's colour its own, put on a wall's shelving and drawn as an instanced mesh of covers for each
// spine and one of pages; a shelf of them standing, some leaning on the last, a stack laid flat, a jar.
import {
  Attribute, Color, Euler, Geometry, InstancedMesh, LitMaterial, Mat3, Mat4, Material, mergeGeometries, Mesh, Node, Quat, Vec2,
  Vec3,
} from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { keptPicture } from '../core/keptPictures';
import { mulberry } from '../util';
import type { Mats } from './rooms';

/** how many spine designs the books share, and each one's canvas (px) */
export const SPINES = 5;
const SPINE_PX = { w: 64, h: 256 };
/** the books' colours: leathers and cloths, deep and warm (each a spine's paint is multiplied by) */
export const BOOK_COLOURS = [0x7a1e16, 0x2a4a2a, 0x24304e, 0x6a4418, 0x4a1c3a, 0x8a6a2a, 0x3a3030, 0x5a2a10, 0x2a4a4a, 0x8a3a1a];

/** Every book of the room: a matrix and a colour for each of the spine designs (one instanced mesh each). */
export type Shelving = { matrices: Mat4[]; colours: Color[] }[];

/** the pale leather each book's colour is laid on: its boards' and its spine's ground, and an open one's cover
 *  (`openAsOf`) */
export const BOOK_LEATHER = '#d8d0c4';

/** A spine's canvas: a pale leather the book's colour tints, its bands, ribs, label and title, by its design. */
function spineCanvas(design: number, seed: number): HTMLCanvasElement {
  const { w, h } = SPINE_PX;
  const c = canvasOf(w, h), cx = ctx2d(c), rng = mulberry(seed);
  cx.fillStyle = BOOK_LEATHER;
  cx.fillRect(0, 0, w, h);
  // (leather's grain, and its spine rounded: darker to its edges; the strip at u 0 left plain for the other faces)
  for (let k = 0; k < 500; k++) {
    cx.fillStyle = `rgba(60,40,30,${0.04 + rng() * 0.08})`;
    cx.fillRect(4 + rng() * (w - 4), rng() * h, 1 + rng() * 2, 1 + rng() * 2);
  }
  const shade = cx.createLinearGradient(4, 0, w, 0);
  shade.addColorStop(0, 'rgba(0,0,0,0.35)'); shade.addColorStop(0.5, 'rgba(255,255,255,0.08)'); shade.addColorStop(1, 'rgba(0,0,0,0.35)');
  cx.fillStyle = shade;
  cx.fillRect(4, 0, w - 4, h);
  const gold = '#f4e4b0', dark = 'rgba(30,20,10,0.6)';
  const band = (y: number, t: number) => { cx.fillStyle = gold; cx.fillRect(4, y, w - 4, t); };
  const rib = (y: number) => { cx.fillStyle = dark; cx.fillRect(4, y, w - 4, 3); cx.fillStyle = 'rgba(255,255,255,0.25)'; cx.fillRect(4, y + 3, w - 4, 2); };
  const title = (y: number, rows: number) => {
    cx.fillStyle = gold;
    for (let r = 0; r < rows; r++) cx.fillRect(14 + rng() * 6, y + r * 9, w - 32 - rng() * 10, 3);
  };
  if (design === 0) { band(14, 5); band(24, 2); band(h - 30, 2); band(h - 22, 5); title(60, 3); }
  if (design === 1) { for (const y of [30, 80, 130, 180, 226]) rib(y); title(96, 2); }
  if (design === 2) {
    cx.fillStyle = '#efe4c8'; cx.fillRect(12, 50, w - 20, 60);
    cx.strokeStyle = '#3a2a1a'; cx.lineWidth = 2; cx.strokeRect(14, 52, w - 24, 56);
    cx.fillStyle = '#3a2a1a'; for (let r = 0; r < 3; r++) cx.fillRect(18, 64 + r * 12, w - 34, 3);
    band(h - 18, 4);
  }
  if (design === 3) { band(8, 3); band(h - 12, 3); cx.fillStyle = gold; cx.beginPath(); cx.arc(w / 2 + 2, h / 2, 9, 0, Math.PI * 2); cx.fill(); title(40, 2); }
  if (design === 4) { for (let y = 20; y < h - 10; y += 46) { band(y, 2); band(y + 6, 2); } }
  return c;
}

/** One book's model, for the shelves, his hands and his table alike (from play: "use the same book model as on the
 *  shelves. When he grabs a book, he grabs a different model"): a unit box (its thickness x, its height y, its depth z,
 *  its spine +z), two boards round a block of pages set in from them at the head, the foot and the fore-edge, and a
 *  rounded spine the whole height of the book joining the boards, capped at both ends, so from its spine's side only
 *  the cover shows (a spine half its height, the pages bare under it, from play: "the spine should fully enclose all
 *  pages"). The cover (the spine's canvas across the spine, its plain strip on the boards and caps) and the pages are
 *  apart for the shelves (each book's colour is its cover's alone: one instanced colour tinted the pages too), merged
 *  as two groups for a book of its own; `lying` that one laid flat (its height x, its thickness y). Only the faces that
 *  can show are kept: 42 triangles a book, where a box was 12. */
const BOOK = { board: 0.12, spine: 0.07, inset: 0.03, round: 4 };
interface BookParts { cover: Geometry; pages: Geometry; whole: Geometry; lying: Geometry }
/** how much of a book's depth its spine rounds out before its boards (a share) */
export const SPINE_OUT = BOOK.spine;
/** `bookModel`'s solids, each a box's two far corners in its unit box: its boards, its spine, and its pages, set in
 *  from them (what a hand is held to, a harness's) */
export function bookSolids(): [Vec3, Vec3][] {
  const { board: B, spine: S, inset: IN } = BOOK;
  return [
    [new Vec3(-0.5, -0.5, -0.5), new Vec3(-0.5 + B, 0.5, 0.5 - S)],
    [new Vec3(0.5 - B, -0.5, -0.5), new Vec3(0.5, 0.5, 0.5 - S)],
    [new Vec3(-0.5, -0.5, 0.5 - S), new Vec3(0.5, 0.5, 0.5)],
    [new Vec3(B - 0.5, IN - 0.5, IN - 0.5), new Vec3(0.5 - B, 0.5 - IN, 0.5 - S)],
  ];
}
/** `g`'s faces (its groups by index) alone, unindexed, `plain` in the canvas's plain strip */
function faces(g: Geometry, keep: number[], plain = false): Geometry {
  const flat = g.toNonIndexed(), out: Geometry[] = [];
  for (const k of keep) {
    const { start, count } = g.groups[k];
    const part = new Geometry();
    for (const name of ['position', 'normal', 'uv'] as const) {
      const a = flat.attributes[name] as Attribute;
      part.setAttribute(name, new Attribute((a.array as Float32Array).slice(start * a.itemSize, (start + count) * a.itemSize), a.itemSize));
    }
    if (plain) { const uv = part.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.03, 0.5); }
    out.push(part);
  }
  return mergeGeometries(out)!;
}
/** The rounded spine of `bookModel` by itself, for a book that opens about it (`openBook.ts`): 1 across (x), 1 long (z, its
 *  head at -z), rounding out by 1 under itself (-y), closed on its inner side. */
let shell: Geometry | null = null;
export function spineShell(): Geometry {
  if (shell) return shell;
  const round = shapes.cylinder(0.5, 0.5, 1, BOOK.round, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, 2);
  const inner = shapes.box(1, 1, 0.001).translate(0, 0, 0.0005);
  shell = mergeGeometries([faces(round, [0]), faces(round, [1, 2], true), faces(inner, [5], true)])!;
  return shell.applyMatrix4(new Mat4().makeBasis(new Vec3(-1, 0, 0), new Vec3(0, 0, -1), new Vec3(0, -1, 0)));
}
let bookParts: BookParts | null = null;
export function bookModel(): BookParts {
  if (bookParts) return bookParts;
  const { board: B, spine: S, inset: IN, round: R } = BOOK;
  // (the boards: both faces, the head, the foot and the fore-edge; the side by the spine is inside it)
  const boards = [-1, 1].map((sd) => faces(shapes.box(B, 1, 1 - S).translate(sd * (0.5 - B / 2), 0, -S / 2), [0, 1, 2, 3, 5], true));
  // (the spine: half round, the whole height, its two ends capped)
  const round = shapes.cylinder(0.5, 0.5, 1, R, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, S * 2).translate(0, 0, 0.5 - S);
  const cover = mergeGeometries([faces(round, [0]), faces(round, [1, 2], true), ...boards])!;
  // (the pages: their head, foot and fore-edge, set in from the boards' edges)
  const pages = faces(shapes.box(1 - B * 2, 1 - IN * 2, 1 - S - IN).translate(0, 0, (IN - S) / 2), [2, 3, 5]);
  const whole = mergeGeometries([cover, pages], true)!;
  bookParts = { cover, pages, whole, lying: whole.clone().rotateZ(Math.PI / 2) };
  return bookParts;
}

/** each spine design's material, made once: the shelves', his table's books' and the book in his hands' */
const spineMaterials: LitMaterial[] = [];
export const spineMaterial = (design: number) => (spineMaterials[design] ??= new LitMaterial({ map: textureFromCanvas(keptPicture(`book spine ${design}`, () => spineCanvas(design, 300 + design))), roughness: 0.75 }));

/** a wall's shelving with no books on it yet: a list of them for each spine */
export const shelvingOf = (): Shelving => Array.from({ length: SPINES }, () => ({ matrices: [], colours: [] }));

/** A wall's books drawn (`bookModel`), into `g`: an instanced mesh of covers for each spine, every book its own matrix
 *  and colour, and one of the wall's every book's pages, uncoloured, each spine's books from its `offset` on. Returns
 *  each spine's covers with their books (none for a spine no book of the wall's has), and the `rows` they stand in. */
export function shelve(g: Node, shelving: Shelving, paper: Material, rows: readonly ShelfRow[] = []): ShelfMesh[] {
  const { cover, pages: leaves } = bookModel();
  const meshes: ShelfMesh[] = [];
  const pages = new InstancedMesh(leaves, paper, shelving.reduce((n, s) => n + s.matrices.length, 0));
  let at = 0;
  shelving.forEach(({ matrices, colours }, design) => {
    if (!matrices.length) return;
    const mesh = new InstancedMesh(cover, spineMaterial(design), matrices.length);
    matrices.forEach((m, i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, colours[i]); pages.setMatrixAt(at + i, m); });
    meshes.push({ mesh, pages, offset: at, matrices, colours, rows });
    at += matrices.length;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = `library books ${design}`;
    g.add(mesh);
  });
  pages.castShadow = pages.receiveShadow = true;
  pages.name = 'library book pages';
  g.add(pages);
  return meshes;
}

/** a spine's books on a wall's shelves: their covers' instanced mesh, the wall's pages' and where theirs begin in it,
 *  and each one's matrix (the room's) and colour; and the wall's rows of books */
export interface ShelfMesh {
  mesh: InstancedMesh; pages: InstancedMesh; offset: number; matrices: Mat4[]; colours: Color[]; rows: readonly ShelfRow[];
}
/** A shelf's row of books: its two ends on the shelf's top, at its case's sides (the room's frame), and how far out from
 *  the line between them its case's front is (m). */
export interface ShelfRow { from: Vec3; to: Vec3; front: number }

/** A book put on the room's shelving: in `frame`'s space at `at`, sized `size` (thick, tall, deep), turned by `turn`. */
export function addBook(shelving: Shelving, frame: Node, at: Vec3, size: Vec3, turn: Euler,
  rng: () => number): void {
  frame.updateMatrix();
  const local = new Mat4().compose(at, new Quat().setFromEuler(turn), size);
  const design = (rng() * SPINES) | 0;
  shelving[design].matrices.push(local.premultiply(frame.matrix));
  shelving[design].colours.push(new Color(BOOK_COLOURS[(rng() * BOOK_COLOURS.length) | 0]).multiplyScalar(0.75 + rng() * 0.45));
}

/** A book lying flat on `shelving` (`frame`'s space), its foot's middle at (x, y, z), `thick` high, `tall` long and `deep`
 *  wide, turned `turn` about the upright. */
export function lieBook(shelving: Shelving, frame: Node, x: number, y: number, z: number, thick: number, tall: number, deep: number,
  turn: number, rng: () => number): void {
  addBook(shelving, frame, new Vec3(x, y + thick / 2, z), new Vec3(thick, tall, deep), new Euler(0, turn, Math.PI / 2), rng);
}

/** A shelf's books from `from` to `to` along it (the case's frame, its shelf's top at `y`, `space` m clear over it):
 *  rows standing, now and then one leaning on the last, a stack laid flat, a gap, or a jar. */
export function shelfOfBooks(g: Node, M: Pick<Mats, 'oak'>, shelving: Shelving, frame: Node, from: number, to: number,
  y: number, space: number, rng: () => number): void {
  let at = from, stood = 0;
  while (at < to - 0.05) {
    const roll = rng();
    if (roll < 0.07 && to - at > 0.3) {
      // (a stack laid flat, spines out)
      const n = 2 + ((rng() * 4) | 0);
      const wide = 0.2 + rng() * 0.08;
      let h = y;
      for (let k = 0; k < n; k++) {
        const thick = 0.035 + rng() * 0.03;
        addBook(shelving, frame, new Vec3(at + wide / 2 + (rng() - 0.5) * 0.02, h + thick / 2, 0.16),
          new Vec3(thick, wide, 0.2 + rng() * 0.05), new Euler(0, (rng() - 0.5) * 0.15, Math.PI / 2), rng);
        h += thick;
      }
      at += wide + 0.03;
      stood = 0;
      continue;
    }
    if (roll < 0.1) {
      // (a little clay jar, or nothing)
      if (rng() < 0.5) {
        const jar = new Mesh(shapes.lathe([[0, 0], [0.04, 0], [0.05, 0.05], [0.04, 0.11], [0.025, 0.13], [0.03, 0.15], [0, 0.15]]
          .map(([r, yy]) => new Vec2(r, yy)), 10), M.oak);
        jar.position.set(at + 0.06, y, 0.18);
        frame.add(jar);
      }
      at += 0.14;
      stood = 0;
      continue;
    }
    const thick = Math.min(0.03 + rng() * 0.045, to - at), tall = Math.min(space - 0.03, 0.17 + rng() * 0.16), deep = 0.17 + rng() * 0.08;
    // (one leans on the book before it, its edge against that one's top or its own top against its side, never on a gap:
    // leant the other way, it stood on nothing wherever a stack, a jar or a gap came next)
    const tips = rng() < 0.06 ? (0.18 + rng() * 0.22) : 0, lean = stood && at + thick + tall * Math.sin(tips) <= to ? tips : 0;
    const foot = at + Math.min(stood * Math.tan(lean), tall * Math.sin(lean));
    // (on its lower corner: centred by its height alone, that corner sank into the shelf, from play: "overlapping")
    const lift = tall / 2 * Math.cos(lean) + thick / 2 * Math.sin(lean);
    addBook(shelving, frame, new Vec3(foot + thick / 2 * Math.cos(lean) - tall / 2 * Math.sin(lean), y + lift, deep / 2 + 0.04),
      new Vec3(thick, tall, deep), new Euler(0, 0, lean), rng);
    at = foot + thick * Math.cos(lean) + 0.003;
    stood = lean ? 0 : tall;
  }
  void g;
}

/** the spines' atlas for books drawn as one mesh (`shelveAsOne`): each design's canvas side by side, then a strip of
 *  the pages' paper (the rooms' `paper`, world/rooms.ts) */
const ATLAS = { paper: 16, colour: '#e8d8b0' };
let atlasMaterial: LitMaterial | null = null;
function* atlasOf(): Generator<void, LitMaterial> {
  if (atlasMaterial) return atlasMaterial;
  const { w, h } = SPINE_PX, c = canvasOf(w * SPINES + ATLAS.paper, h), cx = ctx2d(c);
  for (let d = 0; d < SPINES; d++) {
    cx.drawImage(spineCanvas(d, 300 + d), d * w, 0);
    yield;
    if (atlasMaterial) return atlasMaterial;
  }
  cx.fillStyle = ATLAS.colour;
  cx.fillRect(w * SPINES, 0, ATLAS.paper, h);
  atlasMaterial = new LitMaterial({ map: textureFromCanvas(c), vertexColors: true, roughness: 0.8 });
  return atlasMaterial;
}

/** A wall's books (`shelving`, in `g`'s space) drawn as one mesh into `g`, where `shelve` draws an instanced mesh a
 *  spine and one of pages: every book's cover and pages laid into one geometry, its spine's design a cell of one atlas
 *  and its colour its vertices' (its pages white on the atlas's paper). For books that stand still and fade with a
 *  room's wall: a wall's ghost is blended and its instances sorted back to front one by one, so a spine's mesh and the
 *  pages' broke each other's runs and every book was a draw of its own (the house of records' two bookcases, 188 books:
 *  265 draws from over the shoulder, from Kenneth's "better book models (same as Hollis's library)"); as one mesh,
 *  one. Hollis's shelves keep `shelve`, as he takes a book off them. */
export function shelveAsOne(g: Node, shelving: Shelving): Mesh | null {
  const steps = shelveAsOneSteps(g, shelving);
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}

/** Write the unindexed book model straight into the final wall. Cloning
 *  two geometries per book left hundreds of arrays for a single last merge. */
export function* shelfGeometry(shelving: Shelving): Generator<void, Geometry | null> {
  const count = shelving.reduce((n, row) => n + row.matrices.length, 0);
  if (!count) return null;
  const { cover, whole } = bookModel();
  const vertices = whole.attributes.position.count, covered = cover.attributes.position.count;
  const positions = new Float32Array(count * vertices * 3);
  const normals = new Float32Array(positions.length);
  const colours = new Float32Array(positions.length);
  const uv = new Float32Array(count * vertices * 2);
  const source = whole.attributes;
  const cells = SPINES * SPINE_PX.w + ATLAS.paper;
  const paperU = (SPINES * SPINE_PX.w + ATLAS.paper / 2) / cells;
  const vector = new Vec3(), normal = new Mat3();
  let book = 0;
  for (const [design, row] of shelving.entries()) {
    if (!row.matrices.length) continue;
    const texture = new Float32Array(vertices * 2);
    for (let v = 0; v < vertices; v++) {
      texture[2 * v] = v < covered ? (design * SPINE_PX.w + source.uv.getX(v) * SPINE_PX.w) / cells : paperU;
      texture[2 * v + 1] = v < covered ? source.uv.getY(v) : 0.5;
    }
    for (let i = 0; i < row.matrices.length; i++, book++) {
      if (book && book % 8 === 0) yield;
      const matrix = row.matrices[i], colour = row.colours[i];
      normal.getNormalMatrix(matrix);
      uv.set(texture, book * vertices * 2);
      for (let v = 0, at = book * vertices * 3; v < vertices; v++, at += 3) {
        vector.fromBufferAttribute(source.position, v).applyMatrix4(matrix).toArray(positions, at);
        vector.fromBufferAttribute(source.normal, v).applyNormalMatrix(normal).toArray(normals, at);
        colours[at] = v < covered ? colour.r : 1;
        colours[at + 1] = v < covered ? colour.g : 1;
        colours[at + 2] = v < covered ? colour.b : 1;
      }
    }
  }
  const shelf = new Geometry();
  shelf.setAttribute('position', new Attribute(positions, 3));
  shelf.setAttribute('normal', new Attribute(normals, 3));
  shelf.setAttribute('uv', new Attribute(uv, 2));
  shelf.setAttribute('color', new Attribute(colours, 3));
  return shelf;
}

export function* shelveAsOneSteps(g: Node, shelving: Shelving): Generator<void, Mesh | null> {
  const shelf = yield* shelfGeometry(shelving);
  if (!shelf) return null;
  yield;
  const mesh = new Mesh(shelf, yield* atlasOf());
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = 'books as one';
  g.add(mesh);
  return mesh;
}
