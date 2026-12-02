// The house of records' furniture for Odo's curios (data/decor.ts; Kenneth's: "a round table in the House of Records...
// a bookshelf with no books to put items on... items placeable on top of stacks of books"), and its books: a small round
// table against the west wall under the board of bests (from play, "way too big... put a smaller version under the
// Best waves banked board"), its top under a velvet cloth and a grand piece in its middle; the west wall's two
// bookcases and an open shelf by the back corner (three boards of two spots, books standing on each half-board till a
// piece takes it, when they leave it: `shelfBooks`); and two stacks of ledgers on the floor, each with a spot on top.
// Every book is the library's (world/books.ts: boards round a block of pages, a rounded spine, its spine painted; from
// play, "better book models in the house of records": they were plain boxes, the leaning ones sunk into their neighbours
// and the shelf). Built with the room (world/houses/records.ts); the spots are `DISPLAY_SPOTS`'.
import { LitMaterial, Mesh, Node, Vec2 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { RECORDS_SHELF, RECORDS_STACKS, RECORDS_TABLE, LEDGER, DISPLAY_SPOTS, type SpotId } from '../data/decor';
import { againstWall, box, drum, keepApart, type Mats } from './rooms';
import { SPINES, lieBook, shelfOfBooks, shelve, type Shelving } from './books';
import { mulberry } from '../util';
import type { Obstacle } from '../types';

/** the books standing on each shelf spot (hidden while a piece stands there), by spot */
const books = new Map<SpotId, Node>();
/** The books on shelf spot `spot` (none: not a shelf spot, or not built yet). */
export const shelfBooks = (spot: SpotId): Node | undefined => books.get(spot);

/** An empty shelving: a list of books for each spine. */
const shelvingOf = (): Shelving => Array.from({ length: SPINES }, () => ({ matrices: [], colours: [] }));

/** A lathe's profile from [radius, height] pairs (traced from the axis at its foot, out, up and back in: faces out). */
const turned = (profile: readonly (readonly [number, number])[], sides: number) =>
  shapes.lathe(profile.map(([r, y]) => new Vec2(r, y)), sides);

/** a bookcase's depth, its shelves' count and the height its top stands at (its top a spot: `DISPLAY_SPOTS`) */
const CASE = { deep: 0.38, shelves: 5, high: 2.6 };

/** The small round table under the board of bests: a turned pedestal on three feet ending in scrolls on brass pads, an
 *  apron and a moulded top under a velvet cloth falling a hand's breadth over its edge, its hem bound in brass. Its
 *  circle in `obstacles`. */
function roundTable(g: Node, M: Mats, obstacles: Obstacle[]): void {
  const { x, z, radius, top } = RECORDS_TABLE;
  const cloth = new LitMaterial({ color: 0x5a1420, roughness: 1 });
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
  obstacles.push({ x, z, r: radius + 0.05, h: top });
}

/** A bookcase against the west wall (its frame `west`, x along it, z out of it) at x, `w` wide: its carcass (a plinth,
 *  sides, a back, a cornice under a slab whose face, 2.6 m up, is a spot), its shelves with a lip proud of each, and
 *  the library's books on them, shelved on `shelving`. */
function recordsBookcase(west: Node, M: Mats, shelving: Shelving, x: number, w: number, rng: () => number): void {
  const { deep: D, shelves, high } = CASE;
  box(west, w + 0.02, 0.1, D + 0.015, x, 0, D / 2 + 0.0125, M.timber);
  for (const sx of [-1, 1]) box(west, 0.06, high, D, x + sx * (w / 2 - 0.03), 0, D / 2, M.panel);
  box(west, w - 0.1, high - 0.1, 0.02, x, 0.1, 0.012, M.timber);
  box(west, w + 0.04, 0.05, D + 0.03, x, high - 0.11, D / 2 + 0.015, M.timber);
  box(west, w, 0.06, D, x, high - 0.06, D / 2, M.panel);
  const shelfH = (high - 0.2) / shelves;
  for (let k = 0; k < shelves; k++) {
    const y = 0.1 + k * shelfH;
    box(west, w - 0.1, 0.035, D - 0.02, x, y, D / 2, M.panel);
    // (a lip standing a few mm proud of the shelf, so their tops never share a plane)
    box(west, w - 0.1, 0.045, 0.018, x, y - 0.004, D - 0.01, M.timber);
    shelfOfBooks(west, M, shelving, west, x - w / 2 + 0.07, x + w / 2 - 0.07, y + 0.035, shelfH - 0.06, rng);
  }
}

/** The open shelf against the west wall (in its frame: `west`, x along it, z out of it): sides, back, top and base, three
 *  boards with a lip each; on its lowest shelf books that never leave, and on each half-board above its own books, kept
 *  apart to be shown and hidden. */
function openShelf(g: Node, west: Node, M: Mats): void {
  const { z, wide, deep, high, boards } = RECORDS_SHELF;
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
  againstWall(lowBooks, 'west');
  g.add(lowBooks);
  shelve(lowBooks, low, M.paper);
  // (each half-board's books, in a group of their own with a copy of the wall's frame, so a jar among them goes too)
  (Object.keys(DISPLAY_SPOTS) as SpotId[]).filter((id) => DISPLAY_SPOTS[id].on === 'shelf').forEach((id, k) => {
    const spot = DISPLAY_SPOTS[id];
    const along = -spot.at[2];
    const group = new Node();
    group.name = `shelf books ${id}`;
    againstWall(group, 'west');
    g.add(group);
    const frame = new Node();
    frame.position.copy(west.position);
    frame.rotation.copy(west.rotation);
    group.add(frame);
    const own = shelvingOf();
    const from = Math.max(x - wide / 2 + 0.06, along - 0.18), to = Math.min(x + wide / 2 - 0.06, along + 0.18);
    shelfOfBooks(group, M, own, frame, from, to, spot.at[1], 0.4, mulberry(11 + k * 5));
    shelve(group, own, M.paper);
    keepApart(group, true);
    books.set(id, group);
  });
}

/** The two stacks of ledgers on the floor: each ledger the library's book laid flat, a little turned and off the middle
 *  of the one under it, the stack's middle spine one way and the next the other; a circle each in `obstacles`. */
function ledgerStacks(g: Node, M: Mats, obstacles: Obstacle[]): void {
  const shelving = shelvingOf();
  const frame = new Node();
  RECORDS_STACKS.forEach((s, i) => {
    const rng = mulberry(31 + i);
    const [x, z] = s.at;
    for (let k = 0; k < s.books; k++) {
      lieBook(shelving, frame, x + (rng() - 0.5) * 0.015, k * LEDGER.high, z + (rng() - 0.5) * 0.015, LEDGER.high,
        LEDGER.wide - k * 0.004, LEDGER.deep - k * 0.003, (rng() - 0.5) * 0.28 + (k % 2 ? Math.PI : 0), rng);
    }
    obstacles.push({ x, z, r: 0.32, h: s.books * LEDGER.high });
  });
  const stacks = new Node();
  stacks.name = 'ledger stacks';
  g.add(stacks);
  shelve(stacks, shelving, M.paper);
}

/** The round table, the west wall's bookcases, the open shelf and the two stacks, built into the room (its floor frame
 *  `g`, its west wall `west`); `rng` the room's stream, which the bookcases' books draw from as the kit's did. */
export function dressRecordsFurniture(g: Node, west: Node, M: Mats, obstacles: Obstacle[], rng: () => number): void {
  roundTable(g, M, obstacles);
  const shelving = shelvingOf();
  recordsBookcase(west, M, shelving, -1.9, 1.5, rng);
  recordsBookcase(west, M, shelving, 1.7, 1.2, rng);
  const cases = new Node();
  cases.name = 'records bookcase books';
  againstWall(cases, 'west');
  g.add(cases);
  shelve(cases, shelving, M.paper);
  openShelf(g, west, M);
  ledgerStacks(g, M, obstacles);
}
