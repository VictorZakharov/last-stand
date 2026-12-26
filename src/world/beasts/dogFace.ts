// The sheepdog's folded ears, eyes, muzzle and collar. All the details ride the same skin as the coat.
import { Attribute, Color, Vec2, type Geometry } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { taperTube } from '../../entities/models/shapes';
import { tinted } from '../houseKit';
import { leaf, ramp, v, type Piece } from './pelt';

export const EYE = { x: 0.033, y: 0.664, z: 0.368, r: 0.0142 };
const dark = new Color(0x19171b), sable = new Color(0x453431), rose = new Color(0x995e51);

/** Sculpt the folds and dimples before recomputing the normals, keeping the colour of each point. */
function sculpt(g: Geometry, shape: (x: number, y: number, z: number, colour: Color) => number[]): Geometry {
  const p = g.attributes.position, rgb = new Float32Array(p.count * 3), colour = new Color();
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = shape(p.getX(i), p.getY(i), p.getZ(i), colour);
    p.setXYZ(i, x, y, z);
    colour.toArray(rgb, i * 3);
  }
  g.setAttribute('color', new Attribute(rgb, 3));
  g.computeVertexNormals();
  return g;
}

/** A broad cupped base folding forward onto itself. One ear stands a little higher. */
function ear(s: number, close: boolean): Piece {
  const geometry = sculpt(shapes.sphere(1, close ? 22 : 10, close ? 20 : 10), (x, y, z, colour) => {
    const t = (y + 1) / 2, bend = ramp(0.43, 0.86, t), fold = Math.PI * 0.87 * bend;
    const out = x * (0.038 - 0.022 * t);
    const cup = (0.009 * x * x + z * (0.012 - 0.009 * t)) * (1 - bend * 0.52);
    const inner = ramp(0.35, 0.85, z) * ramp(0.14, 0.32, t) * ramp(0.57, 0.3, t);
    colour.copy(dark).lerp(sable, 0.4 + y * 0.18).lerp(rose, inner * 0.82);
    return [s * (0.038 + 0.035 * t) + out,
      0.674 + t * (0.117 + 0.006 * s) - 0.435 * Math.max(0, t - 0.55) ** 2 - cup * Math.sin(fold) - s * out * 0.19,
      0.305 - 0.009 * Math.sin(Math.PI * t) + 0.032 * bend + cup * Math.cos(fold) - s * out * 0.22];
  });
  return { bone: s > 0 ? 'earL' : 'earR', geometry };
}

/** Amber iris brightest below the pupil. All reflections sit inside the sweep of the upper lid. */
function eye(s: number): Piece[] {
  const { x, y, z, r } = EYE;
  const amber = new Color(0x975328), rim = new Color(0x100b0c);
  const place = (geometry: Geometry): Piece => ({ bone: 'head', geometry: geometry.rotateY(s * 0.47).translate(s * x, y, z) });
  const ball = tinted(shapes.sphere(r, 24, 16), (u, h, w, into) => {
    const k = Math.hypot(u, h) / r;
    return into.copy(rim).lerp(amber, w < 0 ? 0 : ramp(0.42, 0.57, k) * ramp(0.82, 0.58, k) * (0.53 - 0.44 * h / r));
  });
  const glint = (u: number, h: number, size: number, tint: number): Piece =>
    place(tinted(shapes.sphere(size, 8, 5).scale(1, 0.95, 0.38).translate(u, h, Math.sqrt(r * r - u * u - h * h)), tint));
  const lid = tinted(shapes.sphere(r * 1.09, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    (_x, h, _z, c) => c.copy(rim).lerp(dark, ramp(0, 0.003, h)));
  const lower = tinted(shapes.sphere(r * 1.115, 18, 6, 0, Math.PI * 2, 2.03, Math.PI - 2.03), 0x201719);
  return [place(ball), glint(0.002 - s * 0.001, 0.004, 0.00186, 0xfff9e7), glint(-0.003, -0.003, 0.00085, 0xa7c7dc),
    place(lower), { bone: 'lids', geometry: lid.rotateX(-0.63).translate(s * x, y, z) }];
}

function nose(): Geometry {
  const leather = new Color(0x39343a);
  return sculpt(shapes.sphere(1, 36, 20), (x, y, z, colour) => {
    const side = Math.abs(x), front = ramp(0.1, 0.64, z);
    const nostril = front * ramp(0.31, 0.115, Math.hypot(side - 0.54, y + 0.06 - (side - 0.54) * 0.42));
    const cleft = front * ramp(0.16, 0, side) * ramp(0.12, -0.58, y);
    colour.copy(leather).multiplyScalar((0.58 + 0.39 * y) * (1 - 0.97 * nostril) * (1 - 0.65 * cleft));
    return [x * (0.0182 + 0.0048 * y), 0.645 + 0.012 * y, 0.448 + 0.012 * z - 0.004 * nostril - 0.002 * cleft];
  });
}

export function dogFeatures(close: boolean): Piece[] {
  const pieces: Piece[] = [ear(1, close), ear(-1, close)];
  if (!close) return pieces;
  pieces.push({ bone: 'head', geometry: nose() });
  for (const s of [1, -1]) {
    pieces.push(...eye(s));
    // The mouth corners stay dark when the jaw drops. The lip disappears into the cheek.
    pieces.push({ bone: 'head', geometry: tinted(taperTube([
      v(0, 0.621, 0.451), v(s * 0.016, 0.611, 0.432), v(s * 0.021, 0.61, 0.408),
      v(s * 0.028, 0.616, 0.384), v(s * 0.032, 0.625, 0.366),
    ], t => 0.0013 + 0.0022 * Math.sin(t * Math.PI), 14, 5), 0x251517) });
    for (let i = 0; i < 3; i++) {
      const x = s * (0.023 + i * 0.001), y = 0.628 + i * 0.003, z = 0.431 - i * 0.007;
      pieces.push({ bone: 'head', geometry: tinted(taperTube([v(x, y, z), v(x + s * 0.012, y, z - 0.004),
        v(x + s * (0.026 + i * 0.005), y - 0.009 + i * 0.004, z - 0.022)], t => 0.00032 * (1 - 0.94 * t), 6, 3), 0x957e68) });
    }
  }
  pieces.push({ bone: 'jaw', geometry: tinted(shapes.sphere(1, 16, 10).scale(0.021, 0.011, 0.044).translate(0, 0.621, 0.384), 0x321018) });
  const tongue = leaf([v(0, 0.6205, 0.372), v(0, 0.627, 0.403), v(0, 0.628, 0.427), v(0, 0.623, 0.443), v(0, 0.606, 0.45)],
    t => 0.013 * Math.sqrt(1 - t ** 6) + 0.0015, v(0, 1, 0), 0.32, 0x9a404b,
    (x, _y, z, into) => into.set(0xe27b82).multiplyScalar((0.54 + 0.46 * ramp(0.392, 0.445, z)) * (0.8 + 0.2 * ramp(0, 0.003, Math.abs(x)))));
  for (const geometry of tongue) pieces.push({ bone: 'tongue', geometry });
  // Bridle leather, rolled edges and a small brass tag suspended from its ring.
  const profile = [[0.066, -0.01], [0.088, -0.011], [0.091, -0.009], [0.089, 0.009], [0.087, 0.011], [0.066, 0.01]];
  const strap = shapes.lathe(profile.map(([r, y]) => new Vec2(r, y)), 36);
  pieces.push({ bone: 'neck', geometry: tinted(strap, (x, _y, z, into) =>
    into.set(0x98201b).multiplyScalar(0.28 + 0.72 * ramp(0.08, 0.089, Math.hypot(x, z))))
    .rotateX(0.608).translate(0, 0.543, 0.243) });
  for (const s of [-1, 1]) pieces.push({ bone: 'neck', geometry: tinted(shapes.torus(0.09 - 0.001 * s, 0.002, 5, 36)
    .translate(0, 0, 0.011 * s).rotateX(-0.963).translate(0, 0.543, 0.243), 0x64231a) });
  pieces.push({ bone: 'neck', geometry: tinted(shapes.torus(0.009, 0.0019, 6, 15).rotateX(-0.46).translate(0, 0.481, 0.323), 0xd7ab55) },
    { bone: 'neck', geometry: tinted(shapes.cylinder(0.014, 0.014, 0.003, 20).rotateX(1.2).translate(0, 0.463, 0.331), 0xca8d32) },
    { bone: 'neck', geometry: tinted(shapes.torus(0.012, 0.0012, 5, 20).rotateX(-0.37).translate(0, 0.462, 0.333), 0xf1c977) });
  return pieces;
}
