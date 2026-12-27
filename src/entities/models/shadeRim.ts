// Sample the roll again where it crosses each edge. Keep the outline and winding of the original triangles.
import { Vec3 } from '../../engine/api/index.ts';
import { onto, type Field, type Net } from './surfaceNets.ts';

export function shadeRim(net: Net, field: Field, cell: number, rim: Field): Net {
  const count = net.positions.length / 3;
  const side = new Float32Array(count);
  const point = new Vec3(), normal = new Vec3();
  const positions = Array.from(net.positions), normals = Array.from(net.normals);
  for (let i = 0; i < count; i++) side[i] = rim(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
  const index: number[] = [];
  const shared = new Map<number, number>();
  function split(a: number, b: number): number {
    const key = Math.min(a, b) * count + Math.max(a, b);
    const found = shared.get(key);
    if (found !== undefined) return found;
    // Leave room either side of the sample, even when one end is exactly on the cut.
    const t = Math.max(0.15, Math.min(0.85, side[a] / (side[a] - side[b])));
    const at = positions.length / 3;
    for (let k = 0; k < 3; k++) positions.push(positions[a * 3 + k] * (1 - t) + positions[b * 3 + k] * t);
    point.set(positions[at * 3], positions[at * 3 + 1], positions[at * 3 + 2]);
    onto(field, point, cell, normal);
    if (normal.lengthSq() === 0) normal.set(normals[a * 3], normals[a * 3 + 1], normals[a * 3 + 2]);
    normals.push(normal.x, normal.y, normal.z);
    shared.set(key, at);
    return at;
  }
  for (let i = 0; i < net.index.length; i += 3) {
    let a = net.index[i], b = net.index[i + 1], c = net.index[i + 2];
    const x = side[a] >= 0, y = side[b] >= 0, z = side[c] >= 0;
    if (x === y && y === z) {
      index.push(a, b, c);
      continue;
    }
    // Rotate the isolated corner to a. Both of the other corners lie across the cut.
    if (x === y) [a, b, c] = [c, a, b];
    else if (x === z) [a, b, c] = [b, c, a];
    const ab = split(a, b), ac = split(a, c);
    index.push(a, ab, ac, ab, b, c, ab, c, ac);
  }
  return { positions: new Float32Array(positions), normals: new Float32Array(normals), index: new Uint32Array(index) };
}
