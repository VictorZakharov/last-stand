// A model drawn plain in Node, its loose parts in pink: whole, and close on the first of them.
import { createCanvas } from '@napi-rs/canvas';

/** a view's side (px), and how far it's turned round and tipped down (rad) */
const SIDE = 420;
const TURN = -0.6;
const TIP = 0.35;
/** the least a close view spans each way (m) */
const CLOSE = 0.144;

/** A point as the view sees it: across, up, and towards the eye. */
function seen(x, y, z) {
  const across = x * Math.cos(TURN) + z * Math.sin(TURN), back = z * Math.cos(TURN) - x * Math.sin(TURN);
  return [across, y * Math.cos(TIP) - back * Math.sin(TIP), y * Math.sin(TIP) + back * Math.cos(TIP)];
}

const cornersSeen = ({ corners: c }) => [0, 3, 6].map((at) => seen(c[at], c[at + 1], c[at + 2]));

/** How light a triangle is drawn, by the way it faces. */
function shadeOf(c) {
  const u = [c[3] - c[0], c[4] - c[1], c[5] - c[2]], v = [c[6] - c[0], c[7] - c[1], c[8] - c[2]];
  const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const lit = normal[0] * 0.4 + normal[1] * 0.8 + normal[2] * 0.45;
  return 70 + 150 * Math.abs(lit / (Math.hypot(...normal) || 1));
}

/** One view, `half` metres each way from (`x`, `y`), drawn `left` pixels in. */
function drawView(image, left, triangles, loose, { x, y, half }) {
  const depth = new Float32Array(SIDE * SIDE).fill(-Infinity);
  const scale = SIDE / 2 / half;
  for (const triangle of triangles) {
    const [a, b, c] = cornersSeen(triangle).map(([u, v, w]) => [
      (u - x) * scale + SIDE / 2,
      SIDE / 2 - (v - y) * scale,
      w,
    ]);
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(area) < 1e-9) continue;
    const share = (one, two, px, py) => ((two[0] - one[0]) * (py - one[1]) - (two[1] - one[1]) * (px - one[0])) / area;
    const shade = shadeOf(triangle.corners), pink = loose.has(triangle);
    const low = [0, 1].map((k) => Math.max(0, Math.floor(Math.min(a[k], b[k], c[k]))));
    const high = [0, 1].map((k) => Math.min(SIDE - 1, Math.ceil(Math.max(a[k], b[k], c[k]))));
    for (let py = low[1]; py <= high[1]; py++) {
      for (let px = low[0]; px <= high[0]; px++) {
        const ofA = share(b, c, px + 0.5, py + 0.5), ofB = share(c, a, px + 0.5, py + 0.5);
        const ofC = share(a, b, px + 0.5, py + 0.5);
        const near = ofA * a[2] + ofB * b[2] + ofC * c[2];
        if (ofA < 0 || ofB < 0 || ofC < 0 || near <= depth[py * SIDE + px]) continue;
        depth[py * SIDE + px] = near;
        image.data.set(
          pink ? [255, shade * 0.4, 200, 255] : [shade, shade, shade, 255],
          (py * image.width + px + left) * 4
        );
      }
    }
  }
}

/** What a view of `triangles` is centred on and spans. */
function framed(triangles, least) {
  const low = [Infinity, Infinity], high = [-Infinity, -Infinity];
  for (const triangle of triangles) {
    for (const point of cornersSeen(triangle)) {
      for (const k of [0, 1]) {
        low[k] = Math.min(low[k], point[k]);
        high[k] = Math.max(high[k], point[k]);
      }
    }
  }
  const span = Math.max(high[0] - low[0], high[1] - low[1]);
  return { x: (low[0] + high[0]) / 2, y: (low[1] + high[1]) / 2, half: Math.max(span * 0.55, least) };
}

/** The two views of a model as a PNG: whole, and close on its first loose part. */
export function looseDrawn(triangles, parts) {
  const canvas = createCanvas(SIDE * 2, SIDE), context = canvas.getContext('2d');
  const image = context.createImageData(SIDE * 2, SIDE);
  const loose = new Set(parts.flatMap((part) => part.of));
  drawView(image, 0, triangles, loose, framed(triangles, 0));
  drawView(image, SIDE, triangles, loose, framed(parts[0].of, CLOSE));
  context.putImageData(image, 0, 0);
  return canvas.toBuffer('image/png');
}
