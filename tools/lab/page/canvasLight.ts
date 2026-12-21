// A frame's pixels as light: the canvas as read back and each pixel's light by Rec. 709's weights. Out of `light.ts`,
// which reads the page's canvas: these import nothing of the page, so the lab's headless host reads its natively drawn
// frames by them too (tools/lab/headless).

/** The canvas's pixels as last drawn, each channel as encoded (1 is white), its size and whether it's HDR. */
export interface Canvas {
  pixels: Float32Array;
  width: number;
  height: number;
  hdr: boolean;
}

/** A box of the canvas's pixels, from its bottom left (the canvas reads from its bottom row up). */
export interface CanvasBox {
  left: number;
  bottom: number;
  width: number;
  height: number;
}

/** An SDR channel's light by gamma 2.2. */
const sdrLight = (encoded: number): number => Math.max(0, encoded) ** 2.2;

/** the light of each of an SDR channel's 256 values: a byte's light worked out at each read was a sixth of a
 *  `trialzoom --spots` share's time (12 of 71 s), every frame's sampled pixels decoded by a power */
const SDR_LIGHTS = Float64Array.from({ length: 256 }, (_, byte) => sdrLight(Math.fround(byte / 255)));

/** An encoded channel's light: by the sRGB curve (extended past 1) for an HDR frame, gamma 2.2 for an SDR one (a
 *  byte's own, `SDR_LIGHTS`, where the channel is one: the canvas's pixels are its bytes over 255, as floats). */
export function decoded(encoded: number, hdr: boolean): number {
  if (!hdr) {
    const byte = Math.round(encoded * 255);
    const isByte = byte >= 0 && byte <= 255 && Math.fround(byte / 255) === encoded;
    return isByte ? SDR_LIGHTS[byte] : sdrLight(encoded);
  }
  if (encoded <= 0.04045) return encoded / 12.92;
  return ((encoded + 0.055) / 1.055) ** 2.4;
}

/** The light of the pixel at `at` (its first channel's index), Rec. 709's weights. */
export function pixelLight(canvas: Canvas, at: number): number {
  const { pixels, hdr } = canvas;
  const red = decoded(pixels[at], hdr);
  const green = decoded(pixels[at + 1], hdr);
  const blue = decoded(pixels[at + 2], hdr);
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** The brightest channel's light of the pixel at `at`: what the grade grows past the knee. */
export function topLight(canvas: Canvas, at: number): number {
  const { pixels, hdr } = canvas;
  return Math.max(decoded(pixels[at], hdr), decoded(pixels[at + 1], hdr), decoded(pixels[at + 2], hdr));
}

/**
 * An SDR frame's RGBA bytes, its rows from the top down (as a texture is read back), as a `Canvas` read from its
 * bottom row up, as the page's canvas is read: the same pixels sampled by a measure that steps over rows.
 */
export function canvasOfBytes(bytes: Uint8Array, width: number, height: number): Canvas {
  const pixels = new Float32Array(bytes.length);
  const row = width * 4;
  for (let y = 0; y < height; y++) {
    const from = (height - 1 - y) * row;
    const to = y * row;
    for (let at = 0; at < row; at++) pixels[to + at] = bytes[from + at] / 255;
  }
  return { pixels, width, height, hdr: false };
}
