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
import type { Blocks, HouseMats, Tone } from './houseKit';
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
  yard.stand('tavern woodpile', { ...WOOD, turn: Math.PI / 2 }, (b) => stackedLogs(b, H, WOOD));

  const bench = benchProp(TABLE.long - 0.1), benches = geometryOfProp(bench);
  const s = Math.sin(TABLE.turn) * TABLE.bench, k = Math.cos(TABLE.turn) * TABLE.bench;
  return [
    yard.seat('tavern bench', SETTLE, geometryOfProp(SETTLE), M.rackPlanks, SETTLE_AT),
    ...[1, -1].map((side) => yard.seat('tavern bench', bench, benches, M.rackPlanks,
      { x: TABLE.x + side * s, z: TABLE.z + side * k, turn: TABLE.turn })),
  ];
}

/** What's left on the table: two hooped tankards with their ale, a glazed jug, and a loaf half cut on its board with a
 *  wedge of cheese. */
function mugs(b: Blocks, material: Material): void {
  const put = (mesh: Mesh, x: number, y: number, z: number): Mesh => {
    mesh.position.set(x, TABLE.high + y, z);
    mesh.castShadow = false;
    return mesh;
  };
  const turned = (outline: [number, number][], x: number, z: number, tone: Tone): Mesh =>
    put(b.mesh(shapes.lathe(outline.map(([r, y]) => new Vec2(r, y)), 16), material, tone), x, 0, z);
  const staves = (tone: number): Tone => (x, y, z, into) => into.set(y > 0.022 && y < 0.036 || y > 0.1 && y < 0.114 ? 0x4a4a4c : tone)
    .multiplyScalar(0.86 + 0.16 * Math.abs(Math.sin(Math.atan2(z, x) * 5)));
  const mug: [number, number][] = [[0.052, 0], [0.053, 0.02], [0.054, 0.036], [0.05, 0.038], [0.047, 0.098], [0.049, 0.1], [0.049, 0.116], [0.046, 0.135], [0.038, 0.135], [0.038, 0.118], [0.001, 0.122]];
  for (const [x, z, tone, turn] of [[-0.45, 0.16, 0x9a6c40, 0.4], [0.42, -0.16, 0x86603a, 2.6]]) {
    turned(mug, x, z, staves(tone));
    turned([[0.037, 0.121], [0.028, 0.133], [0.001, 0.136]], x, z, 0xf0e6cc);
    const handle = put(b.mesh(shapes.torus(0.036, 0.0075, 6, 12, Math.PI), material, tone), x + Math.cos(turn) * 0.044, 0.068, z - Math.sin(turn) * 0.044);
    handle.rotation.set(0, turn, -Math.PI / 2);
  }
  turned([[0.05, 0], [0.062, 0.008], [0.088, 0.07], [0.086, 0.12], [0.056, 0.185], [0.05, 0.2], [0.06, 0.25], [0.052, 0.25], [0.04, 0.2], [0.001, 0.19]], 0.02, 0.17,
    (_x, y, _z, into) => into.set(y > 0.125 ? 0x3f6d72 : y > 0.112 ? 0xd9c79a : 0xa5583c));
  const ear = put(b.mesh(shapes.torus(0.05, 0.009, 6, 12, Math.PI), material, 0x3f6d72), 0.092, 0.165, 0.17);
  ear.rotation.z = -Math.PI / 2;
  // (the loaf's crust slashed, its cut end pale, a slice fallen before it)
  put(b.mesh(shapes.box(0.36, 0.018, 0.2), material, 0xa87c4c), -0.02, 0.009, -0.13).rotation.y = 0.12;
  const loaf = put(b.mesh(shapes.sphere(1, 18, 10), material, (x, y, _z, into) => into.set(x > 0.72 ? 0xf0dcae : y > 0.5 && Math.sin(x * 13) > 0.72 ? 0xe2b878 : 0xb87434)), -0.05, 0.062, -0.13);
  const at = loaf.geometry.attributes.position;
  for (let k = 0; k < at.count; k++) at.setXYZ(k, Math.min(0.1, at.getX(k) * 0.14), Math.max(-0.043, at.getY(k) * 0.055), at.getZ(k) * 0.066);
  loaf.geometry.computeVertexNormals();
  const slice = put(b.mesh(shapes.cylinder(0.05, 0.05, 0.014, 16), material, (x, _y, z, into) => into.set(Math.hypot(x, z) > 0.046 ? 0xb87434 : 0xf0dcae)), 0.1, 0.026, -0.12);
  slice.rotation.x = 0.1;
  const cheese = put(b.mesh(shapes.cylinder(0.075, 0.075, 0.045, 10, 1, false, 0, 0.9), material, (x, y, z, into) => into.set(Math.hypot(x, z) > 0.072 ? 0xb8862e : 0xeec458)), -0.3, 0.023, -0.2);
  cheese.rotation.y = 0.6;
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
export function stackedLogs(b: Blocks, H: HouseMats, { long, rows, r, deep }: { long: number; rows: number; r: number; deep: number }): void {
  const rng = mulberry(55), step = r * 2.02;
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
