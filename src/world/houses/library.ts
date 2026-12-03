// The village's library (data/houses/library.ts, its room found by world/houses.ts with every other house's in this folder): tall cases of
// books down every wall, their spines painted on canvases (each book an instance of one of a few spines, its colour its
// own), some leaning, some stacked flat, a few lying open; a rolling ladder; the Codex of Wardenhollow open on its
// lectern before the back wall between two candle stands (used, it opens the in-game guide); reading desks with candles,
// open books, scrolls and a quill; a globe; a hearth with an armchair before it; rugs; the front windows lit warm from
// outside and dust drifting by them. As every room: 10 point lights, two casting (the hearth and the chandelier).
import {
  Attribute, Box3, Color, DoubleSide, Euler, Geometry, InstancedMesh, LitMaterial, Mat4, Material, mergeGeometries,
  Mesh, Node, Quat, Vec2, Vec3,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { HOUSES, type RoomId } from '../../data/houses';
import type { Obstacle } from '../../types';
import { canvasOf, ctx2d, textureFromCanvas } from '../../core/textures';
import { mulberry, rand } from '../../util';
import { particles, col } from '../../fx/particles';
import { G } from '../../state';
import { scholarSteps, type Scholar } from '../../entities/models/scholar';
import { blockGeometry, bookShape, printGeometry, type BookShape } from '../../entities/models/book';
import { SCHOLAR_DESK, SCHOLAR_DOES } from '../../data/houses/library';
import { HOUSE_OBJECTS } from '../../data/houses';
import type { VillageObject } from '../../data/village';
import { buildRoomParchment } from '../parchments';
import { buildCirclet } from '../trophies/circlet';
import { scholarRounds, type Rounds } from '../scholarRounds';
import { buildStudy, study } from '../studyBooks';
import { buildScrollShelf } from '../scrollShelf';
import { chairSeat } from '../seats';
import { joinParts, seatWoods } from '../stool';
import {
  BODY, CANDLE, CROSS_UNDER, DISPLAY, LANTERN, ROOM_LOOK, againstWall, begin, box, candle, chandelier, drum, finish, framed, hearth, inkedPage, lantern, onWall, pageTexture, pageVariant, showPage,
  parchment, rug, stool, table, writing, keepApart, type Build, type Furniture, type Mats, type Room,
} from '../rooms';

/** the library's light: as every room's, its sky's share warmer and fuller, for the books down every wall to read
 *  (at the rooms' own, the cases stood as dark walls) */
const libraryLook = (): typeof ROOM_LOOK =>
  ({ ...ROOM_LOOK, hemi: { sky: 0xa8845a, ground: 0x4a3220, intensity: 0.95 }, envIntensity: 0.18 });
// (made as the room is built, never as this module loads: world/rooms.ts imports it, and its `ROOM_LOOK` isn't made yet
// then)

/** how many spine designs the books share, and each one's canvas (px) */
const SPINES = 5;
const SPINE_PX = { w: 64, h: 256 };
/** the books' colours: leathers and cloths, deep and warm (each a spine's paint is multiplied by) */
const BOOK_COLOURS = [0x7a1e16, 0x2a4a2a, 0x24304e, 0x6a4418, 0x4a1c3a, 0x8a6a2a, 0x3a3030, 0x5a2a10, 0x2a4a4a, 0x8a3a1a];

/** Every book of the room: a matrix and a colour for each of the spine designs (one instanced mesh each). */
type Shelving = { matrices: Mat4[]; colours: Color[] }[];

/** A spine's canvas: a pale leather the book's colour tints, its bands, ribs, label and title, by its design. */
function spineCanvas(design: number, seed: number): HTMLCanvasElement {
  const { w, h } = SPINE_PX;
  const c = canvasOf(w, h), cx = ctx2d(c), rng = mulberry(seed);
  cx.fillStyle = '#d8d0c4';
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
let bookParts: BookParts | null = null;
function bookModel(): BookParts {
  if (bookParts) return bookParts;
  const { board: B, spine: S, inset: IN, round: R } = BOOK;
  /** a geometry's faces (its groups by index) alone, unindexed */
  const faces = (g: Geometry, keep: number[], plain = false) => {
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
  };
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
const spineMaterial = (design: number) => (spineMaterials[design] ??= new LitMaterial({ map: textureFromCanvas(spineCanvas(design, 300 + design)), roughness: 0.75 }));

/** A wall's books drawn (`bookModel`), into `g`: an instanced mesh of covers for each spine, every book its own matrix
 *  and colour, and one of the wall's every book's pages, uncoloured, each spine's books from its `offset` on. Returns
 *  each spine's covers with their books (none for a spine no book of the wall's has). */
function shelve(g: Node, shelving: Shelving, paper: Material): ShelfMesh[] {
  const { cover, pages: leaves } = bookModel();
  const meshes: ShelfMesh[] = [];
  const pages = new InstancedMesh(leaves, paper, shelving.reduce((n, s) => n + s.matrices.length, 0));
  let at = 0;
  shelving.forEach(({ matrices, colours }, design) => {
    if (!matrices.length) return;
    const mesh = new InstancedMesh(cover, spineMaterial(design), matrices.length);
    matrices.forEach((m, i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, colours[i]); pages.setMatrixAt(at + i, m); });
    meshes.push({ mesh, pages, offset: at, matrices, colours });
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
 *  and each one's matrix (the room's) and colour */
interface ShelfMesh { mesh: InstancedMesh; pages: InstancedMesh; offset: number; matrices: Mat4[]; colours: Color[] }

/** A book put on the room's shelving: in `frame`'s space at `at`, sized `size` (thick, tall, deep), turned by `turn`. */
function addBook(shelving: Shelving, frame: Node, at: Vec3, size: Vec3, turn: Euler,
  rng: () => number): void {
  frame.updateMatrix();
  const local = new Mat4().compose(at, new Quat().setFromEuler(turn), size);
  const design = (rng() * SPINES) | 0;
  shelving[design].matrices.push(local.premultiply(frame.matrix));
  shelving[design].colours.push(new Color(BOOK_COLOURS[(rng() * BOOK_COLOURS.length) | 0]).multiplyScalar(0.75 + rng() * 0.45));
}

/** A book lying flat on `shelving` (`frame`'s space), its foot's middle at (x, y, z), `thick` high, `tall` long and `deep`
 *  wide, turned `turn` about the upright. */
function lieBook(shelving: Shelving, frame: Node, x: number, y: number, z: number, thick: number, tall: number, deep: number,
  turn: number, rng: () => number): void {
  addBook(shelving, frame, new Vec3(x, y + thick / 2, z), new Vec3(thick, tall, deep), new Euler(0, turn, Math.PI / 2), rng);
}

/** A shelf's books from `from` to `to` along it (the case's frame, its shelf's top at `y`, `space` m clear over it):
 *  rows standing, now and then one leaning on the last, a stack laid flat, a gap, or a jar. */
function shelfOfBooks(g: Node, M: Mats, shelving: Shelving, frame: Node, from: number, to: number,
  y: number, space: number, rng: () => number): void {
  let at = from;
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
      continue;
    }
    const thick = 0.03 + rng() * 0.045, tall = Math.min(space - 0.03, 0.17 + rng() * 0.16), deep = 0.17 + rng() * 0.08;
    const lean = rng() < 0.06 ? (0.18 + rng() * 0.22) : 0;
    addBook(shelving, frame, new Vec3(at + thick / 2 + lean * tall * 0.5, y + tall / 2 * Math.cos(lean), deep / 2 + 0.04),
      new Vec3(thick, tall, deep), new Euler(0, 0, -lean), rng);
    at += thick + 0.003 + lean * tall;
  }
  void g;
}

/** A tall bookcase against a wall (its frame, facing +z) at x, `w` wide and `high`: a plinth, a carved crown, its
 *  carcass and back, shelves every 36 cm, filled. */
function bookcase(g: Node, M: Mats, shelving: Shelving, frame: Node, x: number, w: number, high: number,
  rng: () => number, obstacles: Obstacle[]): void {
  const D = 0.4;
  // (circles along its front, where they stand in the room: a body is kept off the shelves, the wall behind them
  // being the room's own)
  frame.updateMatrix();
  for (let t = -w / 2 + 0.25; t <= w / 2 - 0.25 + 1e-6; t += 0.45) {
    const at = new Vec3(x + t, 0, 0.2).applyMatrix4(frame.matrix);
    obstacles.push({ x: at.x, z: at.z, r: CASE_R, h: high });
  }
  box(frame, w + 0.06, 0.12, D + 0.04, x, 0, D / 2, M.timber);
  for (const sx of [-1, 1]) box(frame, 0.06, high, D, x + sx * (w / 2 - 0.03), 0, D / 2, M.panel);
  box(frame, w - 0.08, high, 0.02, x, 0, 0.012, M.timber);
  box(frame, w + 0.14, 0.08, D + 0.1, x, high, D / 2 + 0.02, M.timber);
  box(frame, w + 0.08, 0.06, D + 0.06, x, high - 0.06, D / 2 + 0.01, M.panel);
  const shelves = Math.floor((high - 0.2) / 0.36);
  for (let k = 0; k < shelves; k++) {
    const y = 0.12 + k * ((high - 0.18) / shelves);
    box(frame, w - 0.1, 0.03, D - 0.02, x, y, D / 2, M.panel);
    // (the shelf's lip, a hair proud)
    box(frame, w - 0.1, 0.035, 0.02, x, y, D - 0.005, M.timber);
    shelfOfBooks(g, M, shelving, frame, x - w / 2 + 0.07, x + w / 2 - 0.07, y + 0.03, (high - 0.18) / shelves - 0.04, rng);
  }
}

/** A rolling ladder leaning on a case (the case's frame), its foot `out` from the wall: two rails and rungs, a rail
 *  along the case's top it hangs from. Its footprint on the floor, from the case out to its foot, as wide as its rails,
 *  is among the room's obstacles: the hero and Brother Hollis walk round it, and he takes no book
 *  from where it leans (from play: "should not go through the ladder when standing/walking": he stood reading in it).
 *  Returns where its foot stands (the room's frame). Its rails' and rungs' boxes are kept on the case's frame's parent
 *  (`userData.ladderParts`: each a box in its own frame, and that frame in the parent's), as the room's merge takes the
 *  meshes away: a harness checks Brother Hollis against them. */
function ladder(frame: Node, M: Mats, x: number, high: number, out: number, obstacles: Obstacle[]): Vec3 {
  const l = new Node();
  l.name = 'library ladder';
  l.position.set(x, 0, out);
  const lean = Math.atan2(out - 0.42, high);
  l.rotation.x = -lean;
  frame.add(l);
  const length = Math.hypot(high, out - 0.42);
  for (const sx of [-1, 1]) box(l, 0.05, length, 0.06, sx * 0.22, 0, 0, M.oak);
  for (let y = 0.3; y < length - 0.1; y += 0.32) box(l, 0.4, 0.035, 0.04, 0, y, 0, M.oak);
  const rail = new Mesh(shapes.cylinder(0.018, 0.018, 3.2, 8).rotateZ(Math.PI / 2), M.brass);
  rail.position.set(x, high - 0.15, 0.46);
  frame.add(rail);
  frame.updateMatrix();
  l.updateMatrix();
  const parts: LadderPart[] = [];
  for (const m of l.children as Mesh[]) {
    m.updateMatrix();
    m.geometry.computeBoundingBox();
    parts.push({ matrix: frame.matrix.clone().multiply(l.matrix).multiply(m.matrix), box: m.geometry.boundingBox!.clone() });
  }
  frame.parent!.userData.ladderParts = parts;
  // (its circles reach as far out as it stands at a hip's height, its foot under a passing body: reaching past the
  // foot, they closed the way between it and Brother Hollis's table)
  const reach = out - LADDER_IN - LADDER_R;
  for (let z = 0.5; z <= reach + 0.01; z += (reach - 0.5) / 2) {
    const at = new Vec3(x, 0, z).applyMatrix4(frame.matrix);
    obstacles.push({ x: at.x, z: at.z, r: LADDER_R, h: high });
  }
  return new Vec3(x, 0, out).applyMatrix4(frame.matrix);
}
/** how wide each of the ladder's footprint's circles is (m: its rails are 0.44 apart, 0.49 over their sides), how far
 *  its foot stands out from the case's wall (m), and how far in from its foot the footprint ends (m: the leaning
 *  ladder stands 0.85 out at a hip's height, its foot at a shin's under a passing body's shoulders). With its foot at
 *  1.15 and its footprint's last circle round the foot, 1.45 out, the way between it and Brother Hollis's chair was
 *  0.73 m, where a hero needs 1.06 and a cell of the room's walk grid more (from Kenneth: "The hero can't walk between
 *  Hollis's table and the ladder"); 1.31 now */
const LADDER_R = 0.25, LADDER_OUT = 1.0, LADDER_IN = 0.15;
/** a rail or rung of the ladder: its box in its own frame, and that frame in the room's */
export interface LadderPart { matrix: Mat4; box: Box3 }
/** how wide each circle along a case's front is (m; a harness tells the cases' from the room's other furniture by it:
 *  his hands reach into a case for its books) */
export const CASE_R = 0.28;

/** A globe on a turned wooden stand at (x, z): its sphere a map of seas and lands drawn on a canvas, a brass
 *  meridian round it, tilted. */
function globe(g: Node, M: Mats, x: number, z: number): Mesh {
  const c = canvasOf(512, 256), cx = ctx2d(c), rng = mulberry(77);
  cx.fillStyle = '#2a4a5a'; cx.fillRect(0, 0, 512, 256);
  for (let k = 0; k < 2200; k++) { cx.fillStyle = `rgba(255,255,255,${rng() * 0.04})`; cx.fillRect(rng() * 512, rng() * 256, 2, 2); }
  // (lands: blobs of overlapping rings, parchment brown, inked round)
  for (let land = 0; land < 7; land++) {
    const lx = rng() * 512, ly = 50 + rng() * 156;
    for (let k = 0; k < 14; k++) {
      cx.fillStyle = '#c8a870';
      cx.beginPath(); cx.arc(lx + (rng() - 0.5) * 80, ly + (rng() - 0.5) * 40, 8 + rng() * 22, 0, Math.PI * 2); cx.fill();
    }
  }
  cx.strokeStyle = 'rgba(240,220,170,0.35)'; cx.lineWidth = 1;
  for (let y = 32; y < 256; y += 32) { cx.beginPath(); cx.moveTo(0, y); cx.lineTo(512, y); cx.stroke(); }
  for (let xx = 0; xx < 512; xx += 43) { cx.beginPath(); cx.moveTo(xx, 0); cx.lineTo(xx, 256); cx.stroke(); }
  const ball = new Mesh(shapes.sphere(0.28, 32, 20), new LitMaterial({ map: textureFromCanvas(c), roughness: 0.45 }));
  ball.position.set(x, 1.05, z);
  ball.rotation.set(0.41, 0.8, 0);
  ball.name = 'library globe';
  ball.castShadow = true;
  g.add(ball);
  const ring = new Mesh(shapes.torus(0.31, 0.012, 6, 32), M.brass);
  ring.position.copy(ball.position);
  ring.rotation.set(0, 0.8, 0.41);
  g.add(ring);
  const profile = [[0, 0], [0.2, 0], [0.2, 0.04], [0.08, 0.08], [0.05, 0.2], [0.07, 0.4], [0.04, 0.6], [0.06, 0.7], [0.05, 0.75], [0, 0.75]];
  const stand = new Mesh(shapes.lathe(profile.map(([r, y]) => new Vec2(r, y)), 14), M.oak);
  stand.position.set(x, 0, z);
  stand.castShadow = true;
  g.add(stand);
  return ball;
}

/** the open book he reads standing as it's built (m across): it's scaled to the book he took (`openAs`) */
const OPEN_HELD = 0.26;
/** how thick an open book's cover is (m): its pages lie on it */
const COVER = 0.012;

/** An open book as built: its two halves' blocks of pages (each in its own frame, x from the spine to its outer edge:
 *  models/book.ts), their printed pages, and its shape. */
interface OpenBook { blocks: Mesh[]; prints: Mesh[]; shape: BookShape }

/** A book lying open at (x, y, z) turned `turn`, `size` across: its cover, and each half a block of pages from its outer
 *  edge to the spine, curving down into the gutter, its printed page over it edge to spine (models/book.ts). (Two
 *  boxes with a print laid on each left a plain strip and a dark gap at the spine, from play.) */
function openBook(g: Node, M: Mats, x: number, y: number, z: number, turn: number, size: number, seed: number): OpenBook {
  const b = new Node();
  b.position.set(x, y, z);
  b.rotation.y = turn;
  g.add(b);
  const cover = new LitMaterial({ color: [0x5a1814, 0x1e3a24, 0x23304e][seed % 3], roughness: 0.6 });
  // (its parts named: a harness reads his fingers against them)
  box(b, size * 1.02, COVER, size * 0.7, 0, 0, 0, cover).name = 'open book cover';
  const shape = bookShape(size), block = blockGeometry(shape), print = printGeometry(shape);
  const blocks: Mesh[] = [], prints: Mesh[] = [];
  for (const sx of [1, -1]) {
    // (the -x half is the +x half turned round the spine: its print's uv turned round with it, so it reads the same way)
    const half = new Mesh(block, M.paper);
    half.name = 'open book half';
    half.position.y = COVER;
    half.rotation.y = sx > 0 ? 0 : Math.PI;
    half.castShadow = half.receiveShadow = true;
    b.add(half);
    // (its page one of the page atlas's, by the book's seed: each book its own chapter mark and lines, one image for
    // them all, `pageTexture`)
    const geo = sx > 0 ? print : print.clone();
    if (sx < 0) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 1 - uv.getX(i), 1 - uv.getY(i)); }
    const paper = M.paper.clone();
    paper.map = pageTexture(sx < 0, seed);
    const page = new Mesh(geo, paper);
    page.receiveShadow = true;
    page.userData.initial = sx < 0;
    half.add(page);
    blocks.push(half);
    prints.push(page);
  }
  return { blocks, prints, shape };
}

/** A reading desk at (x, z), turned `turn`: its top, legs and a drawer front; an open book, a stack, a quill in its
 *  inkwell, scrolls, and a candle (its light one of the room's ten); a stool at it. */
function readingDesk(g: Node, M: Mats, b: Build, loose: Shelving, x: number, z: number, turn: number, seed: number): void {
  const d = new Node();
  d.position.set(x, 0, z);
  d.rotation.y = turn;
  g.add(d);
  const temp = { obstacles: [] as typeof b.obstacles };
  table(d, M, 0, 0, 1.4, 0.8, temp.obstacles, 0.78);
  box(d, 0.5, 0.12, 0.02, 0, 0.6, 0.41, M.timber);
  drum(d, 0.015, 0.015, 0.02, 0, 0.66, 0.43, M.brass, 6);
  openBook(d, M, -0.15, 0.78, 0.02, 0.1, 0.42, seed);
  const rng = mulberry(seed * 7 + 40);
  for (let k = 0; k < 4; k++) lieBook(loose, d, 0.5, 0.78 + k * 0.05, -0.18, 0.05, 0.26 - k * 0.01, 0.19, k % 2 ? 0.2 : -0.1, rng);
  drum(d, 0.03, 0.035, 0.05, 0.35, 0.78, 0.22, M.dark, 10);
  const quill = new Mesh(shapes.cone(0.012, 0.24, 6), new LitMaterial({ color: 0xf0ece0, roughness: 0.8 }));
  quill.position.set(0.32, 0.92, 0.2);
  quill.rotation.set(0.3, 0, 0.35);
  d.add(quill);
  for (const [dx, r] of [[-0.55, 0.03], [-0.5, 0.035]]) {
    const scroll = new Mesh(shapes.cylinder(r, r, 0.4, 10).rotateX(Math.PI / 2), M.paper);
    scroll.position.set(dx, 0.78 + r, -0.12 + dx * 0.1);
    scroll.rotation.y = 0.3;
    d.add(scroll);
  }
  drum(d, 0.05, 0.06, 0.02, -0.5, 0.78, 0.22, M.brass, 10);
  candle(d, M, -0.5, 0.8, 0.22, 0.2, CANDLE);
  stool(d, M, 0, 0.75, 0.5);
  // (its circles where they stand in the room)
  d.updateMatrix();
  for (const o of temp.obstacles) {
    const at = new Vec3(o.x, 0, o.z).applyMatrix4(d.matrix);
    b.obstacles.push({ x: at.x, z: at.z, r: o.r, h: o.h });
  }
}

/** an armchair's width (m): wide enough for a hero sat in it to rest a weapon or a shield beside his thigh within its
 *  arms (at 0.8 m, from review, every one he set down went through an arm) */
const CHAIR_WIDE = 1.0;

/** An armchair at (x, z) turned `turn`: a deep seat, a high back, rolled arms, all in red cloth on dark legs. */
function armchair(g: Node, M: Mats, x: number, z: number, turn: number): Furniture {
  const a = new Node();
  a.position.set(x, 0, z);
  a.rotation.y = turn;
  g.add(a);
  const cloth = new LitMaterial({ color: 0x6a1a14, roughness: 0.9 });
  const half = CHAIR_WIDE / 2, arm = half - 0.04;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(a, 0.06, 0.18, 0.06, sx * (half - 0.06), 0, sz * 0.3, M.timber);
  box(a, CHAIR_WIDE, 0.22, 0.72, 0, 0.18, 0, cloth);
  const top = box(a, CHAIR_WIDE - 0.16, 0.12, 0.6, 0, 0.4, 0.04, cloth);
  box(a, CHAIR_WIDE, 0.75, 0.16, 0, 0.4, -0.32, cloth);
  for (const sx of [-1, 1]) {
    box(a, 0.14, 0.26, 0.7, sx * arm, 0.4, 0, cloth);
    const roll = new Mesh(shapes.cylinder(0.08, 0.08, 0.7, 12).rotateX(Math.PI / 2), cloth);
    roll.position.set(sx * arm, 0.68, 0);
    roll.castShadow = true;
    a.add(roll);
  }
  return { group: a, top };
}

/** the armchair's turn, and where on it a body sits: his hips behind its middle, back on the cushion (m: 8 cm ahead
 *  of it, from review, he sat perched on its front edge, his back well off its back), how near its circle (round
 *  its arms and back) he comes to sit (m: at `SEAT.near` his feet stood 0.7 m out), and how far from that circle he
 *  may stand for "E Sit" to show (m, to his middle: his body's radius and a step, so right beside it; from Kenneth,
 *  it showed with him on the rug 1.5 to 2 m off, `SIT.reach` lets any seat be pointed at from 12 m) */
const CHAIR_TURN = -Math.PI / 2 - 0.5;
const CHAIR = { sit: -0.06, near: -0.04, reach: 0.8 };

/** The draws from the room's stream the old scroll rack made (a scroll's count a cubby, each one's radius), drawn still
 *  so everything built after it stands where it did: the study corner draws from a stream of its own
 *  (world/scrollShelf.ts). */
function oldRackDraws(rng: () => number): void {
  for (let k = 0; k < 25; k++) {
    const n = rng() < 0.2 ? 0 : rng() < 0.6 ? 1 : 2;
    for (let j = 0; j < n; j++) rng();
  }
}

/** The library's sign over the back wall's alcove: its name in gold on dark boards. */
function nameBoard(frame: Node, M: Mats, y: number): void {
  const board = writing(M, 768, 160, 2.0, 0.42);
  board.write((cx, w, h) => {
    const wood = cx.createLinearGradient(0, 0, 0, h);
    wood.addColorStop(0, '#3a2414'); wood.addColorStop(1, '#22140a');
    cx.fillStyle = wood; cx.fillRect(0, 0, w, h);
    cx.strokeStyle = '#c99a48'; cx.lineWidth = 6; cx.strokeRect(10, 10, w - 20, h - 20);
    cx.fillStyle = '#e8c070'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.font = `700 ${Math.round(h * 0.42)}px ${DISPLAY}`;
    cx.fillText('THE LIBRARY', w / 2, h * 0.44, w - 60);
    cx.font = `italic 500 ${Math.round(h * 0.17)}px ${BODY}`;
    cx.fillStyle = '#c8a060';
    cx.fillText('All that is known of foes, heroes and the ways of war', w / 2, h * 0.78, w - 60);
  });
  framed(frame, M, board, 0, y, 2.0, 0.42);
}

/** The Codex of Wardenhollow: a great book open on a carved lectern on a dais of two steps, brass clasps on its
 *  boards, its pages inked; a tall candle stand either side (each light one of the room's ten). Its circles. */
function codex(g: Node, M: Mats, b: Build, x: number, z: number): void {
  const c = new Node();
  c.position.set(x, 0, z);
  g.add(c);
  drum(c, 0.85, 0.9, 0.06, 0, 0, 0, M.hearthStone, 24);
  const profile = [[0, 0], [0.22, 0], [0.22, 0.05], [0.12, 0.1], [0.09, 0.3], [0.11, 0.5], [0.08, 0.7], [0.12, 0.85], [0.16, 0.92], [0, 0.92]];
  const column = new Mesh(shapes.lathe(profile.map(([r, y]) => new Vec2(r, y)), 16), M.panel);
  column.position.y = 0.06;
  column.castShadow = true;
  c.add(column);
  for (const sx of [-1, 1]) box(c, 0.05, 0.2, 0.3, sx * 0.2, 0.86, 0, M.timber).rotation.z = sx * 0.4;
  const desk = new Node();
  desk.position.y = 1.05;
  desk.rotation.x = 0.3;
  c.add(desk);
  box(desk, 0.95, 0.04, 0.62, 0, -0.04, 0, M.timber);
  box(desk, 0.95, 0.07, 0.04, 0, -0.04, 0.31, M.panel);
  const boards = new LitMaterial({ color: 0x3a1410, roughness: 0.55 });
  box(desk, 0.86, 0.02, 0.56, 0, 0, 0, boards);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(desk, 0.06, 0.024, 0.06, sx * 0.41, 0.002, sz * 0.26, M.brass).castShadow = false;
  for (const sx of [-1, 1]) {
    const stack = box(desk, 0.4, 0.07, 0.52, sx * 0.205, 0.015, 0, M.paper);
    stack.rotation.z = -sx * 0.08;
    const page = writing(M, 256, 340, 0.39, 0.51);
    page.mesh.rotation.set(-Math.PI / 2, 0, 0);
    page.mesh.rotation.y = -sx * 0.08;
    page.mesh.position.set(sx * 0.205, 0.088 + 0.012, 0);
    page.write((cx, w, h) => inkedPage(cx, w, h, sx < 0, sx < 0 ? 91 : 93));
    desk.add(page.mesh);
  }
  const ribbon = new Mesh(shapes.plane(0.025, 0.28), new LitMaterial({ color: 0x9a1a1a, side: DoubleSide }));
  ribbon.position.set(0.02, 0.04, 0.33);
  ribbon.rotation.set(-0.6, 0, 0);
  desk.add(ribbon);
  for (const sx of [-1, 1]) {
    drum(c, 0.14, 0.17, 0.05, sx * 0.85, 0.06, 0.2, M.brass, 12);
    drum(c, 0.022, 0.026, 1.35, sx * 0.85, 0.11, 0.2, M.brass, 8);
    drum(c, 0.08, 0.04, 0.04, sx * 0.85, 1.46, 0.2, M.brass, 12);
    candle(c, M, sx * 0.85, 1.5, 0.2, 0.22, CANDLE);
  }
  b.obstacles.push({ x, z, r: 0.55, h: 1.3 });
  for (const sx of [-1, 1]) b.obstacles.push({ x: x + sx * 0.85, z: z + 0.2, r: 0.16, h: 1.6 });
}

/** Whether Brother Hollis is talked to now (main.ts sets it as his dialogue opens and closes, ui/talk.ts): he looks up
 *  and holds the hero's eye; how many of his lines have shown (each a nod as he says it); and whether he holds his
 *  circlet out to the hero (the hunt's hand-in, issue #929: world/scholarRounds.ts `offer`). */
export const scholarTalk = { talking: false, lines: 0, offer: false };

/** Brother Hollis's reading table (data/houses.ts `SCHOLAR_DESK`, turned to face the room): a chair with a high back
 *  where he sits, the table before it, his book open on it facing him, a candle (its light one of the room's ten, the
 *  reading desk's he took the place of), a stack of books, his inkwell and quill, a scroll. He himself is seated later
 *  (`seat`): his head and hands are the heroes', made in workers as the game loads, after the rooms are built. */
function scholarDesk(g: Node, M: Mats, b: Build): {
  seat: () => Generator<void, Scholar, undefined>; desk: Node; sat: Vec3; stack: Mesh[]; chair: Node;
} {
  const { x, z, turn } = SCHOLAR_DESK;
  const d = new Node();
  d.position.set(x, 0, z);
  d.rotation.y = turn;
  g.add(d);
  // (its things are read by name, `lab scholar`, and he sits in it)
  keepApart(d);
  const temp: typeof b.obstacles = [];
  /** his table (in the desk's frame: its middle ahead of the chair, its size, its top's height), and where he sits */
  const TABLE = { z: 0.62, w: 1.2, d: 0.72, top: 0.76 }, SAT = -0.03;
  table(d, M, 0, TABLE.z, TABLE.w, TABLE.d, temp, TABLE.top);
  // (his chair: a seat, legs, a high back of slats under a carved rail; a group of its own, which he draws out and in
  // as he sits down and gets up, its z how far out from the table it is, from play: "he needs to pull the chair, sit and
  // then fix the chair position")
  const chair = new Node();
  chair.name = 'scholar chair';
  d.add(chair);
  // (built as a joiner builds one, from play, "they will break on first day of service": its back legs run on up as
  // the back's posts in one piece, an apron under the seat on three sides, stretchers low between the legs; in the
  // seats' woods, `seatWoods` in stool.ts)
  const { seat: seatWood, frame } = seatWoods(M);
  box(chair, 0.48, 0.05, 0.46, 0, 0.41, -0.04, seatWood).name = 'scholar chair seat';
  for (const sx of [-1, 1]) box(chair, 0.05, 0.41, 0.05, sx * 0.2, 0, 0.15, frame).name = 'scholar chair leg';
  for (const sx of [-1, 1]) box(chair, 0.05, 1.12, 0.05, sx * 0.2, 0, -0.23, frame).name = 'scholar chair leg';
  for (const sx of [-1, 1]) {
    box(chair, 0.025, 0.07, 0.33, sx * 0.2, 0.33, -0.04, frame);
    box(chair, 0.03, 0.035, 0.33, sx * 0.2, 0.12, -0.04, frame);
  }
  box(chair, 0.35, 0.07, 0.025, 0, 0.33, 0.15, frame);
  box(chair, 0.35, 0.035, 0.03, 0, 0.18, 0.15, frame);
  box(chair, 0.35, 0.035, 0.03, 0, 0.18, -0.23, frame);
  for (let k = -2; k <= 2; k++) box(chair, 0.04, 0.6, 0.02, k * 0.07, 0.46, -0.235, M.panel);
  box(chair, 0.5, 0.08, 0.06, 0, 1.06, -0.23, seatWood).name = 'scholar chair rail';
  // (its parts but its seat one mesh a wood, its frame named as its legs were: `lab scholar` reads their feet)
  const seatMesh = chair.getObjectByName('scholar chair seat')!;
  joinParts(chair, [seatMesh], new Map<Material, string>([[frame, 'scholar chair leg'], [seatWood, 'scholar chair rail']]));
  // (his book, open towards him: turned half round, its first page on his left; out on the table a forearm's length
  // from its edge, where his elbows rest)
  const SIZE = 0.44, BOOK = { y: 0.76, z: 0.62 };
  const book = openBook(d, M, 0, BOOK.y, BOOK.z, Math.PI, SIZE, 5);
  // (beside it, his things: a stack of books, the candle on its dish, the inkwell and quill, a scroll)
  // (the stack he keeps books on and shelves them from: each book's size kept)
  const stack: Mesh[] = [];
  for (let k = 0; k < 4; k++) {
    const w = 0.26 - k * 0.015, cover = spineMaterial((k * 2 + 1) % SPINES).clone();
    cover.color.set(BOOK_COLOURS[(k * 3 + 1) % BOOK_COLOURS.length]).multiplyScalar(0.9);
    const stacked = new Mesh(bookModel().lying, [cover, M.paper]);
    stacked.scale.set(w, 0.05, 0.19);
    stacked.position.set(0.42, 0.76 + k * 0.05 + 0.025, 0.72);
    stacked.castShadow = stacked.receiveShadow = true;
    d.add(stacked);
    stacked.rotation.y = (k % 2 ? 0.25 : -0.1);
    stacked.name = 'scholar desk books';
    stacked.userData.size = new Vec3(w, 0.05, 0.19);
    stack.push(stacked);
  }
  drum(d, 0.05, 0.06, 0.02, -0.4, 0.76, 0.78, M.brass, 10).name = 'scholar desk candle dish';
  candle(d, M, -0.4, 0.78, 0.78, 0.18, CANDLE);
  // (his inkwell and its quill in the table's far corner on his left, past his books, the quill leant away from him: by
  // his book, under where his left forearm rests and his hand goes as he turns a page, the quill stood up through his
  // sleeve, from play: "fix weird spike sticking through his arm")
  drum(d, 0.028, 0.032, 0.045, 0.48, 0.76, 0.9, M.dark, 10).name = 'scholar desk inkwell';
  const quill = new Mesh(shapes.cone(0.011, 0.24, 6), new LitMaterial({ color: 0xf0ece0, roughness: 0.8 }));
  quill.position.set(0.51, 0.9, 0.94);
  quill.rotation.set(0.35, 0, -0.3);
  quill.name = 'scholar desk quill';
  d.add(quill);
  const scroll = new Mesh(shapes.cylinder(0.03, 0.03, 0.36, 10).rotateZ(Math.PI / 2), M.paper);
  scroll.position.set(-0.12, 0.79, 0.86);
  scroll.rotation.y = 0.2;
  scroll.name = 'scholar desk scroll';
  d.add(scroll);
  // (its circles where they stand in the room, and his chair's)
  d.updateMatrix();
  // (his chair's circle round it tucked in and drawn out, `CHAIR_OUT` in scholarRounds.ts)
  for (const o of [...temp, { x: 0, z: -0.2, r: 0.5, h: 1.2 }]) {
    const at = new Vec3(o.x, 0, o.z).applyMatrix4(d.matrix);
    b.obstacles.push({ x: at.x, z: at.z, r: o.r, h: o.h });
  }
  const seat = function* (): Generator<void, Scholar, undefined> {
    const table = { x0: -TABLE.w / 2, x1: TABLE.w / 2, z0: TABLE.z - TABLE.d / 2 - SAT, z1: TABLE.z + TABLE.d / 2 - SAT, top: TABLE.top };
    // (the page he turns turns about the spine's foot in the gutter, the top page of the half on his right: its blocks
    // in their frames, the book's shape)
    const shape = book.shape, spine = new Vec3(0, BOOK.y + COVER + shape.gutter, BOOK.z - SAT);
    const s = yield* scholarSteps({ spine, shape, table, blocks: book.blocks, prints: book.prints,
      printTop: BOOK.y + COVER + shape.edge + shape.printed });
    s.root.position.set(0, 0, SAT);
    d.add(s.root);
    return s;
  };
  return { seat, desk: d, sat: new Vec3(0, 0, SAT), stack, chair };
}

/** his dusting cloth: a rag in the paper's material, crumpled */
function dustingCloth(M: Mats): Mesh {
  const rag = shapes.icosahedron(1, 2), rp = rag.attributes.position, rr = mulberry(31);
  for (let i = 0; i < rp.count; i++) rp.setXYZ(i, rp.getX(i) * 0.06 * (0.8 + rr() * 0.4), rp.getY(i) * 0.022 * (0.7 + rr() * 0.6), rp.getZ(i) * 0.05 * (0.8 + rr() * 0.4));
  rag.computeVertexNormals();
  const cloth = new Mesh(rag, M.paper);
  cloth.castShadow = true;
  return cloth;
}

/** The library: built into `group`. */
export function build(group: Node): Room {
  const id: RoomId = 'library', b = begin(id, group, 2718), { g, M, rng } = b;
  const [hx, hz] = HOUSES[id].half, high = HOUSES[id].high;
  // (its windows lit warm from outside, as an evening's sun)
  M.glass.color.setHex(0x2a1a0a);
  M.glass.emissive.setHex(0xffb060);
  M.glass.emissiveIntensity = 0.55;
  // (a wall's books shelved apart from the others', so they go with their wall as the camera cuts it away)
  const shelvingOf = (): Shelving => Array.from({ length: SPINES }, () => ({ matrices: [], colours: [] }));
  const shelves = { back: shelvingOf(), west: shelvingOf(), east: shelvingOf() };
  const caseHigh = high - 0.35;
  // --- the back wall: cases either side of an alcove with the Codex before it, its name over it, sconces ---
  const back = onWall(g, id, 'back');
  for (const [x, w] of [[-4.5, 1.6], [-2.55, 2.0], [2.55, 2.0], [4.5, 1.6]] as const) bookcase(g, M, shelves.back, back, x, w, caseHigh, rng, b.obstacles);
  nameBoard(back, M, 2.95);
  const banner = writing(M, 256, 384, 1.1, 1.6);
  banner.write((cx, w, h) => {
    parchment(cx, w, h, 61);
    cx.strokeStyle = '#5a3a1a'; cx.lineWidth = 6; cx.strokeRect(10, 10, w - 20, h - 20);
    cx.fillStyle = '#3a200c'; cx.textAlign = 'center'; cx.textBaseline = 'top';
    cx.font = `700 28px ${DISPLAY}`;
    cx.fillText('Of the Foes', w / 2, 30, w - 30);
    cx.fillText('and the Heroes', w / 2, 62, w - 30);
    cx.fillStyle = '#8a1a14';
    cx.beginPath(); cx.arc(w / 2, 170, 46, 0, Math.PI * 2); cx.fill();
    cx.fillStyle = '#e8c070';
    cx.font = `700 54px ${DISPLAY}`;
    cx.textBaseline = 'middle';
    cx.fillText('W', w / 2, 172);
    cx.fillStyle = '#3a200c';
    cx.font = `500 18px ${BODY}`;
    cx.textBaseline = 'top';
    ['Read here what the village', 'has learnt of every foe,', 'every boss and every hero.'].forEach((l, i) => cx.fillText(l, w / 2, 240 + i * 26, w - 30));
  });
  framed(back, M, banner, 0, 1.75, 1.1, 1.6);
  for (const sx of [-1, 1]) lantern(back, M, sx * 1.15, 2.55, 0, 0, 1, { ...LANTERN, intensity: 7, reach: 7 });
  // --- the west wall: two cases, the ladder on the first, a scroll rack by the front, a lantern ---
  const west = onWall(g, id, 'west');
  bookcase(g, M, shelves.west, west, -1.4, 2.2, caseHigh, rng, b.obstacles);
  bookcase(g, M, shelves.west, west, 1.05, 2.2, caseHigh, rng, b.obstacles);
  bookcase(g, M, shelves.west, west, 3.2, 1.0, caseHigh, rng, b.obstacles);
  const ladderFoot = ladder(west, M, -0.9, caseHigh, LADDER_OUT, b.obstacles);
  // (the study corner, #964: the scroll shelf a foe is studied from, dressed as the place for it: world/scrollShelf.ts)
  oldRackDraws(rng);
  buildScrollShelf(west, M, -3.1, mulberry(964), b.obstacles, (along, out) => [-hx + out, -along],
    (top) => { openBook(top, M, 0, 0, 0, 0, 0.36, 7); });
  lantern(west, M, -(hz - 0.45), 2.4, 0, 0, 1, { ...LANTERN, intensity: 8, reach: 8 });
  // --- the east wall: the hearth between two cases, an armchair before it, a lantern by the front ---
  hearth(g, M, new Vec3(hx, 0, -0.6), -Math.PI / 2, high, b.updaters, b.obstacles);
  const east = onWall(g, id, 'east');
  bookcase(g, M, shelves.east, east, 2.25, 1.7, caseHigh, rng, b.obstacles);
  bookcase(g, M, shelves.east, east, -2.95, 1.6, caseHigh, rng, b.obstacles);
  lantern(east, M, hz - 0.45, 2.4, 0, 0, 1, { ...LANTERN, intensity: 8, reach: 8 });
  // (a framed chart of the lands between the hearth and the case by the front)
  const chart = writing(M, 320, 400, 0.8, 1.0);
  chart.write((cx, w, h) => {
    parchment(cx, w, h, 71);
    const rngChart = mulberry(72);
    cx.strokeStyle = '#5a3a1a'; cx.lineWidth = 5; cx.strokeRect(10, 10, w - 20, h - 20);
    for (let land = 0; land < 4; land++) {
      const lx = 60 + rngChart() * (w - 120), ly = 80 + rngChart() * (h - 160);
      cx.fillStyle = 'rgba(120,90,40,0.35)';
      for (let k = 0; k < 10; k++) { cx.beginPath(); cx.arc(lx + (rngChart() - 0.5) * 90, ly + (rngChart() - 0.5) * 70, 10 + rngChart() * 24, 0, Math.PI * 2); cx.fill(); }
    }
    cx.strokeStyle = '#6a3a14'; cx.lineWidth = 2; cx.setLineDash([8, 6]);
    cx.beginPath(); cx.moveTo(40, h - 60); cx.bezierCurveTo(w * 0.4, h * 0.6, w * 0.5, h * 0.3, w - 50, 60); cx.stroke();
    cx.setLineDash([]);
    cx.fillStyle = '#3a200c'; cx.textAlign = 'center'; cx.font = `700 24px ${DISPLAY}`;
    cx.fillText('Known Lands', w / 2, 44, w - 40);
  });
  framed(east, M, chart, 0.9, 1.75, 0.8, 1.0);
  const chair = armchair(g, M, hx - 1.9, 0.9, CHAIR_TURN), chairAt = { x: hx - 1.9, z: 0.9, r: 0.58, h: 1.1 };
  b.obstacles.push(chairAt);
  b.seats.push(chairSeat(chairAt, CHAIR_TURN, CHAIR.sit, CHAIR.near, [chair.top], [{ root: chair.group }], CHAIR.reach));
  // --- the floor: rugs, the Codex, two reading desks, the globe, stacks of books, the chandelier ---
  rug(g, M, 0, -2.4, 3.2, 2.0, ['#4a1414', '#c09a50', '#1e2a40'], 41);
  rug(g, M, 0, 1.2, 3.6, 2.4, ['#1e2a3a', '#b08a40', '#5a1a14'], 43);
  codex(g, M, b, 0, -hz + 1.6);
  const seat = scholarDesk(g, M, b);
  // (the books lying about the room: the reading desk's stack, those on the floor; the shelves' model and spines, from
  // play "These models are not same as books on shelves fix": they were plain leather boxes)
  const loose = shelvingOf();
  readingDesk(g, M, b, loose, 1.9, 2.2, -0.2, 2);
  const theGlobe = globe(g, M, 3.1, -2.2);
  // (he sets it turning: out of the room's merge)
  keepApart(theGlobe);
  b.obstacles.push({ x: 3.1, z: -2.2, r: 0.35, h: 1.3 });
  const floor = new Node();
  for (const [x, z, n] of [[-1.3, -3.3, 6], [4.6, 3.2, 4], [-4.6, -0.2, 3]] as const) {
    for (let k = 0; k < n; k++) {
      const at = [x + (rng() - 0.5) * 0.04, z + (rng() - 0.5) * 0.04];
      lieBook(loose, floor, at[0], k * 0.055, at[1], 0.055, 0.32 - k * 0.012, 0.24, (rng() - 0.5) * 0.7, rng);
    }
  }
  shelve(g, loose, M.paper);
  openBook(g, M, -1.0, 0.012, -3.0, 0.6, 0.36, 3);
  // (over the middle rug, short of the Codex: over it, from above it hid the book; under the cross beam there (x 0.1),
  // hung from it, its candles 0.18 under it: a hair west of it and 0.4 higher, the beam ran through its candles and
  // chains, from play "light fixture, it goes through a beam")
  chandelier(g, M, 0.1, high, 1.3, high - CROSS_UNDER);
  // (dust drifting in the warm light by the front windows)
  const shelfMeshes = (['back', 'west', 'east'] as const).flatMap((side) => {
    const books = new Node();
    againstWall(books, side);
    g.add(books);
    return shelve(books, shelves[side], M.paper);
  });
  let due = 0;
  b.updaters.push((dt) => {
    due += dt * 6;
    for (; due >= 1; due--) {
      const sx = Math.random() < 0.5 ? -1 : 1, wx = sx * hx * 0.55;
      particles.glow.spawn({
        x: wx * 0.85 + rand(-0.4, 0.4), y: rand(0.4, 1.8), z: hz - rand(0.6, 2.2),
        vx: rand(-0.02, 0.02), vy: rand(-0.01, 0.03), vz: rand(-0.02, 0.02),
        life: rand(4, 7), size: rand(0.008, 0.014), sizeEnd: 0.005,
        color: col(0xffe0b0, 0.6), colorEnd: col(0xffc080, 0.1), gravity: 0, drag: 0.2,
      });
    }
  });
  // (Brother Hollis, seated once the heroes' heads and hands are made: he reads, glances up at a hero come near, and
  // looks up from his book while he's talked to)
  let scholar: Scholar | undefined, rounds: Rounds | undefined;
  const hero = new Vec3();
  b.updaters.push((dt) => {
    // (his circlet shown by his rounds alone: shown for a warm-up's draw before he's seated, hidden again here)
    if (!scholar || !rounds) { gift.visible = false; return; }
    const me = G.player;
    rounds.update(dt, me ? hero.copy(me.pos) : null, scholarTalk.talking, scholarTalk.lines, scholarTalk.offer);
  });
  // (a book for his hands, its look a shelf's (its map and colour set to the book he takes), and an open one to read
  // standing: both shown in the room's warm-up, so their programs are made with the room's)
  const heldMat = (shelfMeshes[0].mesh.material as LitMaterial).clone();
  const held = new Mesh(bookModel().whole, [heldMat, M.paper]);
  held.name = 'library held book';
  held.castShadow = held.receiveShadow = true;
  held.position.set(seat.desk.position.x, 0.9, seat.desk.position.z);
  held.scale.set(0.05, 0.24, 0.17);
  held.visible = false;
  g.add(held);
  const openHeld = new Node();
  openHeld.name = 'library open held book';
  openHeld.position.copy(held.position);
  const opened = openBook(openHeld, M, 0, -0.02, 0, 0, OPEN_HELD, 4);
  // (its ribbon: down the gutter from its head, over its foot and hanging past it)
  const ribbonMat = M.leather.clone();
  ribbonMat.name = 'library ribbon';
  ribbonMat.color.set(0x8a1a14);
  const ribbon = new Mesh(shapes.box(0.007, 0.0012, opened.shape.depth + 0.05), ribbonMat);
  ribbon.position.set(0.006, -0.02 + COVER + opened.shape.gutter + 0.002, -0.025);
  ribbon.name = 'library open held book ribbon';
  openHeld.add(ribbon);
  // (the book he took, opened: as wide across as twice its depth, as deep as it's tall, its cover its colour)
  const openCover = (openHeld.children[0] as Node).children.find((m): m is Mesh => (m as Mesh).isMesh)!;
  (openCover.material as LitMaterial) = (openCover.material as LitMaterial).clone();
  const openAs = (size: Vec3, colour: Color, n: number) => {
    openHeld.scale.set((size.z * 2) / OPEN_HELD, 1, size.y / opened.shape.depth);
    (openCover.material as LitMaterial).color.copy(colour);
    // (its pages the very book's: its chapter mark and lines by the book, as every time it's opened)
    for (const print of opened.prints) showPage((print.material as LitMaterial).map!, print.userData.initial, pageVariant(n));
  };
  openHeld.visible = false;
  g.add(openHeld);
  // (both moved by his rounds, and shown and hidden: out of the room's merge)
  keepApart(held);
  keepApart(openHeld);
  // (his dusting cloth, built only while he dusts, `SCHOLAR_DOES`: off, a place of nothing in its stead, as his rounds
  // move it)
  const cloth = SCHOLAR_DOES.dust ? dustingCloth(M) : new Node();
  cloth.name = 'library dusting cloth';
  cloth.visible = false;
  g.add(cloth);
  keepApart(cloth);
  /** a puff of dust off what he wipes: a few grey motes drifting down and out */
  const puff = (at: Vec3) => {
    const w = g.localToWorld(at.clone());
    for (let k = 0; k < 3; k++) {
      particles.glow.spawn({
        x: w.x + rand(-0.05, 0.05), y: w.y + rand(-0.03, 0.03), z: w.z + rand(-0.05, 0.05),
        vx: rand(-0.06, 0.06), vy: rand(-0.04, 0.02), vz: rand(-0.06, 0.06),
        life: rand(1.2, 2.2), size: rand(0.01, 0.018), sizeEnd: 0.03,
        color: col(0xc8b8a0, 0.35), colorEnd: col(0xa89880, 0), gravity: -0.01, drag: 1.5,
      });
    }
  };
  // (one lost page among the shelves while the hunt shows it: world/parchments.ts)
  buildRoomParchment(g, 'library', 3.4, -2.2);
  // (his circlet, held out in his hand as he gives it, the hunt's hand-in: shown only then, by his rounds)
  const gift = buildCirclet();
  gift.name = 'library circlet';
  gift.visible = false;
  g.add(gift);
  // (the library's study, #964: its reading tables and the books a hero studies a foe from, lit one at a time, and
  // the open ones in his hands: world/studyBooks.ts, game/study.ts; the room's own book models, so the shelves' programs)
  const studyShown = buildStudy(g, M, b.obstacles, shelfMeshes, {
    // (a shelf's book as a hero takes it: the shelves' own model, its spine's map and its colour set to the book's)
    closed: () => {
      const book = new Mesh(bookModel().whole, [heldMat.clone(), M.paper]);
      book.castShadow = book.receiveShadow = true;
      keepApart(book);
      return book;
    },
    open: (seed) => {
      const group = new Node(), made = openBook(group, M, 0, -0.02, 0, 0, OPEN_HELD, seed);
      const cover = (group.children[0] as Node).children.find((m): m is Mesh => (m as Mesh).isMesh)!;
      (cover.material as LitMaterial) = (cover.material as LitMaterial).clone();
      keepApart(group);
      // (opened as Hollis's opens: as wide across as twice its depth, as deep as it's tall, its cover its colour, its
      // pages the very book's)
      const openAs = (size: Vec3, colour: Color, n: number) => {
        group.scale.set((size.z * 2) / OPEN_HELD, 1, size.y / made.shape.depth);
        (cover.material as LitMaterial).color.copy(colour);
        for (const print of made.prints) showPage((print.material as LitMaterial).map!, print.userData.initial, pageVariant(n));
      };
      openAs(new Vec3(0.05, 0.24, 0.17), new Color(0x5a1814), seed);
      return { group, openAs };
    },
  });
  // (a hero's studies take, read and put back their books on Brother Hollis's own beats, his rounds run on the hero:
  // from Kenneth's play, "I want EXACT animation from Hollis, not similar". The room as his, without his table's things,
  // and its obstacles without his body)
  study.cases = b.obstacles.filter((o) => o.r === CASE_R);
  study.reader = (actor, k, as) => scholarRounds(actor, {
    g, desk: seat.desk, sat: seat.sat, half: [hx, hz], obstacles: b.obstacles.filter((o) => o !== rounds?.body),
    cases: study.cases, shelves: shelfMeshes, stack: [], chair: new Node(),
    held: study.closed[k], openHeld: study.open[k], talk: { at: [0, 0], stand: [0, 0] } as unknown as VillageObject,
    cloth: new Node(), puff: () => undefined, globe: new Node(), openAs: study.openAs[k], ladder: ladderFoot,
  }, as);
  const room = finish(id, b, {
    look: libraryLook(),
    *seatFolk() {
      if (scholar) return;
      scholar = yield* seat.seat();
      const talk = HOUSE_OBJECTS.find((o) => o.id === 'scholar')!;
      rounds = scholarRounds(scholar, { g, desk: seat.desk, sat: seat.sat, half: [hx, hz], obstacles: b.obstacles, cases: b.obstacles.filter((o) => o.r === CASE_R), shelves: shelfMeshes, stack: seat.stack, chair: seat.chair, held, openHeld, talk, cloth, puff, globe: theGlobe, openAs, ladder: ladderFoot, gift });
      // (posed once now: its first frame drawn, a warm-up's, is as he reads)
      scholar.update(0, null, false);
    },
    folk: () => scholar,
    rounds: () => rounds,
  });
  // (the warm-up's draw shows the page he turns too, hidden but while he turns it: a hidden mesh compiles nothing, and
  // its back's program would have been compiled at his first turn; his next pose hides it again)
  const shell = room.showAll;
  room.showAll = () => {
    shell();
    if (scholar) scholar.page.visible = true;
    gift.visible = true;
    // (and what he holds and wears only while he's up: shown for the warm-up's draw, hidden again by his rounds)
    held.visible = openHeld.visible = cloth.visible = true;
    studyShown();
    for (const m of scholar?.parts ?? []) if (/ standing$|^scholar robe/.test(m.name)) m.visible = true;
  };
  return room;
}
