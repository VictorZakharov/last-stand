// The castle's ground laid: the ward's trodden earth (earthworks.ts), the cobbled ways between their kerbs and the recruits' sand
// (wardWays.ts), on the lower ward and on the court over it, and the hill it all stands on (land.ts, hills.ts).
import { valueNoise3 } from '../../core/patterns';
import { PLACES } from '../../data/castle';
import { GATE, inFrame, type Frame } from '../../data/castlePlan';
import { Attribute, Geometry, Node, Vec3 } from '../../engine/api/index.ts';
import { SAND_TILE, sandTint, TILE } from './earthworks';
import { Laid } from './eased';
import { PASS_ROAD, TURNING } from './freightRoute';
import { PASSAGE } from './gate';
import { hills } from './hills';
import { land } from './land';
import type { CastleMats } from './mats';
import { apron, kerbs, onPaving, tintedRows, way, type Paved, type Row } from './paving';
import { put } from './wallwork';
import { COBBLED, floorOf, isBuilt, isSanded, LAID, SAND } from './wardWays';

/** The ways' cobbles under the gatehouse: its passage is paved from side to side. */
const PASSAGE_ROWS: readonly Row[] = Array.from({ length: 20 }, (_, k) => Array.from({ length: 10 }, (_, column) => {
  const share = column / 9;
  return { at: [GATE.x + (share - 0.5) * (PASSAGE.half * 2 + 0.1), GATE.z - GATE.deep - 0.4 + (k / 19) * (GATE.deep * 2 + 4)] as const, edge: Math.abs(share * 2 - 1) };
}));

/** The ground: the trodden earth, its cobbled ways, the recruits' sand, a wet patch by the trough, and the hill outside
 *  falling away to its ridges. */
export function* ground(parent: Node, mats: CastleMats): Generator<void> {
  const flat = (geometry: Geometry, material: Parameters<typeof put>[2], y: number): void => { put(parent, geometry, material, 0, y, 0).castShadow = false; };

  COBBLED.forEach((paved, k) => flat(trampled(paved.rows!), mats.cobbles, LAID[k]));
  // The kitchen turn and the pass are beaten earth. A narrow pair of
  // wheel bands runs inside a softer, irregular, grassy verge.
  const roads = [
    way(1.76, 0.12, [[7, 46.29], ...PASS_ROAD.slice(0, 5).reverse(), [39, 62], [50, 62]]),
    way(1.32, 0.08, [TURNING[0], ...TURNING.slice(2), [-22.25, -8.1]]),
  ];
  roads.forEach((road, i) => {
    const track = tintedRows(road.rows!, TILE, (x, z, edge) => {
      const dry = valueNoise3(x * 1.4, 3, z * 1.4, 63);
      const grooves = Math.exp(-Math.pow((edge - (i ? 0.42 : 0.32)) * 9, 2));
      const tone = 0.94 + 0.22 * dry - 0.19 * grooves;
      return [tone, tone * (0.96 + 0.18 * edge), tone * (0.89 - 0.18 * edge)];
    });
    flat(track, mats.ground, i ? 1.202 : 0.009);
  });
  flat(trampled(PASSAGE_ROWS), mats.cobbles, 0.006);
  flat(tintedRows(SAND.rows!, SAND_TILE, sandTint, floorOf), mats.sand, 0.014);
  // (what's slopped out of the trough: standing in two hollows, the earth dark round them)
  for (const [r, left, out, seed] of [[0.4, -4.4, 6.9, 4], [0.2, -3.4, 7.1, 1]]) {
    const [x, z] = inFrame(PLACES.stable, left, out);
    flat(tintedRows(apron(r * 1.32, 0.42, seed, x, z).rows!, TILE, () => [1, 1, 1], floorOf), mats.damp, 0.0055);
    flat(standingWater(apron(r, 0.42, seed, x, z), x, z), mats.puddle, 0.0085);
  }
  kerbs(parent, mats, COBBLED, 203, floorOf, (x, z) => isBuilt(x, z, 0) || isSanded(x, z));
  yield;
  land(parent, mats);
  yield;
  yield* hills(parent, mats.ridges);
}

/** a puddle's colour where the mud shows through at its edge, and where the sky lies on it */
const MUDDY = [0.085, 0.065, 0.042], SKY_ON_IT = [0.13, 0.165, 0.185];

/** Water stood in a hollow of the ground round (x, z): mud at its edge, the sky on the rest, more to one side of it. */
function standingWater({ outline }: Paved, x: number, z: number): Geometry {
  const laid = new Laid();
  const colours: number[] = [];
  const up = new Vec3(0, 1, 0);
  const rings = 5;
  let before: number[] = [];
  for (let ring = 0; ring <= rings; ring++) {
    const share = ring / rings;
    const line = [...outline, outline[0]].map(([edgeX, edgeZ]) => {
      const [px, pz] = [x + (edgeX - x) * share, z + (edgeZ - z) * share];
      const deep = Math.min(1, (1 - share) * 2.4);
      const sky = deep * deep * (3 - 2 * deep) * (0.72 + 0.28 * Math.sin((px - x) * 4.6 - (pz - z) * 3.1 + 0.7));
      colours.push(...MUDDY.map((mud, k) => mud + (SKY_ON_IT[k] - mud) * sky));
      return laid.corner(new Vec3(px, floorOf(px, pz), pz), up, px, -pz);
    });
    if (before.length) for (let k = 1; k < line.length; k++) laid.quad(before[k - 1], before[k], line[k], line[k - 1], up);
    before = line;
  }
  const made = laid.geometry();
  made.setAttribute('color', new Attribute(new Float32Array(colours), 3));
  return made;
}

/** how much ground one tile of the cobbles' picture covers (m) */
const COBBLES = 2.4;
/** what a cobble's colour is where it's worn clean, where earth's trodden into it, where moss has it, and wet or sooty */
const TRODDEN = { worn: [1.16, 1.13, 1.08], earthy: [0.78, 0.62, 0.42], mossy: [0.7, 0.84, 0.44], wet: 0.66, soot: 0.5 } as const;

/** What's paved in cobbles, as feet and weather have left them: clean down their middle, earth trodden in from the edges,
 *  moss where nobody steps, dark by the well and black round the fire. */
function trampled(rows: readonly Row[]): Geometry {
  const mixed = (from: readonly number[], to: readonly number[], share: number): number[] => from.map((part, k) => part + (to[k] - part) * share);
  const within01 = (share: number): number => Math.min(1, Math.max(0, share));
  return tintedRows(rows, COBBLES, (x, z, along) => {
    // (nobody treads earth in where one way's edge lies over another)
    const edge = COBBLED.filter((paved) => onPaving(paved, x, z)).length > 1 ? 0 : along;
    const [broad, near] = [valueNoise3(x * 0.5, 2.7, z * 0.5, 41), valueNoise3(x * 1.7, 6.1, z * 1.7, 42)];
    const earth = within01((edge - 0.66) * 2.4 + (near - 0.5) * 1.5 + (broad - 0.55) * 1.1);
    const moss = within01((edge - 0.5) * 1.2 + (valueNoise3(x * 0.8, 9.4, z * 0.8, 43) - 0.6) * 4) * 0.75;
    const near2 = ({ x: px, z: pz }: Frame, r: number): number => within01((r - Math.hypot(x - px, z - pz) + (near - 0.5) * 0.9) / 0.9);
    const dark = (1 - (1 - TRODDEN.wet) * near2(PLACES.well, 1.9) * near) * (1 - (1 - TRODDEN.soot) * near2(PLACES.fire, 2.1));
    const tint = mixed(mixed(TRODDEN.worn, TRODDEN.mossy, moss), TRODDEN.earthy, earth);
    return tint.map((part) => part * dark * (0.88 + 0.24 * near));
  }, floorOf);
}
