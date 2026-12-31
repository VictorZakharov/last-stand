// What a frame leaves out across the ring's walls: from inside the ward the garden, from the garden the ward. The walls
// stand all round, 5.4 m high and more, so from an eye under their tops whatever is lower than them on the other side is hidden,
// however the sight runs, but through the postern and the gate; what's taller shows where it stands over the line from the
// eye along the east wall's top. The walls themselves, their towers and the keep's front are never left out. Held to the
// frame drawn whole by `npm run castle -- culls`.
import { ARRIVE } from '../../data/castle';
import { COURT, fromWalls, GATE as HOUSE, insideRing, POSTERN, POSTERN_AT, RING, WALLS } from '../../data/castlePlan';
import { Box3, boundsOf, Vec3, type Camera, type InstancedMesh, type Light, type Mesh, type Node, type SkinnedMesh,
} from '../../engine/api/index.ts';
import { G } from '../../state';
import { isDrawingStill } from '../culling';
import { registerCull } from '../culls';
import { boxThroughDoor, conesFrom, dropCones } from '../doorCones';
import { addFrameCull } from '../doorways';
import type { Opening } from '../doorwayShape';
import { boxOfCopies } from '../roomLadder';
import { fallOf, withShadow, type ShadowFall } from '../shadowFall';
import { leftOut } from './leftOut';

/** how high the walls hide what's past them, under the gaps of their battlements (m) */
export const TOP = WALLS.walk + 0.4;
/** how far east their outer face reaches at the most (m) */
const EASTERN = Math.max(...RING.map(([x]) => x)) + WALLS.thick / 2 + 0.3;
/** how near a wall's faces the eye may be before all is drawn (m) */
const CLEAR = 0.3;
/** how far what moves reaches from where its root stands (m) */
const REACH = { body: 1.5, beast: 2.4 };
/** how much wider than its plan the postern is taken for: its jambs' edges are eased (m) */
const EASED = 0.15;

let off = false;
registerCull("what's across the ward's east wall", (held) => { off = held; });

/** The postern in the wall's face on the eye's side, and the gate, whose way out may show the garden's south corner. */
const GATE: Opening = { sill: new Vec3(HOUSE.x, 0, HOUSE.z - HOUSE.deep), out: new Vec3(0, 0, 1), half: 2.2, high: 5 };
const OUT = new Vec3(-Math.sin(POSTERN_AT.turn), 0, -Math.cos(POSTERN_AT.turn));
const waysThrough = (inGarden: boolean): Opening & { windows: Opening[] } => ({
  sill: new Vec3(POSTERN_AT.x, 0, POSTERN_AT.z).addScaledVector(OUT, inGarden ? POSTERN.deep : -POSTERN.deep), out: OUT,
  half: POSTERN.way + EASED, high: COURT + POSTERN.spring + POSTERN.way + EASED, windows: [GATE],
});
export const FROM_WARD = waysThrough(false);
const FROM_GARDEN = waysThrough(true);

/** Something that may be left out: its box in the world, read anew each frame where it moves (`reach` round its root), and
 *  what it's made of, asked about in turn where it isn't hidden whole. */
interface Thing { node: Node; box: Box3; reach: number; parts: Thing[] }
interface Sight extends Omit<Thing, 'parts'> { test: boolean; parts: Sight[] }
interface Sides { ward: Sight[]; garden: Sight[] }

const _shaded = new Box3(), _eye = new Vec3();

/** Whether any of what's under `node` is `asked`. */
function holds(node: Node, asked: (each: Node) => boolean): boolean {
  let found = false;
  node.traverse((each) => { found ||= asked(each); });
  return found;
}
const isLight = (node: Node): boolean => !!(node as Light).isLight;
const isBody = (node: Node): boolean => !!(node as SkinnedMesh).isSkinnedMesh;
/** (what stands still casts by its baked caster, drawn or left out) */
const isCaster = (node: Node): boolean => node.name.includes('static shadow caster');

/** `node` as something that may be left out. */
function thingOf(node: Node): Thing {
  const beast = node.parent?.name === 'castle beasts';
  const reach = beast ? REACH.beast : holds(node, isBody) ? REACH.body : 0;
  if (reach) return { node, box: new Box3(), reach, parts: [] };
  const mesh = node as Mesh;
  const box = new Box3();
  const parts = mesh.isMesh ? [] : node.children.map(thingOf);
  if ((mesh as InstancedMesh).isInstancedMesh) boxOfCopies(mesh as InstancedMesh, box);
  else if (mesh.isMesh) boundsOf(mesh, box);
  for (const part of parts) if (!part.reach) box.union(part.box);
  return { node, box, reach, parts };
}

/** What stands under `ward` and may be left out: all but its lights, its casters and what's `kept`. */
function* thingsUnder(ward: Node, kept: ReadonlySet<Node>): Generator<void, Sides> {
  const things: Sides = { ward: [], garden: [] };
  const visit = (node: Node): void => {
    if (isLight(node) || isCaster(node) || kept.has(node)) return;
    if (node.name === 'castle beasts' || holds(node, isLight)) node.children.forEach(visit);
    else {
      const item = thingOf(node);
      candidates(item, false, things.ward);
      candidates(item, true, things.garden);
    }
  };
  for (const [i, child] of ward.children.entries()) {
    visit(child);
    if (i % 32 === 31) yield;
  }
  return things;
}

/** The sun's fall this frame. */
let fall: ShadowFall | null = null;

/** Fixed bounds never change sides. Test their corners once per build.
 *  A parent spanning both sides can still have hidden children. */
function canHide(box: Box3, inGarden: boolean): boolean {
  if (box.isEmpty()) return false;
  const { min, max } = box;
  if (!inGarden) return min.x >= EASTERN;
  return max.y <= TOP && insideRing(min.x, min.z) && insideRing(min.x, max.z) &&
    insideRing(max.x, min.z) && insideRing(max.x, max.z);
}

function candidates(item: Thing, inGarden: boolean, into: Sight[]): void {
  const { node, box, reach } = item;
  const test = !!reach || canHide(box, inGarden);
  const parts: Sight[] = [];
  for (const part of item.parts) candidates(part, inGarden, parts);
  if (test || parts.length) into.push({ node, box, reach, test, parts });
}

/** The skyline, shadow and postern still depend on this frame's eye and sun. */
function hidden(box: Box3, inGarden: boolean): boolean {
  withShadow(box, fall, _shaded);
  if (!inGarden && box.max.y > TOP) {
    const line = _eye.y + ((TOP - _eye.y) * (box.min.x - _eye.x)) / (EASTERN - _eye.x);
    if (box.max.y > line || _shaded.min.x < EASTERN) return false;
  }
  return !boxThroughDoor(_shaded);
}

/** Split only the garden. A low detail behind the curtain can wait, keeping the skyline,
 *  gate sightline and all casters. This is a scheduling hint, never a visibility change. */
export function gardenUploads(garden: Node, later: Mesh[]): Node[] {
  const first: Node[] = [];
  // From the arch, a ray to the east garden must cross the postern. Keep a wide
  // corridor round that ray for the shoulder camera, and everything above the wall.
  const dx = POSTERN_AT.x - ARRIVE.x, dz = POSTERN_AT.z - ARRIVE.z;
  const margin = POSTERN.way + 5;
  garden.updateMatrixWorld(true);
  garden.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;
    if (!mesh.castShadow && !isCaster(mesh) && !mesh.children.length && !isBody(mesh)) {
      const { box: { min, max } } = thingOf(mesh);
      // The corner furthest north and west gives the smallest offset south of the ray.
      const distance = min.x - ARRIVE.x;
      if (min.x >= EASTERN && max.y < TOP &&
          (min.z - ARRIVE.z) * dx > (dz + margin) * distance + margin * Math.abs(dz)) {
        later.push(mesh);
        return;
      }
    }
    first.push(mesh);
  });
  return first;
}

/** From now on the frames drawn from the ward, or from the garden, leave out what's hidden in the other, while the ward is
 *  shown and its walls stand whole (`whole`). `kept`: what's never left out. `changed` says more has come to stand there. */
export function cullAcross(ward: Node, kept: ReadonlySet<Node>, whole: () => boolean): { prepare(): Generator<void> } {
  let things: Sides | null = null;
  const put: Node[] = [];
  const showHidden = (): void => {
    for (const node of put) node.visible = true;
    put.length = 0;
  };
  const ask = ({ node, box, reach, parts, test }: Sight, inGarden: boolean): void => {
    if (!node.visible) return;
    if (reach) {
      const { x, y, z } = node.position;
      box.min.set(x - reach, y, z - reach);
      box.max.set(x + reach, y + REACH.beast, z + reach);
    }
    if (test && (!reach || canHide(box, inGarden)) && hidden(box, inGarden)) {
      node.visible = false;
      put.push(node);
      leftOut.push(node.name || 'unnamed');
      return;
    }
    for (const part of parts) ask(part, inGarden);
  };
  addFrameCull((camera: Camera) => {
    // The adjoining road translates the whole castle. These wall planes and cones are in ward space.
    if (!ward.visible || !ward.parent || ward.position.z !== 0) return showHidden;
    leftOut.length = 0;
    if (off || !whole() || isDrawingStill()) return showHidden;
    camera.getWorldPosition(_eye);
    const inside = fromWalls(_eye.x, _eye.z);
    const inGarden = inside < -WALLS.thick - CLEAR && _eye.x > EASTERN - 4;
    const inWard = inside > CLEAR;
    if (_eye.y > TOP - CLEAR || !(inGarden || inWard)) return showHidden;
    // The studio can draw before seating. In play the ladder has already updated
    // the matrices and prepared these bounds in slices before the first draw.
    if (!things) for (const _ of prepare()) { /* synchronous first draw */ }
    if (!things) return showHidden;
    const moon = G.arena?.moon;
    fall = moon ? fallOf(moon) : null;
    conesFrom(inGarden ? FROM_GARDEN : FROM_WARD, _eye, inGarden);
    for (const thing of inGarden ? things.garden : things.ward) ask(thing, inGarden);
    dropCones();
    return showHidden;
  });
  function* prepare(): Generator<void> {
    // Keep the old list live until all of a newly planted garden is ready.
    things = yield* thingsUnder(ward, kept);
  }
  return { prepare };
}
