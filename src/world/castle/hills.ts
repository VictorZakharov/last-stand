// The ridges of the pass round the castle's land: meadow on their feet, woods over their flanks with firs standing out of
// them, and bare rock towards their tops, each fold told by its own light.
import { valueNoise3 } from '../../core/patterns';
import { Attribute, Color, type LitMaterial, mergeGeometries, Vec3, type Geometry, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { Laid } from './eased';
import { LAND, landHigh } from './land';
import { put } from './wallwork';

/** a ridge: how far out its foot and its crest are, how high it is, how many corners round it, and how dark its woods are
 *  (the farther, the more air before it) */
interface Ridge { foot: number; crest: number; high: number; around: number; woods: number; meadow: number; rock: number; firs: number; fir: number; seed: number }
const RIDGES: readonly Ridge[] = [
  { foot: 92, crest: 132, high: 19, around: 340, woods: 0x35502c, meadow: 0x7f9a4c, rock: 0x8d8b7c, firs: 1500, fir: 0x2c4628, seed: 41 },
  { foot: 146, crest: 196, high: 48, around: 340, woods: 0x34493b, meadow: 0x6f8a5c, rock: 0x9b9c98, firs: 1100, fir: 0x2d4136, seed: 52 },
];
const ROWS = 25;
/** the way the sun mostly stands over the land, for the firs' lit side */
const SUNWARD = { x: 0.6, z: 0.8 };

/** How high a ridge is `share` of the way up its slope, `way` round, as its own gullies and shoulders have it. */
function rise({ high, foot, crest, seed }: Ridge, share: number, way: number): number {
  const [x, z] = [Math.sin(way) * crest, Math.cos(way) * crest];
  const top = 0.42 + 0.62 * valueNoise3(x * 0.021, 1.7, z * 0.021, seed) + 0.2 * (valueNoise3(x * 0.07, 4.2, z * 0.07, seed + 1) - 0.5);
  const slope = share ** 1.35 * (0.72 + 0.28 * share);
  // (spurs with an edge to them and gullies between, a smaller lot riding on the greater: smooth waves alone read as dunes)
  const spur = (scale: number, up: number, nth: number): number => 1 - Math.abs(valueNoise3(x * scale, share * up, z * scale, seed + nth) * 2 - 1) * 2;
  const folds = (spur(0.075, 1.6, 2) * 0.17 + spur(0.19, 3.4, 3) * 0.06) * Math.sin(Math.PI * Math.min(1, share * 1.04)) ** 0.8;
  // (its foot runs down to the land's own height there, into the valley under the crag)
  const low = landHigh(LAND.x + Math.sin(way) * foot, LAND.z + Math.cos(way) * foot);
  return high * (top * slope + folds) - 0.4 * (1 - share) + Math.min(0, low) * (1 - share) ** 1.6;
}

/** Whether woods grow at a spot, 0 to 1 and sharp at their edges. */
function wooded({ seed, crest }: Ridge, share: number, way: number): number {
  const [x, z] = [Math.sin(way) * crest, Math.cos(way) * crest];
  const grows = valueNoise3(x * 0.055, share * 3.4, z * 0.055, seed + 5) + 0.35 * (valueNoise3(x * 0.21, share * 9, z * 0.21, seed + 6) - 0.5);
  return Math.min(1, Math.max(0, (grows - 0.43 + 0.1 * Math.sin(Math.PI * share)) * 9));
}

/** A ridge's slope up to its crest and a little down behind it. */
function slope(ridge: Ridge): Geometry {
  const laid = new Laid();
  const tints: number[] = [];
  const [woods, meadow, rock] = [ridge.woods, ridge.meadow, ridge.rock].map((colour) => new Color(colour));
  const tone = new Color();
  let before: number[] = [];
  // (how far a spot lies under what's round it: a gully's floor is dark, a spur's edge catches the light)
  const hollow = (share: number, way: number): number => {
    const reach = 5.5 / ridge.crest;
    return ((rise(ridge, share, way - reach) + rise(ridge, share, way + reach)) / 2 - rise(ridge, share, way)) / (ridge.high * 0.06);
  };
  for (let row = 0; row <= ROWS; row++) {
    const share = Math.min(1, row / (ROWS - 1));
    const line = Array.from({ length: ridge.around + 1 }, (_, k) => {
      const way = (TAU * (k % ridge.around)) / ridge.around;
      const out = ridge.foot + (ridge.crest - ridge.foot) * share + (row === ROWS ? 7 : 0);
      const high = row === ROWS ? rise(ridge, 1, way) * 0.7 : rise(ridge, share, way);
      const at = new Vec3(LAND.x + Math.sin(way) * out, high, LAND.z + Math.cos(way) * out);
      const bare = Math.min(1, Math.max(0, (high / ridge.high - 0.62) * 3 + (valueNoise3(at.x * 0.12, high * 0.2, at.z * 0.12, ridge.seed + 8) - 0.5) * 2));
      const field = 0.84 + 0.26 * valueNoise3(at.x * 0.05, 2.5, at.z * 0.05, ridge.seed + 9);
      const grown = wooded(ridge, share, way) * (1 - bare * 0.7);
      // (the crowns of a wood, a crag's ledges: smooth, the ridges were folds of satin)
      const crowns = valueNoise3(at.x * 0.8, high * 0.8, at.z * 0.8, ridge.seed + 11) - 0.45;
      const broken = grown + bare * 0.8;
      if (row && row < ROWS) at.y += crowns * broken * 3.4 * (ridge.crest / 132);
      tone.copy(meadow).multiplyScalar(field).lerp(rock, bare).lerp(woods, grown);
      tone.multiplyScalar((0.86 + 0.28 * valueNoise3(at.x * 0.3, 1.1, at.z * 0.3, ridge.seed + 10)) * (1 + crowns * broken * 1.1)
        * Math.min(1.12, Math.max(0.5, 1 - 0.34 * hollow(share, way))));
      tints.push(tone.r, tone.g, tone.b);
      return laid.corner(at, new Vec3(0, 1, 0), 0, 0);
    });
    if (before.length) for (let k = 1; k < line.length; k++) laid.quad(before[k - 1], before[k], line[k], line[k - 1], new Vec3(0, 1, 0));
    before = line;
  }
  const made = laid.geometry();
  made.setAttribute('color', new Attribute(new Float32Array(tints), 3));
  made.computeVertexNormals();
  return made;
}

/** The firs standing in a ridge's woods, in stands of five to thirteen, their feet in the crowns round them: one alone on the
 *  crest stood up out of the haze like a spike, a few apart hung over the hill, and all in threes they read as one stamp. Each is dark at its foot and pale at its tip, paler to the sun: through
 *  the haze its faces' own light is lost, and it was a flat shape on the hill. */
function firs(ridge: Ridge): Geometry {
  const rng = mulberry(ridge.seed);
  const trees: Geometry[] = [];
  const tone = new Color();
  for (let tries = 0; trees.length < ridge.firs && tries < ridge.firs * 14; tries++) {
    const [way, share] = [rng() * TAU, 0.12 + 0.88 * Math.sqrt(rng())];
    if (wooded(ridge, share, way) < 0.7) continue;
    const out = ridge.foot + (ridge.crest - ridge.foot) * share;
    const [count, wide] = [5 + Math.floor(rng() * 9), 1.1 + rng() * 1.3];
    for (let nth = 0; nth < count; nth++) {
      const high = (1.5 + rng() * rng() * 2.4) * (ridge.crest / 100);
      const round = way + (((nth + rng() * 0.8) / count - 0.5) * wide * count * 0.5) / out;
      const up = Math.min(1, Math.max(0.04, share + ((rng() - 0.5) * wide * 4) / (ridge.crest - ridge.foot)));
      const far = ridge.foot + (ridge.crest - ridge.foot) * up;
      const tree = shapes.cone(high * (0.2 + rng() * 0.08), high, 5, 1, true).toNonIndexed();
      const { position, normal } = tree.attributes;
      const own = 0.75 + rng() * 0.45;
      const tones = Array.from({ length: position.count }, (_, k) => {
        const lit = 0.75 + (position.getY(k) > 0 ? 0.85 : 0) + 0.5 * (normal.getX(k) * SUNWARD.x + normal.getZ(k) * SUNWARD.z);
        tone.setHex(ridge.fir).multiplyScalar(own * lit);
        return [tone.r, tone.g, tone.b];
      });
      tree.setAttribute('color', new Attribute(new Float32Array(tones.flat()), 3));
      tree.translate(LAND.x + Math.sin(round) * far, rise(ridge, up, round) + high * 0.36, LAND.z + Math.cos(round) * far);
      trees.push(tree);
    }
  }
  return mergeGeometries(trees)!;
}

/** The ridges, one behind the other. */
export function* hills(parent: Node, ground: LitMaterial): Generator<void> {
  for (const ridge of RIDGES) {
    yield;
    for (const part of [slope(ridge), firs(ridge)]) {
      const mesh = put(parent, part, ground, 0, 0, 0);
      mesh.castShadow = mesh.receiveShadow = false;
    }
  }
}
