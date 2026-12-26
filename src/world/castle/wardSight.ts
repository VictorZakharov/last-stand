// What a frame leaves out across the ward's east wall: from inside the ward the garden, from the garden the ward. The walls
// stand all round, 5.4 m high, so from an eye under their tops whatever is lower than them on the other side is hidden,
// however the sight runs, but through the postern and the gate; what's taller shows where it stands over the line from the
// eye along the east wall's top. The walls themselves, their towers and the keep's front are never left out. Held to the
// frame drawn whole by `npm run castle -- culls`.
import { TOWERS, WARD } from '../../data/castle';
import { POSTERN } from '../../data/castleGarden';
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

/** the walls' outer faces, and how high they hide what's past them (m) */
const OUTER = WARD.half + WARD.thick;
const TOP = WARD.high - 0.08;
/** how near a wall's faces the eye may be before all is drawn (m) */
const CLEAR = 0.3;
/** how far what moves reaches from where its root stands (m) */
const REACH = { body: 1.5, beast: 2.4 };
/** how much wider than its plan the postern is taken for: its jambs' edges are eased (m) */
const EASED = 0.15;
/** how far into the wall's thickness what grows on its far face may be let (m) */
const BEYOND = WARD.half + 0.4;

let off = false;
registerCull("what's across the ward's east wall", (held) => { off = held; });

/** The postern in the wall's face on the eye's side, and the gate, whose way out may show the garden's south corner. */
const GATE: Opening = { sill: new Vec3(0, 0, WARD.half), out: new Vec3(0, 0, 1), half: TOWERS.gateApart - TOWERS.gateR, high: WARD.high };
const waysThrough = (inGarden: boolean): Opening & { windows: Opening[] } => ({
  sill: new Vec3(inGarden ? OUTER : WARD.half, 0, POSTERN.z), out: new Vec3(1, 0, 0),
  half: POSTERN.half + EASED, high: POSTERN.spring + POSTERN.half + EASED, windows: [GATE],
});
const FROM_WARD = waysThrough(false), FROM_GARDEN = waysThrough(true);

/** Something that may be left out: its box in the world, read anew each frame where it moves (`reach` round its root), and
 *  what it's made of, asked about in turn where it isn't hidden whole. */
interface Thing { node: Node; box: Box3; reach: number; parts: Thing[] }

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
function thingsUnder(ward: Node, kept: ReadonlySet<Node>): Thing[] {
  const things: Thing[] = [];
  const visit = (node: Node): void => {
    if (isLight(node) || isCaster(node) || kept.has(node)) return;
    if (node.name === 'castle beasts' || holds(node, isLight)) node.children.forEach(visit);
    else things.push(thingOf(node));
  };
  ward.children.forEach(visit);
  return things;
}

/** The sun's fall this frame. */
let fall: ShadowFall | null = null;

/** Whether nothing of `box` shows from the eye, in the garden or in the ward. */
function hidden(box: Box3, inGarden: boolean): boolean {
  if (box.isEmpty()) return false;
  const { min, max } = box;
  withShadow(box, fall, _shaded);
  if (inGarden) {
    if (max.x > WARD.half || min.x < -WARD.half || max.z > WARD.half || min.z < -WARD.half || max.y > TOP) return false;
  } else {
    if (min.x < BEYOND) return false;
    if (max.y > TOP) {
      // (under the line over the wall's top, and its shadow on its own side)
      const line = _eye.y + ((TOP - _eye.y) * (min.x - _eye.x)) / (WARD.half - _eye.x);
      if (max.y > line || _shaded.min.x < BEYOND) return false;
    }
  }
  return !boxThroughDoor(_shaded);
}

/** From now on the frames drawn from the ward, or from the garden, leave out what's hidden in the other, while the ward is
 *  shown and its walls stand whole (`whole`). `kept`: what's never left out. `changed` says more has come to stand there. */
export function cullAcross(ward: Node, kept: ReadonlySet<Node>, whole: () => boolean): { changed(): void } {
  let things: Thing[] | null = null;
  const put: Node[] = [];
  const showHidden = (): void => {
    for (const node of put) node.visible = true;
    put.length = 0;
  };
  const ask = ({ node, box, reach, parts }: Thing, inGarden: boolean): void => {
    if (!node.visible) return;
    if (reach) {
      const { x, y, z } = node.position;
      box.min.set(x - reach, y, z - reach);
      box.max.set(x + reach, y + REACH.beast, z + reach);
    }
    if (hidden(box, inGarden)) {
      node.visible = false;
      put.push(node);
      leftOut.push(node.name || 'unnamed');
      return;
    }
    for (const part of parts) ask(part, inGarden);
  };
  addFrameCull((camera: Camera) => {
    if (!ward.visible || !ward.parent) return showHidden;
    leftOut.length = 0;
    if (off || !whole() || isDrawingStill()) return showHidden;
    camera.getWorldPosition(_eye);
    const inGarden = _eye.x > OUTER + CLEAR;
    const inWard = Math.abs(_eye.x) < WARD.half - CLEAR && Math.abs(_eye.z) < WARD.half - CLEAR;
    if (_eye.y > TOP - CLEAR || !(inGarden || inWard)) return showHidden;
    things ??= thingsUnder(ward, kept);
    const moon = G.arena?.moon;
    fall = moon ? fallOf(moon) : null;
    conesFrom(inGarden ? FROM_GARDEN : FROM_WARD, _eye, inGarden);
    for (const thing of things) ask(thing, inGarden);
    dropCones();
    return showHidden;
  });
  return { changed() { things = null; } };
}
