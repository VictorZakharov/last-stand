// `lab ruinswake`'s read of the gate's arch once the ruins are awake (from play, "arch is visually broken"): the west
// pillar's springing is two stones, and the stones that flew home began at the fourth, so the arch stood whole with
// its third never laid. Rays through the gate, from stone's middle to stone's middle round the ring, must meet stone
// but for its joints, and the last stone must rest on the east pillar's cap (it stood 26 cm over it). Its canary, in
// every run: the third stone hidden, whose gap must be found.
import { Raycaster, Vec3, type Node } from './sceneApi.ts';
import { RUINS_WAKE } from '../../../src/world/trials/stairWake';
import { gapUnder, solidsIn } from '../../../src/world/trials/settle';
import { boundsOf, Box3 } from '../../../src/engine/api/index.ts';

/** how many places along the ring are read, and how far before and behind it a ray goes (m) */
const PLACES = 600;
const REACH = 1;
/** the most of them that may meet no stone: the joints beside the springers read 3, the arch without its third stone
 *  35 (49 on main, its crown's stones apart too) */
const JOINTS = 8;
/** which of the lost stones is the arch's third (after the east pillar's two drums and its cap) */
const THIRD = 3;
/** the most the last stone may stand over the cap (m) */
const RESTS = 0.01;

/** The topmost parent of `node`: the village's group. */
function villageOf(node: Node): Node {
  let top = node;
  while (top.parent) top = top.parent;
  return top;
}

/** The places along the line through `middles` (the stair's frame), as shares of it, that no stone stands at. */
function openPlaces(node: Node, middles: readonly Vec3[]): number[] {
  const open: number[] = [];
  node.updateMatrixWorld(true);
  const ring = new Box3();
  for (const middle of middles) ring.expandByPoint(new Vec3().copy(middle).applyMatrix4(node.matrixWorld));
  // (as wide as the rays reach: a big mesh comes back cut to what stands over this box)
  ring.expandByScalar(REACH);
  const solids = solidsIn(villageOf(node), ring, new Set<Node>());
  const through = new Vec3(0, 0, -1).transformDirection(node.matrixWorld);
  for (let place = 0; place <= PLACES; place++) {
    const along = (place / PLACES) * (middles.length - 1);
    const from = Math.min(middles.length - 2, Math.floor(along));
    const at = new Vec3().copy(middles[from]).lerp(middles[from + 1], along - from);
    at.z += REACH;
    const ray = new Raycaster(at.applyMatrix4(node.matrixWorld), through, 0, REACH * 2);
    if (!ray.intersectObjects(solids, false).length) open.push(place / PLACES);
  }
  return open;
}

/** The woken arch read whole, and with its third stone hidden, into `lines` and `problems`. */
export function archWhole(lines: string[], problems: string[]): void {
  const stair = RUINS_WAKE.stair;
  if (!stair) throw new Error('lab: ruinswake: no stair to read the arch of');
  const ring = stair.wake.lost.slice(THIRD);
  const homes = ring.map((stone) => stone.home.at as Vec3);
  // (from the west's two springers, which stand as the east's last two do, on to each stone's middle)
  const springers = homes.slice(-2).reverse().map((home) => new Vec3(-home.x, home.y, home.z));
  const middles = [...springers, ...homes];
  stair.node.updateMatrixWorld(true);
  const open = openPlaces(stair.node, middles);
  lines.push(`the arch awake: ${ring.length} stones flown home, ${open.length} of ${PLACES + 1} places with no stone`
    + (open.length ? ` (at ${[...new Set(open.map((share) => share.toFixed(2)))].join(', ')})` : ''));
  if (open.length > JOINTS) problems.push(`the woken arch has a gap: no stone at ${open.length} places along it`);
  const end = ring[ring.length - 1];
  const under = boundsOf(end.mesh);
  under.min.y -= 1;
  const gap = gapUnder(end.mesh, solidsIn(villageOf(stair.node), under, new Set<Node>([end.mesh, end.glow])));
  lines.push(`  its last stone ${gap === null ? 'over nothing' : `${(gap * 100).toFixed(1)} cm over the east cap`}`);
  if (gap === null || gap > RESTS) problems.push('the arch\'s last stone hangs over the east pillar');
  const third = ring[0].mesh;
  third.visible = false;
  const missed = openPlaces(stair.node, middles).length;
  third.visible = true;
  const caught = missed > JOINTS;
  lines.push(`  canary, its third stone hidden: ${missed} places with no stone, ${caught ? 'caught' : 'missed'}`);
  if (!caught) problems.push('canary: the arch without its third stone read as whole');
}
