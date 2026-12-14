// A carved horse facing +Z. Sections and fittings in mm above the board.
import { floats, Geometry, Node, Vec3, type Material } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { part } from './decorKit';

type Section = [x: number, y: number, z: number, radiusX: number, radiusZ: number, angle?: number];
type Point = [number, number, number];

// Loft rings across the neck or perpendicular to the bridge of the nose.
// Share the seam and project the grain across the blank for a continuous cut.
export function carving(rows: Section[], sides: number, tilt = 0): Geometry {
  const pos: number[] = [], uv: number[] = [], index: number[] = [];
  for (const [x, y, z, w, d, angle = tilt] of rows) {
    const first = pos.length / 3;
    for (let i = 0; i < sides; i++) {
      const a = 2 * Math.PI * i / sides, r = d * Math.cos(a);
      const px = x + w * Math.sin(a), py = y - r * Math.sin(angle), pz = z + r * Math.cos(angle);
      pos.push(px / 1000, py / 1000, pz / 1000);
      uv.push((px + pz * 0.65) / 70, py / 70);
      if (first) {
        const p = first + i, q = first + (i + 1) % sides;
        index.push(p - sides, q - sides, p, q - sides, q, p);
      }
    }
  }
  const geo = new Geometry();
  geo.setAttribute('position', floats(pos, 3));
  geo.setAttribute('uv', floats(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

// Turn the head just enough to see the muzzle past the crest from the
// player's seat. Bake before batching and mapping the reflections.
export function mountKnight(base: Node, head: Node, yaw: number): void {
  head.rotation.y = yaw;
  for (const child of [...head.children]) {
    child.position.applyQuaternion(head.quaternion).add(head.position);
    child.quaternion.premultiply(head.quaternion);
    base.add(child);
  }
}

export function knightHead(base: Node, body: Material, shade: Material, inlay: Material, eye: Material): void {
  const horse = new Node();
  const oval = (mat: Material, x: number, y: number, z: number, w: number, h: number, d: number) =>
    part(horse, shapes.sphere(0.001, 10, 7).scale(w, h, d), mat, [x / 1000, y / 1000, z / 1000]);
  const line = (mat: Material, radius: number, points: Point[]) => {
    const curve = new shapes.CatmullRom3(points.map(p => new Vec3(...p).multiplyScalar(0.001)));
    part(horse, shapes.tube(curve, points.length * 2, radius / 1000, 7), mat);
  };
  part(horse, carving([
    [0, 11, 0, 10.5, 10.6], [0, 14, -0.3, 10, 10.8], [0, 18, -1.8, 9.2, 10.2],
    [0, 23, -3, 8.3, 9.7], [0, 29, -4.6, 7.4, 8.9], [0, 35, -5.2, 6.6, 8.6],
    [0, 41, -4.4, 6.2, 8.5], [0, 47, -3, 6.1, 8.2], [0, 51, -1.8, 5.6, 6.5],
    [0, 54, 0, 3, 3.6], [0, 55, 0, 0, 0],
  ], 22), body);
  // Broad poll, cheekbones and tapered bridge, flaring again at the lips.
  part(horse, carving([
    [0, 55, -3, 0, 0], [0, 53.7, -1.7, 4.9, 4.7], [0, 51, 0.5, 6.8, 7.2],
    [0, 47.7, 3.3, 7.6, 8.8], [0, 44.4, 6.1, 7, 8.2], [0, 41.7, 8.5, 5.6, 6.4],
    [0, 38.5, 11, 4.6, 4.7], [0, 35.5, 13.4, 4.4, 4.1], [0, 33.1, 15.4, 5, 4.5],
    [0, 31, 16.8, 4.8, 4], [0, 29.7, 17.8, 3.6, 3], [0, 29, 18.4, 0, 0],
  ], 20, 2.45), body);
  // A continuous arched crest with long, swept locks cut into either side.
  part(horse, carving([
    [0, 11, -8, 2, 1], [0, 16, -10, 5.1, 3.5], [0, 25, -11, 5, 5],
    [0, 34, -12, 4.7, 5.6], [0, 40, -11.5, 4.6, 5.8], [0, 46, -10, 4.5, 6],
    [0, 51, -7.4, 4.5, 6], [0, 54, -5.5, 4, 5.2], [0, 56.2, -3, 3.1, 3.5], [0, 57, -2, 0, 0],
  ], 18), shade);
  for (const s of [-1, 1]) {
    for (const [y, z, w, fall] of [[28, -12, 9.4, 16], [35, -13.4, 9, 20], [41, -13.4, 8.6, 21],
      [47, -12, 8.1, 23], [52, -10, 7.4, 24], [55.5, -6.8, 6.6, 20], [56, -3.6, 6.3, 13]]) {
      const sweep = fall + s * 1.4;
      part(horse, carving([
        [s * w, y - sweep, z + 6.4, 0, 0], [s * w, y - sweep * 0.9, z + 6.6, 0.64, 1.3],
        [s * w, y - sweep * 0.8, z + 6.45, 1, 2.2], [s * w * 0.96, y - sweep * 0.67, z + 5.45, 1.26, 2.6],
        [s * w * 0.88, y - sweep * 0.54, z + 3.55, 1.5, 2.85], [s * w * 0.78, y - sweep * 0.43, z + 1.67, 1.6, 2.8],
        [s * w * 0.69, y - sweep * 0.31, z + 0.5, 1.6, 2.65], [s * w * 0.55, y - sweep * 0.18, z, 1.5, 2.3],
        [s * 2, y, z + 0.5, 0, 0],
      ], 12), shade);
    }
    // Pointed forelock swept over the brow.
    part(horse, carving([
      [s * 3.3, 50.2 + s, 10.6, 0, 0], [s * 2.5, 52.7, 9, 1.5, 1.4],
      [s * 1.7, 54.6, 6.7, 1.95, 2.1], [s * 1.2, 55.9, 4.3, 2, 2.4],
      [s * 1.1, 56.6, 1.5, 1.6, 3], [0, 57.2, -1.7, 0, 0],
    ], 12), shade);
    part(horse, carving([
      [s * 3.6, 51, -0.6, 2.3, 2.4], [s * 4.2, 55, -0.2, 2.4, 1.85],
      [s * 5.5, 58.4, 0.4, 1.9, 1.45], [s * 7, 63.5, 1.4, 0, 0],
    ], 10), body);
    oval(shade, s * 4.85, 57.1, 1.56, 0.92, 2.7, 0.45).rotation.z = -s * 0.29;
    oval(body, s * 4.25, 44, 2.8, 3.7, 5.9, 5.6).rotation.x = -0.38;
    oval(eye, s * 5.95, 48.22, 8.35, 0.95, 1.16, 1.66).rotation.y = -s * 0.5;
    oval(inlay, s * 6.58, 48.46, 9, 0.35, 0.33, 0.36);
    line(body, 0.78, [[s * 6.6, 48.9, 4.6], [s * 6.2, 49.65, 7.4], [s * 5.3, 49.5, 9], [s * 4.2, 48.6, 10.6]]);
    oval(eye, s * 3.38, 34, 18.2, 0.85, 1.27, 0.76).rotation.x = -0.55;
    // Bridle from poll to bit.
    line(shade, 0.85, [[s * 4.5, 53, -2], [s * 7.6, 47, 2], [s * 7.5, 42.4, 5],
      [s * 4.5, 36, 10.8], [s * 4.7, 31.4, 14.8]]);
    oval(inlay, s * 4.8, 31.6, 14.7, 0.8, 1.6, 1.6);
  }
  line(shade, 0.83, [[-4.4, 36, 11], [-4.4, 35.5, 13.4], [-3.1, 37.3, 15.6], [0, 38.1, 16.5],
    [3.1, 37.3, 15.6], [4.4, 35.5, 13.4], [4.4, 36, 11]]);
  line(shade, 0.40, [[-3.7, 30, 17.5], [-2.5, 31.1, 19.3], [0, 31.6, 20], [2.5, 31.1, 19.3], [3.7, 30, 17.5]]);
  mountKnight(base, horse, 0.52);
}
