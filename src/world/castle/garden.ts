// Highwarden's royal garden (data/castleGarden.ts: its plan): a terrace east of the ring, through the tower in its wall. An oval let out
// into alcoves, its tall hedge open to the south on a marble balustrade over the hills. Gravel walks cross at a fountain
// (the village's own, world/fountain.ts, in the castle's stone) under four rose arches; round it four beds curve, their
// flowers in ribbons of colour, and round those a ring walk. A rotunda stands in the eastern alcove and a warden's statue in
// the northern one, with blossom trees, and roses climbing the castle's wall. What it grows is greenery.ts', its
// butterflies butterflies.ts'.
import type { WardSpot } from '../../data/castle';
import { COURT } from '../../data/castlePlan';
import { ARCHES, BED, bedPieces, BEDS, byFountain, GARDEN, HEDGE_LINE, hedgeLine, RAIL_LINE, TREES } from '../../data/castleGarden';
import { Mat4, Node, Outline, Vec2, Vec3, type Geometry } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import type { Obstacle } from '../../types';
import { mulberry, TAU } from '../../util';
import { buildFountain, type FountainLight } from '../fountain';
import { lumpy } from '../props';
import { keepApart } from '../rooms';
import { piece, standing, walkedPast } from '../solids';
import { balustrade, newel, RAIL } from './balustrade';
import type { Bloom, Dye } from './blooms';
import { buildButterflies, type Butterflies } from './butterflies';
import { clippedMesh, crownDark, hedgeAlong, hedgeRing, topiary } from './clipped';
import { gardenGround, lay, outlineOf } from './gardenGround';
import { lawnGrass } from './lawn';
import type { Scenery } from './scenery';
import { bench, gardenLantern, plinth, rotunda, urn } from './gardenStone';
import { gardenersThings } from './gardenWork';
import { greenMats, Planting, type GreenMats } from './greenery';
import { add, at, type Yard } from './kit';
import { BLOSSOMING, fruitTree } from './fruitTrees';
import { LAND, landHigh, onLand, roughGround, wallFeet } from './land';
import { depthIn, within } from './plots';
import { BLUSH, bush, climbers, ROSE, roseArch, standardRose } from './roses';
import type { Ward } from './ward';
import { stoneKnight } from './warden';

/** the beds' low hedges and the garden's tall one: height and thickness (m) */
const EDGING = { high: 0.42, thick: 0.3 };
const TALL = { high: 2.3, thick: 1.15 };
/** the ribbons' flowers in turn: crimson, white, lavender, gold and violet */
const RIBBONS: readonly (readonly [Bloom, Dye])[] = [
  ['tulip', { foot: 0x8c1420, lip: 0xc9283a, heart: 0 }], ['daisy', { foot: 0x9d9788, lip: 0xbdb7a6, heart: 0xc98a1c }],
  ['lavender', { foot: 0x5f4a9c, lip: 0x8e78cc, heart: 0 }], ['marigold', { foot: 0xb8640f, lip: 0xdc9a22, heart: 0x7d3a0c }],
  ['iris', { foot: 0x4c2a86, lip: 0x7d55bd, heart: 0xd09a28 }],
];
const LEAF = 0x6d9150, DARK_LEAF = 0x55793f;

/** What the garden gives the ward: its lanterns' places by night, what follows the hour, its butterflies. */
export interface Garden {
  lanterns: readonly Vec3[];
  hour(day: number): void;
  readonly butterflies?: Butterflies;
  details?: Generator<void, Node>;
}

const mid = { x: GARDEN.x, z: GARDEN.z };

/** The parterre: each bed edged in clipped hedge, a ring with a clipped tree in its middle and a standard rose either
 *  side, and the rest flowers, in ribbons of colour that swirl out from the fountain. */
function* parterre(yard: Yard, clipped: Geometry[], planting: Planting): Generator<void> {
  const rng = mulberry(61);
  const { high, thick } = EDGING;
  const deep = (BED.from + BED.to) / 2;
  for (const [bed, line] of BEDS.entries()) {
    yield;
    const soil = piece(yard.group, 'garden bed');
    lay(soil, shapes.flat(outlineOf(line)), yard.mats.earth, mid.x, 0.1, mid.z, 1.4);
    walkedPast(soil);
    clipped.push(hedgeAlong(line.map(([x, z]) => byFountain(x, z)), high, thick, true));
    const middle = Math.PI / 4 + (Math.PI / 2) * bed;
    const spot = (off: number): WardSpot => [Math.cos(middle + off) * deep, Math.sin(middle + off) * deep];
    const tree = spot(0), roses = [spot(-0.36), spot(0.36)];
    clipped.push(hedgeRing(...byFountain(...tree), 0.95, high * 0.9, 0.24), topiary(...byFountain(...tree), 2.1, 'cone'));
    for (const off of [-0.49, 0.49]) clipped.push(topiary(...byFountain(Math.cos(middle + off) * (BED.to - 0.8), Math.sin(middle + off) * (BED.to - 0.8)),
      1.15, 'balls'));
    shaggy(planting, ...byFountain(...tree), 2.1, 'cone', rng);
    for (const off of [-0.49, 0.49]) shaggy(planting, ...byFountain(Math.cos(middle + off) * (BED.to - 0.8), Math.sin(middle + off) * (BED.to - 0.8)), 1.15,
      'balls', rng);
    for (const rose of roses) standardRose(yard, planting, ...byFountain(...rose), rng);
    // --- its flowers ---
    const pitch = 0.28;
    for (let px = -BED.to; px <= BED.to; px += pitch) {
      for (let pz = -BED.to; pz <= BED.to; pz += pitch) {
        const x = px + (rng() - 0.5) * 0.14, z = pz + (rng() - 0.5) * 0.14;
        if (!within(line, x, z) || depthIn(line, x, z) < 0.3 || Math.hypot(x - tree[0], z - tree[1]) < 1.2) continue;
        if (roses.some(([rx, rz]) => Math.hypot(x - rx, z - rz) < 0.16)) continue;
        // (twelve ribbons to the turn, bent round as it goes out)
        const turn = Math.atan2(z, x) + Math.hypot(x, z) * 0.16;
        const [kind, dye] = RIBBONS[Math.floor((((turn / TAU) % 1) + 1) * 12) % RIBBONS.length];
        const [wx, wz] = byFountain(x, z);
        planting.tuft(wx, 0.2, wz, 0.42, LEAF);
        planting.clump(kind, dye, wx, 0.1, wz);
      }
    }
  }
}

/** The leaves standing out of a clipped cone or a stack of balls (greenery.ts' `topiary`), so its outline's no line. */
function shaggy(planting: Planting, x: number, z: number, high: number, kind: 'cone' | 'balls', rng: () => number): void {
  const count = kind === 'cone' ? 150 : 90;
  for (let k = 0; k < count; k++) {
    const way = k * 2.39996;
    let [y, r, middle] = [0, 0, 0];
    if (kind === 'cone') {
      y = high * (1 - Math.sqrt((k + 0.5) / count));
      [r, middle] = [high * 0.24 * (1 - y / high), y - 0.25];
    } else {
      const [at, round] = [[0.2, 0.24], [0.56, 0.185], [0.84, 0.13]][k % 3];
      const up = 1 - 2 * ((k + 0.5) / count);
      [y, r, middle] = [high * (at + up * round), high * round * Math.sqrt(1 - up * up), high * at];
    }
    planting.sheaf(x + Math.sin(way) * r, Math.max(0.06, y), z + Math.cos(way) * r, 0.13 + rng() * 0.05, k % 3 ? DARK_LEAF : LEAF, [x, middle, z], false);
  }
}

/** Shoots the shears missed, standing out of the hedges' edges so they aren't boxes against the sky. */
function* hedgeLeaves(planting: Planting): Generator<void> {
  const rng = mulberry(433);
  const along = (line: readonly WardSpot[], high: number, off: number, step: number, size: number): void => {
    let left = 0;
    for (let k = 1; k < line.length; k++) {
      const [ax, az] = line[k - 1], [bx, bz] = line[k];
      const long = Math.hypot(bx - ax, bz - az);
      for (let at = left; at < long; at += step) {
        left = at + step - long;
        const by = off + (rng() - 0.5) * size * 0.5;
        const [x, z] = byFountain(ax + ((bx - ax) * at + (bz - az) * by) / long, az + ((bz - az) * at - (bx - ax) * by) / long);
        planting.tuft(x, high + (rng() - 0.6) * size * 0.35, z, size * (0.7 + rng() * 0.5), rng() < 0.7 ? DARK_LEAF : LEAF);
      }
    }
  };
  along(HEDGE_LINE, TALL.high, 0.08, 0.2, 0.34);
  // (and out of the tall one's face, which was a wall with leaves painted on it)
  for (let row = 0; row < 7; row++) {
    yield;
    along(HEDGE_LINE, 0.22 + row * 0.31, -0.02, 0.36 + (row % 3) * 0.05, 0.2);
  }
  for (const line of BEDS) for (const side of [-1, 1]) along([...line, line[0]], EDGING.high, side * EDGING.thick * 0.42, 0.13, 0.17);
}

/** The upright slab standing on `corners` (convex, in the ward's frame), `tall` over the garden's ground (m): what keeps a body
 *  off. It runs from the lower ward's level, as all that's met does. */
function slab(corners: readonly WardSpot[], tall: number): Geometry {
  return shapes.extrude(new Outline(corners.map(([x, z]) => new Vec2(x, -z))), { depth: tall + COURT, bevelEnabled: false }).rotateX(-Math.PI / 2);
}

/** The garden's edge: the tall hedge, the balustrade, and what stands before them: the statue, benches and urns. */
function* edges(yard: Yard, ward: Ward, clipped: Geometry[], planting: Planting, rng: () => number): Generator<void> {
  const { group, mats, obstacles } = yard;
  // (each line's outward side, a corner's between its two stretches', so what's laid out from it has no gap)
  const outwards = (line: readonly WardSpot[], by: number): WardSpot[] => line.map(([x, z], k) => {
    const [ax, az] = line[Math.max(0, k - 1)], [bx, bz] = line[Math.min(line.length - 1, k + 1)];
    const long = Math.hypot(bx - ax, bz - az);
    return byFountain(x + ((bz - az) / long) * by, z - ((bx - ax) / long) * by);
  });
  const shut = (name: string, line: readonly WardSpot[], tall: number): void => {
    const inner = outwards(line, 0), outer = outwards(line, 1.6);
    for (let k = 1; k < line.length; k++) {
      ward.solids.push({ name, at: new Mat4(), aloft: false, geometry: slab([inner[k - 1], inner[k], outer[k], outer[k - 1]], tall) });
    }
  };
  const { high, thick } = TALL;
  // (drawn smoother than bodies are kept off it: at their stretches its bends were corners)
  clipped.push(hedgeAlong(outwards(hedgeLine(16), thick / 2), high, thick));
  // (its south end stopped by a clipped cone)
  clipped.push(topiary(...outwards(HEDGE_LINE, thick / 2)[HEDGE_LINE.length - 1], high + 0.7, 'cone'));
  shut('garden hedge', HEDGE_LINE, high);
  const rail = piece(group, 'garden balustrade');
  const posts = outwards(RAIL_LINE, 0.16);
  for (const [k, [x, z]] of posts.entries()) {
    newel(rail, mats, x, 0, z);
    if (k) balustrade(rail, mats, new Vec3(posts[k - 1][0], 0, posts[k - 1][1]), new Vec3(x, 0, z));
    yield;
  }
  shut('garden balustrade', RAIL_LINE, RAIL.high);
  for (const corners of bedPieces()) ward.solids.push({ name: 'garden bed', at: new Mat4(), aloft: false, geometry: slab(corners, EDGING.high) });
  // --- the statues, on plinths ---
  for (const [east, south, tall] of [[0, -15.7, 1.45], [-6.6, -12.75, 1.05], [6.6, -12.55, 1.05]]) {
    const [x, z] = byFountain(east, south);
    yield;
    const node = at(yard, 'warden statue', x, z, Math.atan2(-east, -south));
    plinth(node, mats);
    const figure = new Node();
    figure.position.y = 0.85;
    figure.scale.setScalar(tall);
    node.add(figure);
    stoneKnight(figure, mats, east === 0 ? 'warden' : east > 0 ? 'shield' : 'lantern');
    standing(node, group, obstacles, { one: true });
  }
  // (two by the statue, looking in at the fountain, and two over the hills)
  for (const [east, south, turn] of [[-2.2, -14.7, 0.7], [2.2, -14.7, -0.7], [-1.3, 15.2, -0.12], [1.3, 15.2, 0.12]]) {
    const [x, z] = byFountain(east, south);
    bench(yard, x, z, turn);
  }
  // --- urns of flowers, a pair at the postern and at each alcove ---
  for (const [east, south] of [[-12.4, -2.1], [-12.4, 2.1], [-3.5, 13.5], [3.5, 13.5], [-3.5, -13.4], [3.5, -13.4], [13, -3.4], [13, 3.4]]) {
    const [x, z] = byFountain(east, south);
    urn(yard, x, z, Math.atan2(-east, -south));
    bush(planting, x, 1.02, z, 0.25, 30, 16, BLUSH, rng, 0.15);
  }
}

/** The gardener's things, and the lanterns by the walks. */
function dressing(yard: Yard, planting: Planting): Vec3[] {
  const { mats, obstacles } = yard;
  gardenersThings(yard, planting);
  // (four lanterns: the ward's lamps' lights come out to them with the hero, room.ts)
  return [[-2.2, 4.75], [2.2, -4.75], [-4.75, -2.2], [4.75, 2.2]].map(([east, south]) => {
    const [x, z] = byFountain(east, south);
    const post = at(yard, 'garden lantern', x, z);
    gardenLantern(post, mats);
    obstacles.push({ x, z, r: 0.17, h: 2.2 });
    walkedPast(post);
    const toFountain = Math.hypot(east, south);
    return new Vec3(x - (east / toFountain) * 0.45, 1.55, z - (south / toFountain) * 0.45);
  });
}

/** how many ways round the woods are drawn apart by: those behind him aren't drawn */
const WOODS = 6;

/** Woods in clumps on the hillside round the walls, thinner towards the haze: crowns, trunks and leaves, each one mesh a
 *  way round. */
function* woods(yard: Yard, green: GreenMats): Generator<void> {
  const rng = mulberry(145);
  const ways = Array.from({ length: WOODS }, (_, k) => ({
    parts: [] as Geometry[], stems: [] as Geometry[], leaves: new Planting(146 + k),
  }));
  for (let k = 0; k < 96; k++) {
    if (k % 4 === 0) yield;
    const way = rng() * TAU, out = 50 + rng() * 36;
    if (!onLand(LAND.x + Math.sin(way) * out, LAND.z + Math.cos(way) * out)) continue;
    const { parts, stems, leaves } = ways[Math.floor((way / TAU) * WOODS)];
    const x = LAND.x + Math.sin(way) * out, z = LAND.z + Math.cos(way) * out;
    const size = 1.7 + rng() * 2, y = landHigh(x, z);
    const lumps = out < 60 ? 5 : 3;
    for (let n = 0; n < lumps; n++) {
      const round = (TAU * n) / lumps + k, off = n ? size * 0.55 : 0, r = size * (n ? 0.62 : 0.85);
      const spot = [x + Math.sin(round) * off, y + size * (1.55 + (n % 3) * 0.28), z + Math.cos(round) * off] as const;
      // (the dark of the crown, and its leaves all over it: bare, its facets were what was seen)
      parts.push(crownDark(lumpy(shapes.icosahedron(1, 1), 0.11, k * 5 + n).scale(r * 0.82, r * 0.86, r * 0.82).translate(...spot), size * 2.4, y + size * 0.7));
      const count = out < 60 ? 58 : 24;
      for (let leaf = 0; leaf < count; leaf++) {
        const up = 1 - 1.72 * ((leaf + 0.5) / count), turn = leaf * 2.39996 + n, flat = Math.sqrt(1 - up * up);
        const off = r * (0.82 + 0.28 * rng());
        leaves.sheaf(spot[0] + Math.sin(turn) * flat * off, spot[1] + up * off, spot[2] + Math.cos(turn) * flat * off, r * (out < 60 ? 0.52 : 0.72),
          [0x4f6d34, 0x5d7d3c, 0x46622f][leaf % 3], [x, y + size * 1.1, z], false);
      }
    }
    stems.push(shapes.cylinder(0.14, 0.32, size * 1.2 + 3, 7).translate(x, y + size * 0.6 - 1.5, z));
  }
  for (const { parts, stems, leaves } of ways) {
    yield;
    const node = piece(yard.group, 'woods');
    // (the garden is lifted onto the court: the land lies by the ward's own zero)
    node.position.y = -COURT;
    node.userData.mergeApart = true;
    node.add(clippedMesh(parts, green));
    for (const stem of stems) add(node, stem, yard.mats.bark);
    yield* leaves.steps(node, green);
    // (too far out for any shadow of theirs to be seen)
    node.traverse((one) => { one.castShadow = false; });
  }
  const rough = piece(yard.group, 'rough ground');
  rough.position.y = -COURT;
  rough.userData.mergeApart = true;
  const tussocks = new Planting(145);
  yield;
  roughGround(rough, tussocks, yard.mats);
  yield;
  wallFeet(tussocks);
  yield* tussocks.steps(rough, green);
  rough.traverse((one) => { one.castShadow = false; });
}

/** The garden built, a part a step. */
export function* buildGarden(yard: Yard, ward: Ward, green = greenMats(), scenery?: Scenery, progressive = false): Generator<void | PromiseLike<unknown>, Garden, undefined> {
  const { group, mats, obstacles, updaters } = yard;
  const planting = new Planting(311);
  const rng = mulberry(17);
  const clipped: Geometry[] = [];
  if (!scenery || !(yield* scenery('garden', yard.group, yard.mats))) yield* gardenGround(yard);
  yield;
  yield* parterre(yard, clipped, planting);
  yield;
  const { out } = ARCHES;
  for (const [east, south, turn, colour] of [[-out, 0, Math.PI / 2, ROSE], [out, 0, Math.PI / 2, ROSE], [0, -out, 0, BLUSH], [0, out, 0, BLUSH]]) {
    roseArch(yard, planting, ...byFountain(east, south), turn, colour, rng);
    yield;
  }
  rotunda(yard);
  yield;
  yield* edges(yard, ward, clipped, planting, rng);
  yield;
  climbers(yard, planting, rng);
  yield;
  const lanterns = dressing(yard, planting);
  yield;
  for (const [k, [east, south]] of TREES.entries()) {
    fruitTree(yard, green, ...byFountain(east, south), 71 + k * 13, BLOSSOMING);
    yield;
  }
  yield* woods(yard, green);
  yield;
  // The fountain and actors add footprints later. Keep the lawn's original exclusions.
  const footprints = obstacles.map(({ x, z, r, h }) => ({ x, z, r, h }));
  const hedges = piece(group, 'garden hedges');
  hedges.add(clippedMesh(clipped, green));
  yield;
  // --- the fountain, built about its own middle ---
  const basin = piece(group, 'garden fountain');
  basin.position.set(mid.x, 0, mid.z);
  const round: Obstacle[] = [];
  const light: FountainLight = buildFountain(basin, mats.trim, round, updaters, true);
  for (const one of round) obstacles.push({ ...one, x: one.x + mid.x, z: one.z + mid.z });
  yield;
  let butterflies: Butterflies | undefined;
  let daylight = 1;
  // These details cast no shadows and have no collision. Keep the hedge volumes,
  // trees, paths, statues and every obstacle in the entrance build.
  function* grow(parent: Node): Generator<void, Node> {
    yield* hedgeLeaves(planting);
    yield* lawnGrass(piece(parent, 'garden turf'), planting, green, footprints);
    yield;
    const planted = piece(parent, 'garden flowers');
    yield* planting.steps(planted, green);
    walkedPast(planted);
    yield;
    const flown = piece(parent, 'garden butterflies');
    butterflies = buildButterflies(flown, planting.spots());
    butterflies.hour(daylight);
    keepApart(flown);
    return parent;
  }
  if (!progressive) yield* grow(group);
  return {
    lanterns,
    details: progressive ? grow(new Node()) : undefined,
    get butterflies() { return butterflies; },
    hour(day) {
      light(day);
      daylight = day;
      butterflies?.hour(day);
    },
  };
}
