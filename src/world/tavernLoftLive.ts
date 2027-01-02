// The Ember & Oak's upper floor as it runs, on the page: its builder (world/tavernLoft.ts) lays it; here it fades out
// whole while the hero is under it and the eye over it, its floor is seen through by the camera's boom then, its walls
// and beds open round him where they hide him up there, the lamps below go up with him, and the floor he stands on
// follows his feet up the stair, as the Homestead's loft's does (world/homeLoftLive.ts).
import { boundsOf, type Box3, type Light, type Material, Mesh, type Node, Vec3, Vec4 } from '../engine/api/index.ts';
import { G } from '../state';
import { on } from '../events';
import { TAVERN_LOFT } from '../data/houses/tavern';
import { viewMode } from '../core/renderer';
import { holeNow, seeThrough, seeValue, type SeeThrough } from '../core/seeThrough';
import { showUpper, standAt, standsAloft } from './ground';
import { LOFT_FADE } from './homeLoft';
import { TAVERN_DECK, TAVERN_FLOOR_PASSES, TAVERN_LEAF, TAVERN_LEAF_FOOT, TAVERN_LOFT_NAME, TAVERN_TOPS, PARTITIONS, partitionName, type Line, type Upstairs } from './tavernLoft';
import { TAVERN_CABINET, TAVERN_ROOMS } from './tavernLodgings';
import { liveDoors } from './tavernDoorsLive';
import { ghostOf, RoomGhost, WALL_GHOST } from './roomGhosts';
import type { Build } from './rooms';

/** how far under its floor its underside is (m), a kind's `k.w` thinning all of it wherever it stands, and how far
 *  short of him the hole round him ends (m) */
const UNDERSIDE = 0.3, EVERYWHERE = -1000, HOLE_SHORT = 0.25;
/** how long the lamps take to go down on one floor and come up on the other (s) */
const LAMPS_GO = 0.5;
/** how far past a partition's ends the line from the camera to him still counts as crossing it (m) */
const PAST_END = 0.6;
/** how far round a door's leaf the line from the camera to him crosses it (m) */
const LEAF_ROUND = 0.26;
const _eye = new Vec3(), _him = new Vec3();

// The cutaway hides the model independently of the network's room visibility.
on('roomLeft', id => {
  if (id !== 'tavern') return;
  for (const p of G.players) if (!p.local) p.model.root.visible = true;
  showUpper(true);
});

/** Whether partition `line` stands between the camera at `eye` and `him` (the room's frame). */
function between({ along, at, from, to }: Line, eye: Vec3, him: Vec3): boolean {
  const [e, h] = along === 'x' ? [eye.z - at, him.z - at] : [eye.x - at, him.x - at];
  // Clear the thickness of the posts and near plane before bringing the wall back.
  if (e * h >= 0 && Math.abs(e) > 0.16) return false;
  const t = e * h >= 0 ? 0 : e / (e - h);
  const across = along === 'x' ? eye.x + (him.x - eye.x) * t : eye.z + (him.z - eye.z) * t;
  return across > from - PAST_END && across < to + PAST_END;
}

/** The camera-to-hero segment against a fixture's footprint, including the shoulder beside the eye.
 *  Test along the two box axes, then perpendicular to the sightline. */
function blocks({ min, max }: Box3, eye: Vec3, him: Vec3): boolean {
  if (Math.max(eye.x, him.x) < min.x || Math.min(eye.x, him.x) > max.x ||
      Math.max(eye.z, him.z) < min.z || Math.min(eye.z, him.z) > max.z) return false;
  const x = him.z - eye.z, z = eye.x - him.x;
  const distance = x * (min.x + max.x - 2 * eye.x) + z * (min.z + max.z - 2 * eye.z);
  return Math.abs(distance) <= Math.abs(x) * (max.x - min.x) + Math.abs(z) * (max.z - min.z);
}

/** The room's lamps that go up with him: each where it hangs below and where it shines from upstairs. */
function lampsGoing(b: Build): (dt: number) => void {
  let lamps: { light: Light & { distance: number }; low: Upstairs; up: Upstairs }[] | null = null, share = 0;
  return (dt) => {
    // (read once the room is finished: its walls' lamps are moved onto it by then)
    if (!lamps) {
      lamps = [];
      b.g.traverse((part) => {
        const up = part.userData.upstairs as Upstairs | undefined;
        if (!up) return;
        const light = part as Light & { distance: number }, { x, y, z } = light.position;
        lamps!.push({ light, low: { x, y, z, strength: light.intensity, reach: light.distance }, up });
      });
    }
    const to = standsAloft() ? 1 : 0;
    if (share === to) return;
    share = to > share ? Math.min(1, share + dt / LAMPS_GO) : Math.max(0, share - dt / LAMPS_GO);
    for (const { light, low, up } of lamps) {
      const at = share < 0.5 ? low : up;
      light.position.set(at.x, at.y, at.z);
      light.distance = at.reach;
      light.intensity = light.userData.strength = at.strength * Math.abs(1 - 2 * share);
    }
  };
}

/** A kind of see-through of the floor's own. */
function ownKind(): SeeThrough {
  const built = seeValue('built');
  return {
    focus: built.focus, k: { value: new Vec4() }, minY: built.minY, across: built.across, whole: { value: 0 }, ramp: { value: 0.5 }, blended: true,
  };
}

/** The upper floor its builder laid in room `b` made live. */
export function liveTavernLoft(b: Build): void {
  const loft = b.g.getObjectByName(TAVERN_LOFT_NAME), side = b.sides.find((s) => s.group === loft);
  const tops = b.g.getObjectByName(TAVERN_TOPS);
  const rooms = loft?.getObjectByName(TAVERN_ROOMS);
  if (!loft || !side || !tops || !rooms) throw new Error('the tavern has no upper floor to make live');
  const under = (): boolean => !!G.player && !standsAloft();
  let over = false, share = 0;
  side.outside = (eye) => {
    const cut = under() && b.g.worldToLocal(_eye.copy(eye)).y > TAVERN_LOFT.top - UNDERSIDE;
    showUpper(!cut);
    over = cut;
    // (never cut away at once: it fades, and is left out of the frame once it's gone)
    return cut && share >= 1;
  };
  // (its boards alone never open round him: he stands on them)
  const boards = ownKind(), things = ownKind(), copies = new Map<SeeThrough, Map<Material, Material>>([[boards, new Map()], [things, new Map()]]);
  const thinned = (kind: SeeThrough) => (m: Material): Material => {
    // (a partition's, of its own kind already)
    if (ghostOf(m) !== m) return m;
    const own = copies.get(kind)!;
    let copy = own.get(m);
    if (!copy) {
      own.set(m, copy = seeThrough(m.clone(), 'built'));
      Object.defineProperty(copy, 'seeThrough', { value: kind, configurable: true });
    }
    return copy;
  };
  const thin = (part: Node): void => {
    if (!(part instanceof Mesh) || part.userData.candleFlame) return;
    const to = thinned(part.name === TAVERN_DECK || part.userData.roomSurface ? boards : things);
    part.material = Array.isArray(part.material) ? part.material.map(to) : to(part.material);
  };
  // Claim the leaves before their parent partitions. Each can block the eye on its own side of the wall.
  b.g.updateMatrixWorld(true);
  const local = b.g.matrixWorld.clone().invert();
  const fixture = (node: Node, wall: number, ...alongside: Node[]) => {
    const ghost = new RoomGhost();
    for (const part of [node, ...alongside]) ghost.take(part, new Set());
    const box = boundsOf(node).applyMatrix4(local).expandByScalar(0.22);
    return { ghost, box, wall };
  };
  const fixtures = TAVERN_LOFT.rooms.map(({ side }, i) =>
    fixture(tops.getObjectByName(`${TAVERN_LEAF} ${i + 1}`)!, side === 'back' ? 0 : 1,
      loft.getObjectByName(`${TAVERN_LEAF_FOOT} ${i + 1}`)!));
  fixtures.push(fixture(rooms.getObjectByName(TAVERN_CABINET)!, 2));
  // (each partition a kind of its own, as the room's own walls are: seen through while it's between the camera and him)
  const ghosts = PARTITIONS.map((line, k) => {
    const ghost = new RoomGhost();
    for (const half of [loft, tops]) ghost.take(half.getObjectByName(partitionName(k))!, new Set());
    return { line, ghost };
  });
  loft.traverse(thin);
  tops.traverse(thin);
  b.wall.letPass(TAVERN_FLOOR_PASSES, under);
  const lamps = lampsGoing(b), doors = liveDoors(b, tops);
  b.updaters.push((dt) => {
    doors.step(dt);
    share = Math.max(0, Math.min(1, share + (over ? dt : -dt) / LOFT_FADE));
    const gone = share * share * (3 - 2 * share), hole = holeNow().k;
    boards.whole.value = things.whole.value = gone;
    boards.k.value.set(0, 0, 0, gone > 0 ? EVERYWHERE : 0);
    if (gone > 0) things.k.value.set(0, 0, 0, EVERYWHERE);
    else things.k.value.set(hole.x, hole.y, hole.z, HOLE_SHORT);
    if (G.player) b.g.worldToLocal(_him.copy(G.player.pos));
    b.g.worldToLocal(_eye.copy(G.camera.position));
    // (from the hall, the eye under the floor, none of the rooms' furniture can be seen: half of all the hall's view
    // drew was beds and washstands behind a ceiling)
    rooms.visible = !under() || _eye.y > TAVERN_LOFT.top - UNDERSIDE;
    const shoulder = standsAloft() && viewMode() === 'third';
    for (const { line, ghost } of ghosts) {
      ghost.toward = shoulder && between(line, _eye, _him) ? 1 : 0;
      ghost.ease(dt);
      if (gone <= 0) continue;
      ghost.kind.k.value.set(0, 0, 0, EVERYWHERE);
      ghost.kind.whole.value = Math.max(gone, ghost.kind.whole.value);
    }
    fixtures.forEach(({ ghost, box, wall }, k) => {
      // (a door's box where its leaf stands now)
      if (k < TAVERN_LOFT.rooms.length) {
        const [ax, az, bx, bz] = doors.lineOf(k);
        box.min.x = Math.min(ax, bx) - LEAF_ROUND;
        box.max.x = Math.max(ax, bx) + LEAF_ROUND;
        box.min.z = Math.min(az, bz) - LEAF_ROUND;
        box.max.z = Math.max(az, bz) + LEAF_ROUND;
      }
      ghost.toward = shoulder && (ghosts[wall].ghost.toward || blocks(box, _eye, _him)) ? 1 : 0;
      ghost.ease(dt);
      // Multiple layers of solid wood still black out the player at ordinary wall opacity.
      if (gone > 0) ghost.kind.k.value.set(0, 0, 0, EVERYWHERE);
      ghost.kind.whole.value = Math.max(gone, ghost.kind.whole.value / WALL_GHOST);
    });
    lamps(dt);
    // (a partner up there hidden with its floor from above, or he'd stand on nothing over the room)
    for (const p of G.players) if (!p.local) p.model.root.visible = !p.remote.upper || share < 0.5;
    if (G.player) standAt(G.player.obj.position.y);
  });
}
