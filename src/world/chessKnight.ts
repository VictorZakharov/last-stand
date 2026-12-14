// A carved horse facing +Z. Sections and fittings in mm above the board.
import { floats, Geometry, Node, Vec3, type Material } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { part } from './decorKit';

type Section = [x: number, y: number, z: number, radiusX: number, radiusZ: number];
type Point = [number, number, number];

// Loft rings across the neck or perpendicular to the bridge of the nose.
// Share the seam and project the grain across the blank for a continuous cut.
function carving(rows: Section[], sides: number, tilt = 0): Geometry {
  const pos: number[] = [], uv: number[] = [], index: number[] = [];
  for (const [x, y, z, w, d] of rows) {
    const first = pos.length / 3;
    for (let i = 0; i < sides; i++) {
      const a = 2 * Math.PI * i / sides, r = d * Math.cos(a);
      const px = x + w * Math.sin(a), py = y - r * Math.sin(tilt), pz = z + r * Math.cos(tilt);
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

export function knightHead(base: Node, body: Material, shade: Material, inlay: Material): void {
  const horse = new Node();
  // Turn the jaw slightly past the mane, still looking up the file.
  horse.rotation.y = 0.38;
  const oval = (mat: Material, x: number, y: number, z: number, w: number, h: number, d: number) =>
    part(horse, shapes.sphere(0.001, 10, 7).scale(w, h, d), mat, [x / 1000, y / 1000, z / 1000]);
  const line = (mat: Material, radius: number, points: Point[]) => {
    const curve = new shapes.CatmullRom3(points.map(p => new Vec3(...p).multiplyScalar(0.001)));
    part(horse, shapes.tube(curve, points.length * 2, radius / 1000, 7), mat);
  };
  part(horse, carving([
    [0, 11, 0, 10.5, 10.6], [0, 14, -0.3, 10, 10.8], [0, 18, -1.8, 9.2, 10.2],
    [0, 23, -3.5, 7.8, 9], [0, 29, -5.4, 6.5, 7.5], [0, 35, -6.2, 5.7, 6.6],
    [0, 41, -5.6, 5.4, 6.4], [0, 47, -4, 5.4, 6.3], [0, 51, -1.8, 5.3, 5.5],
    [0, 54, 0, 3, 3.6], [0, 55, 0, 0, 0],
  ], 22), body);
  // Broad poll, cheekbones and tapered bridge, flaring again at the lips.
  part(horse, carving([
    [0, 55, -3, 0, 0], [0, 53.7, -1.7, 4.9, 4.7], [0, 51, 0.5, 6.8, 7.2],
    [0, 47.7, 3.3, 7.5, 8.5], [0, 44.4, 6.1, 6.7, 8.2], [0, 41.7, 8.5, 5.6, 6.4],
    [0, 38.5, 11, 4.6, 4.7], [0, 35.5, 13.4, 4.4, 4.1], [0, 33.1, 15.4, 5, 4.5],
    [0, 31, 16.8, 4.8, 4], [0, 29.7, 17.8, 3.6, 3], [0, 29, 18.4, 0, 0],
  ], 20, 2.45), body);
  for (const s of [-1, 1]) {
    // Swept locks straddle the crest, tapering over the shoulders.
    for (const [y, z, w, fall] of [[25, -12, 9, 11], [32, -13, 8, 13], [38.5, -13, 7, 10],
      [45, -11.7, 6.7, 12], [51, -9, 6.6, 10], [55.7, -4.7, 5.8, 9]]) {
      const sweep = fall + s * 1.8;
      part(horse, carving([
        [s * w, y - sweep, z + 6, 0, 0], [s * w, y - sweep * 0.76, z + 3, 1.2, 2.1],
        [s * w * 0.76, y - sweep * 0.48, z, 2.2, 2.6], [s * w * 0.39, y - 2, z - 1, 2.7, 2.7],
        [s * 0.75, y, z + 0.3, 2.1, 2.2], [0, y + 1.4, z + 2, 0, 0],
      ], 9), shade);
    }
    part(horse, carving([
      [s * 3.6, 51, -0.6, 2.3, 2.4], [s * 4.2, 55, -0.2, 2.4, 1.85],
      [s * 5.5, 58.4, 0.4, 1.9, 1.45], [s * 7, 63.5, 1.4, 0, 0],
    ], 10), body);
    oval(shade, s * 4.85, 57.1, 1.56, 0.92, 2.7, 0.45).rotation.z = -s * 0.29;
    oval(body, s * 4.8, 43.7, 2.8, 3.3, 5.6, 5.2);
    oval(inlay, s * 5.85, 48.4, 8.25, 1.35, 1.35, 1.65);
    line(body, 1.13, [[s * 6.6, 49, 4.6], [s * 6, 50.3, 7], [s * 4.5, 49.4, 10]]);
    oval(shade, s * 3.45, 34, 18.3, 1.12, 1.55, 1.25).rotation.x = -0.5;
    // Bridle from poll to bit.
    line(shade, 0.85, [[s * 4.5, 53, -2], [s * 7.6, 47, 2], [s * 7.5, 42.4, 5],
      [s * 4.5, 36, 10.8], [s * 4.7, 31.4, 14.8]]);
    oval(inlay, s * 4.8, 31.6, 14.7, 0.8, 1.6, 1.6);
  }
  line(shade, 0.83, [[-4.4, 36, 11], [-4.4, 35.5, 13.4], [-3.1, 37.3, 15.6], [0, 38.1, 16.5],
    [3.1, 37.3, 15.6], [4.4, 35.5, 13.4], [4.4, 36, 11]]);
  line(shade, 0.40, [[-3.7, 30, 17.5], [-2.5, 31.1, 19.3], [0, 31.6, 20], [2.5, 31.1, 19.3], [3.7, 30, 17.5]]);
  // The table batches direct children by finish, including while a piece
  // is in hand. Bake the turn before the metal set gets its reflection UVs.
  for (const child of [...horse.children]) {
    child.position.applyQuaternion(horse.quaternion);
    child.quaternion.premultiply(horse.quaternion);
    base.add(child);
  }
}
