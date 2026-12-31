// Tailored surfaces on the road ambushers. Rows run along the garment,
// columns around it. Give the seam two UVs and one shared normal.
import { floats, Geometry, type Material, type Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { type Sculpt, skipping, taperTube } from './shapes';

export type Point = [number, number, number];
export interface RoadKit {
  skin: Material; dark: Material; boot: Material; shirt: Material; leather: Material;
  iron: Material; edge: Material; brass: Material; thread: Material; kerchief: Material; shade: Material;
}

export function panel(cols: number, rows: number, point: (u: number, v: number) => Point, loop = true) {
  const geo = new Geometry();
  if (skipping()) return geo;
  const xyz: number[] = [], uv: number[] = [], tris: number[] = [];
  for (let i = 0; i <= rows; i++) for (let k = 0; k <= cols; k++) {
    const u = k / cols, v = i / rows, n = i * (cols + 1) + k;
    xyz.push(...point(u, v));
    uv.push(u, v);
    if (k && i) tris.push(n - cols - 2, n - cols - 1, n, n - cols - 2, n, n - 1);
  }
  geo.setAttribute('position', floats(xyz, 3));
  geo.setAttribute('uv', floats(uv, 2));
  geo.setIndex(tris);
  geo.computeVertexNormals();
  if (loop) {
    const norm = geo.attributes.normal, normal = new Vec3(), other = new Vec3();
    for (let k = 0; k <= rows * (cols + 1); k += cols + 1) {
      normal.fromBufferAttribute(norm, k).add(other.fromBufferAttribute(norm, k + cols)).normalize();
      for (const at of [k, k + cols]) norm.setXYZ(at, normal.x, normal.y, normal.z);
    }
  }
  return geo;
}

export function tailoring(s: Sculpt, joint: Node) {
  const stud = (mat: Material, pos: Point, r: number, scale: Point = [1, 1, 1], rot?: Point) =>
    s.add(shapes.sphere(1, 8, 6), mat, joint, pos, rot, [r * scale[0], r * scale[1], r * scale[2]]);
  const cord = (mat: Material, r: number, ...path: Point[]) =>
    s.add(taperTube(path.map(p => new Vec3(...p)), () => r, Math.max(4, path.length * 2), 6), mat, joint);
  return { stud, cord };
}
