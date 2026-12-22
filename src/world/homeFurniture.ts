// The house of records' furniture for Odo's curios (data/decor.ts; Kenneth's: "a round table in the House of Records...
// a bookshelf with no books to put items on... items placeable on top of stacks of books"), and its books: a small round
// table against the west wall under the board of bests (from play, "way too big... put a smaller version under the
// Best waves banked board"), its top under a velvet cloth and a grand piece in its middle; the west wall's two
// bookcases (three spots among each one's books, on three of its shelves: the books on a spot's part of its shelf stand
// there till a piece takes it, when they leave it) and an open shelf by the back corner (three boards of two spots, its
// books making way the same: `shelfBooks`); and two stacks of ledgers on the floor, each with a spot on top.
// Every book is the library's (world/books.ts: boards round a block of pages, a rounded spine, its spine painted; from
// play, "better book models in the house of records": they were plain boxes, the leaning ones sunk into their neighbours
// and the shelf). Built with the room (world/houses/records.ts); the spots are `DISPLAY_SPOTS`'.
import { Box3, Mat4, Mesh, Node, Vec2, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import {
  CASE_GAP, CASE_PITCH, HOME_CASES, HOME_SHELF, HOME_STACKS, HOME_TABLE, LEDGER, DISPLAY_SPOTS, caseShelfTop,
  type SpotId,
} from '../data/decor';
import { cabinet, movable } from '../furniture/world/furnitureKit';
import { paint, part, tau } from '../furniture/world/joinery/joineryKit';
import { onWall, box, drum, keepApart, type Mats } from './rooms';
import { standing } from './solids';
import { SPINES, lieBook, shelfOfBooks, shelve, type Shelving } from './books';
import { mulberry } from '../util';
import type { Obstacle } from '../types';

/** the books standing on each shelf spot (hidden while a piece stands there), by spot */
const books = new Map<SpotId, Node>();
/** The books on shelf spot `spot` (none: not a shelf spot, or not built yet). */
export const shelfBooks = (spot: SpotId): Node | undefined => books.get(spot);
/** The shelf spots' books as a build registered them (a worker's, to carry to the page). */
export const shelfBooksKept = (): [SpotId, Node][] => [...books];
/** Shelf spots' books registered elsewhere (a worker's build) kept as registered here. */
export function keepShelfBooks(kept: readonly [SpotId, Node][]): void {
  for (const [spot, group] of kept) books.set(spot, group);
}

/** An empty shelving: a list of books for each spine. */
const shelvingOf = (): Shelving => Array.from({ length: SPINES }, () => ({ matrices: [], colours: [] }));

/** A lathe's profile from [radius, height] pairs (traced from the axis at its foot, out, up and back in: faces out). */
const turned = (profile: readonly (readonly [number, number])[], sides: number) =>
  shapes.lathe(profile.map(([r, y]) => new Vec2(r, y)), sides);

/** how much wider than a spot's own room along its shelf the books cleared for it reach (m, each side): a book leaning
 *  toward it, or one whose spine stands at the gap's edge, is cleared with them */
const GAP_MARGIN = 0.01;

/** Where book matrix `m` (the room's frame) reaches along the west wall, in the wall's frame (`toWall`: the room's
 *  frame into the wall's): its least and most x. */
function alongWall(m: Mat4, toWall: Mat4): [number, number] {
  const box = new Box3(new Vec3(-0.5, -0.5, -0.5), new Vec3(0.5, 0.5, 0.5)).applyMatrix4(m.clone().premultiply(toWall));
  return [box.min.x, box.max.x];
}

/** A group against the west wall for the books making way for spot `id`: a copy of the wall's frame in it, so what's
 *  added to that frame (a jar) stands where it stood on the wall. */
function makingWay(g: Node, west: Node, id: SpotId): { group: Node; frame: Node } {
  const group = new Node();
  group.name = `shelf books ${id}`;
  g.add(group);
  const frame = new Node();
  frame.position.copy(west.position);
  frame.rotation.copy(west.rotation);
  group.add(frame);
  return { group, frame };
}

/** The books making way for spot `id` shown (kept apart, shown and hidden as a piece leaves it and comes). */
function wayMade(group: Node, own: Shelving, M: Mats, id: SpotId): void {
  shelve(group, own, M.paper);
  keepApart(group, true);
  books.set(id, group);
}

/** The small round table under the board of bests: a turned pedestal on three feet ending in scrolls on brass pads, an
 *  apron and a moulded top under a velvet cloth falling a hand's breadth over its edge, its hem bound in brass. Its
 *  circle in `obstacles`. */
function roundTable(g: Node, M: Mats, obstacles: Obstacle[], room: Node): void {
  const { x, z, radius, top } = HOME_TABLE;
  const cloth = paint().velvet;
  const t = new Node();
  t.name = 'records round table';
  t.position.set(x, 0, z);
  g.add(t);
  // (the pedestal: a turned column, a vase at its middle, collared under the apron)
  const pedestal = new Mesh(turned([[0, 0.1], [0.07, 0.1], [0.075, 0.12], [0.05, 0.15], [0.045, 0.22], [0.07, 0.3],
    [0.075, 0.36], [0.05, 0.44], [0.034, 0.52], [0.04, 0.58], [0.055, 0.6], [0.055, top - 0.06], [0, top - 0.06]], 18), M.timber);
  pedestal.castShadow = pedestal.receiveShadow = true;
  t.add(pedestal);
  // (three feet, each running down and out to a scroll on a brass pad)
  for (let k = 0; k < 3; k++) {
    const foot = new Node();
    foot.rotation.y = k * Math.PI * 2 / 3 + Math.PI / 2;
    t.add(foot);
    box(foot, 0.05, 0.06, 0.26, 0, 0.04, 0.15, M.timber);
    box(foot, 0.046, 0.05, 0.1, 0, 0.098, 0.07, M.timber);
    const scroll = new Mesh(shapes.torus(0.03, 0.014, 8, 16).rotateY(Math.PI / 2), M.timber);
    scroll.position.set(0, 0.06, 0.28);
    scroll.castShadow = true;
    foot.add(scroll);
    drum(foot, 0.03, 0.034, 0.016, 0, 0, 0.28, M.brass, 12);
  }
  // (the apron under the top, the top's moulded edge, and the cloth over it: one lathe from its hem to its middle)
  drum(t, radius - 0.04, radius - 0.04, 0.05, 0, top - 0.07, 0, M.timber, 32);
  drum(t, radius, radius - 0.014, 0.03, 0, top - 0.035, 0, M.oak, 40);
  const fall = new Mesh(turned([[radius + 0.003, top - 0.095], [radius + 0.015, top - 0.095], [radius + 0.013, top - 0.03],
    [radius + 0.008, top - 0.006], [radius - 0.01, top], [0, top]], 48), cloth);
  fall.castShadow = fall.receiveShadow = true;
  t.add(fall);
  const hem = new Mesh(shapes.torus(radius + 0.015, 0.004, 6, 48).rotateX(Math.PI / 2), M.brass);
  hem.position.set(0, top - 0.093, 0);
  t.add(hem);
  // A stitched wreath outside the curio's foot. The cloth itself still carries the room's dye.
  for (const r of [.29, .3, .379]) {
    part(t, shapes.ring(r - .002, r + .002, 64).rotateX(-Math.PI / 2), paint().linen, 0, top + .001, 0);
  }
  for (let k = 0; k < 24; k++) {
    const a = k * tau / 24;
    for (const s of [-1, 1]) {
      const angle = a + s * .036;
      const petal = part(t, shapes.octahedron(.032, 0), paint().linen,
        .339 * Math.sin(angle), top + .001, .339 * Math.cos(angle));
      petal.scale.set(.265, .047, 1);
      petal.rotation.y = angle + s * .47;
    }
    box(t, .013, .013, .004, .416 * Math.sin(a), top - .067, .416 * Math.cos(a), M.brass)
      .rotation.set(0, a, Math.PI / 4, 'YXZ');
  }
  for (const [h, r] of [[.143,.073],[.351,.076],[.598,.056]]) drum(t, r, r, .013, 0, h, 0, M.brass, 20);
  // (tight to its cloth's hem as drawn: a circle wider than it stood in the way between it and the stair, Victor's
  // review)
  standing(t, room, obstacles, { one: true });
}

/** A bookcase against the west wall (its frame `west`, x along it, z out of it) at x, `w` wide: its carcass (a plinth,
 *  sides, a back, a cornice under a slab whose face, 2.6 m up, is a spot), its shelves with a lip proud of each, and
 *  the library's books on them, shelved on `shelving`; the books reaching into a spot among them (`caseShelf`) shelved
 *  in a group of their own instead (`g` the room's floor frame), to make way for a piece. */
function recordsBookcase(g: Node, west: Node, M: Mats, shelving: Shelving, x: number, w: number,
  rng: () => number): void {
  const { deep: D, shelves, high } = HOME_CASES;
  const gaps = (Object.keys(DISPLAY_SPOTS) as SpotId[]).filter((id) => DISPLAY_SPOTS[id].on === 'caseShelf'
    && Math.abs(-DISPLAY_SPOTS[id].at[2] - x) < w / 2);
  west.updateMatrix();
  const toWall = west.matrix.clone().invert();
  box(west, w + 0.02, 0.1, D + 0.015, x, 0, D / 2 + 0.0125, M.timber);
  for (const sx of [-1, 1]) box(west, 0.06, high, D, x + sx * (w / 2 - 0.03), 0, D / 2, M.panel);
  box(west, w - 0.1, high - 0.1, 0.02, x, 0.1, 0.012, M.timber);
  box(west, w + 0.04, 0.05, D + 0.03, x, high - 0.11, D / 2 + 0.015, M.timber);
  box(west, w, 0.06, D, x, high - 0.06, D / 2, M.panel);
  const shelfH = CASE_PITCH;
  for (let k = 0; k < shelves; k++) {
    const y = 0.1 + k * shelfH;
    box(west, w - 0.1, 0.035, D - 0.02, x, y, D / 2, M.panel);
    // (a lip standing a few mm proud of the shelf, so their tops never share a plane)
    box(west, w - 0.1, 0.045, 0.018, x, y - 0.004, D - 0.01, M.timber);
    const gap = gaps.find((id) => Math.abs(DISPLAY_SPOTS[id].at[1] - caseShelfTop(k)) < 1e-6);
    if (!gap) {
      shelfOfBooks(west, M, shelving, west, x - w / 2 + 0.07, x + w / 2 - 0.07, y + 0.035, shelfH - 0.06, rng);
      continue;
    }
    // (the shelf's books shelved as ever, then those reaching into the spot's room along it moved to its own group,
    // with any jar standing there: the rest of the row stands as it would, the gap theirs alone)
    const along = -DISPLAY_SPOTS[gap].at[2];
    const [from, to] = [along - CASE_GAP[0] / 2 - GAP_MARGIN, along + CASE_GAP[0] / 2 + GAP_MARGIN];
    const row = shelvingOf();
    const before = new Set(west.children);
    shelfOfBooks(west, M, row, west, x - w / 2 + 0.07, x + w / 2 - 0.07, y + 0.035, shelfH - 0.06, rng);
    const { group, frame } = makingWay(g, west, gap);
    const own = shelvingOf();
    row.forEach(({ matrices, colours }, design) => matrices.forEach((m, i) => {
      const [least, most] = alongWall(m, toWall);
      const into = most > from && least < to ? own : shelving;
      into[design].matrices.push(m);
      into[design].colours.push(colours[i]);
    }));
    for (const jar of west.children.filter((child) => !before.has(child))) {
      if (jar.position.x + 0.05 > from && jar.position.x - 0.05 < to) frame.add(jar);
    }
    wayMade(group, own, M, gap);
  }
}

/** The open shelf against the west wall (in its frame: `west`, x along it, z out of it): sides, back, top and base, three
 *  boards with a lip each; on its lowest shelf books that never leave, and on each half-board above its own books, kept
 *  apart to be shown and hidden. */
function openShelf(g: Node, west: Node, M: Mats): void {
  const { z, wide, deep, high, boards } = HOME_SHELF;
  const x = -z;
  for (const sx of [-1, 1]) box(west, 0.05, high, deep, x + sx * (wide / 2 - 0.025), 0, deep / 2, M.panel);
  box(west, wide, 0.06, deep + 0.03, x, high - 0.06, deep / 2 + 0.015, M.panel);
  box(west, wide + 0.02, 0.09, deep + 0.01, x, 0, deep / 2 + 0.005, M.timber);
  box(west, wide - 0.08, high - 0.15, 0.02, x, 0.09, 0.012, M.timber);
  for (const board of boards) {
    box(west, wide - 0.08, 0.03, deep - 0.02, x, board - 0.012, deep / 2, M.panel);
    box(west, wide - 0.08, 0.04, 0.016, x, board - 0.016, deep - 0.012, M.timber);
  }
  // (the lowest shelf holds a row of books that never leave, the high room over it being the pieces')
  const low = shelvingOf();
  shelfOfBooks(west, M, low, west, x - wide / 2 + 0.06, x + wide / 2 - 0.06, 0.09, boards[0] - 0.13, mulberry(77));
  const lowBooks = new Node();
  g.add(lowBooks);
  shelve(lowBooks, low, M.paper);
  // (each half-board's books, in a group of their own with a copy of the wall's frame, so a jar among them goes too)
  (Object.keys(DISPLAY_SPOTS) as SpotId[]).filter((id) => DISPLAY_SPOTS[id].on === 'shelf').forEach((id, k) => {
    const spot = DISPLAY_SPOTS[id];
    const along = -spot.at[2];
    const { group, frame } = makingWay(g, west, id);
    const own = shelvingOf();
    const from = Math.max(x - wide / 2 + 0.06, along - 0.18), to = Math.min(x + wide / 2 - 0.06, along + 0.18);
    shelfOfBooks(group, M, own, frame, from, to, spot.at[1], 0.4, mulberry(11 + k * 5));
    wayMade(group, own, M, id);
  });
}

/** The two stacks of ledgers on the floor: each ledger the library's book laid flat, a little turned and off the middle
 *  of the one under it, the stack's middle spine one way and the next the other; a circle each in `obstacles`. */
function ledgerStacks(g: Node, M: Mats, obstacles: Obstacle[]): void {
  const shelving = shelvingOf();
  const frame = new Node();
  HOME_STACKS.forEach((s, i) => {
    const rng = mulberry(31 + i);
    const [x, z] = s.at;
    for (let k = 0; k < s.books; k++) {
      lieBook(shelving, frame, x + (rng() - 0.5) * 0.015, k * LEDGER.high, z + (rng() - 0.5) * 0.015, LEDGER.high,
        LEDGER.wide - k * 0.004, LEDGER.deep - k * 0.003, (rng() - 0.5) * 0.28 + (k % 2 ? Math.PI : 0), rng);
    }
    // (round the ledgers' corners as they lie turned, and no wider)
    obstacles.push({ x, z, r: Math.hypot(LEDGER.wide, LEDGER.deep) / 2 + 0.005, h: s.books * LEDGER.high });
  });
  const stacks = new Node();
  stacks.name = 'ledger stacks';
  g.add(stacks);
  shelve(stacks, shelving, M.paper);
}

/** Keep each case together with its books, including the rows that make way for curios. */
export function dressHomeFurniture(b: import('./rooms').Build): void {
  const { g, M, obstacles, rng } = b;
  movable(b, 'home', 'round', node => roundTable(node, M, obstacles, b.g));
  for (const id of ['doorCase', 'trophyCase', 'openShelf'] as const) {
    movable(b, 'home', id, node => {
      const frame = onWall(node, 'home', 'west');
      delete frame.userData.againstWall;
      if (id === 'openShelf') openShelf(node, frame, M);
      else {
        const { along, wide } = HOME_CASES.cases[id === 'doorCase' ? 0 : 1];
        const shelving = shelvingOf();
        recordsBookcase(node, frame, M, shelving, along, wide, rng);
        const cases = new Node();
        cases.name = 'records bookcase books';
        node.add(cases);
        shelve(cases, shelving, M.paper);
      }
      cabinet(b, id, id === 'openShelf' ? HOME_SHELF.high : HOME_CASES.high, 'home', node);
    });
  }
  ledgerStacks(g, M, obstacles);
}
