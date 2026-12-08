// The ruins' stones behind the hall of heroes (world/places/ruins.ts, world/trials/stair.ts): the hill's loose
// boulders, weathered, coloured as the village's field stones are (their vertices' greys over the granite's map,
// `M.fireStones`), mossed on what faces up and at their foot; and a column's shaft snapped off at a slant. (The file
// is named for the crack the way down was before round 14's sunken stair: a split boulder, `git log` has it.)
import { floats, type Geometry } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { valueNoise3 } from '../../core/patterns';
import { boulderGeo } from '../props';

/** a field stone's greys (as the campfire's stones: linear RGB, over the granite's map) */
const GREYS = [[0.62, 0.62, 0.64], [0.55, 0.56, 0.6], [0.68, 0.65, 0.6]] as const;
/** the moss's colour on the stone (linear RGB) */
const MOSS = [0.3, 0.42, 0.12] as const;
/** how much paler than the campfire's stones the ruins' are: they stand in the hall's shadow, and at the campfire's
 *  greys the old outcrop read as dark blobs */
const PALE = 1.6;

/** `x` held between 0 and 1 */
const unit = (x: number): number => Math.min(1, Math.max(0, x));

/**
 * `g` (flat-shaded, its normals made) coloured as a weathered field stone: grey `pick` of `GREYS`, darker toward its
 * foot, moss on the faces that look up and in a ragged band at its foot. `dark(x, y, z)` darkens a point (0 to 1).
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

/** A loose boulder of the outcrop, `round` m round, weathered. */
export function outcropStone(seed: number, round: number, pick: number): Geometry {
  const flat = boulderGeo(seed, round, 3).toNonIndexed();
  flat.computeVertexNormals();
  return weathered(flat, pick, seed);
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
