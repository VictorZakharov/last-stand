// The ridges of the pass round the castle's land: meadow on their feet, woods over their flanks with firs standing out of
// them, and bare rock towards their tops, each fold told by its own light.
import { valueNoise3 } from '../../core/patterns';
import { Attribute, Color, LitMaterial, mergeGeometries, Vec3, type Geometry, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { Laid } from './eased';
import { LAND, landHigh } from './land';
import { put } from './wallwork';

/** a ridge: how far out its foot and its crest are, how high it is, how many corners round it, and how dark its woods are
 *  (the farther, the more air before it) */
interface Ridge { foot: number; crest: number; high: number; around: number; woods: number; meadow: number; rock: number; firs: number; fir: number; seed: number }
const RIDGES: readonly Ridge[] = [
  { foot: 92, crest: 132, high: 19, around: 220, woods: 0x35502c, meadow: 0x7f9a4c, rock: 0x8d8b7c, firs: 330, fir: 0x2c4628, seed: 41 },
  { foot: 146, crest: 196, high: 48, around: 240, woods: 0x34493b, meadow: 0x6f8a5c, rock: 0x9b9c98, firs: 260, fir: 0x2d4136, seed: 52 },
];
const ROWS = 13;

/** How high a ridge is `share` of the way up its slope, `way` round, as its own gullies and shoulders have it. */
function rise({ high, foot, crest, seed }: Ridge, share: number, way: number): number {
  const [x, z] = [Math.sin(way) * crest, Math.cos(way) * crest];
  const top = 0.42 + 0.62 * valueNoise3(x * 0.021, 1.7, z * 0.021, seed) + 0.2 * (valueNoise3(x * 0.07, 4.2, z * 0.07, seed + 1) - 0.5);
  const slope = share ** 1.35 * (0.72 + 0.28 * share);
  const folds = (valueNoise3(x * 0.085, share * 2.2, z * 0.085, seed + 2) - 0.5) * 0.42 * Math.sin(Math.PI * share);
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
  for (let row = 0; row <= ROWS; row++) {
    const share = Math.min(1, row / (ROWS - 1));
    const line = Array.from({ length: ridge.around + 1 }, (_, k) => {
      const way = (TAU * (k % ridge.around)) / ridge.around;
      const out = ridge.foot + (ridge.crest - ridge.foot) * share + (row === ROWS ? 7 : 0);
      const high = row === ROWS ? rise(ridge, 1, way) * 0.7 : rise(ridge, share, way);
      const at = new Vec3(LAND.x + Math.sin(way) * out, high, LAND.z + Math.cos(way) * out);
      const bare = Math.min(1, Math.max(0, (high / ridge.high - 0.62) * 3 + (valueNoise3(at.x * 0.12, high * 0.2, at.z * 0.12, ridge.seed + 8) - 0.5) * 2));
      const field = 0.82 + 0.4 * valueNoise3(at.x * 0.05, 2.5, at.z * 0.05, ridge.seed + 9);
      tone.copy(meadow).multiplyScalar(field).lerp(rock, bare).lerp(woods, wooded(ridge, share, way) * (1 - bare * 0.7));
      tone.multiplyScalar(0.86 + 0.28 * valueNoise3(at.x * 0.3, 1.1, at.z * 0.3, ridge.seed + 10));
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

/** The firs standing in a ridge's woods, in threes: one alone on the crest stood up out of the haze like a spike. */
function firs(ridge: Ridge): Geometry {
  const rng = mulberry(ridge.seed);
  const trees: Geometry[] = [];
  const tone = new Color();
  for (let tries = 0; trees.length < ridge.firs && tries < ridge.firs * 14; tries++) {
    const [way, share] = [rng() * TAU, 0.12 + 0.88 * Math.sqrt(rng())];
    if (wooded(ridge, share, way) < 0.7) continue;
    const out = ridge.foot + (ridge.crest - ridge.foot) * share;
    for (let nth = 0; nth < 3; nth++) {
      const high = (1.4 + rng() * 1.5) * (ridge.crest / 100), round = way + ((nth - 1) * (0.9 + rng() * 0.5) * high * 0.36) / out;
      const tree = shapes.cone(high * 0.27, high, 5, 1, true).toNonIndexed();
      tree.translate(LAND.x + Math.sin(round) * out, rise(ridge, share, round) + high * 0.36, LAND.z + Math.cos(round) * out);
      tone.setHex(ridge.fir).multiplyScalar(0.8 + rng() * 0.5);
      const { count } = tree.attributes.position;
      tree.setAttribute('color', new Attribute(new Float32Array(Array.from({ length: count }, () => [tone.r, tone.g, tone.b]).flat()), 3));
      trees.push(tree);
    }
  }
  return mergeGeometries(trees)!;
}

/** The ridges, one behind the other. */
export function* hills(parent: Node): Generator<void> {
  const ground = new LitMaterial({ color: 0xffffff, vertexColors: true, roughness: 1 });
  for (const ridge of RIDGES) {
    yield;
    for (const part of [slope(ridge), firs(ridge)]) {
      const mesh = put(parent, part, ground, 0, 0, 0);
      mesh.castShadow = mesh.receiveShadow = false;
    }
  }
}
