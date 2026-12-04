// The crack in the ruins behind the hall of heroes (world/places/ruins.ts places it): a face of the hill's rock split
// top to bottom, the split zigzagging up it, a hand's breadth at its head and as wide as a man's shoulders at its foot,
// dark going in. Each side of it a block of rock of its own, its inner face following the split, every face of it pushed
// in and out and flat-shaded as split stone is, its colour its vertices' (darker into the split and toward its foot).
// Framed by broken columns: a shaft snapped off at a slant.
import { floats, type Geometry } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { valueNoise3 } from '../../core/patterns';

/** the rock face: each side's width (m), how deep it stands (m), the split's half width at its foot and its head (m),
 *  and how far its zigzag swings (m) */
export const FACE = { wide: 2.5, deep: 2.0, footGap: 0.5, headGap: 0.07, swing: 0.24 };

/** How far across the split's middle stands at height share `t` (0 its foot, 1 its head): its zigzag. */
const zigzag = (t: number): number => FACE.swing * (Math.sin(t * 9.5 + 0.7) * 0.7 + Math.sin(t * 23 + 2.1) * 0.3);
/** The split's half width at height share `t`. */
const gapAt = (t: number): number => FACE.headGap + (FACE.footGap - FACE.headGap) * (1 - t) ** 1.2;

/**
 * One side of the split (`side` -1 its left as one faces it, +1 its right), `tall` m high, in the crack's frame: x
 * across, its mouth's middle at x 0, z out from the rock (its face at 0, its back at -`FACE.deep`), y up from the ground.
 * Its inner face follows the split; its top is ragged, lower toward the split; its faces pushed in and out.
 */
export function crackSide(side: -1 | 1, tall: number, seed: number): Geometry {
  const g = shapes.box(FACE.wide, tall, FACE.deep, 6, 8, 4).translate(side * FACE.wide / 2, tall / 2, -FACE.deep / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const t = Math.min(1, Math.max(0, y / tall)), out = Math.abs(x) / FACE.wide;
    // (the inner face carried to the split, the rest of the block following less as it goes out)
    const inner = zigzag(t) + side * gapAt(t);
    x += inner * (1 - out) ** 2;
    // (its top ragged, falling toward the split; its outer end rounded off)
    // (a notch at its head where the split comes out at the top, seen from above)
    if (y > tall - 0.01) y = tall * (0.62 + 0.38 * Math.sqrt(out)) + (valueNoise3(x * 1.4, z * 1.4, 0.5, seed) - 0.5) * 0.7;
    if (out > 0.99) x -= side * (valueNoise3(y * 1.4, z * 1.4, 1.5, seed) - 0.3) * 0.5;
    const lump = valueNoise3(x * 0.6, y * 0.6, z * 0.6, seed + 1) - 0.5;
    const chip = valueNoise3(x * 3.2, y * 3.2, z * 3.2, seed + 2) - 0.5;
    const push = 0.5 * lump + 0.1 * chip;
    // (pushed out from the block's middle, never across the split)
    const front = z > -0.01 ? 1 : 0;
    p.setXYZ(i, x + side * Math.abs(push) * 0.4 * out, Math.max(0, y + push * 0.5 * (y > 0.01 ? 1 : 0)), z + push * front * 0.8);
  }
  const flat = g.toNonIndexed();
  const q = flat.attributes.position, colour = new Float32Array(q.count * 3);
  for (let i = 0; i < q.count; i++) {
    const x = q.getX(i), y = q.getY(i), z = q.getZ(i);
    const t = Math.min(1, Math.max(0, y / tall)), fromSplit = Math.abs(x - zigzag(t)) - gapAt(t);
    // (dark into the split, as no light gets down it; paler where the face stands out, darker at its foot)
    const into = fromSplit < 0.25 ? 0.25 + 0.75 * Math.min(1, Math.max(0, (z + FACE.deep) / FACE.deep) ** 2.5) : 1;
    const strata = 0.85 + 0.15 * Math.sin(y * 5 + valueNoise3(x, y, z, 77) * 4);
    const k = 0.24 * into * strata * (0.7 + 0.3 * Math.min(1, y / 1.2));
    colour.set([k, k * 1.01, k * 1.04], i * 3);
  }
  flat.setAttribute('color', floats(colour, 3));
  flat.computeVertexNormals();
  return flat;
}

/** The split's outline on the rock's face, its foot at y 0 (x across, y up): what darkens it and lights it within. */
export function splitOutline(tall: number, inset: number): [number, number][] {
  const left: [number, number][] = [], right: [number, number][] = [];
  for (let k = 0; k <= 12; k++) {
    const t = k / 12, y = t * tall * 0.85, half = Math.max(0.01, gapAt(t) - inset);
    left.push([zigzag(t) - half, y]);
    right.push([zigzag(t) + half, y]);
  }
  return [...left, ...right.reverse()];
}

/** A column's shaft snapped off at a slant: `round` m round, `tall` m at its highest, its break falling `fall` m. */
export function brokenShaft(round: number, tall: number, fall: number, seed: number): Geometry {
  const g = shapes.cylinder(round * 0.94, round, tall, 14, 6).translate(0, tall / 2, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (y < tall - 0.01) continue;
    // (the break: a slope across the top, chipped along its rim)
    const slope = (x / round) * fall * 0.5, chip = (valueNoise3(x * 6, z * 6, 0.5, seed) - 0.5) * 0.18;
    p.setXYZ(i, x, tall - fall * 0.5 + slope + chip, z);
  }
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}
