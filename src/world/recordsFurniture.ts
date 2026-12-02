// The house of records' furniture for Odo's curios (data/decor.ts; Kenneth's: "a round table in the House of Records...
// a bookshelf with no books to put items on... items placeable on top of stacks of books"): a round table in the room's
// open floor between the door's way and the reading desk (its top under a red velvet cloth, five spots round its rim and
// one in its middle), an open shelf against the west wall by the back corner (three boards of two spots, books standing
// on each half-board till a piece takes it, when they leave it: `shelfBooks`), and two stacks of ledgers on the floor,
// each with a spot on top. Built with the room (world/houses/records.ts); the spots are `DISPLAY_SPOTS`'.
import { LitMaterial, Node } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { RECORDS_SHELF, RECORDS_STACKS, RECORDS_TABLE, LEDGER, DISPLAY_SPOTS, type SpotId } from '../data/decor';
import { box, drum, keepApart, table, type Mats } from './rooms';
import type { Obstacle } from '../types';
import { Mesh } from '../engine/api/index.ts';

/** the books standing on each shelf spot (hidden while a piece stands there), by spot */
const books = new Map<SpotId, Node>();
/** The books on shelf spot `spot` (none: not a shelf spot, or not built yet). */
export const shelfBooks = (spot: SpotId): Node | undefined => books.get(spot);

/** the shelf's books' covers */
const COVERS = [0x6a1a14, 0x1e3a24, 0x23304e, 0x5a3a14, 0x3a1830, 0x7a5a20, 0x4a1a0a, 0x284a4a];
let covers: LitMaterial[] | null = null;
const coverMats = (): LitMaterial[] => (covers ??= COVERS.map((c) => new LitMaterial({ color: c, roughness: 0.7 })));

/** a small deterministic stream (the room's own is the room's) */
function stream(seed: number): () => number {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

/** The round table (kit's pedestal table) on the floor, a velvet cloth over its top and a brass band round its edge. */
function roundTable(g: Node, M: Mats, obstacles: Obstacle[], cloth: LitMaterial): void {
  const { x, z, radius, top } = RECORDS_TABLE;
  table(g, M, x, z, radius * 2, radius * 2, obstacles, top - 0.006, true);
  drum(g, radius - 0.02, radius - 0.02, 0.006, x, top - 0.006, z, cloth, 40);
  const band = new Mesh(shapes.torus(radius, 0.009, 6, 48).rotateX(Math.PI / 2), M.brass);
  band.position.set(x, top - 0.035, z);
  band.castShadow = true;
  g.add(band);
  // (a skirt of the cloth hanging a hand's breadth over the edge, and a brass collar where the pedestal meets the top)
  drum(g, radius * 0.97, radius * 0.97, 0.12, x, top - 0.14, z, cloth, 40);
  drum(g, 0.1, 0.1, 0.02, x, top - 0.16, z, M.brass, 14);
}

/** The open shelf against the west wall (in its frame: `west`, x along it, z out of it): sides, back, top and base, three
 *  boards, and on each half-board a row of books of its own, kept apart to be shown and hidden. */
function openShelf(west: Node, M: Mats): void {
  const { z, wide, deep, high, boards } = RECORDS_SHELF;
  const x = -z;
  for (const sx of [-1, 1]) box(west, 0.05, high, deep, x + sx * (wide / 2 - 0.025), 0, deep / 2, M.panel);
  box(west, wide, 0.06, deep + 0.03, x, high - 0.06, deep / 2 + 0.015, M.panel);
  box(west, wide, 0.09, deep, x, 0, deep / 2, M.timber);
  box(west, wide - 0.08, high, 0.02, x, 0, 0.012, M.timber);
  for (const board of boards) box(west, wide - 0.08, 0.03, deep - 0.02, x, board - 0.012, deep / 2, M.panel);
  // (the lowest shelf holds a row of books that never leave, the high room over it being the pieces')
  const rng = stream(77);
  const mats = coverMats();
  let at = x - wide / 2 + 0.07;
  while (at < x + wide / 2 - 0.1) {
    const thick = 0.03 + rng() * 0.035, tall = 0.22 + rng() * 0.14;
    box(west, thick, tall, 0.2 + rng() * 0.06, at + thick / 2, 0.1, 0.06 + 0.1, mats[(rng() * mats.length) | 0]);
    at += thick + 0.004;
  }
  // (each half-board's books: upright, side by side from its edge, a few leaning on their neighbours)
  (Object.keys(DISPLAY_SPOTS) as SpotId[]).filter((id) => DISPLAY_SPOTS[id].on === 'shelf').forEach((id, k) => {
    const spot = DISPLAY_SPOTS[id];
    const group = new Node();
    group.name = `shelf books ${id}`;
    group.position.set(-spot.at[2], spot.at[1], spot.at[0] + 4.6);
    const r = stream(11 + k * 5);
    const half = 0.2, from = -half;
    let cursor = from;
    while (cursor < half - 0.06) {
      const thick = 0.03 + r() * 0.035, tall = 0.2 + r() * 0.16, depth = 0.18 + r() * 0.08;
      const lean = r() < 0.12 ? 0.22 : 0;
      const book = box(group, thick, tall, depth, cursor + thick / 2, 0, -0.05 + depth / 2 - 0.1, mats[(r() * mats.length) | 0]);
      book.rotation.z = -lean;
      cursor += thick + 0.004 + (lean ? 0.04 : 0);
    }
    keepApart(group, true);
    west.add(group);
    books.set(id, group);
  });
}

/** One ledger stack: `n` ledgers each a little turned and off its middle, a gilt strip across each spine. */
function ledgerStack(g: Node, M: Mats, x: number, z: number, n: number, seed: number, obstacles: Obstacle[]): void {
  const rng = stream(seed);
  for (let k = 0; k < n; k++) {
    const wide = LEDGER.wide - k * 0.004, deep = LEDGER.deep - k * 0.003;
    const ledger = new Node();
    ledger.position.set(x + (rng() - 0.5) * 0.015, k * LEDGER.high, z + (rng() - 0.5) * 0.015);
    ledger.rotation.y = (rng() - 0.5) * 0.28;
    g.add(ledger);
    box(ledger, wide, LEDGER.high, deep, 0, 0, 0, M.leather);
    // (its page edges pale between the covers, a gilt strip across its spine)
    box(ledger, wide - 0.02, LEDGER.high - 0.03, deep + 0.004, 0, 0.015, 0, M.paper);
    box(ledger, 0.012, LEDGER.high + 0.002, deep + 0.006, -wide / 2 + 0.01, -0.001, 0, M.brass);
  }
  obstacles.push({ x, z, r: 0.32, h: n * LEDGER.high });
}

/** The round table, the open shelf and the two stacks, built into the room (its floor frame `g`, its west wall `west`). */
export function dressRecordsFurniture(g: Node, west: Node, M: Mats, obstacles: Obstacle[]): void {
  const cloth = new LitMaterial({ color: 0x5a1420, roughness: 1 });
  roundTable(g, M, obstacles, cloth);
  openShelf(west, M);
  RECORDS_STACKS.forEach((s, i) => ledgerStack(g, M, s.at[0], s.at[1], s.books, 31 + i, obstacles));
}
