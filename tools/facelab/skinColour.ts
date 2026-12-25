// Face harness: the skin's colour and relief where a ray met it (neckSeam.ts): the face's paint (its pictures'
// pixels), the neck's (its colour times its vertices'), and colours compared in CIE Lab.
import { Hit, LitMaterial, Maths, Mesh, Texture, Vec3 } from '../../src/engine/api/index.ts';
import { materialOf } from './meshes';

/** A colour: linear red, green and blue, or CIE lightness, a and b. */
export type Colour = [number, number, number];

/** A material's picture as its pixels. */
interface Pixels {
  width: number;
  height: number;
  bytes: Uint8ClampedArray;
  /** its rows run from the bottom (as a texture's do unless it says otherwise) */
  flipped: boolean;
}

/** A texture's pixels, null when it isn't painted on a canvas. */
function pixelsOf(texture: Texture | null | undefined): Pixels | null {
  const canvas = texture?.image as HTMLCanvasElement | undefined;
  if (!canvas || !canvas.getContext) return null;
  const { width, height } = canvas;
  const bytes = canvas.getContext('2d')!.getImageData(0, 0, width, height).data;
  return { width, height, bytes, flipped: texture!.flipY };
}

/** Where the pixel at a hit's `uv` starts in the picture's bytes. */
function pixelAt(pixels: Pixels, uv: { x: number; y: number }): number {
  const across = ((uv.x % 1) + 1) % 1;
  const down = pixels.flipped ? 1 - uv.y : uv.y;
  const column = Math.min(pixels.width - 1, Math.floor(across * pixels.width));
  const row = Math.min(pixels.height - 1, Math.max(0, Math.floor(down * pixels.height)));
  return (row * pixels.width + column) * 4;
}

/** An sRGB channel (0 to 1) made linear. */
const linear = (channel: number): number =>
  (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);

/** What reads the face's paint at a hit on it (linear), null where it has none. */
export function facePaint(face: Mesh): (hit: Hit) => Colour | null {
  const pixels = pixelsOf(materialOf(face).map);
  if (!pixels) return () => null;
  return ({ uv }) => {
    if (!uv) return null;
    const at = pixelAt(pixels, uv);
    return [0, 1, 2].map((channel) => linear(pixels.bytes[at + channel] / 255)) as Colour;
  };
}

/** How far the skin's surface tilts where its normal map draws it (degrees), and how rough it is. */
export interface Relief {
  tilt: number;
  roughness: number;
}

/** What reads the face's relief and roughness at a hit on it as its material draws them, null where it has no maps. */
export function faceRelief(face: Mesh): (hit: Hit) => Relief | null {
  const material: LitMaterial = materialOf(face);
  const normals = pixelsOf(material.normalMap);
  const roughness = pixelsOf(material.roughnessMap);
  const strength = material.normalScale?.x ?? 1;
  if (!normals || !roughness) return () => null;
  return ({ uv }) => {
    if (!uv) return null;
    const at = pixelAt(normals, uv);
    const [x, y, z] = [0, 1, 2].map((channel) => normals.bytes[at + channel] / 255 * 2 - 1);
    return {
      tilt: Maths.radToDeg(Math.atan2(Math.hypot(x * strength, y * strength), z)),
      // (a material's roughness is its picture's green)
      roughness: roughness.bytes[pixelAt(roughness, uv) + 1] / 255 * material.roughness,
    };
  };
}

/** The colour of a mesh with no picture where a ray met it (linear): its material's times its vertices'. */
export function plainColour(hit: Hit): Colour {
  const mesh = hit.object as Mesh;
  const base = materialOf(mesh).color;
  const painted = mesh.geometry.attributes.color;
  if (!painted || !hit.face) return [base.r, base.g, base.b];
  const { face } = hit;
  const share = hit.barycoord ?? new Vec3(1 / 3, 1 / 3, 1 / 3);
  const [red, green, blue] = [0, 1, 2].map((channel) => painted.getComponent(face.a, channel) * share.x
    + painted.getComponent(face.b, channel) * share.y + painted.getComponent(face.c, channel) * share.z);
  return [base.r * red, base.g * green, base.b * blue];
}

/** A linear colour in CIE Lab (D65). */
export function toLab([red, green, blue]: Colour): Colour {
  const x = (0.4124 * red + 0.3576 * green + 0.1805 * blue) / 0.95047;
  const y = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  const z = (0.0193 * red + 0.1192 * green + 0.9505 * blue) / 1.08883;
  const curve = (value: number): number => (value > 0.008856 ? Math.cbrt(value) : 7.787 * value + 16 / 116);
  return [116 * curve(y) - 16, 500 * (curve(x) - curve(y)), 200 * (curve(y) - curve(z))];
}

/** How different two colours in CIE Lab look (CIE76). */
export const difference = (a: Colour, b: Colour): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
