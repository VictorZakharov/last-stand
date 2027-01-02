// Whether a hero lain on a lodger's bed lies on what's drawn and in nothing else (`lab tavernloft --parts seats`): his
// head on the pillow, his legs on the cover, and nothing of him or of what he carries in the headboard, the wall at his
// head or the partitions beside the bed. Read from every point of him as he's drawn, each by the bone that moves it
// most: his pieces are merged into skinned meshes, and read by what hangs under a joint, his head was nothing at all
// (the ranger passed on no reading) or its points at rest (the mage's crown read 145 cm into the wall).
// From Victor's review, 1 Jan 2027: "when he lies down, he should not clip through the wall with head".
import { Mesh, Raycaster, Vec3, type Material, type Node, type SkinnedMesh } from './sceneApi.ts';
import { G } from '../../../src/state';
import type { Seat } from '../../../src/world/seatKit';
import { PARTITIONS } from '../../../src/world/tavernLoft';
import { placeVertices } from './geometry';

/** how far over its cover each part may lie (m), and how far sunk in it: a head sinks in a pillow, and long hair
 *  further */
const OVER = 0.02;
const SUNK = { head: 0.09, leg: 0.025 };
/** the least between his head and the headboard (m), and how far anything may be in a wall: none */
const CLEAR = 0.005;
/** the headboard's face from the wall's and its top over the floor (m), half its breadth, as `lodgersBed` builds it */
const HEADBOARD = { face: 0.13, top: 0.9, half: 0.48 };
/** half a partition's thickness (m), as `wallPiece` builds it */
const PARTITION_HALF = 0.04;
/** the fewest points a part is read by: under it, nothing was read */
const LEAST = 40;

const DOWN = new Vec3(0, -1, 0);

/** The parts of him read, and what each reads as its own: all else is his body or what he wears or carries. */
type Part = 'head' | 'left leg' | 'right leg' | 'rest';
interface Point { at: Vec3; of: string; mesh: string }

/** Which part `bone` moves, and the name of what it belongs to. */
function partOf(bone: Node, heads: ReadonlyMap<Node, Part>): { part: Part; of: string } {
  for (let node: Node | null = bone; node; node = node.parent) {
    const part = heads.get(node);
    if (part) return { part, of: part };
  }
  let named: Node | null = bone;
  while (named && !named.name) named = named.parent;
  return { part: 'rest', of: named?.name ?? 'body' };
}

/** Every point of him as he's drawn now, by part. */
function pointsOfHim(): Map<Part, Point[]> {
  const { model, obj } = G.player;
  const joints = model.joints!;
  const heads = new Map<Node, Part>([[joints.head, 'head'], [joints.kneeL, 'left leg'], [joints.kneeR, 'right leg']]);
  const points = new Map<Part, Point[]>([['head', []], ['left leg', []], ['right leg', []], ['rest', []]]);
  const at = (joint: Node): Vec3 => joint.getWorldPosition(new Vec3());
  const [head, hips, kneeL, kneeR] = [joints.head, joints.hips, joints.kneeL, joints.kneeR].map(at);
  const [ankleL, ankleR] = [joints.ankleL, joints.ankleR].map(at);
  const up = head.clone().sub(hips).normalize();
  const knees = Math.max(kneeL.clone().sub(hips).dot(up), kneeR.clone().sub(hips).dot(up));
  const where = (point: Vec3): Part => {
    const along = point.clone().sub(hips).dot(up);
    if (along > head.clone().sub(hips).dot(up)) return 'head';
    if (along > knees) return 'rest';
    return point.distanceTo(ankleL) < point.distanceTo(ankleR) ? 'left leg' : 'right leg';
  };
  obj.traverseVisible((node) => {
    if (!(node instanceof Mesh) || [node.material].flat().every((m: Material) => !m.visible || !m.colorWrite)) return;
    const { position, skinIndex, skinWeight } = node.geometry.attributes;
    const placed = new Float32Array(position.count * 3);
    placeVertices(node, placed);
    const { skeleton } = node as SkinnedMesh;
    const owners = (skeleton?.bones ?? [node]).map((bone) => partOf(bone, heads));
    // (a skin whose bones hang elsewhere than under his joints, the ranger's: told by where each point lies)
    const lost = !!skeleton && owners.every(({ part }) => part === 'rest');
    for (let k = 0; k < position.count; k++) {
      let most = 0;
      for (let w = 1; skeleton && w < 4; w++) {
        if (skinWeight.getComponent(k, w) > skinWeight.getComponent(k, most)) most = w;
      }
      const { part, of } = owners[skeleton ? skinIndex.getComponent(k, most) : 0];
      const at = new Vec3().fromArray(placed, k * 3);
      points.get(lost ? where(at) : part)!.push({ at, of, mesh: node.name || node.geometry.name || node.type });
    }
  });
  return points;
}

/** The height of the bed's cloth under `at`, read down from over it. */
function clothUnder(at: Vec3, meshes: Mesh[]): number {
  const hit = new Raycaster(new Vec3(at.x, at.y + 0.3, at.z), DOWN, 0, 0.6).intersectObjects(meshes, false)[0];
  return hit ? hit.point.y : -Infinity;
}

const cm = (metres: number): string => `${(metres * 100).toFixed(1)} cm`;

/** What of `points` goes deepest into something solid by the bed, for each solid: the headboard, the wall at its head,
 *  the partitions. */
function inSolids(
  points: readonly Point[], seat: Seat, wall: number, floor: number,
): Map<string, { deep: number; of: string }> {
  const way = Math.sign(seat.az), middle = (seat.ax + seat.bx) / 2;
  const met = new Map<string, { deep: number; of: string }>();
  const read = (what: string, deep: number, { at, of, mesh }: Point): void => {
    if (deep <= (met.get(what)?.deep ?? -Infinity)) return;
    met.set(what, { deep, of: `${of} (${mesh}, ${(at.y - floor).toFixed(2)} m up)` });
  };
  for (const point of points) {
    const { at } = point;
    const out = at.z * way - wall;
    read('wall', out, point);
    if (at.y - floor < HEADBOARD.top && Math.abs(at.x - middle) < HEADBOARD.half) {
      read('headboard', out + HEADBOARD.face, point);
    }
    for (const line of PARTITIONS) {
      if (line.along !== 'z' || at.z < line.from || at.z > line.to) continue;
      // (from the bed's side of it)
      read('partition', (at.x - line.at) * Math.sign(line.at - middle) + PARTITION_HALF, point);
    }
  }
  return met;
}

/** How he lies: a line of it, what's wrong, and how near his head end is to the headboard or the wall (m). */
export interface Lain { line: string; problems: string[]; near: number }

/** What's wrong with how he lies on `seat`, and a line of how he does; `hatted`, his hat is pressed into the
 *  pillow or holds him off it, and only what he goes into is read. */
export function lainOnBed(seat: Seat, room: Node, wall: number, hatted = false): Lain {
  const meshes: Mesh[] = [];
  room.traverseVisible((part) => { if (part instanceof Mesh) meshes.push(part); });
  const problems: string[] = [], points = pointsOfHim(), floor = seat.floor ?? 0;
  const read = (part: Part, sunk: number): string => {
    const of = points.get(part)!;
    if (of.length < LEAST) {
      problems.push(`his ${part} was read by ${of.length} points: nothing measured`);
      return `${part} unread`;
    }
    const { at } = of.reduce((low, point) => (point.at.y < low.at.y ? point : low));
    const over = at.y - clothUnder(at, meshes);
    if (!Number.isFinite(over)) {
      problems.push(`his ${part} is over no bed at ${at.toArray().map((v) => v.toFixed(2)).join(', ')}`);
    }
    if (over > OVER && !(hatted && part === 'head')) problems.push(`his ${part} is ${cm(over)} over the bed`);
    if (over < -sunk && !(hatted && part === 'head')) problems.push(`his ${part} is ${cm(-over)} in the bed`);
    return `${part} ${cm(over)}`;
  };
  const said = [read('head', SUNK.head), read('left leg', SUNK.leg), read('right leg', SUNK.leg)];
  const met = inSolids([...points.values()].flat(), seat, wall, floor);
  for (const [what, { deep, of }] of met) {
    const how = deep > 0 ? `goes ${cm(deep)} into` : `is ${cm(-deep)} off`;
    if (deep > -CLEAR) problems.push(`his ${of} ${how} the ${what}`);
  }
  const near = Math.min(...['headboard', 'wall'].map((what) => -(met.get(what)?.deep ?? -Infinity)));
  const clear = [...met].map(([what, { deep, of }]) => `${what} ${cm(-deep)} ${of}`);
  return { line: `over its cloth: ${said.join(', ')}; clear of the ${clear.join(', the ')}`, problems, near };
}
