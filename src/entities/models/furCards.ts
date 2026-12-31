// Cards of combed strands, as a pelt's fur hangs in (the warrior's mantle, warriorDress.ts): a ribbon a lock, and the
// picture of the strands on it.
import {
  ClampToEdgeWrapping, DataTexture, floats, Geometry, LinearFilter, LinearMipmapLinearFilter,
  RGBAFormat, SRGBColorSpace, Vec3,
} from '../../engine/api/index.ts';
import { newCanvas } from '../../core/canvasMaker';
import { readCtx2d } from '../../core/textures';
import { mulberry } from '../../util';

let strands: DataTexture | undefined;

/**
 * A cut-out map from a canvas, its see-through pixels given its strands' mean colour (alpha kept): cleared to
 * transparent black, the filtering and the mipmaps blended that black into every edge the alpha test keeps, a dark
 * outline round the hair against a bright sky. (A canvas is stored premultiplied, so the colour is set in the pixels
 * read back, and the map made from them; rows turned over as a canvas texture's are.)
 */
function bledMap(c: CanvasRenderingContext2D, W: number, H: number): DataTexture {
  const src = c.getImageData(0, 0, W, H).data, d = new Uint8Array(W * H * 4);
  const inv255 = 1 / 255, inv128 = 1 / 128;
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0, len = src.length; i < len; i += 4) {
    const alpha = src[i + 3];
    if (alpha === 0) continue;
    const a = alpha * inv255;
    r += src[i] * a; g += src[i + 1] * a; b += src[i + 2] * a; n += a;
  }
  if (n > 0) { const invN = 1 / n; r *= invN; g *= invN; b *= invN; }
  const rowStride = W * 4;
  for (let y = 0; y < H; y++) {
    let i = y * rowStride, o = (H - 1 - y) * rowStride;
    for (let x = 0; x < W; x++, i += 4, o += 4) {
      const alpha = src[i + 3];
      if (alpha >= 128) {
        d[o] = src[i]; d[o + 1] = src[i + 1]; d[o + 2] = src[i + 2]; d[o + 3] = alpha;
      } else if (alpha === 0) {
        d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 0;
      } else {
        const k = alpha * inv128, invK = 1 - k;
        d[o] = src[i] * k + r * invK; d[o + 1] = src[i + 1] * k + g * invK; d[o + 2] = src[i + 2] * k + b * invK;
        d[o + 3] = alpha;
      }
    }
  }
  const t = new DataTexture(d, W, H, RGBAFormat);
  t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.wrapS = t.wrapT = ClampToEdgeWrapping;
  t.needsUpdate = true;
  return t;
}

/** Loose strands down a card, thinning to a ragged tip. */
export function strandMap(): DataTexture {
  if (strands) return strands;
  const W = 128, H = 512, cv = newCanvas(1, 1);
  cv.width = W; cv.height = H;
  // (drawn and read back on the CPU, `readCtx2d`: read from a canvas on the GPU, `bledMap` waited for the GPU's
  // process, which under the loading screen is making the village's pipelines: 117 ms of the first head's build on a
  // desktop's first visit, as long as that process is busy on a slower device, #838)
  const c = readCtx2d(cv), rng = mulberry(29);
  c.clearRect(0, 0, W, H);
  for (let k = 0; k < 58; k++) {
    // A dense core with some longer, paler hairs fanning away from it.
    const e = rng() * 2 - 1, x0 = W / 2 + Math.sign(e) * Math.abs(e) ** 1.6 * W * 0.41;
    const len = H * (0.48 + rng() * 0.52 - 0.12 * Math.abs(e));
    const wave = (rng() - 0.5) * 22, drift = (rng() - 0.5) * 32;
    const light = Math.round(72 + rng() * 133 + 50 * len / H);
    c.strokeStyle = `rgb(${light},${light},${light})`;
    c.lineWidth = 1 + rng() * 1.4;
    c.beginPath();
    for (let y = 0; y <= len; y += 8) {
      const t = y / H;
      const x = x0 + (drift * t + Math.sin(t * 6 + k) * wave) * t;
      if (y === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.stroke();
  }
  // the tip thins out
  c.globalCompositeOperation = 'destination-in';
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.65, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  strands = bledMap(c, W, H);
  strands.colorSpace = SRGBColorSpace; strands.anisotropy = 4;
  return strands;
}

/** A lock lifting out of the pelt and falling under its own weight. Keep its width across
 *  the fall throughout. Turning it away from the chest at each point flipped it at the crest. */
export function furCard(root: Vec3, fall: Vec3, lift: number, width: number, twist: number, tone: number, segs: number): Geometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], col: number[] = [];
  const p = new Vec3(), tangent = new Vec3(), across = new Vec3(-fall.z, 0, fall.x).normalize(), X = new Vec3();
  for (let i = 0; i <= segs; i++) {
    // Spend more of the segments on the curve at the root.
    const f = i / segs, t = f * (0.72 + 0.28 * f), bend = t * (1 - t);
    p.copy(root).addScaledVector(fall, t + 0.42 * bend);
    p.y += 4 * lift * bend;
    tangent.copy(fall).multiplyScalar(1 + 0.42 * (1 - 2 * t));
    tangent.y += 4 * lift * (1 - 2 * t);
    X.copy(across).applyAxisAngle(tangent.normalize(), twist * t);
    const w = width * (0.72 + 1.1 * bend - 0.24 * t * t) / 2;
    pos.push(p.x - X.x * w, p.y - X.y * w, p.z - X.z * w, p.x + X.x * w, p.y + X.y * w, p.z + X.z * w);
    const u = twist < 0 ? 1 : 0;
    uv.push(u, 1 - t, 1 - u, 1 - t);
    const c = tone * (0.23 + 0.91 * t); col.push(c, c, c, c, c, c);
    if (i < segs) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(pos, 3));
  g.setAttribute('uv', floats(uv, 2));
  g.setAttribute('color', floats(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
