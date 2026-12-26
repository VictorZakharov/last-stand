// How a grown head's neck sits in its collar (src/entities/models/person/realHead.ts `tuck`): the foot of the neck must
// stay under the collar's edge, none of the skin come out through the cloth below it, and his neck go down into it all
// the way round, however he holds his head.
import { Attribute, Vec3 } from './sceneApi.ts';
import type { Mat4, Mesh, Node, SkinnedMesh } from './sceneApi.ts';
import type { Who } from '../../../src/entities/models/person/who';

/** What reads a collar's cloth (a commit from before the grown heads has none, and no neck to read in it: `--ab`
 *  pictures its men there). */
type CollarModule = typeof import('../../../src/entities/models/person/collar');
const [COLLAR] = Object.values(import.meta.glob<CollarModule>('../../../src/entities/models/person/collar.ts',
  { eager: true }));

/** How far under the collar's edge the foot of the neck must be (m), how far down under it the skin is read, how far
 *  out past it that may come, and how much of the way round it may have no neck going down into it (degrees). */
export const FOOT = { under: 0.005, read: 0.03, out: 0.002, bare: 10 };

/** Whose neck, in what: his root, his neck's joint, and what his collar is made of. */
export interface Collared { who: Who; root: Node; neck: Node; cloths: Mesh[] }

/** How his neck sits in his collar, read as his neck holds both (m). */
export interface InCollar {
  /** how far under the collar's edge the highest point of his neck's foot is (less than none: it shows) */
  under: number;
  /** how far his skin comes out past the collar's edge below it (none or less: inside it all round), and where: how far
   *  round from the front (degrees, his left more than none) and how far under the edge */
  out: number;
  at: { round: number; below: number };
  /** how much of the way round no skin goes down past the collar's edge (degrees): his neck ends over it there, as
   *  if his head hung in the air, though what is left of its foot is well inside */
  bare: number;
}

const WAYS = 36;
/** in how many steps a triangle's crossing of the edge is followed round */
const STEPS = 4;
const wayOf = ({ x, z }: Vec3): number => Math.floor((Math.atan2(x, z) / (2 * Math.PI) + 0.5) * WAYS) % WAYS;

const skinOf = ({ who, root }: Collared): SkinnedMesh => root.getObjectByName(`${who} grown skin`) as SkinnedMesh;

/** His collar's edge as his neck holds it: how high its cloth goes any way round, and how far out it is there. */
function edgeOf(cloths: Mesh[], ownNeck: Mat4): { tops: Float32Array; wide: Float32Array } {
  const tops = new Float32Array(WAYS).fill(-Infinity);
  const wide = new Float32Array(WAYS);
  const point = new Vec3();
  for (const cloth of cloths) {
    const ofCloth = ownNeck.clone().multiply(cloth.matrixWorld);
    const points = COLLAR.collarOf([cloth]);
    for (let at = 0; at < points.length; at += 3) {
      point.fromArray(points, at).applyMatrix4(ofCloth);
      const way = wayOf(point);
      if (point.y <= tops[way]) continue;
      tops[way] = point.y;
      wide[way] = Math.hypot(point.x, point.z);
    }
  }
  return { tops, wide };
}

/** Where the triangle of `corners` crosses the edge, each corner `over` it by so much: the two ends of the crossing. */
function crossing(corners: Vec3[], over: number[]): Vec3[] {
  const ends: Vec3[] = [];
  for (let from = 0; from < 3; from++) {
    const to = (from + 1) % 3;
    if ((over[from] > 0) === (over[to] > 0)) continue;
    ends.push(corners[from].clone().lerp(corners[to], over[from] / (over[from] - over[to])));
  }
  return ends;
}

/** The ways round that some of `skin` goes down past the edge (`points` its points as his neck holds them). */
function waysDown(skin: SkinnedMesh, points: Vec3[], tops: Float32Array): Set<number> {
  const index = skin.geometry.index!.array, down = new Set<number>(), between = new Vec3();
  for (let at = 0; at < index.length; at += 3) {
    const corners = [points[index[at]], points[index[at + 1]], points[index[at + 2]]];
    const over = corners.map((corner) => corner.y - tops[wayOf(corner)]);
    if (!over.every(Number.isFinite)) continue;
    const [one, other] = crossing(corners, over);
    if (!one || !other) continue;
    for (let step = 0; step <= STEPS; step++) down.add(wayOf(between.lerpVectors(one, other, step / STEPS)));
  }
  return down;
}

/** The front quarter of his neck cut away where it goes into his collar, for a canary: what it gives back mends it. */
export function cutNeck(him: Collared): () => void {
  const skin = skinOf(him), { geometry } = skin, whole = geometry.index!;
  him.root.updateMatrixWorld(true);
  const ownNeck = him.neck.matrixWorld.clone().invert();
  const { tops } = edgeOf(him.cloths, ownNeck);
  const points = pointsOf(skin, ownNeck);
  const cut = (at: number): boolean => {
    const point = points[at];
    return Math.abs(Math.atan2(point.x, point.z)) < Math.PI / 4 && point.y < tops[wayOf(point)];
  };
  const kept: number[] = [];
  for (let at = 0; at < whole.array.length; at += 3) {
    const corners = [...whole.array.slice(at, at + 3)];
    if (!corners.some(cut)) kept.push(...corners);
  }
  geometry.index = new Attribute(new Uint32Array(kept), 1);
  return () => { geometry.index = whole; };
}

/** Each of `skin`'s points as his neck holds it now. */
function pointsOf(skin: SkinnedMesh, ownNeck: Mat4): Vec3[] {
  const ofSkin = ownNeck.clone().multiply(skin.matrixWorld);
  const { count } = skin.geometry.attributes.position;
  return Array.from({ length: count }, (_, at) => skin.getVertexPosition(at, new Vec3()).applyMatrix4(ofSkin));
}

/** His neck in his collar as he holds his head now, each point beside the collar's edge the same way round. */
export function inCollar(him: Collared): InCollar {
  const skin = skinOf(him);
  him.root.updateMatrixWorld(true);
  const ownNeck = him.neck.matrixWorld.clone().invert();
  const { tops, wide } = edgeOf(him.cloths, ownNeck);
  const points = pointsOf(skin, ownNeck);
  const foot = new Set(skin.userData.foot as number[]);
  const down = waysDown(skin, points, tops);
  const bare = tops.filter((top, way) => Number.isFinite(top) && !down.has(way)).length * (360 / WAYS);
  const read: InCollar = { under: Infinity, out: -Infinity, at: { round: 0, below: 0 }, bare };
  for (const [at, point] of points.entries()) {
    const way = wayOf(point);
    // (a way round with none of the cloth's points in it says nothing)
    if (!Number.isFinite(tops[way])) continue;
    const below = tops[way] - point.y;
    if (foot.has(at)) read.under = Math.min(read.under, below);
    if (below < FOOT.under || below > FOOT.read) continue;
    const out = Math.hypot(point.x, point.z) - wide[way];
    if (out <= read.out) continue;
    read.out = out;
    read.at = { round: (Math.atan2(point.x, point.z) * 180) / Math.PI, below };
  }
  return read;
}
