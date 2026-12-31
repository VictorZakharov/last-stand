// `lab village --only grassNotThroughProps`: no blade of the meadow's grass through what stands on it (from play,
// "grass grows through logs", and the lamp posts' feet; then from the owner, "let grass be closer to props, like real
// life. Just not going through them"). The grass is held under the lowest solid over where each part of a blade is,
// from a map made at build (`solidsOver` in src/world/meadowSolids.ts); this reads that map against the props as three
// meets them. Over every footprint the village keeps bodies off (its obstacles: the seat logs, the lamps, the rack,
// the trees...) and the posts that stand in the grass without one (the notice board's, the yard's corners and gate),
// rays come straight down every 5 cm at what's built, as a raycast meets it (`rayChunks`): wherever a ray meets a
// solid under `SOLID_RANGE` over ground the grass grows on (the meadow's mask, as the blades read it), the map must
// hold a solid there no higher than the ray met. What comes to the forge's lawn after the grass is grown, the spare
// crates and the hay crib its donkey's crew brings, is read once they're there. Pictured close to at noon by those, a
// seat log, a street lamp and the notice board, the grass growing up to each, and the campfire's ring of stones
// close to by day and by night. `canary` takes one prop out of the map,
// which must be found.
import {
  Box3, DataTexture, InstancedMesh, Mat4, Mesh, Node, Raycaster, SkinnedMesh, Texture, Vec2, Vec3,
} from './sceneApi.ts';
import type { Hit } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { CAMPFIRE, NOTICE, YARD, yardToWorld } from '../../../src/data/village';
import { holdHour } from '../../../src/game/clock';
import { LAMPS } from '../../../src/world/village';
import { RUINS_WAKE } from '../../../src/world/trials/stairWake';
import { rayChunks } from './rayChunks';
import { groundHeight } from '../../../src/world/ground';
import { faceCamera, viewMode } from '../../../src/core/renderer';
import { viewBy } from './villageHallCull';
import { faultsSoFar } from '../../../src/engine/said';
import { CROWD_LAYER, HERO_SHADOW_LAYER } from '../../../src/core/layers';
import type { LightsChecked } from './villageLights';
import { untilInRealTime } from './villageWaits';

/** The game's modules this measures, loaded as it runs: an `--ab` against a commit from before the grass's map (main
 *  before #679) has neither, and takes its pictures alone. */
type Solids = typeof import('../../../src/world/meadowSolids');
type Culling = typeof import('../../../src/world/culling');
interface Game { solids: Solids; culling: Culling }

/** The modules, or null on a commit without the grass's map. */
async function gameModules(): Promise<Game | null> {
  // (found by Vite as it serves this module: one a commit hasn't got is no entry, and nothing is asked for it; asked
  // for by its address, its 404 was a page error that failed main's side of every --ab)
  const solidsFound = import.meta.glob<Solids>('../../../src/world/meadowSolids.ts');
  const cullingFound = import.meta.glob<Culling>('../../../src/world/culling.ts');
  const solidsLoad = Object.values(solidsFound)[0];
  const cullingLoad = Object.values(cullingFound)[0];
  if (!solidsLoad || !cullingLoad) return null;
  const solids = await solidsLoad();
  const culling = await cullingLoad();
  return 'instancesAsBuilt' in culling ? { solids, culling } : null;
}

/** What the forge's crew stands on the lawn once it has come, or none on a commit from before it. */
async function broughtLater(lab: Lab): Promise<Foot[]> {
  const plans = import.meta.glob<typeof import('../../../src/data/swordPickup')>('../../../src/data/swordPickup.ts');
  const crews = import.meta.glob<typeof import('../../../src/game/swordPickup')>('../../../src/game/swordPickup.ts');
  const planLoad = Object.values(plans)[0];
  const crewLoad = Object.values(crews)[0];
  if (!planLoad || !crewLoad) return [];
  const { HAY, STACK } = await planLoad();
  const { pickupNow } = await crewLoad();
  await untilInRealTime(lab, () => !!pickupNow.pickup, CREW_FRAMES);
  if (!pickupNow.pickup) throw new Error("lab: village: the forge's crew never came");
  return [
    { x: STACK.x, z: STACK.z, r: CRATE_REACH, what: "the forge's spare crates" },
    { x: HAY.crib.x, z: HAY.crib.z, r: Math.hypot(...HAY.crib.half), what: "the forge's hay crib" },
  ];
}

/** how many frames the forge's crew has to come (it's built behind the lobby), and how far a crate reaches (m) */
const CREW_FRAMES = 1200;
const CRATE_REACH = 0.6;
/** the mask's reading under which no blade roots (meadow.ts: `smoothstep(0.3, 0.7, grows)`) */
const ROOTS_FROM = 0.3;
/** how far apart the rays come down over a footprint (m), and from how high */
const RAY_APART = 0.05;
const RAY_FROM = 3;
/** a solid this near the ground is the ground (m: the paving's top, the sward's) */
const GROUND_UP = 0.03;
/** how much higher than a ray met it the map may hold a solid (m: a byte's step and the cell's slope) */
const MAP_SLACK = 0.03;
/** the half width of a post standing in the grass without an obstacle (m) */
const POST_HALF = 0.1;
/** the fewest points under a prop the rays must meet, or nothing was measured */
const LEAST_UNDER = 500;
/** the hour pictured, and how far off each spot its pictures stand (m) */
const NOON = 12;
const PICTURE_FROM = [2.6, 1.6];
/** the hero's facing the pictures are turned by (rad): the `above` close-up then looks north, from the square's side,
 *  whatever way the boot faced him */
const PICTURE_FACING = -0.35;
/** the hours the grass by the props is pictured over the shoulder at (a review's own was by night) */
const SEEN_AT = [0, 12];
/** where round the campfire its seat logs lie (rad: village.ts `buildBenches`) */
const SEAT_LOGS = [0.4, 2.3, 4.2];
/** the hours the campfire's stones are pictured at, and how far off (m) */
const STONES_AT = [12, 0];
const STONES_FROM = 3;
/** how far off a seat log's foot its low close-up stands (m) */
const LOW_FROM = 1.1;

/** the game's modules, as this run loaded them */
let game: Game;
const SOLID_CELL = (): number => game.solids.SOLID_CELL;
const SOLID_RANGE = (): number => game.solids.SOLID_RANGE;

/** A footprint on the ground: its middle, its radius (m) and what it is. */
interface Foot { x: number; z: number; r: number; what: string }

/** The grass's mask as its blades read it (the red of its softened texture), and the map of solids over it. */
interface Maps {
  mask: Float32Array;
  maskSide: number;
  solids: Uint8Array;
  solidsSide: number;
  half: number;
}

/** The mask's pixels: a canvas where the page painted it, bytes where the worker did (`MeadowMask.fromPrebuilt`). */
function maskPixels(texture: Texture): { side: number; pixels: ArrayLike<number> } {
  const image = texture.image as HTMLCanvasElement | { width: number; data: Uint8Array };
  if ('data' in image) return { side: image.width, pixels: image.data };
  const side = image.width;
  return { side, pixels: image.getContext('2d')!.getImageData(0, 0, side, side).data };
}

/** The meadow's two maps, read once. */
function readMaps(): Maps {
  const meadow = G.arena.village!.meadow;
  const half = (meadow.userData.mask as { half: number }).half;
  const { side: maskSide, pixels } = maskPixels(meadow.userData.maskTexture as Texture);
  const mask = new Float32Array(maskSide * maskSide);
  for (let i = 0; i < mask.length; i++) mask[i] = pixels[i * 4] / 255;
  const solidsTexture = meadow.userData.solids as DataTexture;
  const solids = (solidsTexture.image.data as Uint8Array).slice();
  return { mask, maskSide, solids, solidsSide: solidsTexture.image.width, half };
}

/** The mask at (x, z) as a linear filter reads it between texels (rows run with z). */
function maskAt(maps: Maps, x: number, z: number): number {
  const side = maps.maskSide;
  const u = ((x + maps.half) / (maps.half * 2)) * side - 0.5;
  const v = ((z + maps.half) / (maps.half * 2)) * side - 0.5;
  const u0 = Math.floor(u);
  const v0 = Math.floor(v);
  const texel = (col: number, row: number): number =>
    maps.mask[Math.max(0, Math.min(side - 1, row)) * side + Math.max(0, Math.min(side - 1, col))];
  const top = texel(u0, v0) * (1 - (u - u0)) + texel(u0 + 1, v0) * (u - u0);
  const bottom = texel(u0, v0 + 1) * (1 - (u - u0)) + texel(u0 + 1, v0 + 1) * (u - u0);
  return top * (1 - (v - v0)) + bottom * (v - v0);
}

/** The cell of the solids' map over (x, z), or -1 off it. */
function solidCell(maps: Maps, x: number, z: number): number {
  const col = Math.floor((x + maps.half) / SOLID_CELL());
  const row = Math.floor((z + maps.half) / SOLID_CELL());
  if (col < 0 || row < 0 || col >= maps.solidsSide || row >= maps.solidsSide) return -1;
  return row * maps.solidsSide + col;
}

/** The lowest solid the map holds over (x, z) (m; `SOLID_RANGE` where it holds none). */
function solidAt(maps: Maps, x: number, z: number): number {
  const cell = solidCell(maps, x, z);
  return cell < 0 ? SOLID_RANGE() : (maps.solids[cell] / 255) * SOLID_RANGE();
}

/** The posts standing in the grass that keep no bodies off: the notice board's two, the yard's corners and gate. */
function posts(): Foot[] {
  const feet: Foot[] = [];
  const cos = Math.cos(NOTICE.facing);
  const sin = Math.sin(NOTICE.facing);
  for (const side of [-1, 1]) {
    const x = side * 0.9;
    feet.push({ x: NOTICE.x + x * cos, z: NOTICE.z - x * sin, r: POST_HALF, what: 'a notice board post' });
  }
  const { halfX, halfZ, gate, gateAt } = YARD;
  const corners: [number, number][] = [[-halfX, -halfZ], [halfX, -halfZ], [halfX, halfZ], [-halfX, halfZ]];
  for (const [x, z] of corners) {
    const [wx, wz] = yardToWorld(x, z);
    feet.push({ x: wx, z: wz, r: POST_HALF, what: "a yard's corner post" });
  }
  for (const side of [-1, 1]) {
    const [wx, wz] = yardToWorld(gateAt + side * gate, -halfZ);
    feet.push({ x: wx, z: wz, r: POST_HALF + 0.03, what: "the yard's gate post" });
  }
  return feet;
}

/** The meadow records fixed obstacles and posts. A delivery adds moving collision circles too:
 *  the smith's boot is allowed to step on grass. His spare crates and the crib are fixed and
 *  also get their own rays in broughtLater, even if the crew arrives after this snapshot. */
function footprints(): Foot[] {
  const obstacles = G.arena.village!.obstacles.filter((o) => !o.moves).map((o) => ({
    x: o.x, z: o.z, r: o.r, what: `an obstacle ${o.r.toFixed(2)} m round`,
  }));
  return [...obstacles, ...posts()];
}

/** Whether `mesh` is drawn as something solid, as the player sees it: its colour and depth written, nothing cut out
 *  of it. The lab's own rule, not the game's (`solid` in meadowSolids.ts): read by the game's, the check passed by the
 *  seat logs the game's rule left out of the map, which drew blades up through their tops ("Not fixed", #679). */
function drawnSolid(mesh: Mesh): boolean {
  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  return materials.every((m) => m.visible && m.colorWrite && m.depthWrite && m.alphaTest === 0);
}

/** What's built in the village as the grass's map is made of it, low enough to meet: shown, opaque meshes standing
 *  still but the meadow's own, each instance of an instanced one a mesh of its
 * own, the merged ones cut into chunks for rays. */
function builtMeshes(): Mesh[] {
  const village = G.arena.village!;
  const plain: Mesh[] = [];
  const instances: Mesh[] = [];
  const matrix = new Mat4();
  village.meadow.parent!.traverseVisible((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh || !mesh.geometry?.attributes.position || !drawnSolid(mesh)) return;
    // (what moves stands nowhere for good: the heroes, the yard's dummies, the chest's lid)
    if (
      (mesh as SkinnedMesh).isSkinnedMesh ||
      mesh.layers.isEnabled(CROWD_LAYER) ||
      mesh.layers.isEnabled(HERO_SHADOW_LAYER)
    )
      return;
    for (let up: Node | null = mesh; up; up = up.parent) {
      if (up === village.meadow) return;
    }
    const instanced = mesh as InstancedMesh;
    if (!instanced.isInstancedMesh) {
      plain.push(mesh);
      return;
    }
    // (as built: culled in cells, its instances are packed by what the last render showed)
    const built = game.culling.instancesAsBuilt(instanced);
    for (let at = 0; at < built.length; at += 16) {
      const one = new Mesh(mesh.geometry, mesh.material);
      one.matrixAutoUpdate = false;
      one.name = `${meshName(instanced)} instanced`;
      one.matrixWorld.copy(mesh.matrixWorld).multiply(matrix.fromArray(built, at));
      instances.push(one);
    }
  });
  return [...rayChunks(plain), ...instances].filter((mesh) => boxOf(mesh).min.y < SOLID_RANGE());
}

/** `mesh`'s box in the world, made once. */
const boxes = new WeakMap<Mesh, Box3>();
function boxOf(mesh: Mesh): Box3 {
  let box = boxes.get(mesh);
  if (!box) {
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    box = mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld);
    boxes.set(mesh, box);
  }
  return box;
}

/** The meshes whose box reaches over `foot`. */
function meshesOver(meshes: Mesh[], foot: Foot): Mesh[] {
  return meshes.filter((mesh) => {
    const box = boxOf(mesh);
    return box.min.x <= foot.x + foot.r && box.max.x >= foot.x - foot.r && box.min.z <= foot.z + foot.r
      && box.max.z >= foot.z - foot.r;
  });
}

/** A point under a prop: where a ray came down, the lowest solid it met there under `SOLID_RANGE`, which foot. */
interface Under { x: number; z: number; met: number; foot: Foot; by: string; hit: Hit }

/** The points of each footprint where a ray down meets a solid under `SOLID_RANGE`, over ground grass grows on. */
function pointsUnder(maps: Maps, feet: Foot[], meshes: Mesh[]): Under[] {
  const ray = new Raycaster();
  const down = new Vec3(0, -1, 0);
  const from = new Vec3();
  const under: Under[] = [];
  for (const foot of feet) {
    const near = meshesOver(meshes, foot);
    const steps = Math.ceil(foot.r / RAY_APART);
    for (let i = -steps; i <= steps; i++) {
      for (let k = -steps; k <= steps; k++) {
        const x = foot.x + i * RAY_APART;
        const z = foot.z + k * RAY_APART;
        if (Math.hypot(x - foot.x, z - foot.z) > foot.r) continue;
        if (maskAt(maps, x, z) <= ROOTS_FROM) continue;
        ray.set(from.set(x, RAY_FROM, z), down);
        const hits = ray
          .intersectObjects(near, false)
          .filter(hit => hit.point.y > GROUND_UP && hit.point.y < SOLID_RANGE());
        if (!hits.length) continue;
        const lowest = hits.reduce((a, b) => (a.point.y < b.point.y ? a : b));
        under.push({ x, z, met: lowest.point.y, foot, by: meshName(lowest.object as Mesh), hit: lowest });
      }
    }
  }
  return under;
}

/** How many of `under` each mesh met. */
function countBy(under: Under[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const point of under) counts.set(point.by, (counts.get(point.by) ?? 0) + 1);
  return counts;
}

/** A mesh's name for a line: its own or its nearest parent's, and its material's. */
function meshName(mesh: Mesh): string {
  const path: string[] = [];
  for (let up: Node | null = mesh; up && path.length < 4; up = up.parent) path.push(up.name || up.type);
  return path.join(' < ');
}

/** The points where the map holds no solid as low as the ray met: a blade could stand up through it there. */
function through(maps: Maps, under: Under[]): Under[] {
  return under.filter((point) => solidAt(maps, point.x, point.z) > point.met + MAP_SLACK);
}

/** The triangle a ray met, its corners in the world (m): which of a merged mesh's parts it's of. */
function triangleMet({ object, face }: Hit): string {
  if (!face) return 'no triangle';
  const position = (object as Mesh).geometry.attributes.position;
  const corners = [face.a, face.b, face.c].map((at) =>
    new Vec3().fromBufferAttribute(position, at).applyMatrix4(object.matrixWorld));
  return corners.map((corner) => `(${corner.toArray().map((part) => part.toFixed(3)).join(', ')})`).join(' ');
}

/** Each footprint with grass through it, on a line: how many of its points, the worst. */
function throughLines(maps: Maps, missed: Under[]): string[] {
  const byFoot = new Map<Foot, Under[]>();
  for (const point of missed) byFoot.set(point.foot, [...(byFoot.get(point.foot) ?? []), point]);
  return [...byFoot].map(([foot, points]) => {
    const worst = points.reduce((a, b) => (solidAt(maps, a.x, a.z) - a.met > solidAt(maps, b.x, b.z) - b.met ? a : b));
    return `${foot.what} at (${foot.x.toFixed(1)}, ${foot.z.toFixed(1)}): ${points.length} points, the worst a solid `
      + `met at ${worst.met.toFixed(2)} m (${worst.by}) with the map at `
      + `${solidAt(maps, worst.x, worst.z).toFixed(2)} m, `
      + `at (${worst.x.toFixed(2)}, ${worst.z.toFixed(2)}) on the triangle ${triangleMet(worst.hit)}`;
  });
}

/** `maps` with the solids under `foot` taken out (the canary). */
function withoutFoot(maps: Maps, foot: Foot): Maps {
  const solids = maps.solids.slice();
  const reach = foot.r + SOLID_CELL();
  for (let x = foot.x - reach; x <= foot.x + reach; x += SOLID_CELL() / 2) {
    for (let z = foot.z - reach; z <= foot.z + reach; z += SOLID_CELL() / 2) {
      const cell = solidCell(maps, x, z);
      if (cell >= 0) solids[cell] = 255;
    }
  }
  return { ...maps, solids };
}

/** The spots pictured close to: what the forge's crew brought, a seat log, the street lamp nearest the campfire and the
 *  notice board. */
function picturedSpots(later: Foot[] = []): { label: string; at: Vec3 }[] {
  const lamps = G.arena.village!.obstacles.filter(
    o => Math.abs(o.h - LAMPS.high) < 1e-6 && Math.abs(o.r - 0.35) < 1e-6
  );
  const fire = new Vec2(CAMPFIRE[0], CAMPFIRE[1]);
  const away = (o: { x: number; z: number }): number => fire.distanceTo(new Vec2(o.x, o.z));
  const nearest = lamps.sort((a, b) => away(a) - away(b))[0];
  // (each of the campfire's three seat logs: blades stood through one alone in a review's picture)
  const logs = SEAT_LOGS.map((angle, k) => ({
    label: `seat log ${k + 1} by the campfire`,
    at: new Vec3(CAMPFIRE[0] + Math.cos(angle) * 2.2, 0.2, CAMPFIRE[1] + Math.sin(angle) * 2.2),
  }));
  const crates = later.map(({ what, x, z }) => ({ label: what, at: new Vec3(x, 0.3, z) }));
  const spots = [...crates, ...logs, { label: 'the notice board', at: new Vec3(NOTICE.x, 0.3, NOTICE.z) }];
  if (nearest) spots.push({ label: 'a street lamp', at: new Vec3(nearest.x, 0.3, nearest.z) });
  return spots;
}

/** The pictures: the grass by each prop close to at noon, and the campfire's stones by day and by night. */
async function pictures(lab: Lab, later: Foot[] = []): Promise<Pictured[]> {
  const facing = lab.player.facing;
  lab.player.facing = PICTURE_FACING;
  holdHour(NOON);
  await lab.step(2);
  // (from above alone: the low close-ups stood in the grass, a wall of blades before the camera)
  const moments: Pictured[] = picturedSpots(later).flatMap((spot) => PICTURE_FROM.map((distance) =>
    lab.picture(`${spot.label}, ${distance} m off`, ['above'], [], { at: spot.at, distance })));
  const stones = new Vec3(CAMPFIRE[0], 0.1, CAMPFIRE[1]);
  for (const hour of STONES_AT) {
    holdHour(hour);
    await lab.step(2);
    moments.push(
      lab.picture(`the campfire's stones at ${hour}h`, ['above', 'plan'], [], { at: stones, distance: STONES_FROM })
    );
  }
  // (each seat log close to and low, from the grass's side, by night and by day: a review's own angle, its foot where
  // the grass held flat under it flickered against the ground)
  for (const hour of SEEN_AT) {
    holdHour(hour);
    await lab.step(2);
    SEAT_LOGS.forEach((angle, k) => {
      // (the close-up turned by his facing, 0 along +z: the camera stands out on the grass's side of the log, as the
      // review's did; on the fire's side the ground is bare)
      lab.player.facing = Math.atan2(Math.cos(angle), Math.sin(angle));
      const log = new Vec3(CAMPFIRE[0] + Math.cos(angle) * 2.2, 0.1, CAMPFIRE[1] + Math.sin(angle) * 2.2);
      moments.push(
        lab.picture(`seat log ${k + 1}'s foot, low, at ${hour}h`, ['front', 'above'], [], {
          at: log,
          distance: LOW_FROM,
        })
      );
    });
  }
  lab.player.facing = facing;
  holdHour(null);
  return moments;
}

/** how far from a prop the hero stands to see it as a player does (m), and the frames he settles in */
const STAND_OFF = 1.1;
const SETTLE = 15;

/** Where the hero stands to see each prop in the lobby's own view: beside each seat log, a street lamp, the board. */
function stands(): { what: string; x: number; z: number; lookX: number; lookZ: number }[] {
  const out = SEAT_LOGS.map((angle, k) => ({
    what: `seat log ${k + 1}`,
    x: CAMPFIRE[0] + Math.cos(angle) * (2.2 + STAND_OFF),
    z: CAMPFIRE[1] + Math.sin(angle) * (2.2 + STAND_OFF),
    lookX: CAMPFIRE[0] + Math.cos(angle) * 2.2,
    lookZ: CAMPFIRE[1] + Math.sin(angle) * 2.2,
  }));
  const lamp = picturedSpots().find(spot => spot.label === 'a street lamp');
  if (lamp)
    out.push({ what: 'a street lamp', x: lamp.at.x + STAND_OFF, z: lamp.at.z, lookX: lamp.at.x, lookZ: lamp.at.z });
  out.push({
    what: 'the notice board',
    x: NOTICE.x + Math.sin(NOTICE.facing) * 1.6,
    z: NOTICE.z + Math.cos(NOTICE.facing) * 1.6,
    lookX: NOTICE.x,
    lookZ: NOTICE.z,
  });
  return out;
}

/** Each seat log over the shoulder as the player sees it, by night and by day: the page's own screenshot, which the
 *  engine's canvas gives where a picture of the frame read back can't (its pictures came out black), so the grass by
 *  the logs is seen however it's drawn. */
async function seatLogsSeen(lab: Lab): Promise<Pictured[]> {
  const moments: Pictured[] = [];
  const was = viewMode();
  await viewBy(lab, 'third');
  for (const stand of stands().filter((s) => s.what.startsWith('seat log'))) {
    G.player.walkTo = null;
    G.player.place(new Vec3(stand.x, groundHeight(stand.x, stand.z), stand.z), 0);
    faceCamera(Math.atan2(stand.lookX - stand.x, stand.lookZ - stand.z));
    await lab.step(SETTLE);
    for (const hour of SEEN_AT) {
      holdHour(hour);
      await lab.step(2);
      moments.push(await lab.screen(`beside ${stand.what}, over the shoulder at ${hour}h`, []));
    }
  }
  holdHour(null);
  await viewBy(lab, was);
  return moments;
}

/** Where the rubble rests once the ruins open, even when the preceding check left the stair asleep. */
async function underRubble(lab: Lab, maps: Maps): Promise<Under[]> {
  const { stair, isOpen } = RUINS_WAKE;
  if (!stair) throw new Error('lab: village: no sunken stair');
  try {
    RUINS_WAKE.isOpen = () => true;
    await lab.step(2);
    stair.node.updateMatrixWorld(true);
    // Keep the positions for the report after the stair returns to its previous state.
    const stones = stair.rubbleAside.map(({ mesh }) => {
      const stone = new Mesh(mesh.geometry, mesh.material);
      stone.name = 'stair rubble at rest';
      stone.matrixAutoUpdate = false;
      stone.matrixWorld.copy(mesh.matrixWorld);
      return stone;
    });
    const feet = stones.map((stone) => {
      const box = boxOf(stone), { x, z } = box.getCenter(new Vec3());
      return { x, z, r: Math.hypot(box.max.x - x, box.max.z - z), what: stone.name };
    });
    const under = pointsUnder(maps, feet, stones);
    if (!under.length) throw new Error('lab: village: no ray met the rubble beside the open stair');
    return under;
  } finally {
    RUINS_WAKE.isOpen = isOpen;
    await lab.step(2);
  }
}

/** No blade through anything standing on the meadow, the grass up to it; pictures close to. */
export async function grassNotThroughProps(lab: Lab, canary: boolean): Promise<LightsChecked> {
  if (G.arena.place !== 'village') throw new Error('lab: village: not in the village');
  const loaded = await gameModules();
  if (!loaded) {
    const alone = [...(await seatLogsSeen(lab)), ...(await pictures(lab))];
    return {
      lines: ['no map of what stands on the grass on this commit: pictures alone'],
      problems: [],
      caught: null,
      moments: alone,
    };
  }
  game = loaded;
  const maps = readMaps();
  const standing = footprints();
  const later = await broughtLater(lab);
  const feet = [...standing, ...later];
  const under = pointsUnder(maps, feet, builtMeshes());
  const footsMet = new Set(under.map((point) => point.foot));
  const propsMet = footsMet.size;
  const unmet = later.filter((foot) => !footsMet.has(foot));
  if (unmet.length) throw new Error(`lab: village: no ray met ${unmet.map(({ what }) => what).join(' or ')}`);
  if (under.length < LEAST_UNDER) throw new Error(`lab: village: rays met only ${under.length} points under props`);
  const rubble = await underRubble(lab, maps);
  const missed = through(maps, [...under, ...rubble]);
  const lines = [
    `${feet.length} footprints, ${propsMet} with a prop met over grass: ${under.length} points under them, `
      + `${rubble.length} more under the rubble by the open stair, `
      + `${missed.length} where a blade could stand up through it`,
    ...throughLines(maps, missed).map((line) => `  ${line}`),
    'what the rays met: ' + [...countBy(under)].map(([by, n]) => `${by} ${n}`).join('; '),
  ];
  if (canary) {
    const foot = under[0].foot;
    const mapCaught = through(withoutFoot(maps, foot), under.filter((point) => point.foot === foot)).length > 0;
    const said = (caught: boolean): string => (caught ? 'caught' : 'missed');
    lines.push(`canary: the map's ${said(mapCaught)} (the grass drawn: not read, the engine draws it)`);
    return { lines, problems: [], caught: mapCaught, moments: [] };
  }
  // (the grass as drawn isn't read back: the engine draws it by a look of its own, `engine/looks/meadow.ts`, with no
  // depth the page can read; three's targets it was drawn into before, `grassDrawn.ts`, are gone, and the seat logs
  // are seen by the page's own screenshots instead)
  lines.push('the grass drawn: not read (the engine draws it by a look of its own)');
  const pictured = await pictures(lab, later);
  // (the low close-ups of the seat logs' feet first: the review's own angle)
  const low = pictured.filter((moment) => moment.label.includes("'s foot, low"));
  const moments = [...await seatLogsSeen(lab), ...low, ...pictured.filter((moment) => !low.includes(moment))];
  const problems = [
    ...faultsSoFar().map((said) => `the renderer hit a problem (its frames drawn nothing): ${said.slice(0, 200)}`),
    ...throughLines(maps, missed).map((line) => `grass through ${line}`),
  ];
  return { lines, problems, caught: null, moments };
}
