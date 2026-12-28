// The pass's rocks: split blocks standing out of the crag's face and the mountains' feet, boulders in the stream, and the slide
// that took the pass road this spring. A few shapes, each sculpted fine and drawn as the engine's clusters where it can
// (`engine/clustered.ts`), so one by the wall has every edge of its own and one across the valley costs a few triangles; the
// same shape made coarse is what's drawn where it can't.
import { valueNoise3 } from '../../../core/patterns';
import { Attribute, Geometry, InstancedMesh, type Node, Vec3 } from '../../../engine/api/index.ts';
import { drawAsClusters } from '../../../engine/clustered';
import { fromWalls } from '../../../data/castlePlan';
import { mulberry, TAU } from '../../../util';
import { cullInCells, eachInstance } from '../../culling';
import { setInstance } from '../../props';
import { strewnPastWalls } from '../pastWalls';
import { cragStone } from './highland';
import { fallenAt, inTarn, LAND, landHigh, passRoad, roadBy, SLIDE, slidAt, stream } from './lie';
import { onLand, scrubAt, steepAt } from './cover';

/** the shapes, and how many times each is halved from an icosahedron: fine, and where there are no clusters */
const SHAPES = 6, FINE = 5, COARSE = 2;

/** An icosahedron's faces halved `times`, its corners shared, a unit across. */
function ball(times: number): { at: Vec3[]; faces: number[] } {
  const t = (1 + Math.sqrt(5)) / 2;
  const at = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]]
    .map(([x, y, z]) => new Vec3(x, y, z).normalize());
  let faces = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9,
    4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
  for (let n = 0; n < times; n++) {
    const halves = new Map<number, number>(), next: number[] = [];
    const half = (a: number, b: number): number => {
      const key = Math.min(a, b) * 65536 + Math.max(a, b);
      let made = halves.get(key);
      if (made === undefined) halves.set(key, made = at.push(new Vec3().addVectors(at[a], at[b]).normalize()) - 1);
      return made;
    };
    for (let k = 0; k < faces.length; k += 3) {
      const [a, b, c] = [faces[k], faces[k + 1], faces[k + 2]], [ab, bc, ca] = [half(a, b), half(b, c), half(c, a)];
      next.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca);
    }
    faces = next;
  }
  return { at, faces };
}

/** A block split out of bedded rock: a ball cut by a score of planes, its beds stepped, its edges worn. */
function* block(seed: number, times: number): Generator<void, Geometry> {
  const rng = mulberry(seed);
  const cuts = Array.from({ length: 19 }, (_, k) => {
    const [way, up] = [rng() * TAU, k < 5 ? (rng() - 0.5) * 0.3 : (rng() - 0.5) * 1.9];
    const flat = Math.sqrt(Math.max(0, 1 - Math.min(1, up * up)));
    return { way: new Vec3(Math.sin(way) * flat, Math.max(-1, Math.min(1, up)), Math.cos(way) * flat).normalize(), off: 0.58 + rng() * 0.34 };
  });
  const [dipX, dipZ] = [(rng() - 0.5) * 0.5, (rng() - 0.5) * 0.5];
  const { at, faces } = ball(times);
  const places = new Float32Array(at.length * 3);
  for (let k = 0; k < at.length; k++) {
    if (k % 3000 === 2999) yield;
    const way = at[k];
    let far = 1.05;
    for (const { way: cut, off } of cuts) {
      const facing = way.dot(cut);
      if (facing > 0.05) far = Math.min(far, off / facing);
    }
    const [x, y, z] = [way.x * far, way.y * far, way.z * far];
    // (each bed stands a little in or out of the next, its own thickness)
    const depth = (y + x * dipX + z * dipZ) * 5.2 + valueNoise3(x * 1.3, y * 1.3, z * 1.3, seed + 3) * 1.6;
    const bed = Math.floor(depth), within = depth - bed;
    const stands = ((Math.imul(bed + 97, 2654435761) >>> 16) & 255) / 255;
    const joint = Math.max(0, 1 - Math.min(within, 1 - within) / 0.12);
    const worn = 1 + (stands - 0.5) * 0.11 - joint * 0.035 + (valueNoise3(x * 3.1, y * 3.1, z * 3.1, seed) - 0.5) * 0.12
      + (valueNoise3(x * 9, y * 9, z * 9, seed + 1) - 0.5) * 0.05;
    places.set([x * worn, y * worn, z * worn], k * 3);
  }
  const made = new Geometry();
  made.setAttribute('position', new Attribute(places, 3));
  made.setAttribute('uv', new Attribute(new Float32Array(at.length * 2), 2));
  made.setIndex(new Attribute(new Uint32Array(faces), 1));
  made.computeVertexNormals();
  made.computeBoundingSphere();
  made.computeBoundingBox();
  return made;
}

/** A rock: where its middle is, how big each way (m), and how it lies. */
interface Rock { x: number; y: number; z: number; wide: number; high: number; deep: number; turn: number; tip: number }

function* rocks(): Generator<void, Rock[]> {
  const rng = mulberry(3107);
  const all: Rock[] = [];
  const lay = (x: number, z: number, size: number, sunk: number, flat = 1): void => {
    all.push({ x, z, y: landHigh(x, z) - size * sunk, wide: size, high: size * (0.62 + rng() * 0.5) * flat, deep: size * (0.7 + rng() * 0.5), turn: rng() * TAU, tip: (rng() - 0.5) * 0.4 });
  };
  // --- the crag's own face, and what has come off it ---
  for (let k = 0; k < 2600 && all.length < 190; k++) {
    if (k % 300 === 299) yield;
    const way = rng() * TAU, out = 40 + rng() * 48;
    const [x, z] = [LAND.x + Math.sin(way) * out, LAND.z + Math.cos(way) * out];
    const fallen = fallenAt(x, z);
    if (fallen < 0.02 || fromWalls(x, z) > -4 || Math.abs(roadBy(x, z).off) < 7 || inTarn(x, z) > -0.1) continue;
    const steep = steepAt(x, z);
    if (steep > 0.75) lay(x, z, 1.3 + rng() ** 2 * 3.4, 0.3);
    else if (steep > 0.3 && rng() < 0.35) lay(x, z, 0.5 + rng() ** 2 * 1.5, 0.2);
  }
  // --- the mountains' feet ---
  for (let k = 0; k < 1500 && all.length < 330; k++) {
    if (k % 300 === 299) yield;
    const way = rng() * TAU, out = 92 + rng() ** 1.4 * 74;
    const [x, z] = [LAND.x + Math.sin(way) * out, LAND.z + Math.cos(way) * out];
    if (!onLand(x, z, 9)) continue;
    // (on a sheer face one stood like an egg stuck to it)
    const steep = steepAt(x, z);
    if (steep > 0.35 && steep < 0.95) lay(x, z, 1.2 + rng() ** 2 * 3.6, 0.42);
  }
  yield;
  // --- boulders along the stream ---
  for (let k = 0; k < 120; k++) {
    const spot = stream.at(40 + rng() * (stream.long - 90)), side = (rng() - 0.5) * 11;
    const [x, z] = [spot.x - spot.dz * side, spot.z + spot.dx * side];
    if (Math.abs(roadBy(x, z).off) < 4 || inTarn(x, z) > 0.1) continue;
    lay(x, z, 0.35 + rng() ** 2 * 1.2, 0.15, 0.8);
  }
  // --- the slide: the great ones at its heart, the small run out down the road ---
  for (let k = 0; k < 900 && all.length < 640; k++) {
    const [x, z] = [SLIDE.x + (rng() - 0.5) * 40, SLIDE.z + (rng() - 0.5) * 34];
    const slid = slidAt(x, z);
    if (slid < 0.03 || rng() > 0.4 + slid) continue;
    lay(x, z, 0.3 + rng() ** 2 * (0.6 + slid * 2.1), 0.1);
  }
  // (loose stones along the road's edges)
  for (let k = 0; k < 70; k++) {
    const spot = passRoad.at(38 + rng() * 46), side = (rng() < 0.5 ? -1 : 1) * (2.5 + rng() * 2);
    lay(spot.x - spot.dz * side, spot.z + spot.dx * side, 0.14 + rng() ** 2 * 0.4, 0.1);
  }
  // --- what the frost has brought up on the open ground, a few together ---
  for (let k = 0, heaps = 0; k < 900 && heaps < 34; k++) {
    if (k % 300 === 299) yield;
    const way = rng() * TAU, out = 34 + rng() * 44;
    const [x, z] = [LAND.x + Math.sin(way) * out, LAND.z + Math.cos(way) * out];
    if (scrubAt(x, z) < 0.25) continue;
    heaps++;
    for (let n = 1 + Math.floor(rng() * 4); n > 0; n--) {
      const [px, pz] = [x + (rng() - 0.5) * 3.4, z + (rng() - 0.5) * 3.4];
      if (onLand(px, pz, 3.6)) lay(px, pz, 0.35 + rng() ** 2 * 1.15, 0.3, 0.75);
    }
  }
  return all;
}

/** The rocks set about the pass, under `parent`. */
export function* crags(parent: Node): Generator<void> {
  const all = yield* rocks();
  const meshes: InstancedMesh[] = [];
  yield;
  for (let shape = 0; shape < SHAPES; shape++) {
    const mine = all.filter((_, k) => k % SHAPES === shape);
    const coarse = yield* block(1300 + shape, COARSE);
    const fine = yield* block(1300 + shape, FINE);
    yield;
    const mesh = new InstancedMesh(coarse, cragStone(), mine.length);
    mine.forEach(({ x, y, z, wide, high, deep, turn, tip }, k) => setInstance(mesh, k, x, y, z, tip, turn, tip * 0.6, wide, high, deep));
    mesh.name = `pass rocks ${shape}`;
    mesh.castShadow = mesh.receiveShadow = false;
    drawAsClusters(mesh, fine);
    parent.add(...cullInCells(mesh, eachInstance));
    meshes.push(mesh);
    yield;
  }
  strewnPastWalls(meshes);
}
