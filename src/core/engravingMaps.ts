// The engraved maps' pixels from a height field (core/engraving.ts): its albedo, normal and roughness, with no canvas
// in it, so a worker makes the steel's as the game loads (`engraving.worker.ts`: 1.35 s of a CPU slowed six times,
// the loading screen frozen).
import { clamp } from '../util';

/** A pixel's albedo (r, g, b) and roughness from its height `h` (0..1), its depth in a groove (0..1) and the base
 *  albedo under it (`i`, 0..1). */
export type Tint = (h: number, groove: number, i: number) => [number, number, number, number];

/** An albedo's pixels to lay the ornament over, `width` square, tiled. */
export interface BasePixels { data: Uint8ClampedArray; width: number }

/** The three maps' RGBA pixels. */
export interface DerivedPixels { albedo: Uint8ClampedArray; normal: Uint8ClampedArray; roughness: Uint8ClampedArray }

/** The worn steel's grime in the grooves and polish on the raised bands, over the steel's own albedo. */
const _steelOut: [number, number, number, number] = [0, 0, 0, 0];
export const steelTint: Tint = (hv, g, b) => {
  const hi = hv > 0.5 ? hv - 0.5 : 0;
  const k = clamp(b * (1 - g * 0.75) + hi * 0.35, 0, 1);
  _steelOut[0] = _steelOut[1] = _steelOut[2] = k;
  _steelOut[3] = clamp(0.34 + g * 0.5 - hi * 0.3 + (1 - b) * 0.3, 0.1, 1);
  return _steelOut;
};

/** The maps from a height field's RGBA pixels (its red the height), `w`×`h`, `base` under the ornament. */
export function deriveMaps(src: Uint8ClampedArray, w: number, h: number, base: BasePixels | null, tint: Tint):
  DerivedPixels {
  // a light blur, so the grooves have sloped walls (the normal needs a gradient to catch light)
  const n = w * h, inv255 = 1 / 255, inv3 = 1 / 3;
  const H = new Float32Array(n), B = new Float32Array(n);
  for (let i = 0; i < n; i++) H[i] = src[i * 4] * inv255;
  const w1 = w - 1, h1 = h - 1;
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < h; y++) {
      const row = y * w;
      B[row] = (H[row] + H[row] + H[row + (w1 > 0 ? 1 : 0)]) * inv3;
      for (let x = 1; x < w1; x++) B[row + x] = (H[row + x - 1] + H[row + x] + H[row + x + 1]) * inv3;
      if (w1 > 0) B[row + w1] = (H[row + w1 - 1] + H[row + w1] + H[row + w1]) * inv3;
    }
    for (let y = 0; y < h; y++) {
      const row = y * w;
      const prev = (y > 0 ? y - 1 : 0) * w;
      const next = (y < h1 ? y + 1 : h1) * w;
      for (let x = 0; x < w; x++) H[row + x] = (B[prev + x] + B[row + x] + B[next + x]) * inv3;
    }
  }
  const bd = base?.data ?? null, bs = base?.width ?? 1;
  const albedo = new Uint8ClampedArray(n * 4), normal = new Uint8ClampedArray(n * 4);
  const roughness = new Uint8ClampedArray(n * 4);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    const prev = (y > 0 ? y - 1 : 0) * w;
    const next = (y < h1 ? y + 1 : h1) * w;
    const byOff = bd ? (y % bs) * bs : 0;
    for (let x = 0; x < w; x++) {
      const i = row + x, i4 = i * 4, hv = H[i];
      const xl = x > 0 ? x - 1 : 0, xr = x < w1 ? x + 1 : w1;
      const dx = (H[row + xr] - H[row + xl]) * 3;
      const dy = (H[next + x] - H[prev + x]) * 3;
      const invL = 127.5 / Math.sqrt(dx * dx + dy * dy + 1);
      normal[i4] = -dx * invL + 127.5;
      normal[i4 + 1] = dy * invL + 127.5;
      normal[i4 + 2] = invL + 127.5;
      normal[i4 + 3] = 255;
      const b = bd ? bd[(byOff + (x % bs)) * 4] * inv255 : 1;
      const groove = hv < 0.5 ? (hv > 0 ? (0.5 - hv) * 2 : 1) : 0;
      const t = tint(hv, groove, b);
      albedo[i4] = t[0] * 255;
      albedo[i4 + 1] = t[1] * 255;
      albedo[i4 + 2] = t[2] * 255;
      albedo[i4 + 3] = 255;
      const ro = t[3] * 255;
      roughness[i4] = roughness[i4 + 1] = roughness[i4 + 2] = ro;
      roughness[i4 + 3] = 255;
    }
  }
  return { albedo, normal, roughness };
}
