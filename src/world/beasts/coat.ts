// The hair the four-legged animals are covered in: one small tile of fine strands lying one over another, its colour and
// its relief, and how it's laid over a body: combed back from the nose to the tail and down each leg. From Kenneth, of
// coats in their vertices' colours alone, on the houses' dirt: "Work on better textures, better fur".
import { DataTexture, type Geometry, LinearFilter, LinearMipmapLinearFilter, LitMaterial, RepeatWrapping, RGBAFormat, Vec2 } from '../../engine/api/index.ts';
import { seeThrough } from '../../core/seeThrough';
import { mulberry } from '../../util';
import type { Rig } from './pelt';

/** The tile's side (texels: 262 KB a map on the GPU, two maps), and how much of a cat it covers (m). */
const SIDE = 256, TILE = 0.07;
/** the corner of the tile that's no hair, for what isn't furred (`BARE`): its texels a side */
const PLAIN = 6;
/** Where on the tile an eye, a nose or a claw takes its colour from: plain, as bright as the hair is on the whole. */
export const BARE = PLAIN / 2 / SIDE;

/** The strands' colour and relief as bytes (RGBA), and how bright they are on the whole (0..1). */
export function strands(): { colour: Uint8Array; relief: Uint8Array; mean: number } {
  const rng = mulberry(907), n = SIDE * SIDE, tone = new Float32Array(n).fill(0.5), high = new Float32Array(n);
  const at = (x: number, y: number): number => ((y % SIDE + SIDE) % SIDE) * SIDE + (x % SIDE + SIDE) % SIDE;
  for (let k = 0; k < 5200; k++) {
    // (each from its root, in the others' shade, to its tip in the light, thinning as it goes)
    const x0 = rng() * SIDE, y0 = rng() * SIDE, long = 26 + rng() * 46, slant = (rng() - 0.5) * 11, curl = (rng() - 0.5) * 5;
    const own = 0.72 + rng() * 0.28, thick = 0.75 + rng() * 0.85, lies = rng() * 0.3;
    for (let j = 0; j < long; j++) {
      const s = j / long, x = x0 + slant * s + curl * Math.sin(s * Math.PI), wide = thick * (1 - s ** 3);
      for (let i = Math.floor(x - wide); i <= Math.ceil(x + wide); i++) {
        const off = Math.abs(i - x) / (wide + 0.35);
        if (off >= 1) continue;
        const p = at(i, Math.floor(y0 + j)), round = 1 - off * off;
        tone[p] += (own * (0.5 + 0.5 * s ** 0.6) * (0.72 + 0.28 * round) - tone[p]) * Math.min(1, round * 1.6);
        high[p] += (lies + s * 0.5 + round * 0.3 - high[p]) * Math.min(1, round * 1.6);
      }
    }
  }
  const mean = tone.reduce((a, b) => a + b, 0) / n;
  const colour = new Uint8Array(n * 4).fill(255), relief = new Uint8Array(n * 4).fill(255);
  for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
    const p = at(x, y), bare = x < PLAIN && y < PLAIN;
    colour.fill(Math.round(255 * (bare ? mean : tone[p])), p * 4, p * 4 + 3);
    const nx = bare ? 0 : (high[at(x - 1, y)] - high[at(x + 1, y)]) * 0.9, ny = bare ? 0 : (high[at(x, y - 1)] - high[at(x, y + 1)]) * 0.9, l = Math.hypot(nx, ny, 1);
    relief.set([128 + 127 * nx / l, 128 + 127 * ny / l, 128 + 127 / l], p * 4);
  }
  return { colour, relief, mean };
}

let made: LitMaterial | undefined, sheets: (() => LitMaterial) | undefined;
/** The coats' material, one for them all: each takes its colours from its vertices, as bright as they're painted. */
export const coatMaterial = (): LitMaterial => (made ??= anotherCoat());

/** A material of hair, its two maps the same for every one. */
export function anotherCoat(): LitMaterial {
  if (sheets) return sheets();
  const { colour, relief, mean } = strands();
  const map = (bytes: Uint8Array): DataTexture => {
    const t = new DataTexture(bytes, SIDE, SIDE, RGBAFormat);
    t.wrapS = t.wrapT = RepeatWrapping;
    t.magFilter = LinearFilter;
    t.minFilter = LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  };
  const hair = map(colour), lies = map(relief);
  sheets = () => {
    const one = new LitMaterial({ map: hair, normalMap: lies, normalScale: new Vec2(0.8, 0.8), roughness: 0.82, metalness: 0, vertexColors: true });
    one.color.setScalar(1 / mean);
    one.name = 'fur';
    return seeThrough(one, 'prop');
  };
  return sheets();
}

const LEG = /^(shoulder|elbow|wrist|paw|hip|stifle|hock|foot)/;
/** `skin`'s hair combed the way it lies, by the bone each point is nearest: round a leg and down it, round the trunk, the
 *  neck and the head and back along them. (Where one way meets another the tile is squeezed into one cell, too fine to see.) */
export function combed(skin: Geometry, rig: Rig): Geometry {
  const { position, normal, uv, skinIndex } = skin.attributes, unit = rig.at.get('ribs')![1] / 0.242, tile = TILE * Math.sqrt(unit);
  const ways = rig.joints.map(([name, , at]) => {
    const next = rig.joints.find(([, parent]) => parent === name)?.[2] ?? at;
    return { name, leg: LEG.test(name), at, next, round: unit * (LEG.test(name) ? 0.016 : name === 'head' ? 0.034 : name.startsWith('tail') ? 0.011 : 0.046) };
  });
  for (let i = 0; i < position.count; i++) {
    const { name, leg, at, next, round } = ways[skinIndex.getX(i)], x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const t = Math.max(0, Math.min(1, (y - at[1]) / (next[1] - at[1] || 1)));
    const turn = leg ? Math.atan2(x - at[0] - (next[0] - at[0]) * t, z - at[2] - (next[2] - at[2]) * t) : Math.atan2(x, y - at[1]);
    // (its breast and its rump face along it: combed down them, as round it and back all its hair ran out from one point)
    if (!leg && !name.startsWith('head') && Math.abs(normal.getZ(i)) > 0.66) uv.setXY(i, x / tile, -y / tile);
    else uv.setXY(i, turn * round / tile, -(leg ? y : z) / tile);
  }
  return skin;
}
