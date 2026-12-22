// A body's triangles in a tree of boxes, so a ray finds the few it may meet without looking at the rest
// (`hullHit.ts`). The tree is made once, in the pose the body was built in, and every body of the kind shares it:
// each box keeps which bones move anything inside it, and a body in any pose is met by posing the boxes the ray comes
// to and no others. A posed vertex is a weighted mean of where each of its bones puts it, so the box round a box as
// each of those bones puts it holds what's inside it as it's drawn: a box missed is a branch missed whole.
// All of it lies in flat arrays, the boxes depth first, each with where the walk goes on when the ray misses it: a
// walk takes no stack and makes nothing.
import type { Geometry } from '../../engine/api/index.ts';

/** the most triangles a leaf holds: a triangle's three corners posed cost a leaf's box or two */
const LEAF = 6;
/** the numbers of a box: its middle, then half its size */
const BOX = 6;

export interface HullTree {
  /** how many boxes */
  count: number;
  /** each box as built (`BOX` numbers) */
  boxes: Float32Array;
  /** the box the walk goes on to when the ray misses this one: past everything inside it */
  past: Uint32Array;
  /** each box's set of bones, in `sets` */
  boneSet: Uint16Array;
  /** the sets of bones (one set, of none, for a geometry no bone moves) */
  sets: Uint16Array[];
  /** a leaf's first triangle in `corners`, and how many it has (0: not a leaf) */
  first: Uint32Array;
  held: Uint8Array;
  /** the bone that moves the most of a leaf's triangles' first corners (0 where none does) */
  bone: Uint16Array;
  /** the triangles, three vertices each, a leaf's one after another, and which of the geometries each is of */
  corners: Uint16Array | Uint32Array;
  of: Uint8Array;
}

/** The sets of bones met so far while a tree is made, each found again by what it was made of: a tree of 6,000 boxes
 *  has some 100 of them. */
class BoneSets {
  readonly sets: number[][] = [[]];
  private readonly made = new Map<number, number>();

  /** the set of `set`'s bones and `bone` */
  with(set: number, bone: number): number {
    const key = set * 65536 + bone;
    let found = this.made.get(key);
    if (found === undefined) {
      const bones = this.sets[set];
      found = bones.includes(bone) ? set : this.named([...bones, bone].sort((a, b) => a - b));
      this.made.set(key, found);
    }
    return found;
  }

  /** the set of both sets' bones */
  both(a: number, b: number): number {
    if (a === b) return a;
    let set = a;
    for (const bone of this.sets[b]) set = this.with(set, bone);
    return set;
  }

  private readonly byBones = new Map<string, number>();
  private named(bones: number[]): number {
    const name = bones.join();
    let at = this.byBones.get(name);
    if (at === undefined) {
      this.byBones.set(name, at = this.sets.length);
      this.sets.push(bones);
    }
    return at;
  }
}

/** The tree of the triangles of `geometries` (a body's, a material each, on the same bones): a branch a bone (those it
 *  moves the most of), each split in two by the longer way of its triangles' middles until a leaf holds `LEAF` at
 *  most. */
export function hullTreeOf(...geometries: Geometry[]): HullTree {
  const cornersOf = (geometry: Geometry): number => geometry.index?.count ?? geometry.attributes.position.count;
  let vertices = 0, triangles = 0, vertexMost = 0;
  for (const geometry of geometries) {
    vertices += geometry.attributes.position.count;
    triangles += Math.floor(cornersOf(geometry) / 3);
    vertexMost = Math.max(vertexMost, geometry.attributes.position.count);
  }
  const points = new Float32Array(vertices * 3);
  // each vertex's set of bones and the one that moves it the most
  const sets = new BoneSets();
  const setOf = new Uint32Array(vertices), most = new Uint16Array(vertices);
  const from = new Uint32Array(triangles * 3), middles = new Float32Array(triangles * 3);
  const order = new Uint32Array(triangles), source = new Uint8Array(triangles), base = new Uint32Array(geometries.length);
  let bonesMost = 0;
  for (let g = 0, vertexAt = 0, triangleAt = 0; g < geometries.length; g++) {
    const { position, skinIndex: skin, skinWeight: weight } = geometries[g].attributes, index = geometries[g].index;
    base[g] = vertexAt;
    for (let i = 0; i < position.count; i++) {
      const vertex = vertexAt + i;
      points[vertex * 3] = position.getX(i);
      points[vertex * 3 + 1] = position.getY(i);
      points[vertex * 3 + 2] = position.getZ(i);
      if (!skin || !weight) continue;
      let set = 0, best = -1;
      for (let k = 0; k < 4; k++) {
        const share = weight.getComponent(i, k);
        if (share <= 0) continue;
        const bone = skin.getComponent(i, k);
        set = sets.with(set, bone);
        if (share > best) { best = share; most[vertex] = bone; }
      }
      setOf[vertex] = set;
    }
    for (let t = 0, count = Math.floor(cornersOf(geometries[g]) / 3); t < count; t++, triangleAt++) {
      source[triangleAt] = g;
      for (let c = 0; c < 3; c++) {
        const vertex = vertexAt + (index ? index.getX(t * 3 + c) : t * 3 + c);
        from[triangleAt * 3 + c] = vertex;
        for (let axis = 0; axis < 3; axis++) middles[triangleAt * 3 + axis] += points[vertex * 3 + axis];
      }
      bonesMost = Math.max(bonesMost, most[from[triangleAt * 3]] + 1);
    }
    vertexAt += position.count;
  }
  // the triangles by the bone that moves the most of their first corner
  const starts = new Uint32Array(bonesMost + 1);
  for (let t = 0; t < triangles; t++) starts[most[from[t * 3]] + 1]++;
  for (let b = 0; b < bonesMost; b++) starts[b + 1] += starts[b];
  const next = starts.slice();
  for (let t = 0; t < triangles; t++) order[next[most[from[t * 3]]]++] = t;

  const room = Math.max(1, triangles * 2);
  const boxes = new Float32Array(room * BOX), past = new Uint32Array(room), boneSet = new Uint16Array(room);
  const first = new Uint32Array(room), held = new Uint8Array(room), boneOf = new Uint16Array(room);
  let count = 0;

  /** the box of the triangles from `a` to `b` of `order` and all inside it, its least and most written at its place
   *  until the end: its number */
  const grow = (a: number, b: number, bone: number): number => {
    const box = count++, at = box * BOX;
    let set = 0;
    if (b - a <= LEAF) {
      first[box] = a; held[box] = b - a; boneOf[box] = bone;
      boxes.fill(Infinity, at, at + 3); boxes.fill(-Infinity, at + 3, at + 6);
      for (let k = a; k < b; k++) {
        for (let c = 0; c < 3; c++) {
          const vertex = from[order[k] * 3 + c];
          set = sets.both(set, setOf[vertex]);
          for (let axis = 0; axis < 3; axis++) {
            const value = points[vertex * 3 + axis];
            if (value < boxes[at + axis]) boxes[at + axis] = value;
            if (value > boxes[at + 3 + axis]) boxes[at + 3 + axis] = value;
          }
        }
      }
    } else {
      const split = halved(a, b);
      const left = grow(a, split, bone), right = grow(split, b, bone);
      set = sets.both(boneSet[left], boneSet[right]);
      for (let axis = 0; axis < 3; axis++) {
        boxes[at + axis] = Math.min(boxes[left * BOX + axis], boxes[right * BOX + axis]);
        boxes[at + 3 + axis] = Math.max(boxes[left * BOX + 3 + axis], boxes[right * BOX + 3 + axis]);
      }
    }
    boneSet[box] = set;
    past[box] = count;
    return box;
  };
  /** the triangles from `a` to `b` parted at the middle of the longest way their middles spread: where */
  const halved = (a: number, b: number): number => {
    let way = 0, at = 0, widest = -1;
    for (let axis = 0; axis < 3; axis++) {
      let least = Infinity, high = -Infinity;
      for (let k = a; k < b; k++) {
        const value = middles[order[k] * 3 + axis];
        if (value < least) least = value;
        if (value > high) high = value;
      }
      if (high - least > widest) { widest = high - least; way = axis; at = (least + high) / 2; }
    }
    let low = a, top = b - 1;
    while (low <= top) {
      const triangle = order[low];
      if (middles[triangle * 3 + way] < at) low++;
      else { order[low] = order[top]; order[top--] = triangle; }
    }
    return low === a || low === b ? (a + b) >> 1 : low;
  };
  for (let bone = 0; bone < bonesMost; bone++) if (starts[bone + 1] > starts[bone]) grow(starts[bone], starts[bone + 1], bone);

  const corners = vertexMost > 65536 ? new Uint32Array(triangles * 3) : new Uint16Array(triangles * 3);
  const of = new Uint8Array(triangles);
  for (let k = 0; k < triangles; k++) {
    const triangle = order[k], g = of[k] = source[triangle];
    for (let c = 0; c < 3; c++) corners[k * 3 + c] = from[triangle * 3 + c] - base[g];
  }
  // each box's least and most turned into its middle and half its size
  for (let at = 0; at < count * BOX; at += BOX) {
    for (let axis = 0; axis < 3; axis++) {
      const least = boxes[at + axis], high = boxes[at + 3 + axis];
      boxes[at + axis] = (least + high) / 2;
      boxes[at + 3 + axis] = (high - least) / 2 + ROUNDED;
    }
  }
  return {
    count, boxes: boxes.slice(0, count * BOX), past: past.slice(0, count), boneSet: boneSet.slice(0, count),
    sets: sets.sets.map((bones) => Uint16Array.from(bones)), first: first.slice(0, count), held: held.slice(0, count),
    bone: boneOf.slice(0, count), corners, of,
  };
}

/** room round a box for its numbers' rounding (m) */
const ROUNDED = 1e-5;
