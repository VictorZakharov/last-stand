// The Ember & Oak's forecourt: a settle under its window, a long table with its benches, the day's brews chalked on a
// board by the path, barrels, a tub of flowers and the wood for its hearth stacked by its chimney. All in the cottage's own
// frame (`tavernHouse.ts`), clear of its door and the path that bends from it toward +x. The seats are sat on (`Seat`),
// the rest merges with the village's still parts; each is stood round as it's drawn (`solids.ts`).
import { Material, Mesh, Node, Vec2 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { SETTLE, benchProp, tableProp } from '../data/joinery';
import type { Cottage } from '../data/village';
import type { Obstacle } from '../types';
import { mulberry } from '../util';
import type { Blocks, HouseMats } from './houseKit';
import { drawRows, geometryOfProp } from './propRows';
import type { Seat } from './seats';
import { boardFace, tavernBoards, type TavernMats } from './tavernHouse';
import { Yard, cask, tub, type Worn } from './yardKit';

/** where each thing stands (m, the cottage's frame; `turn` about y) */
const SETTLE_AT = { x: -2.1, z: 2.86, turn: 0 };
const TABLE = { x: -2.5, z: 4.75, turn: 0.12, long: 2.0, deep: 0.72, high: 0.76, bench: 0.66 };
const MENU = { x: -0.95, z: 3.75, turn: 0.35, wide: 0.52, high: 1.0 };
const BARRELS = [{ x: 2.05, z: 2.86, r: 0.3, high: 0.82 }, { x: 2.72, z: 2.88, r: 0.32, high: 0.88 }, { x: 2.42, z: 3.42, r: 0.24, high: 0.6 }];
const TUB = { x: 1.42, z: 2.82, r: 0.25, high: 0.4 };
const WOOD = { x: 3.43, z: 1.0, long: 1.9, rows: 6, r: 0.085, deep: 0.42 };

const BARK = [0x5a4634, 0x66503c, 0x4c3c2e], CUT = [0xc89c68, 0xb88a58, 0xd2aa78];

/** the ground trodden bare round the table, before the settle, by the board, the barrels and the woodpile */
export const TAVERN_WORN: readonly Worn[] = [
  [TABLE.x - 0.5, TABLE.z, 1.25], [TABLE.x + 0.6, TABLE.z - 0.1, 1.2], [SETTLE_AT.x, SETTLE_AT.z + 0.5, 1.0],
  [MENU.x, MENU.z, 0.7], [2.3, 3.0, 0.85], [WOOD.x + 0.1, WOOD.z, 0.8],
];

/** The forecourt built into `scene` before cottage `c`; its seats returned. */
export function tavernYard(scene: Node, c: Cottage, M: TavernMats & { rackPlanks: Material; rackTimber: Material }, obstacles: Obstacle[]): Seat[] {
  const yard = new Yard(scene, c, obstacles), H = M.house;
  yard.stand('tavern table', TABLE, (b) => {
    drawRows(b.g, tableProp(TABLE.long, TABLE.deep, TABLE.high), { oak: M.rackPlanks, timber: M.rackTimber });
    mugs(b, H.dressed);
  });
  yard.stand('tavern menu', MENU, (b) => menu(b, M));
  BARRELS.forEach((k, n) => yard.stand('tavern barrel', { ...k, turn: n * 1.3 }, (b) => cask(b, H, k.r, k.high, n)));
  yard.stand('tavern tub', { ...TUB, turn: 0 }, (b) => tub(b, H, TUB.r, TUB.high, 9));
  yard.stand('tavern woodpile', { ...WOOD, turn: Math.PI / 2 }, (b) => woodpile(b, H));

  const bench = benchProp(TABLE.long - 0.1), benches = geometryOfProp(bench);
  const s = Math.sin(TABLE.turn) * TABLE.bench, k = Math.cos(TABLE.turn) * TABLE.bench;
  return [
    yard.seat('tavern bench', SETTLE, geometryOfProp(SETTLE), M.rackPlanks, SETTLE_AT),
    ...[1, -1].map((side) => yard.seat('tavern bench', bench, benches, M.rackPlanks,
      { x: TABLE.x + side * s, z: TABLE.z + side * k, turn: TABLE.turn })),
  ];
}

/** Two tankards and a jug left on the table. */
function mugs(b: Blocks, material: Material): void {
  const turned = (outline: [number, number][], x: number, z: number, tone: number): void => {
    const mesh = b.mesh(shapes.lathe(outline.map(([r, y]) => new Vec2(r, y)), 10), material, tone);
    mesh.position.set(x, TABLE.high, z);
    mesh.castShadow = false;
  };
  const mug: [number, number][] = [[0.05, 0], [0.045, 0.13], [0.036, 0.13], [0.034, 0.1], [0.001, 0.1]];
  turned(mug, -0.45, 0.16, 0x8a6038);
  turned(mug, 0.38, -0.14, 0x7a5230);
  turned([[0.06, 0], [0.09, 0.07], [0.085, 0.13], [0.045, 0.2], [0.055, 0.25], [0.044, 0.25], [0.03, 0.19], [0.001, 0.18]], 0.05, 0.05, 0x9c4a34);
}

/** The day's brews on two slates leant together, the path's side and the square's. */
function menu(b: Blocks, M: TavernMats): void {
  const lean = 0.2, slate = tavernBoards(M);
  for (const s of [-1, 1]) {
    const side = b.at(0, 0, s * 0.21, s > 0 ? 0 : Math.PI);
    side.g.rotation.order = 'YXZ';
    side.g.rotation.x = -lean;
    const { wide, high } = MENU;
    side.box(wide, high - 0.1, 0.03, 0, 0.1, 0, M.house.dressed, 0x2c2420);
    for (const k of [-1, 1]) side.trim(0.055, high + 0.04, 0.05, k * (wide / 2 + 0.01), 0, 0.004, M.house.dressed, 0x8a5c36);
    side.trim(wide + 0.1, 0.06, 0.055, 0, high - 0.02, 0.005, M.house.dressed, 0x8a5c36);
    side.trim(wide, 0.05, 0.045, 0, 0.12, 0.006, M.house.dressed, 0x8a5c36);
    const face = new Mesh(boardFace('slate', wide - 0.05, high - 0.22), slate);
    face.position.set(0, 0.17 + (high - 0.22) / 2, 0.018);
    face.receiveShadow = true;
    side.g.add(face);
  }
}

/** The hearth's logs stacked against the wall between two posts under a slanting board, their cut ends out. */
function woodpile(b: Blocks, H: HouseMats): void {
  const rng = mulberry(55), { long, rows, r, deep } = WOOD, step = r * 2.02;
  for (let row = 0; row < rows; row++) {
    const n = Math.floor((long - 0.16) / step) - (row % 2);
    for (let k = 0; k < n; k++) {
      const x = (k - (n - 1) / 2) * step, y = r + row * step * 0.88, size = r * (0.86 + rng() * 0.14), out = (rng() - 0.5) * 0.05;
      const log = b.mesh(shapes.cylinder(size, size, deep, 7, 1, true).rotateX(Math.PI / 2), H.dressed, BARK[Math.floor(rng() * 3)]);
      log.position.set(x, y, out);
      log.castShadow = false;
      const end = b.mesh(shapes.circle(size, 7), H.dressed, CUT[Math.floor(rng() * 3)]);
      end.position.set(x, y, out + deep / 2);
      end.castShadow = false;
    }
  }
  const high = rows * step * 0.88 + 0.12;
  // (one dark box behind the ends casts for them all)
  b.box(long - 0.2, high - 0.16, deep - 0.12, 0, 0.02, -0.02, H.dressed, 0x2a2018);
  for (const s of [-1, 1]) b.box(0.08, high, 0.08, s * (long / 2 - 0.04), 0, 0.12, H.dressed, 0x6e4a30);
  const lid = b.box(long + 0.16, 0.05, deep + 0.22, 0, high, 0.02, H.dressed, 0x7a5434);
  lid.rotation.x = 0.12;
}
