import { type Geometry, Mat4, Vec3 } from '../../engine/api/index.ts';
import type { Hand } from './hands';
import { clamp, mulberry, smooth } from '../../util';

const bell = (x: number) => Math.exp(-x * x);
const fade = (x: number) => smooth(clamp(x, 0, 1));

/** Keep the heads low and staggered and follow the tendons back towards the wrist. */
export function knuckleRelief(g: Geometry, hand: Hand) {
  const { position: p, color } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (z <= 0 || y < -0.124) continue;
    const back = fade(z / 0.008) * fade((0.124 + y) / 0.014);
    let lift = 0, flush = 0;
    for (const finger of hand.f) {
      const root = finger.j[0].position;
      const across = x - root.x, along = y - root.y;
      const head = bell(across / 0.008) * bell((along - 0.005) / 0.010);
      const line = across + root.x * 0.43 * fade(along / 0.09);
      lift += head * 0.00105 + 0.00058 * bell(line / 0.0035) * bell((along - 0.04) / 0.029);
      flush += head;
    }
    p.setZ(i, z + back * lift);
    color.setXYZ(i, color.getX(i) * (1 + 0.06 * back * flush),
      color.getY(i) * (1 - 0.035 * back * flush), color.getZ(i) * (1 - 0.025 * back * flush));
  }
}

// Interpolate the actual skin along each fingertip's local nail axis.
function bedHeight(q: Vec3, faces: Vec3[]) {
  let height = -Infinity;
  for (let k = 0; k < faces.length; k += 3) {
    const a = faces[k], b = faces[k + 1], c = faces[k + 2];
    const bx = b.x - a.x, by = b.y - a.y, cx = c.x - a.x, cy = c.y - a.y;
    const det = bx * cy - by * cx;
    if (Math.abs(det) < 1e-12) continue;
    const u = ((q.x - a.x) * cy - (q.y - a.y) * cx) / det;
    const v = ((q.y - a.y) * bx - (q.x - a.x) * by) / det;
    if (u >= 0 && v >= 0 && u + v <= 1) height = Math.max(height, a.z + u * (b.z - a.z) + v * (c.z - a.z));
  }
  return height;
}

/** Seat both sizes of plates on the reshaped fingertips. Keep the buried sidewalls. */
export function fitNailBeds(hand: Hand) {
  const skin = hand.bareSkin!, g = skin.geometry, nails = hand.nails.geometry;
  const { position, skinIndex, color } = nails.attributes;
  const indices = g.index!.array;
  // The plate is followed by a buried copy of each perimeter point.
  const coarse = position.count === 5 * 17;
  const cols = coarse ? 3 : 7, rows = coarse ? 3 : 8;
  const plate = cols * rows, stride = plate + 2 * (cols + rows - 2);
  const rim: number[] = [];
  for (let x = 0; x < cols; x++) rim.push(x);
  for (let y = 1; y < rows; y++) rim.push(y * cols + cols - 1);
  for (let x = cols - 2; x >= 0; x--) rim.push(plate - cols + x);
  for (let y = rows - 2; y > 0; y--) rim.push(y * cols);
  for (let start = 0; start < position.count; start += stride) {
    const bone = skinIndex.getX(start);
    const local = new Mat4().multiplyMatrices(skin.skeleton.boneInverses[bone], skin.bindMatrix);
    const world = local.clone().invert();
    const points = Array.from({ length: g.attributes.position.count }, (_, i) =>
      new Vec3().fromBufferAttribute(g.attributes.position, i).applyMatrix4(local));
    const faces: Vec3[] = [];
    for (let i = 0; i < indices.length; i += 3) {
      const a = points[indices[i]];
      if (a.y > 0.004 || Math.abs(a.x) > 0.023 || Math.abs(a.z) > 0.024) continue;
      faces.push(a, points[indices[i + 1]], points[indices[i + 2]]);
    }
    for (let j = 0; j < plate; j++) {
      const i = start + j, u = 2 * (j % cols) / (cols - 1) - 1, v = Math.floor(j / cols) / (rows - 1);
      const q = new Vec3().fromBufferAttribute(position, i).applyMatrix4(local);
      q.y += (-0.0003 - 0.00075 * u * u) * (1 - v) + 0.0006 * v * u * u;
      const z = bedHeight(q, faces);
      if (!Number.isFinite(z)) continue;
      const moon = bell((v - 0.1 + 0.09 * u * u) / 0.11);
      const free = fade((v - 0.86) / 0.14);
      const lip = 1 - 0.11 * Math.abs(u) ** 5 - 0.06 * bell(v / 0.1);
      color.setXYZ(i, lip + 0.14 * free, lip * (0.85 + 0.19 * moon + 0.39 * free),
        lip * (0.88 + 0.2 * moon + 0.37 * free));
      q.z = z + 0.00031 + 0.00019 * (1 - u * u) * Math.sin(v * Math.PI) + 0.00012 * free;
      q.applyMatrix4(world);
      position.setXYZ(i, q.x, q.y, q.z);
    }
    // Carry the rim with the new outline, turning inward under the cuticle.
    for (const [k, j] of rim.entries()) {
      const q = new Vec3().fromBufferAttribute(position, start + j).applyMatrix4(local);
      q.z -= 0.00085;
      q.applyMatrix4(world);
      position.setXYZ(start + plate + k, q.x, q.y, q.z);
    }
  }
  nails.computeVertexNormals();
}

/** Break up the parallel finger folds and add fine intersecting lines on the back of the hand. */
export function* skinLines(c: CanvasRenderingContext2D, n: CanvasRenderingContext2D, r: CanvasRenderingContext2D) {
  const rand = mulberry(9513);
  for (const g of [c, n, r]) {
    g.resetTransform();
    g.beginPath();
    g.rect(0, 0, 1024, 1024);
    g.clip();
    g.lineCap = 'round';
  }
  const line = (x: number, y: number, w: number, slope: number, strength: number, width: number) => {
    const arc = (rand() - 0.5) * w * 0.43, notch = (rand() - 0.5) * w * 0.24;
    for (const [g, ink, shift] of [[c, '#864730', 0], [c, '#fff9e8', -1],
      [n, '#8054f8', -0.9], [n, '#80acf8', 0.9], [r, '#ffffff', 0]] as const) {
      g.strokeStyle = ink;
      g.globalAlpha = strength * (g === n ? 1.6 : 1);
      g.lineWidth = width;
      g.beginPath();
      g.moveTo(x, y + shift);
      g.bezierCurveTo(x + w * 0.35, y + arc + shift, x + w * 0.62, y + slope + notch + shift,
        x + w, y + slope + shift);
      g.stroke();
    }
  };
  for (let i = 0; i < 22000; i++) {
    if (i % 500 === 0) yield;
    const x = rand() * 1024, y = rand() * 1024;
    line(x, y, 2 + 8 * rand(), (rand() - 0.5) * 10, 0.04 + rand() * 0.085, 0.5 + rand() * 0.65);
  }
  for (let k = 0; k < 4; k++) {
    for (const [x, y, size] of [[128 + k * 256, 544, 78], [128 + k * 256, 784, 62],
      [689 - 115 * k, 268 - (k === 3 ? 26 : 0), 43]]) {
      for (let i = 0; i < 45; i++) {
        const off = (rand() - 0.5) * size;
        const w = size * (0.14 + rand() * 0.86);
        line(x + (rand() - 0.5) * size - w / 2, y + off, w, rand() * 9 - 4.5, 0.055 + rand() * 0.11, 1);
      }
    }
  }
}
