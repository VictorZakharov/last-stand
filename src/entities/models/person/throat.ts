// A grown neck's skin carried down into what a hero wears: a grown head ends at the foot of the neck in the ragged
// edge of its triangles, which a villager's own clothes are cut to and a hero's collars, some of them wide, are not.
import type { GrownPart, PartMesh } from './growing';
import type { HeroModel } from './who';

/** How his throat goes into his collar (m, the harness's figure): how much wider it gets on its way down, and how far to
 *  each side of its middle his neck may reach there: an oval as deep as the neck is, since a close collar is one. */
export interface Throat { wider: number; within: number }
export const THROATS: Readonly<Record<HeroModel, Throat>> = {
  warrior: { wider: 0.01, within: 0.07 },
  mage: { wider: 0.01, within: 0.075 },
  ranger: { wider: -0.01, within: 0.055 },
};
/** how far under its lowest point it ends (m), in how many rows of triangles, and from how far over its foot it's held
 *  within the collar */
const CARRIED = { down: 0.075, rows: 5, held: 0.05 };

const carried = new WeakMap<GrownPart, GrownPart>();
/** `skin` with its throat carried down, made once: every hero in it shares it. `size`: how large his head is drawn: his
 *  collar is no larger for it, and a larger neck came out through its back. */
export function throatCarried(skin: GrownPart, throat: Throat, size: number): GrownPart {
  let made = carried.get(skin);
  if (!made) carried.set(skin, made = withThroat(skin, { wider: throat.wider / size, within: throat.within / size }, size));
  return made;
}

function withThroat(skin: GrownPart, { wider, within }: Throat, size: number): GrownPart {
  const [mesh] = skin.meshes, { rows } = CARRIED, points = mesh.positions.length / 3;
  const positions = mesh.positions.slice(), edge = edgeOf(mesh, skin.foot!);
  const round = [...new Set(edge.flat())], place = new Map(round.map((point, at) => [point, at])), wide = round.length;
  const middle = { x: 0, z: 0, low: Infinity }, ends = { back: Infinity, front: -Infinity };
  for (const point of round) {
    const [x, y, z] = positions.subarray(3 * point, 3 * point + 3);
    middle.x += x / wide;
    middle.low = Math.min(middle.low, y);
    ends.back = Math.min(ends.back, z);
    ends.front = Math.max(ends.front, z);
  }
  middle.z = (ends.back + ends.front) / 2;
  const deep = (ends.front - ends.back) / 2 / size;
  for (let point = 0; point < points; point++) {
    const low = Math.min(1, 1 - (positions[3 * point + 1] - middle.low) / CARRIED.held);
    const x = positions[3 * point] - middle.x, z = positions[3 * point + 2] - middle.z, over = Math.hypot(x / within, z / deep);
    if (low <= 0 || over <= 1) continue;
    const kept = 1 + (1 / over - 1) * low * low * (3 - 2 * low);
    positions[3 * point] = middle.x + x * kept;
    positions[3 * point + 2] = middle.z + z * kept;
  }
  const more = wide * rows;
  const longer = (whole: Float32Array, per: number): Float32Array => {
    const all = new Float32Array(whole.length + more * per);
    all.set(whole);
    // (each row's points as the edge's own they hang from)
    for (let at = 0; at < more; at++) {
      const point = round[at % wide];
      all.set(whole.subarray(per * point, per * (point + 1)), whole.length + per * at);
    }
    return all;
  };
  const made: PartMesh = {
    positions: longer(positions, 3), normals: longer(mesh.normals, 3), uv: longer(mesh.uv, 2), colors: longer(mesh.colors, 4),
    indices: new Uint32Array(mesh.indices.length + 6 * edge.length * rows),
  };
  for (let row = 1; row <= rows; row++) {
    const part = row / rows;
    round.forEach((point, n) => {
      const at = 3 * (points + (row - 1) * wide + n), [x, y, z] = positions.subarray(3 * point, 3 * point + 3);
      const away = Math.hypot(x - middle.x, z - middle.z), way = { x: (x - middle.x) / away, z: (z - middle.z) / away };
      const far = away + wider * part * part;
      made.positions[at] = middle.x + way.x * far;
      made.positions[at + 1] = y + (middle.low - CARRIED.down - y) * part;
      made.positions[at + 2] = middle.z + way.z * far;
    });
  }
  made.indices.set(mesh.indices);
  let at = mesh.indices.length;
  for (let row = 0; row < rows; row++) {
    const over = (point: number): number => (row ? points + (row - 1) * wide + place.get(point)! : point);
    const under = (point: number): number => points + row * wide + place.get(point)!;
    for (const [a, b] of edge) {
      made.indices.set([over(b), over(a), under(a), over(b), under(a), under(b)], at);
      at += 6;
    }
  }
  // (all of it his neck's, none his head's)
  const follow = new Float32Array(points + more);
  follow.set(skin.follow!.subarray(0, points));
  return { ...skin, meshes: [made], follow };
}

/** The sides of the skin's triangles no other triangle has, round the foot of the neck (`foot` is on it), each as its
 *  triangle goes along it. */
function edgeOf({ positions, indices }: PartMesh, foot: Uint32Array): [number, number][] {
  // (a point the skin has twice, its two sides' colours or masks apart, is one place: its coordinates in hundredths of a
  // millimetre, 17 bits across and 18 up. Named by strings the finest took 80 ms in one frame)
  const places = new Map<number, number>(), firsts = new Uint32Array(positions.length / 3);
  for (let point = 0; point < firsts.length; point++) {
    const [x, y, z] = [0, 1, 2].map((c) => Math.round(positions[3 * point + c] * 1e5) + 65536), key = (y * 131072 + x) * 131072 + z;
    const first = places.get(key) ?? point;
    if (first === point) places.set(key, point);
    firsts[point] = first;
  }
  const at = (point: number): number => firsts[point], sides = new Map<number, [number, number]>(), all = firsts.length;
  for (let corner = 0; corner < indices.length; corner += 3) {
    for (let side = 0; side < 3; side++) {
      const [a, b] = [indices[corner + side], indices[corner + (side + 1) % 3]], [from, to] = [at(a), at(b)];
      if (!sides.delete(to * all + from)) sides.set(from * all + to, [a, b]);
    }
  }
  const open = [...sides.values()], reached = new Set([...foot].map(at)), edge: [number, number][] = [];
  for (let more = true; more;) {
    more = false;
    for (const [a, b] of open) {
      if (reached.has(at(a)) === reached.has(at(b))) continue;
      reached.add(at(a)).add(at(b));
      more = true;
    }
  }
  for (const each of open) if (reached.has(at(each[0]))) edge.push(each);
  return edge;
}

/** Each point of a head's skin on its two bones: the first his body's, the third his head's, by how far it follows his head. */
export function onNeck(follow: Float32Array): { joints: Uint16Array; weights: Float32Array } {
  const joints = new Uint16Array(4 * follow.length), weights = new Float32Array(4 * follow.length);
  for (let point = 0; point < follow.length; point++) {
    joints[4 * point + 1] = 2;
    weights[4 * point] = 1 - follow[point];
    weights[4 * point + 1] = follow[point];
  }
  return { joints, weights };
}
