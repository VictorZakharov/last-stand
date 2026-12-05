// The crack in the ruins behind the hall of heroes (world/places/ruins.ts places it): an outcrop of the hill's rock,
// a weathered boulder about a head and a half high split top to bottom, the split zigzagging up it, a finger's
// breadth at its head and a hand's at its foot, dark going in. Both halves are the one boulder (one seed) cut along
// the split and drawn a little apart, so their faces match as a split stone's do; boulders lie stacked round it.
// Coloured as the village's field stones are (their vertices' greys over the granite's map, `M.fireStones`), mossed
// on what faces up and at their foot, dark into the split. Framed by broken columns: a shaft snapped off at a slant.
import { floats, type Geometry } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { valueNoise3 } from '../../core/patterns';
import { boulderGeo } from '../props';

/** the split boulder: its half width (m, before its lumps), its height, its half depth and how far back its middle
 *  stands from the mouth (m); the split's half width at its foot and its head (m), and how far its zigzag swings */
export const FACE = { wide: 1.25, tall: 2.7, deep: 1.0, back: 0.75, footGap: 0.15, headGap: 0.025, swing: 0.1 };

/** a field stone's greys (as the campfire's stones: linear RGB, over the granite's map) */
const GREYS = [[0.62, 0.62, 0.64], [0.55, 0.56, 0.6], [0.68, 0.65, 0.6]] as const;
/** the moss's colour on the stone (linear RGB) */
const MOSS = [0.3, 0.42, 0.12] as const;
/** how much paler than the campfire's stones the outcrop is: it stands in the hall's shadow, and at their greys it read
 *  as dark blobs, its split unseen */
const PALE = 1.6;

/** How far across the split's middle stands at height share `t` (0 its foot, 1 its head): its zigzag. */
const zigzag = (t: number): number => FACE.swing * (Math.sin(t * 9.5 + 0.7) * 0.7 + Math.sin(t * 23 + 2.1) * 0.3);
/** The split's half width at height share `t`. */
const gapAt = (t: number): number => FACE.headGap + (FACE.footGap - FACE.headGap) * (1 - t) ** 1.2;
/** `x` held between 0 and 1 */
const unit = (x: number): number => Math.min(1, Math.max(0, x));

/**
 * `g` (flat-shaded, its normals made) coloured as a weathered field stone: grey `pick` of `GREYS`, darker toward its
 * foot, moss on the faces that look up and in a ragged band at its foot. `dark(x, y, z)` darkens a point (0 to 1:
 * the split's inside).
 */
export function weathered(g: Geometry, pick: number, seed: number, dark?: (x: number, y: number, z: number) => number): Geometry {
  const p = g.attributes.position, n = g.attributes.normal, colour = new Float32Array(p.count * 3);
  const grey = GREYS[pick % GREYS.length];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const patch = valueNoise3(x * 1.7, y * 1.7, z * 1.7, seed + 7);
    const up = unit((n.getY(i) - 0.25) / 0.4) * unit((patch - 0.3) / 0.25);
    const foot = (1 - unit(y / 0.55)) * unit((patch - 0.2) / 0.25);
    const moss = Math.max(up, foot) * 0.85;
    const shade = (0.72 + 0.28 * unit(y / 1.2)) * (0.9 + 0.2 * valueNoise3(x * 4, y * 4, z * 4, seed + 8));
    const into = dark ? 1 - 0.85 * dark(x, y, z) : 1;
    for (let c = 0; c < 3; c++) colour[i * 3 + c] = (grey[c] * (1 - moss) + MOSS[c] * moss) * shade * into * PALE;
  }
  g.setAttribute('color', floats(colour, 3));
  return g;
}

/**
 * One half of the split boulder (`side` -1 its left as one faces it, +1 its right), in the crack's frame: x across,
 * its mouth's middle at x 0, z out from the rock, y up from the ground. The boulder's points past the split are laid
 * onto it (its inner face), and the half is drawn `gapAt` off the split's middle.
 */
export function splitHalf(side: -1 | 1, seed: number): Geometry {
  const g = boulderGeo(seed, 1, 5), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    // (the boulder's foot, flattened at -0.3, set on the ground; its top about `FACE.tall` up)
    const y = (p.getY(i) + 0.3) * FACE.tall / 1.6;
    const t = unit(y / FACE.tall), split = zigzag(t);
    let x = p.getX(i) * FACE.wide;
    if (side * (x - split) < 0) x = split + side * 0.004 * valueNoise3(y * 6, p.getZ(i) * 6, 0.5, seed);
    p.setXYZ(i, x + side * gapAt(t), y, p.getZ(i) * FACE.deep - FACE.back);
  }
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return weathered(flat, seed, seed, (x, y) => {
    const t = unit(y / FACE.tall), fromSplit = Math.abs(x - zigzag(t)) - gapAt(t);
    return 1 - unit(fromSplit / 0.12);
  });
}

/** A loose boulder of the outcrop, `round` m round, weathered as the split one is. */
export function outcropStone(seed: number, round: number, pick: number): Geometry {
  const flat = boulderGeo(seed, round, 3).toNonIndexed();
  flat.computeVertexNormals();
  return weathered(flat, pick, seed);
}

/** The split's outline on the rock's face, its foot at y 0 (x across, y up): what darkens it and lights it within. */
export function splitOutline(tall: number, inset: number): [number, number][] {
  const left: [number, number][] = [], right: [number, number][] = [];
  for (let k = 0; k <= 12; k++) {
    const t = k / 12, y = t * tall, half = Math.max(0.005, gapAt(t) - inset);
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
