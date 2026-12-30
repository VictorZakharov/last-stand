// `lab shop`: Odo's Wares as its goods are made (#992), the hero put straight into the shop (no door, no village):
// each of its wares pictured close up (the bow wall with its bow, quiver and crossed swords over a shield, the weapon
// rack, the shields, the armour, the sacks and the cloth, the strongbox, the lanterns), and the shop as the player
// sees it over the shoulder and from above. Read: what the shop costs (the engine's draws and triangles from both
// views, and its own triangles and vertex bytes, each part's apart), held to `SHOP_BUDGET` with the shop stocked for
// one day whatever the date (`SHOP_DAY`); each thing hung on a wall
// against what's drawn behind it (`userData.hung`, its points nearest the wall recorded as it's built: rays from each
// to the wall as drawn, its plaster, wainscot and timbers: within `FLUSH` of something behind it, and no further into
// the wall than `INTO`); and each thing resting on a peg, a shelf or the scrolls under it read down onto them
// (`userData.rests`, its lowest points: within `CONTACT` of what holds it). `--canary` stands a ball of
// `CANARY_TRIANGLES` in the room, moves one hung thing off its wall and another into it, and lifts a resting thing
// off what holds it, each of which must be found.
import {
  Box3, Geometry, InstancedMesh, LitMaterial, Mat4, Material, Mesh, Node, Raycaster, shapes, SkinnedMesh, Vec3,
  Vec3Tuple,
} from './sceneApi.ts';
import type { Lab, Pictured, Report, ViewName } from './lab';
import { G } from '../../../src/state';
import { RUST } from '../../../src/engine';
import { holdShopClock } from '../../../src/game/decorShop';
import { enterRoom, everyRoomReady, readyEveryRoom } from '../../../src/game/rooms';
import { setsWhole } from '../../../src/world/chessFar';
import { drawnInShadowsOnly } from '../../../src/world/culling';
import { CURIOS_BUILT } from '../../../src/world/curiosBuilt';
import { ghostOf } from '../../../src/world/roomGhosts';
import { MeshBoxes, rayChunks } from './rayChunks';
import { SHOP_DAY } from './shopDay';
import { compiledFirst, detailMade } from './villageSweep';
import { stand, viewAs } from './houses';
import { toVillage } from './village';
import type * as ShopArms from '../../../src/world/shopArms';
import type { Mats } from '../../../src/world/rooms';
import { builtRoom } from './roomFrame';

/** the shop's arms' module where the tree has it (#992; none on a tree from before it) */
const ARMS = Object.values(import.meta.glob<typeof ShopArms>('../../../src/world/shopArms.ts', { eager: true }))[0];

export interface ShopOptions {
  canary: boolean;
  /** only the close-ups with one of these in their name, nothing read (`none`: the readings alone); all of them
   * when empty */
  shots: string[];
}

/** A close-up: its label, the way the hero faces for it (its view turns with him), where it's framed in the room's
 *  own frame and from how far. */
interface CloseUp {
  label: string;
  facing: number;
  at: Vec3Tuple;
  distance: number;
}

/** the hero facing each wall (0 is +z): the views behind him look the way he faces */
const WEST = -Math.PI / 2;
const EAST = Math.PI / 2;
const BACK = Math.PI;
const FRONT = 0;

/** the close-ups (the shop's room is 9.2 by 7.6 m, its middle the origin, the counter across the back, -z) */
const CLOSE_UPS: readonly CloseUp[] = [
  { label: 'shop-bow-wall', facing: WEST, at: [-4.4, 1.85, 1.85], distance: 3.4 },
  { label: 'shop-bow', facing: WEST, at: [-4.5, 2.4, 2.4], distance: 1.9 },
  { label: 'shop-bow-grip', facing: WEST, at: [-4.5, 2.5, 2.4], distance: 0.7 },
  { label: 'shop-quiver', facing: WEST, at: [-4.5, 1.7, 2.35], distance: 1.3 },
  { label: 'shop-quiver-peg', facing: WEST, at: [-4.5, 1.98, 2.32], distance: 0.6 },
  { label: 'shop-crossed-swords', facing: WEST, at: [-4.5, 1.95, 1.55], distance: 1.9 },
  { label: 'shop-shield-boss', facing: WEST, at: [-4.5, 1.95, 1.55], distance: 0.8 },
  { label: 'shop-weapon-rack', facing: WEST, at: [-4.3, 0.95, -1.5], distance: 3.6 },
  { label: 'shop-rack-hilts', facing: WEST, at: [-4.3, 1.15, -0.8], distance: 1.0 },
  { label: 'shop-rack-axes', facing: WEST, at: [-4.3, 1.42, -1.74], distance: 1.0 },
  { label: 'shop-cloth-bolts', facing: WEST, at: [-4.25, 0.6, 1.45], distance: 1.6 },
  { label: 'shop-sacks', facing: FRONT, at: [2.15, 0.3, 3.3], distance: 1.0 },
  { label: 'shop-east-shields', facing: EAST, at: [4.5, 1.6, -1.5], distance: 2.0 },
  { label: 'shop-east-shield-pegs', facing: EAST, at: [4.5, 1.45, -1.52], distance: 0.9 },
  { label: 'shop-armour', facing: EAST, at: [3.7, 1.15, -0.75], distance: 2.2 },
  { label: 'shop-armour-helm', facing: EAST, at: [3.7, 1.55, -0.75], distance: 0.8 },
  { label: 'shop-mannequin', facing: FRONT, at: [3.25, 1.1, 2.45], distance: 2.0 },
  { label: 'shop-door-shield-west', facing: FRONT, at: [1.35, 2.05, 3.7], distance: 1.5 },
  { label: 'shop-door-shield-east', facing: FRONT, at: [-1.35, 2.05, 3.7], distance: 1.5 },
  { label: 'shop-window-front', facing: FRONT, at: [-2.98, 1.75, 3.7], distance: 2.6 },
  { label: 'shop-window-back', facing: BACK, at: [2.93, 1.7, -3.7], distance: 2.4 },
  { label: 'shop-window-west', facing: WEST, at: [-4.5, 1.7, 0.3], distance: 2.4 },
  { label: 'shop-wall-lantern', facing: WEST, at: [-4.2, 2.3, 3.3], distance: 1.1 },
  { label: 'shop-strongbox', facing: FRONT, at: [1.7, 0.4, 2.0], distance: 2.3 },
  { label: 'shop-scroll-rack', facing: FRONT, at: [1.48, 1.35, 3.55], distance: 2.2 },
  { label: 'shop-scrolls', facing: FRONT, at: [1.48, 1.12, 3.5], distance: 0.8 },
  { label: 'shop-potions', facing: EAST, at: [4.4, 1.38, 2.6], distance: 1.4 },
  { label: 'shop-duster', facing: BACK, at: [1.95, 1.38, -2.42], distance: 1.0 },
  { label: 'shop-shelves', facing: BACK, at: [-1.25, 1.6, -3.7], distance: 2.2 },
  { label: 'shop-shelves-along', facing: BACK + 0.75, at: [1.3, 1.62, -3.62], distance: 1.3 },
  { label: 'shop-shelf-bottles', facing: BACK, at: [1.0, 1.72, -3.62], distance: 0.8 },
  { label: 'shop-restock-crate', facing: BACK - 0.4, at: [-2.45, 1.0, -3.4], distance: 1.3 },
  { label: 'shop-sign', facing: BACK, at: [0, 2.75, -3.7], distance: 1.9 },
  { label: 'shop-showpiece-sword', facing: BACK, at: [0, 1.85, -3.72], distance: 1.6 },
  { label: 'shop-showpiece-hilt', facing: BACK, at: [0, 2.2, -3.72], distance: 0.6 },
  { label: 'shop-table-helm', facing: BACK + 0.4, at: [-1.9, 1.05, 1.42], distance: 0.9 },
  { label: 'shop-packing-crates', facing: WEST + 0.7, at: [-1.14, 0.45, 1.22], distance: 1.9 },
  { label: 'shop-packing-crate-corner', facing: WEST + 0.7, at: [-0.9, 0.5, 1.4], distance: 0.8 },
  { label: 'shop-hanging-lantern', facing: BACK, at: [-2.6, 2.45, 0.6], distance: 1.1 },
];

/** where the hero stands for the shop as the player sees it: the bow wall over his shoulder, and the room */
/** A stand the shop is seen from: its label, where the hero stands in the room's frame, the way he faces. */
interface Stand {
  label: string;
  at: readonly [number, number];
  facing: number;
}
const OVER_THE_SHOULDER: Stand = { label: 'shop-player-bow-wall', at: [-2.4, 1.3], facing: -1.75 };
const IN_THE_ROOM: Stand = { label: 'shop-player-room', at: [0.6, 1.8], facing: -2.6 };

/** what the shop may cost: the engine's draws and triangles over the shoulder and from above, and the room's own
 *  triangles and vertex bytes (its geometry on the GPU). Read on main as #992 began: 364 draws and 322 thousand
 *  triangles at most, the room 237 thousand triangles and 11.2 MB; with its arms made (#992) 356 draws and 370
 *  thousand, the room 305 thousand and 18 MB (Odo himself some 110 thousand of it). Rebased on main of 30 Nov the
 *  same tree drew 374 times. With review's fixes (the rack's pegs, the scrolls piled, the potions' glass, corks and
 *  labels, the helm, the duster) 372 draws and 384 thousand triangles, the room 319 thousand and 19.3 MB. With the
 *  shelves behind Odo made again (their bottles, boxes and jars, `world/shopShelves.ts`) 360 draws and 400 thousand
 *  triangles, the room 339 thousand and 20.0 MB, and the shelves' labels' atlas (the potions' too) 0.67 MB on the GPU.
 *  With the gems cut as stones (`world/cutGems.ts`: 80 to 96 triangles a stone where a lathe's was 64, 17 in the
 *  shop, three more in the bowl) the room 346.6 thousand, at most 318 draws.
 *
 *  Raised on main of 26 Dec for what was put in the shop since, on purpose, and never read here: 382 draws, 428
 *  thousand triangles, the room 725 thousand and 39.2 MB. Of the room's, by the parts the report lists:
 *  - the chess board 246 thousand and 10.2 MB (#1378, its pieces carved finer in #1713): the set at rest 109, as #1713
 *    has it, and every piece apart, hidden till a game is played, 134;
 *  - the held day's curios on their stands 60 thousand and 4.5 MB (#1554, #1617), and 8 to 26 draws by the day;
 *  - the packing crates 25 thousand and 1.6 MB (#1463; 55 and 3.8 as they were built), and their own shadows' draws;
 *  - Odo 166 thousand: some 7 more than at #992, his outfit's (#1447).
 *
 *  Raised again for Odo's grown head, body and clothes (#1724, merged without this being run): he was 213 thousand
 *  triangles and 13.6 MB, and the shop 294 draws, 462 thousand triangles, the room 772 thousand and 45.0 MB.
 *
 *  The room's brought down with the clothes and hands the game built for him before, which had stayed on him hidden:
 *  he is 127 thousand triangles and 9.9 MB, and the room 686 thousand and 41.3 MB. What's drawn is as it was, those
 *  never having been: 294 draws (the held day's curios move them by up to 26) and 462 thousand triangles. */
const SHOP_BUDGET = { draws: 390, triangles: 472_000, roomTriangles: 694_000, roomMegabytes: 42 };

/** frames a hero stands before a view is counted: held still, he's merged a slice a frame */
const STILL_FRAMES = 20;

/** how many of the room's heaviest meshes are named */
const HEAVIEST = 14;

/** how many of the room's parts have their cost said, the heaviest first */
const PARTS_SAID = 14;

/** how near something behind it a hung thing must come (m), and how far into its wall it may go */
const FLUSH = 0.015;
const INTO = 0.006;
/** how near what holds it a resting thing must come (m): a polygon's flats against another's corners */
const CONTACT = 0.004;
/** where the rays that find a wall's face start, out in the room from it (m: less than the armour stand stands off) */
const FROM_ROOM = 0.5;
/** how far the wall's own face stands proud of its plane at most (m; the wainscot's rail 7 cm): shell timber further
 *  out is furniture (the scroll rack before a shield by the door read as that shield 39 cm deep in its wall) */
const WALL_PROUD = 0.12;
/** rays start a hair past the point they're cast from, so the faces it lies on aren't met (m) */
const NEAR = 1e-4;
/** a resting thing's rays down start this far up inside it, so a touch at nothing between is met (m): its own faces
 *  under it face away, and aren't */
const RAISE = 0.002;
/** and a fraction of a millimetre aside: a ray through the very corner two triangles share can miss both, and a pile's
 *  scrolls touch corner to corner (m) */
const ASIDE = new Vec3(0.00031, 0, 0.00017);
/** the canary's plants: a ball of this many triangles stood in the room; a hung thing's points moved off its wall
 *  (further than its own thickness: they're cast from toward the wall, through it) and another's into it, and a
 *  resting thing's lifted off what holds it (m) */
const CANARY_TRIANGLES = 120_000;
const CANARY_OFF = 0.1;
const CANARY_INTO = 0.02;
const CANARY_LIFT = 0.02;

/** A thing hung on a wall as the wares record it (`userData.hung`): its name, its box in the room's frame, the wall
 *  (its axis and the face's place on it), which way the room is from it, and its points nearest the wall (none on a
 *  tree from before they were kept). */
interface Hung {
  name: string;
  box: Box3;
  axis: 'x' | 'z';
  face: number;
  inward: 1 | -1;
  points?: Float32Array;
}

/** A thing resting on what holds it as the wares record it (`userData.rests`): its name, what holds it drawn in, its
 *  lowest points in the room's frame. */
interface Resting {
  name: string;
  on: Material[];
  points?: Float32Array;
}

/** What a ray met: where (the room's frame), how far along, the material it was built in and the part it's of. */
interface Met {
  at: Vec3;
  distance: number;
  material: Material;
  part: string;
}

/** The name of the room's part a mesh is of: its own, or the nearest over it that has one. */
function partName(mesh: Node): string {
  for (let at: Node | null = mesh; at; at = at.parent) if (at.name.trim()) return at.name;
  return 'unnamed';
}

/** Rays through the room as it's drawn: its meshes (not what the shadow map alone draws, nor a skinned body), cut
 *  into chunks, cast in the room's own frame. */
class RoomRays {
  private readonly caster = new Raycaster();
  private readonly chunks: MeshBoxes;
  private readonly toWorld: Mat4;
  private readonly toRoom: Mat4;

  constructor(room: Node) {
    const meshes: Mesh[] = [];
    room.traverse((object) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh || drawnInShadowsOnly(mesh) || (mesh as SkinnedMesh).isSkinnedMesh) return;
      meshes.push(mesh);
    });
    this.chunks = new MeshBoxes(rayChunks(meshes));
    this.toWorld = room.matrixWorld.clone();
    this.toRoom = room.matrixWorld.clone().invert();
  }

  /** What a ray from `from` going `way` (the room's frame) meets between `near` and `far`, nearest first, each its
   *  point in the room's frame and the material it was built in: a room's walls and furniture are drawn in ghosts'
   *  copies of theirs (`ghostOf`), and read by those no wall was the shell's, nor a peg the oak a thing rests on. */
  meets(from: Vec3, way: Vec3, near: number, far: number): Met[] {
    const origin = from.clone().applyMatrix4(this.toWorld);
    const direction = way.clone().transformDirection(this.toWorld);
    this.caster.set(origin, direction);
    this.caster.near = near;
    this.caster.far = far;
    return this.caster.intersectObjects(this.chunks.along(origin, direction, far), false).map((hit) => ({
      at: hit.point.clone().applyMatrix4(this.toRoom),
      distance: hit.distance,
      material: ghostOf((hit.object as Mesh).material as Material),
      part: partName((hit.object as Mesh).userData.chunkOf ?? hit.object),
    }));
  }
}

/** The points of a record, each its own vector and each place once: a corner is shared by several faces, and rays cast
 *  from it again for each read the same (the readings alone ran past 190 s). */
function pointsOf(points: Float32Array): Vec3[] {
  const found = new Map<string, Vec3>();
  for (let i = 0; i < points.length; i += 3) {
    const point = new Vec3(points[i], points[i + 1], points[i + 2]);
    found.set(`${point.x},${point.y},${point.z}`, point);
  }
  return [...found.values()];
}

/** A hung thing as read against its wall: how far into the wall its deepest point goes (under 0 into it), how near
 *  something behind it its nearest point comes, how many of its points found the wall behind them, and the part its
 *  deepest was read against (the wall, or a thing of the wall's materials stood before it). */
interface WallReading {
  name: string;
  deepest: number;
  against: string;
  nearest: number;
  read: number;
}

/** A hung thing read against what's drawn behind it: from each of its points, the wall's face behind it (the first of
 *  the room's shell, `shell`, a ray from the room meets there) and what it meets cast toward the wall. */
function readAgainstWall(thing: Hung, shell: Material[], rays: RoomRays): WallReading {
  const axis = thing.axis === 'x' ? 0 : 2;
  const toWall = new Vec3().setComponent(axis, -thing.inward);
  const reading: WallReading = { name: thing.name, deepest: Infinity, against: 'nothing', nearest: Infinity, read: 0 };
  for (const point of pointsOf(thing.points!)) {
    const from = point.clone().setComponent(axis, thing.face + thing.inward * FROM_ROOM);
    const wall = rays.meets(from, toWall, FROM_ROOM - WALL_PROUD, FROM_ROOM
      + 0.2).find((hit) => shell.includes(hit.material));
    if (!wall) continue;
    reading.read++;
    const gap = (point.getComponent(axis) - wall.at.getComponent(axis)) * thing.inward;
    const behind = rays.meets(point, toWall, NEAR, 0.2)[0];
    if (gap < reading.deepest) {
      reading.deepest = gap;
      reading.against = wall.part;
    }
    reading.nearest = Math.min(reading.nearest, gap, behind ? behind.distance : Infinity);
  }
  return reading;
}

/** How near what holds it a resting thing comes: the least of each of its lowest points' drop to the first thing
 *  under it, where that is drawn in what holds it (Infinity where nothing under it is; under 0 sunk into it). Cast
 *  from each point itself, a touch was met at a distance of nothing and left out: the upper scrolls of a pile, lying
 *  on those under them, read 6 mm over them. */
function dropOnto(thing: Resting, rays: RoomRays): number {
  const down = new Vec3(0, -1, 0);
  let least = Infinity;
  const points = pointsOf(thing.points!);
  for (const point of points) {
    const under = rays.meets(point.clone().add(ASIDE).setY(point.y + RAISE), down, 0, 0.3)[0];
    if (under && thing.on.includes(under.material)) least = Math.min(least, under.distance - RAISE);
  }
  return least;
}

/** a length in centimetres, to a millimetre */
const cm = (metres: number): string => (Number.isFinite(metres) ? (metres * 100).toFixed(1) : 'none');

/** The geometry a group draws: its triangles and its vertex buffers' bytes (each geometry counted once). */
interface GeometryCost {
  triangles: number;
  bytes: number;
}

function costOf(root: Node): GeometryCost {
  const seen = new Set<Geometry>();
  const cost: GeometryCost = { triangles: 0, bytes: 0 };
  root.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh || seen.has(mesh.geometry)) return;
    seen.add(mesh.geometry);
    const geometry = mesh.geometry;
    const count = geometry.index ? geometry.index.count : geometry.attributes.position.count;
    const instances = (mesh as InstancedMesh).isInstancedMesh ? (mesh as InstancedMesh).count : 1;
    cost.triangles += (count / 3) * instances;
    for (const attribute of Object.values(geometry.attributes)) cost.bytes += (
      attribute.array as ArrayLike<number> & { byteLength: number }).byteLength;
    if (geometry.index) cost.bytes += (geometry.index.array as ArrayLike<number> & { byteLength: number }).byteLength;
  });
  return cost;
}

/** The room's parts by their names, each its cost, the heaviest first: what grew, once a budget is passed. */
function partsOf(room: Node): { name: string; cost: GeometryCost }[] {
  const folk = new Set(folkIn(room));
  const parts = new Map<string, GeometryCost>();
  for (const child of room.children) {
    const name = folk.has(child) ? 'Odo' : child.name.trim() || 'unnamed';
    const cost = costOf(child);
    const sum = parts.get(name) ?? { triangles: 0, bytes: 0 };
    parts.set(name, { triangles: sum.triangles + cost.triangles, bytes: sum.bytes + cost.bytes });
  }
  return [...parts].map(([name, cost]) => ({ name, cost })).sort((a, b) => b.cost.bytes - a.cost.bytes);
}

/** The room as its cost is read: its chess set under every triangle (from afar it's drawn from fewer, and the reading
 *  followed the camera), and the curios its build made for the browser's own day let go, which the held day never
 *  takes up. */
function readyToWeigh(room: Node): void {
  setsWhole(room);
  room.getObjectByName(CURIOS_BUILT)?.removeFromParent();
}

/** Each of the shop's arms built alone (shopArms.ts) and its triangles: what each thing costs. Its materials are
 *  stand-ins (a count reads none of them). */
function eachThing(arms: typeof ShopArms): string {
  const plain = new LitMaterial();
  const M = new Proxy({}, { get: () => plain }) as Mats;
  const A = arms.armsMats(M, plain);
  const frame = new Node();
  const shield = { r: 0.3, paint: 'halves', colours: [0, 0] } as const;
  const things: [string, () => Node][] = [
    ['a shield', () => arms.roundShield(A, { ...shield, colours: [0, 0] }, 1)],
    ['a sword', () => arms.smithed(A, arms.sword)],
    ['an axe', () => arms.smithed(A, arms.axe)],
    ['a spear', () => arms.spear(A)],
    ['the bow on its pegs', () => arms.bowOnPegs(frame, A, M, 0, 0)],
    ['the quiver', () => arms.quiver(frame, A, M, 0, 0)],
    ['a sack', () => arms.sack(A, 0.2, 1)],
    ['a bolt of cloth', () => arms.clothBolt(plain, M, 0.065, 0.9)],
    ['the strongbox', () => arms.strongbox(M, A, 0.8, 0.5, 0.5)],
    ['the armour', () => arms.armour(M, A, plain)],
  ];
  return things.map(([name, make]) => `${name} ${Math.round(costOf(make()).triangles)}`).join(', ');
}

/** The room's heaviest meshes, each its triangles, its material's colour and its name: where its triangles are. */
function heaviest(room: Node, count: number): string {
  const meshes: { triangles: number; what: string }[] = [];
  room.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    const geometry = mesh.geometry;
    const triangles = (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;
    const material = mesh.material as LitMaterial;
    const colour = material.color ? `#${material.color.getHexString()}` : '-';
    meshes.push({ triangles, what: `${mesh.name || mesh.parent?.name || '?'} ${colour}${mesh.visible ? ''
      : ' (hidden)'}` });
  });
  meshes.sort((a, b) => b.triangles - a.triangles);
  return meshes.slice(0, count).map((mesh) => `${Math.round(mesh.triangles)} ${mesh.what}`).join('; ');
}

/** The engine's draws and triangles of the frame just drawn. */
function drawnNow(): { draws: number; triangles: number } {
  const stats = RUST.bridge?.stats;
  return { draws: stats?.draws ?? 0, triangles: stats?.triangles ?? 0 };
}

/** The view's frames gone still: the fewer triangles a chess set across the room is drawn from made (`detailMade`: a
 *  view was counted with its set whole in one run and not in the next, 317 thousand triangles and 411), no pipeline
 *  still compiling, whose draws are left out, and the hero stood long enough to be merged. */
async function goneStill(lab: Lab): Promise<void> {
  await detailMade(lab);
  await compiledFirst(lab);
  await lab.step(STILL_FRAMES);
}

/** The shop's room's group, shown. */
function shopRoom(): Node {
  const room = builtRoom('merchant').group;
  room.updateMatrixWorld(true);
  return room;
}

/** The hero stood at a place of the room's frame, facing `facing`. */
async function standIn(lab: Lab, x: number, z: number, facing: number): Promise<void> {
  const world = shopRoom().localToWorld(new Vec3(x, 0, z));
  await stand(lab, [world.x, world.z], facing);
}

/** The room's folk: each of its children with a skinned body in it (Odo). */
function folkIn(room: Node): Node[] {
  return room.children.filter((child) => {
    let skinned = false;
    child.traverse((object) => { skinned ||= (object as SkinnedMesh).isSkinnedMesh === true; });
    return skinned;
  });
}

/** Each close-up pictured, the hero turned for it by the door. */
async function closeUps(lab: Lab, shots: string[]): Promise<Pictured[]> {
  const room = shopRoom();
  const moments: Pictured[] = [];
  // (the hero and Odo out of them: stood by the door, he came between a close-up's camera and what it framed, and Odo
  // behind his desk stood before the showpiece sword)
  const hidden = [lab.model.root, ...folkIn(room)];
  for (const closeUp of CLOSE_UPS) {
    if (shots.length && !shots.some((name) => closeUp.label.includes(name))) continue;
    await standIn(lab, 0, 0, closeUp.facing);
    const at = room.localToWorld(new Vec3(...closeUp.at));
    const view: ViewName = 'back';
    const shown = hidden.map((object) => object.visible);
    for (const object of hidden) object.visible = false;
    moments.push(lab.picture(closeUp.label, [view], [], { at, distance: closeUp.distance }));
    hidden.forEach((object, i) => { object.visible = shown[i]; });
  }
  return moments;
}

/** The shop as the player sees it from a stand, over the shoulder and from above, with what each frame drew. */
async function asSeen(lab: Lab, place: Stand, lines: string[], moments: Pictured[]): Promise<number[]> {
  await standIn(lab, place.at[0], place.at[1], place.facing);
  const drawn: number[] = [];
  for (const view of ['third', 'top'] as const) {
    await viewAs(lab, view);
    await goneStill(lab);
    moments.push(await lab.screen(`${place.label}-${view}`));
    const frame = drawnNow();
    lines.push(`${place.label} ${view === 'top' ? 'from above' : 'over the shoulder'}: `
      + `${frame.draws} draws, ${frame.triangles} triangles`);
    drawn.push(frame.draws, frame.triangles);
  }
  await viewAs(lab, 'third');
  return drawn;
}

/** What the room's groups recorded under `key` (none on a tree from before it), each a copy its own. */
function recordedIn<T extends { points?: Float32Array }>(room: Node, key: 'hung' | 'rests'): T[] {
  const found: T[] = [];
  room.traverse((object) => {
    const records = object.userData[key] as T[] | undefined;
    if (records) found.push(...records.map((record) => ({ ...record, points: record.points?.slice() })));
  });
  return found;
}

/** The materials the room's walls are drawn in (`userData.shell`; none on a tree from before it). */
function shellOf(room: Node): Material[] {
  let shell: Material[] = [];
  room.traverse((object) => {
    if (object.userData.shell) shell = object.userData.shell as Material[];
  });
  return shell;
}

/** Each hung thing read against its wall, each resting thing down onto what holds it. */
function readHung(hung: Hung[], rests: Resting[], shell: Material[], rays: RoomRays, lines: string[],
  problems: string[]): void {
  const withPoints = hung.filter((thing) => thing.points);
  if (withPoints.length === 0 || shell.length === 0) {
    lines.push('hung things: none recorded with their points (a tree from before they were kept)');
    return;
  }
  const readings = withPoints.map((thing) => readAgainstWall(thing, shell, rays));
  const shown = readings.map((reading) => `${reading.name} ${cm(reading.nearest)} (deepest ${cm(reading.deepest)})`);
  lines.push(`hung things, nearest what's behind them (cm): ${shown.join(', ')}`);
  for (const reading of readings) {
    if (reading.read === 0) problems.push(`${reading.name}: no wall found behind it`);
    else if (reading.nearest > FLUSH) problems.push(`${reading.name} stands ${cm(reading.nearest)} cm off its wall`);
    if (reading.deepest < -INTO) {
      problems.push(`${reading.name} goes ${cm(-reading.deepest)} cm into its wall (${reading.against})`);
    }
  }
  const resting = rests.filter((thing) => thing.points);
  const drops = resting.map((thing) => ({ name: thing.name, drop: dropOnto(thing, rays) }));
  const most = drops.reduce((worst, thing) => (thing.drop > worst.drop ? thing : worst), { name: 'none', drop: 0 });
  lines.push(`resting things: ${drops.length}, each on what holds it within ${cm(most.drop)} cm (the furthest: ${
    most.name})`);
  for (const thing of drops) {
    if (thing.drop > CONTACT) problems.push(`${thing.name} rests on nothing that holds it (${cm(
      thing.drop)} cm over it)`);
  }
}

/** The shop's costs read against `SHOP_BUDGET`. */
function readCosts(drawn: number[], room: GeometryCost, lines: string[], problems: string[]): void {
  const draws = Math.max(...drawn.filter((_, i) => i % 2 === 0));
  const triangles = Math.max(...drawn.filter((_, i) => i % 2 === 1));
  const megabytes = room.bytes / 1e6;
  lines.push(`the room's own geometry: ${Math.round(room.triangles)} triangles, ${megabytes.toFixed(
    1)} MB of vertices`);
  if (draws > SHOP_BUDGET.draws) problems.push(`the shop draws ${draws} times (budget ${SHOP_BUDGET.draws})`);
  if (triangles > SHOP_BUDGET.triangles) problems.push(`the shop draws ${triangles} triangles (budget ${
    SHOP_BUDGET.triangles})`);
  if (room.triangles > SHOP_BUDGET.roomTriangles) {
    problems.push(`the room is ${Math.round(room.triangles)} triangles (budget ${SHOP_BUDGET.roomTriangles})`);
  }
  if (megabytes > SHOP_BUDGET.roomMegabytes) {
    problems.push(`the room's vertices are ${megabytes.toFixed(1)} MB (budget ${SHOP_BUDGET.roomMegabytes})`);
  }
}

/** The canary's plants on the records: the first hung thing with its points moved off its wall, the last into it, and
 *  the first resting thing lifted off what holds it. Says which. */
function plantFaults(hung: Hung[], rests: Resting[]): { off?: string; into?: string; lifted?: string } {
  const withPoints = hung.filter((thing) => thing.points);
  const move = (thing: Hung | undefined, by: number): string | undefined => {
    if (!thing) return undefined;
    const axis = thing.axis === 'x' ? 0 : 2;
    for (let i = axis; i < thing.points!.length; i += 3) thing.points![i] += by * thing.inward;
    return thing.name;
  };
  const off = move(withPoints[0], CANARY_OFF);
  const into = withPoints.length > 1 ? move(withPoints[withPoints.length - 1], -CANARY_INTO) : undefined;
  const lifting = rests.find((thing) => thing.points);
  if (lifting) for (let i = 1; i < lifting.points!.length; i += 3) lifting.points![i] += CANARY_LIFT;
  return { off, into, lifted: lifting?.name };
}

/** A ball of about `CANARY_TRIANGLES` triangles stood in the room (the canary's plant). */
function plantBall(room: Node): Mesh {
  const segments = Math.round(Math.sqrt(CANARY_TRIANGLES / 2));
  const ball = new Mesh(shapes.sphere(0.3, segments, segments), new LitMaterial());
  ball.position.set(0, 0.5, 1.2);
  room.add(ball);
  return ball;
}

export async function shop(lab: Lab, options: ShopOptions): Promise<Report> {
  holdShopClock(SHOP_DAY);
  try {
    return await readShop(lab, options);
  } finally {
    holdShopClock(null);
  }
}

/** The shop pictured, costed and read, stocked for the day held. */
async function readShop(lab: Lab, options: ShopOptions): Promise<Report> {
  await toVillage(lab);
  // The room worker runs on the browser clock. Give it time to deliver a cold shop before timing the doorway.
  const clock = window.__labClock, started = clock.realNow();
  const ready = readyEveryRoom(['merchant']);
  while (!everyRoomReady(['merchant'])) {
    if (clock.realNow() - started > 45000) throw new Error('The shop worker did not deliver the room');
    await lab.step(3);
    await clock.realFrame();
  }
  await ready;
  lab.drawing = true;
  enterRoom('merchant');
  await lab.until(() => G.arena.room === 'merchant', 600, 'shop: the shop never opened');
  await viewAs(lab, 'third');
  const room = shopRoom();
  const lines: string[] = [];
  const problems: string[] = [];
  const ball = options.canary ? plantBall(room) : null;
  const moments = await closeUps(lab, options.shots);
  // (a few close-ups asked for: they alone, the readings' thousands of rays left to a run of their own)
  if (options.shots.length && !options.shots.includes('none')) return { text: '', problems, moments };
  const drawn = [
    ...await asSeen(lab, OVER_THE_SHOULDER, lines, moments),
    ...await asSeen(lab, IN_THE_ROOM, lines, moments),
  ];
  readyToWeigh(room);
  for (const { name, cost } of partsOf(room).slice(0, PARTS_SAID)) {
    lines.push(`${name}: ${Math.round(cost.triangles)} triangles, ${(cost.bytes / 1e6).toFixed(2)} MB`);
  }
  lines.push(`the heaviest meshes: ${heaviest(room, HEAVIEST)}`);
  if (ARMS) lines.push(`each thing's triangles: ${eachThing(ARMS)}`);
  const hung = recordedIn<Hung>(room, 'hung'), rests = recordedIn<Resting>(room, 'rests');
  const shell = shellOf(room), rays = new RoomRays(room);
  if (!options.canary) {
    readCosts(drawn, costOf(room), lines, problems);
    const began = window.__labClock.realNow();
    readHung(hung, rests, shell, rays, lines, problems);
    const corners = [...hung, ...rests].reduce((sum, thing) => sum + thing.points!.length / 3, 0);
    const places = [...hung, ...rests].reduce((sum, thing) => sum + pointsOf(thing.points!).length, 0);
    const took = (window.__labClock.realNow() - began) / 1000;
    lines.push(`read from ${places} places of ${corners} corners in ${took.toFixed(1)} s`);
    return { text: lines.join('\n'), problems, moments };
  }
  const planted: string[] = [];
  readCosts(drawn, costOf(room), lines, planted);
  const plants = plantFaults(hung, rests);
  readHung(hung, rests, shell, rays, lines, planted);
  ball?.removeFromParent();
  const found = (name: string | undefined, word: string): boolean =>
    !name || planted.some((problem) => problem.startsWith(name) && problem.includes(word));
  const caught = {
    ball: planted.some((problem) => problem.includes('triangles')),
    off: found(plants.off, 'off its wall'),
    into: found(plants.into, 'into its wall'),
    lifted: found(plants.lifted, 'rests on nothing'),
  };
  const said = (seen: boolean): string => (seen ? 'found' : 'unseen');
  lines.push(`canary: a ball of ${CANARY_TRIANGLES} triangles ${said(caught.ball)}; ${plants.off ?? 'nothing'} moved `
    + `${CANARY_OFF * 100} cm off its wall ${said(caught.off)}; ${plants.into ?? 'nothing'} ${CANARY_INTO
      * 100} cm into it `
    + `${said(caught.into)}; ${plants.lifted ?? 'nothing'} lifted ${CANARY_LIFT * 100} cm ${said(caught.lifted)}`);
  if (Object.values(caught).some((seen) => !seen)) problems.push('canary: a planted fault went unseen');
  return { text: lines.join('\n'), problems, moments };
}
