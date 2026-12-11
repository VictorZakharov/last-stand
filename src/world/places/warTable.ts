// The village's war table (data/village.ts `WAR_TABLE_SPOT`, its object data/places/warTable.ts; built with the
// village's other places by world/places.ts): a long trestle table before the training yard's fence, its top a sand
// table, a battlefield in little. Low grassed hills, a river wound across it with a plank bridge, a little keep on
// the near bank with the defenders' red pieces and pennants round it, and the foes' dark pieces massed on the far
// bank under pale pennants, their crowned leader behind them; a rolled map, an inkpot and a dagger stuck in the sand
// at its corners. Where a custom battle is set up (#995; from play, "Have a physical location for it").
import { CatmullRom3, Geometry, LitMaterial, Material, Mesh, Node, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { WAR_TABLE_SPOT } from '../../data/village';
import { boxWithUV } from '../props';
import type { Obstacle } from '../../types';
import type { PlaceKit } from '../placeKit';

/** The table's materials, the village's own: what stands free, thinned as one. */
interface TableMats {
  timber: Material; planks: Material; sand: Material; hill: Material; water: Material; ours: Material; theirs: Material;
  pale: Material;
  brass: Material; gilt: Material; roof: Material; paper: Material; iron: Material; steel: Material; grip: Material;
}

/** the trestles' places along the table, their legs' splay (rad) and the stretcher's height (m) */
const TRESTLE = { at: 0.82, splay: 0.24, stretcher: 0.3 };
/** the rim's height over the sand and its boards' thickness (m) */
const RIM = { high: 0.05, thick: 0.07 };
/** the sand's top over the ground (m): the table's top, a little under the rim's */
const SAND = WAR_TABLE_SPOT.top;

/** The hills on the sand: where (x, z on the table, its near side +z), how far round across and deep, how high. */
const HILLS: readonly { x: number; z: number; r: number; deep: number; high: number }[] = [
  { x: -0.15, z: -0.42, r: 0.34, deep: 0.2, high: 0.09 },
  { x: 0.58, z: -0.45, r: 0.28, deep: 0.18, high: 0.07 },
  { x: -0.7, z: 0.34, r: 0.3, deep: 0.24, high: 0.06 },
  { x: 0.82, z: 0.38, r: 0.22, deep: 0.17, high: 0.05 },
];
/** the river's course across the table, bank to bank (x, z) */
const RIVER: readonly [number, number][] = [[-1.1, -0.06], [-0.62, 0.06], [-0.2, -0.05], [0.22, 0.05], [0.66, -0.1], [1.1, -0.02]];
/** the defenders' pieces (near bank) and the foes' (far bank), x and z on the table */
const OURS: readonly [number, number][] = [[-0.5, 0.22], [-0.38, 0.3], [-0.32, 0.16], [-0.9, 0.18], [0.02, 0.28], [0.12, 0.2]];
const THEIRS: readonly [number, number][] = [
  [-0.55, -0.22], [-0.45, -0.3], [-0.62, -0.32], [0.05, -0.2], [0.16, -0.26], [-0.04, -0.3],
  [0.42, -0.25], [0.5, -0.31], [0.34, -0.33], [0.6, -0.22],
];
/** the foes' leader, crowned, behind their lines */
const LEADER: [number, number] = [0.86, -0.36];
/** a pawn's size (its turning, 7 cm high, times this) and the foes' leader's: big enough to read from where the
 *  camera looks on, a board game's pieces rather than a model maker's */
const PIECE = { size: 1.5, leader: 2.3 };
/** the pennants: where, and whose (true: the defenders') */
const PENNANTS: readonly [number, number, boolean][] = [[-0.75, 0.42, true], [-0.2, 0.24, true], [-0.52, -0.42, false], [0.26, -0.44, false], [0.9, -0.5, false]];

/** A mesh casting and taking shadows, added to `group` at (x, y, z). */
function part(group: Node, geometry: Geometry, material: Material, x = 0, y = 0, z = 0): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

/** A board of size (w, h, d), its middle at (x, y, z). */
const board = (group: Node, w: number, h: number, d: number, x: number, y: number, z: number, material: Material): Mesh =>
  part(group, boxWithUV(w, h, d, 0.5, material.userData.grained === true), material, x, y, z);

/** A solid turned on a lathe from `profile` (radius, height). */
const turned = (profile: [number, number][], around = 10): Geometry =>
  shapes.lathe(profile.map(([r, y]) => new Vec2(r, y)), around);

/** The table's frame: two splayed trestles on skids, a stretcher between them, the top and its rim. */
function buildFrame(table: Node, M: TableMats): void {
  const { half, deep } = WAR_TABLE_SPOT;
  const under = SAND - 0.07;   // (the top boards under the sand bed, clear of it: no flicker between them)
  for (const side of [-1, 1]) {
    const x = side * TRESTLE.at;
    board(table, 0.12, 0.08, deep * 1.7, x, 0.04, 0, M.timber);
    for (const end of [-1, 1]) {
      const leg = board(table, 0.08, under, 0.08, x, under / 2, end * 0.24, M.timber);
      leg.rotation.x = -end * TRESTLE.splay;   // (its foot out, its head in under the top)
    }
    board(table, 0.1, 0.07, deep * 1.55, x, under - 0.04, 0, M.timber);
  }
  board(table, TRESTLE.at * 2 + 0.1, 0.07, 0.07, 0, TRESTLE.stretcher, 0, M.timber);
  board(table, half * 2 - 0.04, 0.05, deep * 2 - 0.04, 0, under + 0.025, 0, M.planks);
  // (the rim stands round the sand, its long boards over its ends)
  for (const side of [-1, 1]) {
    board(table, half * 2 + RIM.thick, RIM.high + 0.06, RIM.thick, 0, SAND - 0.03 + RIM.high / 2, side * deep, M.timber);
    board(table, RIM.thick, RIM.high + 0.06, deep * 2 - RIM.thick, side * half, SAND - 0.03 + RIM.high / 2, 0, M.timber);
    for (const end of [-1, 1]) part(table, shapes.sphere(0.018, 8, 6), M.brass, side * half, SAND + RIM.high, end * deep);
  }
}

/** The battlefield on the sand: its bed, its hills, its river and the bridge over it, the keep on the near bank. */
function buildField(table: Node, M: TableMats): void {
  const { half, deep } = WAR_TABLE_SPOT;
  board(table, half * 2 - RIM.thick, 0.02, deep * 2 - RIM.thick, 0, SAND - 0.01, 0, M.sand);
  for (const h of HILLS) {
    const hill = part(table, shapes.sphere(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.hill, h.x, SAND - 0.004, h.z);
    hill.scale.set(h.r, h.high, h.deep);
  }
  const course = new CatmullRom3(RIVER.map(([x, z]) => new Vec3(x, 0, z)));
  const river = part(table, shapes.tube(course, 48, 0.065, 8), M.water, 0, SAND + 0.002, 0);
  river.scale.set(1, 0.1, 1);
  river.castShadow = false;
  const bridge = board(table, 0.09, 0.016, 0.2, -0.41, SAND + 0.012, 0.0, M.planks);
  bridge.rotation.y = 0.25;
  // (the keep: a square tower under a slate cap, a ring of stakes round it)
  const keep = { x: -0.78, z: 0.4 };
  board(table, 0.17, 0.2, 0.17, keep.x, SAND + 0.1, keep.z, M.planks);
  const cap = part(table, shapes.cone(0.14, 0.12, 4), M.roof, keep.x, SAND + 0.26, keep.z);
  cap.rotation.y = Math.PI / 4;
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    if (Math.abs(a - Math.PI * 0.3) < 0.3) continue;   // (its gate, toward the river)
    part(table, shapes.cylinder(0.009, 0.01, 0.08, 5), M.timber, keep.x + Math.cos(a) * 0.2, SAND + 0.04, keep.z - Math.sin(a) * 0.2);
  }
}

/** The pieces: a turned pawn for each band, the foes' leader taller and crowned, and the pennants on brass pins. */
function buildPieces(table: Node, M: TableMats): void {
  const pawn = turned([[0.026, 0], [0.026, 0.01], [0.014, 0.02], [0.01, 0.048], [0.018, 0.055], [0.001, 0.058]]);
  const head = shapes.sphere(0.014, 10, 8);
  const piece = (x: number, z: number, material: Material, size = PIECE.size): void => {
    const p = new Node();
    p.position.set(x, SAND, z);
    p.scale.set(size, size, size);
    part(p, pawn, material);
    part(p, head, material, 0, 0.068, 0);
    table.add(p);
  };
  for (const [x, z] of OURS) piece(x, z, M.ours);
  for (const [x, z] of THEIRS) piece(x, z, M.theirs);
  piece(LEADER[0], LEADER[1], M.theirs, PIECE.leader);
  part(table, shapes.torus(0.012 * PIECE.leader, 0.003 * PIECE.leader, 5, 12).rotateX(Math.PI / 2), M.gilt,
    LEADER[0], SAND + 0.077 * PIECE.leader, LEADER[1]);
  for (const [x, z, ours] of PENNANTS) {
    part(table, shapes.cylinder(0.003, 0.003, 0.16, 5), M.brass, x, SAND + 0.08, z);
    const flag = board(table, 0.07, 0.04, 0.004, x + 0.035, SAND + 0.135, z, ours ? M.ours : M.pale);
    flag.rotation.y = ours ? 0.2 : -0.25;
  }
}

/** What lies on the rim's corners: a rolled map, an inkpot with its quill, a dagger driven into the sand. */
function buildTools(table: Node, M: TableMats): void {
  const { half, deep } = WAR_TABLE_SPOT;
  const map = part(table, shapes.cylinder(0.035, 0.035, 0.42, 14).rotateZ(Math.PI / 2), M.paper, half - 0.3, SAND + 0.035, deep - 0.12);
  map.rotation.y = -0.15;
  for (const end of [-1, 1]) {
    part(table, shapes.cylinder(0.012, 0.012, 0.02, 8).rotateZ(Math.PI / 2), M.grip, half - 0.3 + end * 0.215, SAND + 0.035, deep - 0.12 + end * 0.032);
  }
  part(table, turned([[0.03, 0], [0.034, 0.03], [0.018, 0.05], [0.016, 0.06], [0.001, 0.06]], 12), M.iron, -half + 0.16, SAND, deep - 0.14);
  const quill = part(table, shapes.cone(0.01, 0.2, 6), M.paper, -half + 0.2, SAND + 0.12, deep - 0.16);
  quill.rotation.set(0.1, 0, -0.45);
  const dagger = new Node();
  dagger.position.set(half - 0.16, SAND - 0.03, -deep + 0.16);
  dagger.rotation.set(0.12, 0.6, -0.1);
  part(dagger, boxWithUV(0.024, 0.16, 0.005, 4), M.steel, 0, 0.08, 0);
  part(dagger, boxWithUV(0.08, 0.012, 0.018, 4), M.brass, 0, 0.165, 0);
  part(dagger, shapes.cylinder(0.009, 0.01, 0.08, 8), M.grip, 0, 0.21, 0);
  part(dagger, shapes.sphere(0.014, 8, 6), M.brass, 0, 0.255, 0);
  table.add(dagger);
}

/** The table built under `scene` where its spot is, and what a body is kept off there. */
function buildWarTable(scene: Node, M: TableMats, obstacles: Obstacle[]): void {
  const at = WAR_TABLE_SPOT;
  const table = new Node();
  table.name = 'war table';
  table.position.set(at.x, 0, at.z);
  table.rotation.y = at.facing;
  buildFrame(table, M);
  buildField(table, M);
  buildPieces(table, M);
  buildTools(table, M);
  scene.add(table);
  const cos = Math.cos(at.facing), sin = Math.sin(at.facing);
  for (const x of [-0.72, 0, 0.72]) obstacles.push({ x: at.x + x * cos, z: at.z - x * sin, r: 0.62, h: SAND + RIM.high });
}

/** The table's own colours, where the village has none of its own: the sand bed, its grassed hills, the river, the
 *  defenders' red (lacquered, to read from the camera) and the foes' pale pennants. Made with the table (a place is
 *  built once). */
const ownMats = (): Pick<TableMats, 'sand' | 'hill' | 'water' | 'ours' | 'pale'> => ({
  sand: new LitMaterial({ color: 0xc8a66c, roughness: 1 }),
  hill: new LitMaterial({ color: 0x7a8248, roughness: 1 }),
  water: new LitMaterial({ color: 0x2e5a78, roughness: 0.2, metalness: 0.1 }),
  ours: new LitMaterial({ color: 0xa8262a, roughness: 0.55 }),
  pale: new LitMaterial({ color: 0xd8d0bc, roughness: 0.9 }),
});

/** The table built into the village, in the village's own materials and its few of its own. */
export function build(kit: PlaceKit): void {
  const { M } = kit;
  buildWarTable(kit.scene, {
    ...ownMats(), timber: M.rackTimber, planks: M.rackPlanks, theirs: M.iron,
    brass: M.freeBrass, gilt: M.gilt, roof: M.roof, paper: M.paper, iron: M.iron, steel: M.steel, grip: M.binding,
  }, kit.obstacles);
}
