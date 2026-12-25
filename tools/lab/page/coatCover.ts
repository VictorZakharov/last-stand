// How far Brother Hollis's boots and shoes stand out through his coat as it's drawn (`lab scholarday`, `lab scholar`):
// from the bone of the leg or the foot to each point round it, any triangle of the coat met on the way has that point
// outside it. Read against the ring of the coat round each point instead, his boot stood out of a slanting ring's front
// for a quarter of a second and read 0.1 cm.
import type { Mat4, Mesh, Node, Vec3 } from '../../../src/engine/api/index.ts';
import type { Scholar } from '../../../src/entities/models/scholar.ts';

/** the coat's cloth: its rings, waist to hem, and the points round each (`coatTails` in scholar.ts) */
const RINGS = 31;
const AROUND = 41;
/** how far round a boot's points a triangle of the coat is still met (m) */
const NEAR = 0.01;
/** where a foot's own bone ends, from his ankle (the ankle's frame, m) */
const TOE = [0, -0.05, 0.13] as const;

/** A triangle: a corner and its two edges from it. */
export interface Triangle { corner: Vec3; one: Vec3; other: Vec3 }
/** What's worn on a bone: the bone's ends (hips' frame), and its points with the mesh each is on. */
interface Worn { bone: () => { top: Vec3; foot: Vec3 }; points: { part: Mesh; at: Vec3 }[] }
/** A leg's boot and its foot's shoe. */
interface Leg { boot: Worn; shoe: Worn }

/** His boots and shoes against his coat. */
export class CoatCover {
  /** where on each leg it comes out the farthest, as last read */
  at: string[] = [];
  private readonly root: Node;
  private readonly hips: Node;
  private readonly cloth: Mesh;
  private readonly legs: Leg[];

  constructor(scholar: Scholar) {
    this.root = scholar.root;
    this.hips = this.named('hips');
    this.cloth = this.named('skirt') as Mesh;
    if (this.cloth.geometry.attributes.position.count !== RINGS * AROUND) {
      throw new Error(`his coat isn't ${RINGS} rings of ${AROUND} points: coatCover.ts reads it so`);
    }
    this.legs = ['L', 'R'].map((side) => this.legOn(this.named(`knee${side}`), this.named(`ankle${side}`)));
  }

  /** The frame just stepped: how far his left leg's boot and shoe stand out of the coat, and his right's (m; 0 within
   *  it or under its hem). */
  out(): number[] {
    this.at = [];
    this.root.updateMatrixWorld(true);
    return this.legs.map(({ boot, shoe }) => {
      const read = [this.outOfCoat(boot, 'boot'), this.outOfCoat(shoe, 'shoe')];
      const worst = read[0].far >= read[1].far ? read[0] : read[1];
      this.at.push(worst.where);
      return worst.far;
    });
  }

  private named(name: string): Node {
    const part = this.root.getObjectByName(`scholar ${name}`);
    if (!part) throw new Error(`nothing of his is called ${name}`);
    return part;
  }

  private legOn(knee: Node, ankle: Node): Leg {
    const inHips = (node: Node): Vec3 => this.hips.worldToLocal(node.getWorldPosition(this.hips.position.clone()));
    const toe = (): Vec3 => this.hips.worldToLocal(ankle.localToWorld(ankle.position.clone().set(...TOE)));
    return {
      boot: {
        bone: () => ({ top: inHips(knee), foot: inHips(ankle) }),
        points: pointsOn(knee, ['scholar boot', 'scholar turned boot top']),
      },
      shoe: { bone: () => ({ top: inHips(ankle), foot: toe() }), points: pointsOn(ankle, ['scholar shoe']) },
    };
  }

  /** How far what's `worn` stands out of the coat (m), and where. */
  private outOfCoat({ bone, points }: Worn, name: string): { far: number; where: string } {
    const { top, foot } = bone();
    const down = foot.sub(top);
    const long = down.lengthSq();
    const placed = this.inHips(points);
    const triangles = this.trianglesNear(placed);
    const worst = { far: 0, where: '' };
    if (!triangles.length) return worst;
    for (const point of placed) {
      const share = Math.min(1, Math.max(0, point.clone().sub(top).dot(down) / long));
      const from = top.clone().addScaledVector(down, share);
      const way = point.clone().sub(from);
      const met = firstMet(triangles, from, way);
      const out = met < 1 ? (1 - met) * way.length() : 0;
      if (out <= worst.far) continue;
      worst.far = out;
      worst.where = `his ${name}'s ${sideOf(way)}, ${(share * Math.sqrt(long) * 100).toFixed(0)} cm along it`;
    }
    return worst;
  }

  /** `points` in his hips' frame, each mesh's own made one matrix once. */
  private inHips(points: Worn['points']): Vec3[] {
    const toHips = this.hips.matrixWorld.clone().invert();
    const placedBy = new Map<Mesh, Mat4>();
    return points.map(({ part, at }) => {
      if (!placedBy.has(part)) placedBy.set(part, toHips.clone().multiply(part.matrixWorld));
      return at.clone().applyMatrix4(placedBy.get(part)!);
    });
  }

  /** The coat's triangles as drawn that come near `points` (the hips' frame). */
  private trianglesNear(points: Vec3[]): Triangle[] {
    const low = points[0].clone();
    const high = points[0].clone();
    for (const point of points) {
      low.min(point);
      high.max(point);
    }
    low.addScalar(-NEAR);
    high.addScalar(NEAR);
    const cloth = this.cloth.geometry.attributes.position.array as Float32Array;
    const index = this.cloth.geometry.index!.array;
    const near: Triangle[] = [];
    for (let i = 0; i < index.length; i += 3) {
      const corners = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3];
      const least = (axis: number): number => Math.min(...corners.map((from) => cloth[from + axis]));
      const most = (axis: number): number => Math.max(...corners.map((from) => cloth[from + axis]));
      if (least(0) > high.x || least(1) > high.y || least(2) > high.z) continue;
      if (most(0) < low.x || most(1) < low.y || most(2) < low.z) continue;
      const [a, b, c] = corners.map((from) => low.clone().fromArray(cloth, from));
      near.push({ corner: a, one: b.sub(a), other: c.sub(a) });
    }
    return near;
  }
}

/** The points of the parts named so on `joint`, with the mesh each is on. */
function pointsOn(joint: Node, names: string[]): Worn['points'] {
  const points: Worn['points'] = [];
  joint.traverse((part) => {
    if (!names.includes(part.name)) return;
    const at = (part as Mesh).geometry.attributes.position;
    for (let i = 0; i < at.count; i++) {
      points.push({ part: part as Mesh, at: joint.position.clone().set(at.getX(i), at.getY(i), at.getZ(i)) });
    }
  });
  if (!points.length) throw new Error(`no ${names[0]} is on ${joint.name}`);
  return points;
}

/** Which side of a leg `way` out from its bone is on (his hips' frame, x to his left and z ahead). */
function sideOf(way: Vec3): string {
  if (Math.abs(way.x) > Math.abs(way.z)) return way.x > 0 ? 'left' : 'right';
  return way.z > 0 ? 'front' : 'back';
}

/** How far along `way` from `from` the first of `triangles` is met (a share of it; Infinity: none). */
export function firstMet(triangles: Triangle[], from: Vec3, way: Vec3): number {
  let first = Infinity;
  for (const { corner, one, other } of triangles) {
    const across = way.clone().cross(other);
    const facing = one.dot(across);
    if (Math.abs(facing) < 1e-12) continue;
    const to = from.clone().sub(corner);
    const u = to.dot(across) / facing;
    if (u < 0 || u > 1) continue;
    const over = to.cross(one);
    const v = way.dot(over) / facing;
    if (v < 0 || u + v > 1) continue;
    const share = other.dot(over) / facing;
    if (share > 0 && share < first) first = share;
  }
  return first;
}
