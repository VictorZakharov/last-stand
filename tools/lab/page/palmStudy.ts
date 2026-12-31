// Studio Mage right hand. Work in millimetres from the wrist, +x toward the thumb.
import { Attribute, type Geometry, type LitMaterial } from './sceneApi.ts';
import { canvasOf, ctx2d, pbrMaterialMaps } from '../../../src/core/textures';
import { clamp, mulberry, smooth } from '../../../src/util';
import { skinLines } from './handDetailStudy';

const fade = (v: number, a: number, b: number) => smooth(clamp((v - a) / (b - a), 0, 1));
const bell = (v: number) => Math.exp(-v * v);

// Blend a shallow cup into the two heel pads. Stagger the four smaller pads
// with the roots of the fingers so the palm has no straight transverse shelf.
export function palmRelief(g: Geometry) {
  const { position: p, color } = g.attributes;
  const roots = [[-32, 87], [-11, 94], [11, 98], [33, 94]];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * 1000, y = -p.getY(i) * 1000, depth = -p.getZ(i) * 1000;
    const web = fade(y, 82, 96) * fade(y, 110, 101) * fade(Math.abs(x), 34, 24);
    const mask = fade(depth, 1 - web * 2, 8 - web * 5) * fade(y, 8, 30) * fade(y, 115, 99)
      * fade(Math.abs(x), 44, 29) * fade(x, 29 + 0.31 * y, 17 + 0.31 * y);
    if (!mask) continue;
    const thumb = bell((x - 18 - 0.23 * (y - 34)) / 19) * bell((y - 41) / 29);
    const heel = bell((x + 24) / 15) * bell((y - 42) / 32);
    const cup = bell((x + 3) / 20) * bell((y - 56) / 26);
    let pads = 0;
    for (const [a, b] of roots) pads += bell((x - a) / 12) * bell((y - b) / 11);
    const target = 15 - 0.06 * y + 11 * thumb + 4.3 * heel - 1.9 * cup + 2.8 * pads;
    const blend = mask * (0.72 + 0.26 * fade(y, 62, 91));
    p.setZ(i, -(depth + (target - depth) * blend) / 1000);
    const flush = mask * (0.06 + 0.10 * pads + 0.075 * (thumb + heel));
    color.setXYZ(i, color.getX(i) * (1 + flush), color.getY(i) * (1 + 0.05 * mask),
      color.getZ(i) * (1 + 0.07 * mask));
  }
  // Ease the steep hollows at the finger webs without bridging adjacent fingers.
  const faces = g.index!.array, sum = new Float32Array(p.count), degree = new Uint16Array(p.count);
  for (const i of faces) degree[i]++;
  for (let pass = 0; pass < 9; pass++) {
    sum.fill(0);
    for (let i = 0; i < faces.length; i++) sum[faces[i]] += p.getZ(faces[i % 3 === 2 ? i - 2 : i + 1]);
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i);
      if (z > 0 || !degree[i]) continue;
      const w = fade(Math.abs(p.getX(i)), 0.04, 0.025) * bell((p.getY(i) + 0.099) / 0.012);
      p.setZ(i, z + w * 0.75 * (sum[i] / degree[i] - z));
    }
  }
}

// Keep the original maps in the left half. The palm gets its own projection
// on the right so the lines cannot show through on the back or the nails.
function palmMaps(mat: LitMaterial, detail: boolean) {
  const sheet = (source: LitMaterial['map']) => {
    const image = source?.image;
    if (!(image instanceof HTMLCanvasElement)) throw new Error('Expected a painted Mage skin map');
    const canvas = canvasOf(2048, 1024), g = ctx2d(canvas);
    g.drawImage(image, 0, 0, 1024, 1024);
    // Reuse the uncreased grain above the finger rows.
    for (let i = 0; i < 4; i++) {
      g.save();
      g.translate(1024, (i + i % 2) * 256);
      g.scale(1, i % 2 ? -1 : 1);
      g.drawImage(image, 0, 0, 512, 128, 0, 0, 1024, 256);
      g.restore();
    }
    g.translate(1536, 64);
    g.scale(8, 8);
    g.lineCap = 'round';
    return g;
  };
  const c = sheet(mat.map), n = sheet(mat.normalMap), r = sheet(mat.roughnessMap);
  const random = mulberry(125);
  function crease(path: number[], width: number, strength: number) {
    const [x, y, a, b, d, e, u, v] = path;
    const peak = 0.3 + random() * 0.4;
    for (const [g, ink, shift] of [[c, '#8b422e', 0], [c, '#fff4df', -0.55],
      [n, '#8057f9', -0.29], [n, '#80a9f9', 0.29], [r, '#ffffff', 0]] as const) {
      const stroke = g.createLinearGradient(x, y, u, v);
      stroke.addColorStop(0, ink + '00');
      stroke.addColorStop(peak, ink);
      stroke.addColorStop(1, ink + '00');
      g.strokeStyle = stroke;
      g.globalAlpha = strength * (g === n ? 1.4 : 1);
      g.lineWidth = width;
      g.beginPath();
      g.moveTo(x, y + shift);
      g.bezierCurveTo(a, b + shift, d, e + shift, u, v + shift);
      g.stroke();
    }
  }
  for (const line of [
    [-42, 81, -24, 76, -5, 78, 17, 90], [37, 80, 16, 80, 1, 64, -30, 57],
    [35, 79, 6, 71, -2, 42, 11, 16], [-19, 84, -9, 67, -9, 46, -5, 26],
    [-31, 60, -14, 52, -8, 45, -2, 34], [-24, 12, -10, 16, 9, 11, 23, 12],
  ]) {
    crease(line, 1.6, 0.055);
    crease(line, 0.35 + random() * 0.23, 0.15);
    crease(line.map(v => v + random() * 2.4), 0.24, 0.12);
  }
  for (let i = 0; i < 125; i++) {
    const x = random() * 56 - 29, y = random() * 70 + 18;
    const length = 2 + random() * 9, tilt = (random() - 0.5) * 12;
    crease([x, y, x + 2, y + 0.3, x + length * 0.7, y + tilt * 0.6, x + length, y + tilt], 0.18, 0.09);
  }
  if (detail) skinLines(c, n, r);
  return pbrMaterialMaps({ albedo: c.canvas, normal: n.canvas, rough: r.canvas }, 1, detail ? 0.65 : 0.42);
}

/** Split the palm's UVs after computing smooth normals, retaining the original joint weights. */
export function finishPalm(g: Geometry, mat: LitMaterial, detail = false) {
  const { position: p, normal, uv } = g.attributes;
  const indices = Uint32Array.from(g.index!.array);
  const copies = new Map<number, number>();
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i + 1], c = indices[i + 2];
    if (normal.getZ(a) + normal.getZ(b) + normal.getZ(c) >= 0) continue;
    if (p.getY(a) < -0.114 || p.getY(a) > 0 || p.getX(a) > 0.052) continue;
    for (let j = i; j < i + 3; j++) {
      const old = indices[j];
      if (!copies.has(old)) copies.set(old, p.count + copies.size);
      indices[j] = copies.get(old)!;
    }
  }
  for (const [key, src] of Object.entries(g.attributes)) {
    const size = src.itemSize;
    const data = new Float32Array((p.count + copies.size) * size);
    data.set(src.array);
    if (src === uv) for (let i = 0; i < p.count; i++) data[2 * i] *= 0.5;
    for (const [old, copy] of copies) {
      if (src === uv) {
        data[2 * copy] = (1536 + p.getX(old) * 8000) / 2048;
        data[2 * copy + 1] = 1 - (64 - p.getY(old) * 8000) / 1024;
      } else data.copyWithin(copy * size, old * size, (old + 1) * size);
    }
    g.setAttribute(key, new Attribute(data, size));
  }
  g.setIndex(indices);
  Object.assign(mat, palmMaps(mat, detail));
  if (detail) mat.roughness = 0.69;
}
