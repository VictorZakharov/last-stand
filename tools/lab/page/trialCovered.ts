// `lab trialzoom`'s cover: from above, how much of the Trials' island floor something stands in front of, read by
// rays through a grid over the screen at stands across the island and by the tunnel's mouth. From play, from above
// before the Waking Stone: "you only fixed part", a tower of rock out in the chasm standing up between the eye and
// the island over a third of the frame; and by the rim, a pale spike across the floor. A ray is covered where the
// first thing it meets is no part of the island (further out than the island's floor reaches at its bearing, or
// higher over it than anything stood on it) and it meets the island's floor after it.
import { Raycaster, Vec2, Vec3, type Hit, type Mesh } from './sceneApi.ts';
import type { Lab } from './lab';
import { G } from '../../../src/state';
import type { RoomId } from '../../../src/data/houses';
import { faceCamera } from '../../../src/core/renderer';
import { islandReach } from '../../../src/world/trials/shape';
import { inTunnel } from '../../../src/world/trials/tunnel';
import { PORTAL } from '../../../src/world/trials/portal';
import { rayChunks } from './rayChunks';
import { builtRoom } from './roomFrame';
import { stand } from './houses';
import { meshOf, roomMeshes, settledView, standsIn } from './trialOutside';

/** the rays across and down the screen */
const ACROSS = 64;
const DOWN = 36;
/** how far a ray is cast (m) */
const FAR = 500;
/** the most of the frame that may show the island's floor covered (a share) */
export const COVERED_MOST = 0.005;
/** how high over the island's floor a thing stood on it reaches at most (m): the stone floating over its altar and
 *  its shards, the spires; anything higher stands between the eye and the floor */
const ON_ISLAND_HIGH = 5;
/** how far under the floor a hit still meets the island (m: its flagstones' gaps, its crevices' lips) */
const ON_ISLAND_LOW = -1.5;
/** how far past the island's reach at its bearing a point is still on it (m: its rim's stones) */
const RIM_SLACK = 0.6;
/** where each room's island floor ends at its front (z): the chamber's at the portal's face, past which it runs on
 *  under the arch and the rock, which stand over it as built (read as covered, the arch was 1 to 1.4% of a frame from
 *  round the island); the Deep has no tunnel */
const FLOOR_ENDS: Partial<Record<RoomId, number>> = { trials: PORTAL.z };

/** the ways the top view is turned to look at each stand (rad) */
const FACINGS = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];

/** What a view from above showed of the island's floor covered. */
export interface Covered {
  stand: string;
  at: [number, number];
  /** the way the camera looked (rad) */
  facing: number;
  /** the share of the frame where the floor was covered */
  share: number;
  /** what covered it, by the path of names to it, and how many rays each covered */
  by: Map<string, number>;
  /** where the eye stood (m), and the room's parts cut away from it */
  eye: [number, number, number];
  cut: string[];
}

/** Whether `hit` lies on the island: over its floor (short of `ends`, z) and no higher than anything stood on it. */
function onIsland(hit: Hit, ends: number): boolean {
  const { x, y, z } = hit.point;
  if (y < ON_ISLAND_LOW || y > ON_ISLAND_HIGH) return false;
  if (z > ends) return false;
  return Math.hypot(x, z) < islandReach(Math.atan2(x, z)) + RIM_SLACK;
}

/** A covering hit counted by what it met: its mesh's names up the tree, the nearest first. */
function noteBy(read: Covered, mesh: Mesh): void {
  const names: string[] = [];
  for (let node: Mesh['parent'] | Mesh = mesh; node && names.length < 3; node = node.parent) {
    if (node.name) names.push(node.name);
  }
  const name = names.join(' < ') || '(unnamed)';
  read.by.set(name, (read.by.get(name) ?? 0) + 1);
}

/** The frame as the camera stands now, read by rays: what share of it shows the island's floor covered, and by what. */
export function coveredNow(id: RoomId, stand: string, at: [number, number], facing: number): Covered {
  const { meshes } = roomMeshes(builtRoom(id).group);
  // (a cut wall's ghost is seen through: it covers nothing)
  const chunks = rayChunks(meshes.filter((mesh) => !mesh.name.endsWith(' ghost')));
  const caster = new Raycaster();
  caster.far = FAR;
  const ends = FLOOR_ENDS[id] ?? Infinity;
  const eye = G.camera.getWorldPosition(new Vec3());
  const cut = builtRoom(id).cutNow?.() ?? [];
  const read: Covered = { stand, at, facing, share: 0, by: new Map(), eye: [eye.x, eye.y, eye.z], cut };
  let covered = 0;
  for (let row = 0; row < DOWN; row++) {
    for (let column = 0; column < ACROSS; column++) {
      const through = new Vec2(((column + 0.5) / ACROSS) * 2 - 1, 1 - ((row + 0.5) / DOWN) * 2);
      caster.setFromCamera(through, G.camera);
      const hits = caster.intersectObjects(chunks, false);
      if (hits.length === 0 || onIsland(hits[0], ends)) continue;
      if (!hits.some((hit) => onIsland(hit, ends))) continue;
      covered++;
      noteBy(read, meshOf(hits[0]));
    }
  }
  read.share = covered / (ACROSS * DOWN);
  return read;
}

/** Each stand in room `id` at the zoom `zoomed` turns it to, from above, turned four ways: how much of the island's
 *  floor its frame showed covered, the worst first. A stand in the tunnel is left to `lab trialtunnel`. */
export async function coveredFrom(
  lab: Lab, id: RoomId, stands: { name: string; at: [number, number] }[], zoomed: () => Promise<void>,
): Promise<Covered[]> {
  const reads: Covered[] = [];
  for (const { name, at } of stands) {
    if (id === 'trials' && inTunnel(at[0], at[1])) continue;
    await stand(lab, at, Math.PI);
    await zoomed();
    for (const facing of FACINGS) {
      faceCamera(facing);
      await settledView(lab);
      reads.push(coveredNow(id, name, at, facing));
    }
  }
  return reads.sort((a, b) => b.share - a.share);
}

/** The stands the cover is read at in room `id`: the outside's, and before the tunnel's mouth where it has one. */
export function coverStands(
  id: RoomId, stoneStand: readonly [number, number] | null, mouth: number | null,
): { name: string; at: [number, number] }[] {
  const stands = standsIn(id, stoneStand);
  if (mouth === null) return stands;
  for (const across of [-4, 0, 4]) stands.push({ name: `before the mouth, ${across} m across`, at: [across, mouth - 3] });
  return stands;
}

/** A view's line: how much of its frame showed the island's floor covered, and by what. */
export function coveredLine(where: string, read: Covered): string {
  const looking = Math.round((read.facing * 180) / Math.PI);
  const most = [...read.by].sort((a, b) => b[1] - a[1]).slice(0, 2);
  const by = most.length === 0 ? '' : `, by ${most.map(([name, count]) => `${name} (${count})`).join(', ')}`;
  return `${where} at ${read.stand} looking ${looking}°: ${(read.share * 100).toFixed(2)}% of the frame `
    + `the island's floor covered${by}; the eye at ${read.eye.map((v) => v.toFixed(1)).join(', ')}, `
    + `cut: ${read.cut.join(', ') || 'none'}`;
}
