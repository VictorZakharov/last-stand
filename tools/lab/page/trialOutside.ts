// `lab trialzoom`'s outside: from above with the zoom out as far as it goes, how much of the frame shows what lies
// outside the Trials' cavern, read by rays through a grid over the screen at stands across the island. From play,
// zoomed out in the Stone Chamber: "when zoomed out too far, seeing junk, I think we should remove it": the eye rose
// over the walls' top (31 m) and past their sides, and the frame showed the void round the cavern, the walls' backs
// and cut tops as pale slabs, and the tunnel's outside. A ray is outside where it meets nothing, meets the cavern's
// rock on a face that looks out of the cavern, or meets anything further out than its rock reaches at its bearing.
import {
  DoubleSide, Mesh, NormalBlending, Raycaster, Vec2, Vec3, type Hit, type Material, type Node,
} from './sceneApi.ts';
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { HOUSES, type RoomId } from '../../../src/data/houses';
import { CAMERA } from '../../../src/data/balance';
import { cameraTargetZoom, faceCamera, setZoom, settleCamera } from '../../../src/core/renderer';
import { inTunnel } from '../../../src/world/trials/tunnel';
import { drawnInShadowsOnly } from '../../../src/world/culling';
import { isShown, isUnder } from './geometry';
import { rayChunks } from './rayChunks';
import { ScreenTiles } from './rayTiles';
import { builtRoom } from './roomFrame';
import { stand } from './houses';

/** the rays across and down the screen */
const ACROSS = 64;
const DOWN = 36;
/** the bearings the cavern's rock is read by round the middle */
const BEARINGS = 160;
/** how far past the rock's furthest point at its bearing a hit is outside (m) */
const PAST_ROCK = 0.5;
/** the most of the frame that may show the outside (a share) */
export const OUTSIDE_MOST = 0.005;
/** how far a ray is cast (m): past the roof and the drop */
const FAR = 500;
/** the share of the guard's reach the stands round the island stand at, and how many stand round it */
const ROUND_SHARE = 0.85;
const ROUND = 8;
/** the ways the top view is turned to look at each stand (rad: 0 north, from the way up; a middle drag turns it) */
const FACINGS = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
/** what the cavern's rock walls are named (world/trials/cavern.ts: its slices round the middle) */
const ROCK_SLICE = /^rock \d+$/;
/** the tunnel's group: the cavern's way in, which its reach runs out along where the slices leave it open */
const TUNNEL_GROUP = 'tunnel';
/** a slice's own pieces that stand free of its wall (a column at its foot): their faces look every way */
const STANDS_FREE = /^column \d+$/;
/** the chasm's water, the cavern's floor far down: a plane wider than the walls, seen past their foot through
 *  the gaps at its depth (58 m down, near black), the cave's own; read as outside, its rays at a stand by the south
 *  wall turned west moved from 6% to 0 from one zoom to the next as the gaps lined up */
const CHASM_WATER = 'water';
/** a material at least this opaque hides what's behind it */
const OPAQUE_FROM = 0.9;
/** a rock face looks out of the cavern where its normal leans out from the middle by more than this (its cosine) */
const LOOKS_OUT = 0.3;
/** the steps a view over the limit is zoomed in by, to find the outermost zoom it keeps inside at */
const FIT_STEP = 0.05;

/** What a stand's frame showed of the outside. */
export interface Outside {
  stand: string;
  at: [number, number];
  /** the way the camera looked (rad) */
  facing: number;
  share: number;
  nothing: number;
  behind: number;
  past: number;
  /** what the rays outside met, by the path of names to it, and how many met each */
  met: Map<string, number>;
  /** where it's over the limit, the outermost zoom it keeps inside the cavern at, stepped in by `FIT_STEP` */
  fits?: number;
  /** the zoom a stand in the tunnel was held to (the tunnel's own), where it isn't read */
  held?: number;
}

/** the frames the room's cut takes to follow the eye: it's cut as the frame's rooms are, before the camera is placed
 *  in that frame, so a frame after the eye is settled the cut is still the eye's before (read so, every view of
 *  `lab trialzoom` was read with the cut of the view before it, and the front's rock stood over half the frame where
 *  the game cut it away) */
const CUT_FOLLOWS = 2;

/** The camera settled where it's going and the room's cut caught up with it. */
export async function settledView(lab: Lab): Promise<void> {
  settleCamera(G.player.pos);
  await lab.step(CUT_FOLLOWS);
}

/** A stand not read. */
const unread = (stand: string, at: [number, number]): Outside =>
  ({ stand, at, facing: 0, share: 0, nothing: 0, behind: 0, past: 0, met: new Map() });

/** Whether `mesh` is seen through (a haze, a glow): what's behind it shows. */
function seenThrough(mesh: Mesh): boolean {
  const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  if (!material.depthWrite || material.blending !== NormalBlending) return true;
  return material.transparent && material.opacity < OPAQUE_FROM;
}

/** The room's shown, solid meshes, and which of them are the cavern's rock walls. */
export function roomMeshes(group: Node): { meshes: Mesh[]; rock: Set<Mesh> } {
  const meshes: Mesh[] = [];
  const rock = new Set<Mesh>();
  group.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh || !isShown(mesh) || drawnInShadowsOnly(mesh) || seenThrough(mesh)) return;
    if (isUnder(mesh, G.player.obj)) return;
    meshes.push(mesh);
    // (a slice's own rock alone: a column or a crystal on it stands free, its faces looking out seen from inside)
    if (mesh.parent && ROCK_SLICE.test(mesh.parent.name) && !STANDS_FREE.test(mesh.name)) rock.add(mesh);
  });
  return { meshes, rock };
}

/** The bin of bearing `x`, `z` round the middle. */
const binOf = (x: number, z: number): number =>
  Math.floor(((Math.atan2(x, z) + Math.PI) / (2 * Math.PI)) * BEARINGS) % BEARINGS;

/** How far out the cavern reaches at each bearing (m): its rock's, every slice's whole or cut away, and its
 *  tunnel's. Its rock's alone, the tunnel's floor and the chasm's water under its mouth read as outside: 7% of the
 *  frame by the south wall turned west at the zoom he comes in at, where the picture showed the cave. */
function rockReach(group: Node): number[] {
  const reach = new Array<number>(BEARINGS).fill(0);
  const point = new Vec3();
  group.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    let inRock = false;
    for (let node: Node | null = mesh.parent; node && node !== group; node = node.parent) {
      if (ROCK_SLICE.test(node.name) || node.name === TUNNEL_GROUP) inRock = true;
    }
    if (!inRock) return;
    mesh.updateWorldMatrix(true, false);
    const position = mesh.geometry.getAttribute('position');
    for (let at = 0; at < position.count; at++) {
      point.fromBufferAttribute(position, at).applyMatrix4(mesh.matrixWorld);
      const bin = binOf(point.x, point.z);
      reach[bin] = Math.max(reach[bin], Math.hypot(point.x, point.z));
    }
  });
  return reach;
}

/** Whether `hit` meets its mesh's face from behind. */
function fromBehind(hit: Hit, way: Vec3): boolean {
  if (!hit.face) return false;
  const normal = hit.face.normal.clone().transformDirection(meshOf(hit).matrixWorld);
  return normal.dot(way) > 0;
}

/** `work` run with the rock's materials two-sided, as rays see them, and put back after: a ray passes through a
 *  face from behind as the frame does (one-sided, it's drawn from in front alone), and a ray that went out through
 *  the walls' backs met the far rock's inner faces and was read as inside, where the frame showed the cavern from
 *  outside it (from play, zoomed out by the chamber's west rim: its walls' folds stood across the floor as slabs). */
function twoSided<T>(rock: Set<Mesh>, work: () => T): T {
  const sides = new Map<Material, Material['side']>();
  for (const mesh of rock) {
    const material = mesh.material as Material;
    if (!sides.has(material)) sides.set(material, material.side);
    material.side = DoubleSide;
  }
  try {
    return work();
  } finally {
    for (const [material, side] of sides) material.side = side;
  }
}

/** The frame as the camera stands now, read by rays: what share of it shows the outside, and how. */
function readFrame(
  stand: string, at: [number, number], facing: number, meshes: Mesh[], rock: Set<Mesh>, reach: number[],
): Outside {
  const chunks = rayChunks(meshes);
  const caster = new Raycaster();
  caster.far = FAR;
  const read: Outside = { stand, at, facing, share: 0, nothing: 0, behind: 0, past: 0, met: new Map() };
  twoSided(rock, () => castOver(caster, chunks, rock, reach, read));
  read.share = (read.nothing + read.behind + read.past) / (ACROSS * DOWN);
  return read;
}

/** The rays through the grid over the screen, each counted into `read` by what it met. */
function castOver(caster: Raycaster, chunks: Mesh[], rock: Set<Mesh>, reach: number[], read: Outside): void {
  const tiles = new ScreenTiles(chunks, G.camera);
  for (let row = 0; row < DOWN; row++) {
    for (let column = 0; column < ACROSS; column++) {
      const through = new Vec2(((column + 0.5) / ACROSS) * 2 - 1, 1 - ((row + 0.5) / DOWN) * 2);
      caster.setFromCamera(through, G.camera);
      const seen = seenAlong(tiles.hits(caster, through.x, through.y), rock, caster.ray.direction);
      if (!seen.hit) {
        read.nothing++;
      } else if (rock.has(meshOf(seen.hit)) && looksOut(seen.hit)) {
        read.behind++;
        noteMet(read, seen.hit);
      } else if (meshOf(seen.hit).name !== CHASM_WATER && beyond(reach, seen.hit.point)) {
        read.past++;
        noteMet(read, seen.hit);
      }
    }
  }
}

/** A ray outside counted by what it met: its mesh's names up the tree, the nearest first. */
function noteMet(read: Outside, hit: Hit): void {
  const names: string[] = [];
  for (let node: Node | null = meshOf(hit); node && names.length < 3; node = node.parent) {
    if (node.name) names.push(node.name);
  }
  const name = names.join(' < ') || '(unnamed)';
  read.met.set(name, (read.met.get(name) ?? 0) + 1);
}

/** The mesh a hit met: the mesh a chunk was cut from, or the mesh itself. */
export const meshOf = (hit: Hit): Mesh => (hit.object.userData.chunkOf as Mesh | undefined) ?? (hit.object as Mesh);

/** Whether `point` lies further out than the cavern reaches at its bearing. */
const beyond = (reach: number[], point: Vec3): boolean =>
  Math.hypot(point.x, point.z) > reach[binOf(point.x, point.z)] + PAST_ROCK;

/** What a ray shows: the first face it meets that's drawn (the rock's from in front alone, as the frame draws it).
 *  (A face that looks up seen past a wall's back, a wall's top, was tried as outside too: the far walls' ledges by
 *  their crystals, seen past the near wall's back from the zoom he comes in at, read 5% of a frame that showed the
 *  cave as it is.) */
function seenAlong(hits: Hit[], rock: Set<Mesh>, way: Vec3): { hit: Hit | null } {
  for (const hit of hits) {
    if (rock.has(meshOf(hit)) && fromBehind(hit, way)) continue;
    return { hit };
  }
  return { hit: null };
}

/** Whether a rock face `hit` met looks out of the cavern: its normal leaning away from the middle. Every wall's
 *  inner face looks in; one that looks out is the walls' outside, their folds seen from beyond them. Read as any
 *  rock reached through a wall's back, the far wall's inner face over the chasm counted, where the near wall's back
 *  shows the cave as it is (a fifth of the frame by the south wall at the zoom he comes in at). */
function looksOut(hit: Hit): boolean {
  if (!hit.face) return false;
  const normal = hit.face.normal.clone().transformDirection(meshOf(hit).matrixWorld);
  const out = Math.hypot(hit.point.x, hit.point.z);
  if (out < 1e-3) return false;
  return (normal.x * hit.point.x + normal.z * hit.point.z) / out > LOOKS_OUT;
}

/** The stands read in room `id`: its middle, before its stone where it has one, and round the island. */
export function standsIn(
  id: RoomId,
  stoneStand: readonly [number, number] | null
): { name: string; at: [number, number] }[] {
  const { wall } = builtRoom(id);
  const stands: { name: string; at: [number, number] }[] = [{ name: 'the middle', at: [0, 0] }];
  if (stoneStand) stands.push({ name: 'before the stone', at: [stoneStand[0], stoneStand[1]] });
  for (let k = 0; k < ROUND; k++) {
    const a = (k / ROUND) * 2 * Math.PI;
    const way = { x: Math.sin(a), z: Math.cos(a) };
    const reach = wall.reachAt(way.x, way.z) * ROUND_SHARE;
    stands.push({ name: `${Math.round((a * 180) / Math.PI)}° round`, at: [way.x * reach, way.z * reach] });
  }
  return stands;
}

/** Each stand in room `id` with the zoom out as far as it goes (`outermost`, which turns it there): what its frame
 *  showed of the outside, the worst first. */
export async function outsideFrom(
  lab: Lab, id: RoomId, stoneStand: readonly [number, number] | null, outermost: () => Promise<void>,
): Promise<Outside[]> {
  const { group } = builtRoom(id);
  const reach = rockReach(group);
  const reads: Outside[] = [];
  const most = HOUSES[id].zoom?.most ?? CAMERA.maxZoom;
  for (const { name, at } of standsIn(id, stoneStand)) {
    await stand(lab, at, Math.PI);
    await outermost();
    // (the eye where the zoom has eased to, not on its way: 60 frames left it some metres short)
    await settledView(lab);
    // (a stand round the island at the tunnel's bearing is in it, held to the tunnel's zoom: `lab trialtunnel`'s;
    // told by its zoom held, it was read whole whenever the room's own was no further out than the tunnel's)
    if (id === 'trials' && inTunnel(at[0], at[1])) {
      reads.push({ ...unread(name, at), held: cameraTargetZoom() });
      continue;
    }
    for (const facing of FACINGS) {
      faceCamera(facing);
      await settledView(lab);
      const { meshes, rock } = roomMeshes(group);
      const read = readFrame(name, at, facing, meshes, rock, reach);
      if (read.share > OUTSIDE_MOST) read.fits = await fitsAt(lab, read, group, reach, most);
      reads.push(read);
    }
  }
  return reads.sort((a, b) => b.share - a.share);
}

/** The outermost zoom, stepped in from `most`, at which the view `read` was taken keeps its frame inside the
 *  cavern (or the closest, where none does); the zoom put back at `most` after. */
async function fitsAt(lab: Lab, read: Outside, group: Node, reach: number[], most: number): Promise<number> {
  let zoom = most;
  while (zoom > CAMERA.minZoom + FIT_STEP) {
    zoom -= FIT_STEP;
    setZoom(zoom);
    await settledView(lab);
    const { meshes, rock } = roomMeshes(group);
    if (readFrame(read.stand, read.at, read.facing, meshes, rock, reach).share <= OUTSIDE_MOST) break;
  }
  setZoom(most);
  await settledView(lab);
  return zoom;
}

/** A stand's line: how much of its frame showed the outside, and how. */
export function outsideLine(where: string, read: Outside): string {
  if (read.held !== undefined) {
    return `${where} at ${read.stand}: held to the tunnel's zoom (${read.held.toFixed(2)}), not read`;
  }
  const percent = (read.share * 100).toFixed(2);
  const looking = Math.round((read.facing * 180) / Math.PI);
  const fits = read.fits === undefined ? '' : `; inside from ${read.fits.toFixed(2)} in`;
  return `${where} at ${read.stand} looking ${looking}°, zoomed out as far as it goes: ${percent}% of the frame `
    + `outside the cavern (${read.nothing} rays met nothing, ${read.behind} the rock's outside, `
    + `${read.past} past it)${metBy(read)}${fits}`;
}

/** The two things the rays outside met most, said after a reading. */
function metBy(read: Outside): string {
  const most = [...read.met].sort((a, b) => b[1] - a[1]).slice(0, 2);
  if (most.length === 0) return '';
  return `, met most: ${most.map(([name, count]) => `${name} (${count})`).join(', ')}`;
}
