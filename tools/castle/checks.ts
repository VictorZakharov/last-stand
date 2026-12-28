// The castle's checks (`npm run castle -- check`), on the place as its builders make it, before anything is merged or
// anyone seated: the floor walked by the game's own collision (walk.ts), its surfaces lying on each other (faces.ts),
// its cloths followed as the wind moves them, how hard each light burns what stands nearest it, and each seat's height
// against what's drawn there, and the way in to it (seatCheck.ts). Each has a canary:
// a fault put in on purpose, which it must find, or its clean word says nothing.
import {
  Mat4, Mesh, Node, Vec3, type InstancedMesh, type Material, type PointLight,
} from '../../src/engine/api/index.ts';
import { HERO_RADIUS } from '../../src/data/balance';
import { ARRIVE, CASTLE_FOLK, KEEP_DOOR, WAY_BACK, type CastleFolk } from '../../src/data/castle';
import { bedPieces, GARDEN, GARDEN_FOLK } from '../../src/data/castleGarden';
import { INSIDE, KEEP_FOLK, UPPER } from '../../src/data/castleKeep';
import {
  byWall, GATE, GATE_AT, KEEP as KEEP_PLAN, KEEP_ROOF, POSTERN, RING, ROOFED, STRETCHES, WALLS,
} from '../../src/data/castlePlan';
import { ON_ROOF, OPEN_TOPS } from '../../src/data/castleRoof';
import { HOUSE as KEEP } from '../../src/data/houses/castleKeep';
import { G } from '../../src/state';
import { resolveWorld } from '../../src/world/collision';
import { groundHeight, onStorey, setAloft, standAt, upperFloor } from '../../src/world/ground';
import type { Room } from '../../src/world/rooms';
import { SOLID_BAND } from '../../src/world/solids';
import { insideSolid, SEEN_AREA, sharedPlanes, type Faces } from './faces';
import { PLACES, type PlaceId } from './places';
import { postCheck } from './postCheck';
import { entryCheck, isUpstairs, seatCheck, sentCheck } from './seatCheck';
import { walkOver, type Ground } from './walk';
import type { FloorPoint } from '../lab/page/floorCells';

/** how near one of the folk the hero must get to talk to them (m) */
const TALK = 1.7;
/** the most a light may lay on a surface square to it (its strength over the distance squared) before it burns white */
const BURNS = 32;
/** how long the wind is followed (s), and how often it's looked at */
const WIND = { secs: 12, every: 0.5 };

/** One of a place's meshes as the checks take it. */
interface Part {
  name: string;
  mesh: Mesh;
  /** walked past, or under and over a body: nothing keeps him off it by intent */
  past: boolean;
  /** a plant, trodden as the floor under it is: it stands in nobody's way */
  trodden: boolean;
  cloth: boolean;
}

/** What a check found: a line for each fault. */
export interface Checked {
  walk: string[];
  faces: string[];
  cloth: string[];
  glare: string[];
  /** the seats whose height isn't where it's drawn */
  seats: string[];
  /** the guards something stands in where they keep their posts */
  posts: string[];
  /** how much floor there is and how much he got to (m²) */
  floor: [number, number];
  /** the canaries that weren't caught */
  blind: string[];
}

const materialOf = (mesh: Mesh): Material => (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material);

/** Whether `node`, or what it hangs from, is said to be so in its `userData`. */
function said(node: Node, mark: string): boolean {
  for (let at: Node | null = node; at; at = at.parent) if (at.userData[mark]) return true;
  return false;
}

/** The place's solid meshes, each named by what it's part of. */
function partsOf(group: Node): Part[] {
  const parts: Part[] = [];
  group.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;
    // A chess piece lives in a hidden pool until its turn to move. Its visible
    // triangles already belong to the batched set. Counting both tests each
    // face against an identical copy and puts spare queens at the board origin.
    for (let parent: Node | null = mesh; parent && parent !== group; parent = parent.parent) {
      if (!parent.visible) return;
    }
    const material = materialOf(mesh);
    if (material.transparent || material.depthWrite === false || material.colorWrite === false) return;
    if ((mesh as unknown as { isSkinnedMesh?: boolean }).isSkinnedMesh || mesh.renderOrder >= 100) return;
    const names: string[] = [];
    for (let at: Node | null = mesh; at && at !== group; at = at.parent) if (at.name) names.push(at.name);
    parts.push({ name: names[0] ?? 'the shell', mesh, past: said(mesh, 'walkedPast'), trodden: said(mesh, 'trodden'),
      cloth: mesh.name === 'cloth' });
  });
  return parts;
}

/** `parts`' triangles where they stand, each its part's number. */
function facesOf(parts: readonly Part[]): Faces {
  const corners: number[] = [];
  const owners: number[] = [];
  const at = new Mat4();
  const point = new Vec3();
  parts.forEach(({ mesh }, number) => {
    const { index, attributes: { position } } = mesh.geometry;
    const instanced = mesh as InstancedMesh;
    const copies = instanced.isInstancedMesh ? instanced.count : 1;
    for (let copy = 0; copy < copies; copy++) {
      if (instanced.isInstancedMesh) {
        instanced.getMatrixAt(copy, at);
        at.premultiply(mesh.matrixWorld);
      } else at.copy(mesh.matrixWorld);
      const count = index ? index.count : position.count;
      for (let k = 0; k < count; k++) {
        point.fromBufferAttribute(position, index ? index.getX(k) : k).applyMatrix4(at);
        corners.push(point.x, point.y, point.z);
        if (k % 3 === 2) owners.push(number);
      }
    }
  });
  const sheets = new Set(parts.flatMap(({ trodden }, number) => (trodden ? [number] : [])));
  return { corners: new Float32Array(corners), parts: new Int32Array(owners), sheets };
}

/** a triangle's side longer than this (m), over a floor of more heights than one, is halved before it's asked about */
const ONE_FLOOR = 0.4;

/** What of a triangle is at a body's height over the floor under it, seen from above, as triangles. */
const inBand = (corners: Float32Array, face: number): Ground['drawn'] => (
  bandOf([0, 3, 6].map((k) => new Vec3().fromArray(corners as unknown as number[], face * 9 + k)))
);

/** As `inBand`, of a triangle by its corners: one over a stair and the floor beside it, halved until it's over one. */
function bandOf(triangle: Vec3[]): Ground['drawn'] {
  const heights = triangle.map(({ x, z }) => groundHeight(x, z));
  if (Math.max(...heights) - Math.min(...heights) > ONE_FLOOR) {
    const sides = triangle.map((from, k) => from.distanceTo(triangle[(k + 1) % 3]));
    const longest = sides.indexOf(Math.max(...sides));
    if (sides[longest] > ONE_FLOOR) {
      const [from, to, apex] = [0, 1, 2].map((k) => triangle[(longest + k) % 3]);
      const half = from.clone().lerp(to, 0.5);
      return [...bandOf([from, half, apex]), ...bandOf([half, to, apex])];
    }
  }
  let points = triangle;
  const middle = points.reduce((sum, p) => sum.add(p), new Vec3()).multiplyScalar(1 / 3);
  const floor = groundHeight(middle.x, middle.z);
  for (const [bound, way] of [[floor + SOLID_BAND.low, 1], [floor + SOLID_BAND.high, -1]]) {
    const next: Vec3[] = [];
    points.forEach((from, k) => {
      const to = points[(k + 1) % points.length];
      const [begins, ends] = [(from.y - bound) * way, (to.y - bound) * way];
      if (begins >= 0) next.push(from);
      if (begins * ends < 0) next.push(from.clone().lerp(to, begins / (begins - ends)));
    });
    points = next;
  }
  return points.slice(2).map((last, k) => [points[0], points[k + 1], last]);
}

const metres = (value: number): string => value.toFixed(2);

/** how near a gap's middle what pinches it is looked for: a body's width and what it should have to spare (m) */
const PINCH = 0.75;
/** a cell of an upper floor asked whether there's a floor there at all (m) */
const HOLE = 0.125;

/** Where the upper floor is open to the one under it, a pair of triangles a run of it: no floor to be walked. */
function holes(half: { x: number; z: number }): Ground['drawn'] {
  const found: Ground['drawn'] = [];
  const { from } = upperFloor()!;
  for (let x = -half.x; x < half.x; x += HOLE) {
    let began: number | null = null;
    for (let z = -half.z; z <= half.z; z += HOLE) {
      const open = z < half.z && groundHeight(x + HOLE / 2, z + HOLE / 2) < from;
      if (open) began ??= z;
      if (open || began === null) continue;
      const [a, b, c, d] = [{ x, z: began }, { x: x + HOLE, z: began }, { x: x + HOLE, z }, { x, z }];
      found.push([a, b, c], [a, c, d]);
      began = null;
    }
  }
  return found;
}

/** The floors walked, each from where he comes onto it: the place's own, and the one over it if it has one. */
function walkCheck(room: Room, parts: readonly Part[], place: PlaceId, ground: Laid): Walked {
  const inside = place !== 'ward';
  const below = walkFloor(room, parts, ground, place, false);
  if (!upperFloor()) return below;
  setAloft(true);
  const above = onStorey(true, () => {
    const laid = laidOn(parts, inside, true);
    if (inside) return [walkFloor(room, parts, laid, place, true)];
    // (no stair of the ward's joins the walls' walk to the keep's roof: each is walked by itself)
    return [false, true].map((onRoof) => {
      const past = [...laid.past, ...otherThan(onRoof)];
      return walkFloor(room, parts, { ...laid, past }, place, true, onRoof);
    });
  });
  setAloft(false);
  return {
    lines: [...below.lines, ...above.flatMap(({ lines }) => lines).map((line) => `upstairs: ${line}`), ...climbed()],
    floor: [0, 1].map((nth) => [below, ...above].reduce((sum, { floor }) => sum + floor[nth], 0)) as [number, number],
  };
}

/** The ward's upper floor where a walk of it isn't asked to go: off the keep's roof (`onRoof`), or on it. */
function otherThan(onRoof: boolean): Ground['drawn'] {
  const { x, z, turret } = KEEP_PLAN;
  const [across, down] = [turret.x + turret.r + 0.6, turret.z + turret.r + 0.6];
  const far = reachOf(false);
  const flat = (x0: number, x1: number, z0: number, z1: number): Ground['drawn'] => {
    const [a, b, c, d] = [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }];
    return [[a, b, c], [a, c, d]];
  };
  if (!onRoof) return flat(x - across, x + across, z - down, z + down);
  return [
    ...flat(-far.x, x - across, -far.z, far.z), ...flat(x + across, far.x, -far.z, far.z),
    ...flat(x - across, x + across, -far.z, z - down), ...flat(x - across, x + across, z + down, far.z),
  ];
}

/** a body's pace as the stairs are climbed, the most it may rise, and the least it must bring him on (m) */
const CLIMB = { pace: 0.05, rise: 0.25, least: 0.004 };

/** A body walked on to `point` from `at`, which goes with him, aimed again each step: what held or dropped him, if
 *  anything. */
function climbTo(at: { x: number; z: number }, [x, z]: readonly [number, number], from: number): string | undefined {
  let height = from;
  const spot = (): string => `${at.x.toFixed(2)}, ${at.z.toFixed(2)}, ${height.toFixed(2)} m up`;
  for (let far = Math.hypot(x - at.x, z - at.z); far > CLIMB.pace; far = Math.hypot(x - at.x, z - at.z)) {
    at.x += ((x - at.x) / far) * CLIMB.pace;
    at.z += ((z - at.z) / far) * CLIMB.pace;
    const [wantX, wantZ] = [at.x, at.z];
    resolveWorld(at, HERO_RADIUS);
    if (Math.hypot(x - at.x, z - at.z) > far - CLIMB.least) {
      return `held at ${spot()}, pushed from ${wantX.toFixed(2)}, ${wantZ.toFixed(2)}`;
    }
    const next = groundHeight(at.x, at.z);
    if (Math.abs(next - height) > CLIMB.rise) return `${(next - height).toFixed(2)} m in a step at ${spot()}`;
    height = next;
    standAt(height);
  }
  return undefined;
}

/** Each stair climbed and come down as the hero does it, his floor told by his feet: where he's held or dropped. */
function climbed(): string[] {
  const { stair, others = [] } = upperFloor()!;
  const lines: string[] = [];
  const ways = [stair, ...others].flatMap((up) => [
    { way: [...up], goesUp: true },
    { way: [...up].reverse(), goesUp: false },
  ]);
  const floorAt = ([x, z]: readonly [number, number], up: boolean): number => onStorey(up, () => groundHeight(x, z));
  for (const { way, goesUp } of ways) {
    const at = { x: way[0][0], z: way[0][1] };
    const ends = floorAt(way[way.length - 1], goesUp);
    const named = `the stair at ${way[0].map((v) => v.toFixed(1)).join(', ')} going ${goesUp ? 'up' : 'down'}`;
    let height = floorAt(way[0], !goesUp);
    standAt(height);
    const wrong = way.slice(1).map((point) => {
      const met = climbTo(at, point, height);
      height = groundHeight(at.x, at.z);
      return met;
    }).find((met) => met);
    if (wrong) lines.push(`${named}: ${wrong}`);
    else if (Math.abs(height - ends) > 0.01) {
      lines.push(`${named}: ends ${height.toFixed(2)} m high, not ${ends.toFixed(2)}`);
    }
  }
  standAt(0);
  return lines;
}

/** Every part of the ring he should get to, once he's up: each stretch's walk, the open towers' tops and the gates'. */
const WALLS_UP: readonly (readonly [number, number])[] = [
  ...STRETCHES.map((long, nth) => {
    const { x, z } = byWall(nth, nth === POSTERN.nth ? 7 : long / 2, 0.2);
    return [x, z] as const;
  }),
  ...RING.filter((_, nth) => !ROOFED.has(nth) && nth !== GATE_AT),
  [GATE.x, GATE.z],
];
/** Every part of the keep's roof he should get to: each side of its walk, and the open turrets' tops. */
const ROOF_UP: readonly (readonly [number, number])[] = [
  [0, KEEP_PLAN.z - 8], [0, KEEP_PLAN.z + 12.4], [16, KEEP_PLAN.z], [-16.6, KEEP_PLAN.z],
  ...OPEN_TOPS.map(({ sx, sz }) => (
    [KEEP_PLAN.x + sx * KEEP_PLAN.turret.x, KEEP_PLAN.z + sz * KEEP_PLAN.turret.z] as const
  )),
];
/** where the ward reaches to, its garden among it, and the keep (m) */
const reachOf = (inside: boolean): { x: number; z: number } => (inside
  ? { x: INSIDE.x + 0.5, z: INSIDE.z + 0.5 } : { x: GARDEN.x1 + 0.5, z: 59 });

/** What a floor's walk says: what's wrong with it, and how much of its open floor was walked (m²). */
interface Walked { lines: string[]; floor: [number, number] }

/** What's drawn on a floor at a body's height, from above: what stands there, and what he may walk past. */
interface Laid { faces: Faces; drawn: Ground['drawn']; past: Ground['drawn'] }

function laidOn(parts: readonly Part[], inside: boolean, up: boolean): Laid {
  const faces = facesOf(parts);
  const { corners, parts: owners } = faces;
  const drawn: Ground['drawn'] = [];
  const past: Ground['drawn'] = [];
  for (let face = 0; face < owners.length; face++) {
    if (parts[owners[face]].trodden) continue;
    // (what's all under an upper floor is nothing to it)
    const highest = Math.max(corners[face * 9 + 1], corners[face * 9 + 4], corners[face * 9 + 7]);
    if (up && highest < upperFloor()!.from) continue;
    const into = parts[owners[face]].past ? past : drawn;
    into.push(...inBand(corners, face));
  }
  // (in the arch he's away to the village)
  if (!inside) {
    const { x, z, facing } = WAY_BACK;
    const [acrossX, acrossZ] = [Math.cos(facing) * 1.4, -Math.sin(facing) * 1.4];
    const before = { x: x + Math.sin(facing) * 0.1, z: z + Math.cos(facing) * 0.1 };
    past.push([{ x: x - acrossX, z: z - acrossZ }, { x: x + acrossX, z: z + acrossZ }, before]);
  }
  // (nobody walks among a bed's flowers, nor is asked to)
  if (!inside) {
    for (const piece of bedPieces()) {
      const [a, b, c, d] = piece.map(([x, z]) => ({ x, z }));
      past.push([a, b, c], [a, c, d]);
    }
  }
  if (up) past.push(...holes(reachOf(inside)));
  return { faces, drawn, past };
}

/** Where a walk of a floor starts: by its door or its arch, on the gallery, on the walls, by the roof's hatch. */
function startOf(place: PlaceId, up: boolean, onRoof: boolean): FloorPoint {
  if (onRoof) return { x: ON_ROOF.x, z: ON_ROOF.z };
  const { ways } = PLACES[place];
  if (ways) return { x: ways[0][0], z: ways[0][1] };
  if (place === 'keep') return up ? { x: 4.9, z: 4 } : { x: 0, z: 10.2 };
  const { x, z } = up ? byWall(2, 12, 0.2) : ARRIVE;
  return { x, z };
}

/** One floor walked, from where he comes in: what's shut that looks open, what's walked through, who's out of reach. */
function walkFloor(
  room: Room, parts: readonly Part[], laid: Laid, place: PlaceId, up: boolean, onRoof = false,
): Walked {
  const inside = place !== 'ward';
  const { faces, drawn, past } = laid;
  const half = reachOf(inside);
  const start = startOf(place, up, onRoof);
  const walked = walkOver({
    drawn, past, half, from: start, radius: HERO_RADIUS,
    resolve: (at) => {
      for (let pass = 0; pass < 3; pass++) {
        const { x, z } = at;
        resolveWorld(at, HERO_RADIUS);
        // (where nothing pushed him, nothing will)
        if (at.x === x && at.z === z) break;
      }
      // (down the stairs he's on the other floor)
      if (up && groundHeight(at.x, at.z) < upperFloor()!.from) at.x += 1;
      // (and up the walls' he's on that one: the great stair's sweeps are both floors' till their heads)
      if (!up && !inside && groundHeight(at.x, at.z) >= (upperFloor()?.from ?? Infinity)) at.x += 1;
    },
  });
  const lines = [
    ...walked.closed.map(({ x, z, area }) => `shut: ${metres(area)} m² of open floor about ${metres(x)}, ${metres(z)}`
      + `, by what stands at ${room.obstacles.filter((one) => Math.hypot(one.x - x, one.z - z) - one.r < 1)
        .map((one) => `${metres(one.x)}, ${metres(one.z)} (${metres(one.r)})`).join('; ')}`),
    ...walked.through.map(({ x, z, area }) => (
      `walked through: ${metres(area)} m² drawn about ${metres(x)}, ${metres(z)}`
    )),
    ...walked.narrow.map(({ x, z, area, by }) => (
      `${metres(area)} m² about ${metres(x)}, ${metres(z)} by a gap too narrow to look open, at ${metres(by.x)}, `
      + `${metres(by.z)}, between ${pinching(parts, faces, by)}`
    )),
  ];
  if (up && !inside) {
    const height = onRoof ? KEEP_ROOF : WALLS.walk;
    for (const [x, z] of onRoof ? ROOF_UP : WALLS_UP) {
      if (walked.comesTo({ x, z }, 0.9)) continue;
      lines.push(`out of reach: ${metres(x)}, ${metres(z)}, ${height} m up`);
    }
    return { lines, floor: [walked.open, walked.reached] };
  }
  // (a floor of its own is come to by its stairs alone, each of them, and nobody up it talks)
  const { ways } = PLACES[place];
  if (ways) {
    lines.push(...roomsShut(walked, place, false));
    for (const [x, z] of ways) {
      if (!walked.comesTo({ x, z }, 0.6)) lines.push(`out of reach: the stair at ${metres(x)}, ${metres(z)}`);
    }
    return { lines, floor: [walked.open, walked.reached] };
  }
  const folk: readonly CastleFolk[] = inside ? KEEP_FOLK : [...CASTLE_FOLK, ...GARDEN_FOLK];
  for (const { name, round, up: aloft } of folk) {
    if (inside && !!aloft !== up) continue;
    for (const { at: [x, z] } of round) {
      if (!walked.comesTo({ x, z }, TALK)) lines.push(`out of reach: ${name} at ${x}, ${z}`);
    }
  }
  if (up) {
    // (no one under it talked to through it: they'd be taken to stand on the hero's own floor)
    for (const { use, name, floor } of KEEP.objects?.([INSIDE.x, INSIDE.z]) ?? []) {
      if (use === 'talk' && floor === undefined) lines.push(`talked to through the floor: ${name}`);
    }
    lines.push(...roomsShut(walked, place, true));
    // (both galleries, and the musicians')
    for (const [x, z] of [[-4.9, -5], [4.9, -5], [0, 4], [-4.9, 11], [4.9, 11]]) {
      if (!walked.comesTo({ x, z }, 0.6)) lines.push(`out of reach: ${x}, ${z}, ${UPPER.top} m up`);
    }
    return { lines, floor: [walked.open, walked.reached] };
  }
  if (inside) lines.push(...roomsShut(walked, place, false));
  const [x, z] = inside ? [0, 10.9] : KEEP_DOOR.stand;
  if (!walked.comesTo({ x, z }, 0.6)) lines.push(`out of reach: the door at ${x}, ${z}`);
  if (!room.obstacles.length) lines.push('nothing stands here at all');
  return { lines, floor: [walked.open, walked.reached] };
}

/** A floor's rooms that can't be come into: somewhere of its own floor, as a table may stand in its middle. */
function roomsShut(
  walked: { comesTo(at: FloorPoint, near: number): boolean }, place: PlaceId, upstairs: boolean,
): string[] {
  return PLACES[place].plan!.rooms
    .filter(({ up, west, east, north, south }) => (
      !!up === upstairs
      && !walked.comesTo({ x: (west + east) / 2, z: (north + south) / 2 }, Math.min(east - west, south - north) / 2)
    ))
    .map(({ id }) => `out of reach: the ${id}`);
}

/** Whether a triangle's box, seen from above, comes within `PINCH` of `at`. */
function boxNear(corners: Float32Array, face: number, { x, z }: FloorPoint): boolean {
  const [ax, bx, cx] = [corners[face * 9], corners[face * 9 + 3], corners[face * 9 + 6]];
  const [az, bz, cz] = [corners[face * 9 + 2], corners[face * 9 + 5], corners[face * 9 + 8]];
  return Math.min(ax, bx, cx) < x + PINCH && Math.max(ax, bx, cx) > x - PINCH
    && Math.min(az, bz, cz) < z + PINCH && Math.max(az, bz, cz) > z - PINCH;
}

/** What's drawn at a body's height within reach of `at`, a name each. */
function pinching(parts: readonly Part[], { corners, parts: owners }: Faces, at: FloorPoint): string {
  const found = new Set<string>();
  owners.forEach((owner, face) => {
    if (parts[owner].trodden || !boxNear(corners, face, at)) return;
    for (const triangle of inBand(corners, face)) {
      if (triangle.some(({ x, z }) => Math.hypot(x - at.x, z - at.z) < PINCH)) found.add(parts[owner].name);
    }
  });
  return [...found].join(', ');
}

/** A part's colour and its size (cm), which tell it from its neighbours in its builder. */
function told({ mesh }: Part): string {
  const [material] = [mesh.material].flat();
  const { color } = material as { color?: { getHexString(): string } };
  mesh.geometry.computeBoundingBox();
  const size = mesh.geometry.boundingBox!.getSize(new Vec3());
  const sides = size.toArray().map((side) => (side * 100).toFixed(1)).join(' × ');
  return color ? `#${color.getHexString()} ${sides}` : sides;
}

/** Two parts' names, colours and sizes, so a face is found in the builders. */
const both = (one: Part, other: Part): string => (
  `${one.name === other.name ? one.name : `${one.name} and ${other.name}`} (${told(one)}; ${told(other)})`
);

/** how far off a fault among the hills is nothing to anyone (m from the middle) */
const FAR_OFF = 100;

/** how high his eyes come at the most (m): on the tallest of the walls' towers */
const EYES = 9.5;
/** Whether a doubled face as big as `area` at `y` is big enough to be seen from the nearest he comes to it. */
const bigEnough = (area: number, y: number): boolean => area >= SEEN_AREA * Math.max(1, y - EYES) ** 2;

/** Whether a face turned down at (x, y, z) lies on a floor: the ground, or the walls' walk and what's stepped up
 *  from it. */
function onFloor(x: number, y: number, z: number): boolean {
  const near = [[0, 0], [0.2, 0], [-0.2, 0], [0, 0.2], [0, -0.2]];
  const highest = (up: boolean): number => (
    onStorey(up, () => Math.max(...near.map(([dx, dz]) => groundHeight(x + dx, z + dz)))));
  if (y <= highest(false) + 0.004) return true;
  return !!upperFloor() && y > WALLS.walk - 0.01 && y <= highest(true) + 0.004;
}

/** The surfaces lying on each other. (What faces down onto the ground, or under it, is never seen, and two
 *  undersides of one stone show no seam.) */
function faceCheck(parts: readonly Part[]): string[] {
  return sharedPlanes(facesOf(parts))
    .filter(({ one, other, area, at: [x, y, z], way }) => {
      if (Math.hypot(x, z) > FAR_OFF || !bigEnough(area, y)) return false;
      const alike = materialOf(parts[one].mesh) === materialOf(parts[other].mesh);
      return way[1] > -0.99 || !(alike || onFloor(x, y, z));
    })
    .map(({ one, other, area, at, way }) =>
      `${(area * 1e4).toFixed(0)} cm² of ${both(parts[one], parts[other])} at ${at.map(metres).join(', ')}`
      + ` facing ${way.map((n) => n.toFixed(1)).join(', ')}`);
}

/** The cloths followed as the wind moves them: any corner of one inside a wall. */
function clothCheck(room: Room, parts: readonly Part[], secs = WIND.secs): string[] {
  const cloths = parts.filter(({ cloth }) => cloth);
  // (its rod, its cords and its fringe hang with it and swing as it does)
  const hangers = new Set(cloths.map(({ mesh }) => mesh.parent));
  const solid = parts.filter(({ cloth, mesh }) => !cloth && !hangers.has(mesh.parent));
  const still = facesOf(solid);
  const deepest = new Map<Part, string>();
  if (!cloths.length) return ['no cloth found to follow'];
  for (let time = 0; time < secs; time += WIND.every) {
    room.update(WIND.every, time);
    room.group.updateMatrixWorld(true);
    for (const part of cloths) {
      if (deepest.has(part)) continue;
      const { position } = part.mesh.geometry.attributes;
      // (its own way out from the wall)
      const out = new Vec3(0, 0, 1).transformDirection(part.mesh.matrixWorld);
      const point = new Vec3();
      for (let k = 0; k < position.count; k += 4) {
        // (its top is sewn round its own rod)
        if (position.getY(k) > -0.1) continue;
        point.fromBufferAttribute(position, k).applyMatrix4(part.mesh.matrixWorld);
        const wall = insideSolid(still, [point.x, point.y, point.z], [out.x, out.y, out.z]);
        if (wall < 0) continue;
        const where = point.toArray().map(metres).join(', ');
        deepest.set(part, `${part.name} is in ${solid[wall].name} at ${where}, ${time} s on`);
        break;
      }
    }
  }
  return [...deepest.values()];
}

/** How far `from` is off a triangle's box (m). */
function boxOff(corners: Float32Array, face: number, from: Vec3): number {
  let squared = 0;
  for (const [axis, at] of [from.x, from.y, from.z].entries()) {
    const [a, b, c] = [corners[face * 9 + axis], corners[face * 9 + 3 + axis], corners[face * 9 + 6 + axis]];
    squared += Math.max(0, Math.min(a, b, c) - at, at - Math.max(a, b, c)) ** 2;
  }
  return Math.sqrt(squared);
}

/** What a light lays on the triangle nearest facing it, for each light over the most it may. */
function glareCheck(group: Node, parts: readonly Part[]): string[] {
  const { corners, parts: owners } = facesOf(parts);
  const lights: PointLight[] = [];
  group.traverse((node) => { if ((node as PointLight).isPointLight) lights.push(node as PointLight); });
  const [a, b, c, normal, nearest, way] = Array.from({ length: 6 }, () => new Vec3());
  const lines: string[] = [];
  for (const light of lights) {
    const from = light.getWorldPosition(new Vec3());
    let most = 0;
    let on = '';
    for (let face = 0; face < owners.length; face++) {
      a.fromArray(corners as unknown as number[], face * 9);
      if (Math.abs(a.x - from.x) + Math.abs(a.z - from.z) > 24) continue;
      // (square to it at the nearest its box comes, it would still lay less than the most so far)
      if (light.intensity / boxOff(corners, face, from) ** 2 <= most) continue;
      b.fromArray(corners as unknown as number[], face * 9 + 3);
      c.fromArray(corners as unknown as number[], face * 9 + 6);
      nearestOn(from, a, b, c, nearest);
      way.copy(from).sub(nearest);
      const far = way.length();
      normal.copy(b).sub(a).cross(way.clone().copy(c).sub(a)).normalize();
      const lays = (light.intensity * Math.max(0, normal.dot(way) / far)) / far ** 2;
      if (lays <= most) continue;
      most = lays;
      on = `${parts[owners[face]].name}, ${metres(far)} m off`;
    }
    if (most <= BURNS) continue;
    const where = from.toArray().map(metres).join(', ');
    lines.push(`${most.toFixed(0)} (${BURNS} at most) from the light at ${where} on ${on}`);
  }
  if (!lights.length) lines.push('no light found');
  return lines;
}

/** The point of the triangle a, b, c nearest `p`, into `out`. */
function nearestOn(p: Vec3, a: Vec3, b: Vec3, c: Vec3, out: Vec3): void {
  const [ab, ac, ap] = [b.clone().sub(a), c.clone().sub(a), p.clone().sub(a)];
  const [d1, d2] = [ab.dot(ap), ac.dot(ap)];
  const [aa, bb, cc] = [ab.dot(ab), ac.dot(ac), ab.dot(ac)];
  const bottom = aa * bb - cc * cc || 1e-12;
  const v = (bb * d1 - cc * d2) / bottom;
  const w = (aa * d2 - cc * d1) / bottom;
  if (v >= 0 && w >= 0 && v + w <= 1) {
    out.copy(a).addScaledVector(ab, v).addScaledVector(ac, w);
    return;
  }
  let least = Infinity;
  for (const [from, to] of [[a, b], [b, c], [c, a]]) {
    const along = to.clone().sub(from);
    const share = Math.min(1, Math.max(0, p.clone().sub(from).dot(along) / (along.lengthSq() || 1e-12)));
    const spot = from.clone().addScaledVector(along, share);
    if (spot.distanceTo(p) >= least) continue;
    least = spot.distanceTo(p);
    out.copy(spot);
  }
}

/** Which checks a page runs: the floor's walk takes as long as all the rest, so each has a page of its own. */
export type Half = 'walk' | 'rest';

/** Half of the checks of `room`, then each again with a fault put in. */
export function checkPlace(room: Room, place: PlaceId, half: Half): Checked {
  const { group } = room;
  Object.assign(G.arena, { obstacles: room.obstacles, wall: room.wall });
  room.update(0, 0);
  group.updateMatrixWorld(true);
  const parts = partsOf(group);
  return half === 'walk' ? walked(room, parts, place) : lookedOver(room, parts, place);
}

/** The floor walked; its canary a pillar nobody can see. */
function walked(room: Room, parts: readonly Part[], place: PlaceId): Checked {
  const inside = place !== 'ward';
  const ground = laidOn(parts, inside, false);
  const { lines: walk, floor } = walkCheck(room, parts, place, ground);
  const found: Checked = { walk, floor, faces: [], glare: [], cloth: [], seats: [], posts: [], blind: [] };
  const [spotX, spotZ] = PLACES[place].bare;
  const spot = { x: spotX, z: spotZ };
  room.obstacles.push({ ...spot, r: 1.2, h: 2 });
  const below = walk.filter((line) => !line.startsWith('upstairs: ') && !line.startsWith('the stair'));
  if (walkFloor(room, parts, ground, place, false).lines.length <= below.length) found.blind.push('walk');
  room.obstacles.pop();
  return found;
}

/** A spot of open floor each of `place`'s seats is asked for from, on the seat's own floor. */
function startIn(place: PlaceId, floor: number): FloorPoint {
  const { ways } = PLACES[place];
  const lower = place === 'keep' ? [0, 10.9] : ways?.[0] ?? KEEP_DOOR.stand;
  const upper = place === 'keep' ? [0, 4] : floor > WALLS.top ? ROOF_UP[0] : WALLS_UP[0];
  const [x, z] = isUpstairs(floor) ? upper : lower;
  return { x, z };
}

/** What's drawn looked over; its canaries a light at a wall, a sheet on a wall, a banner pushed back into its wall and
 *  every seat said to be 6 cm higher than it is. */
function lookedOver(room: Room, parts: Part[], place: PlaceId): Checked {
  const inside = place !== 'ward';
  const { group } = room;
  const waysShut = (wide?: number): string[] => entryCheck(room, wide);
  const notSent = (wide?: number): string[] => sentCheck(room.seats, ({ floor = 0 }) => startIn(place, floor), wide);
  const found: Checked = {
    walk: [], floor: [0, 0], blind: [],
    faces: faceCheck(parts), glare: glareCheck(group, parts), cloth: PLACES[place].still ? [] : clothCheck(room, parts),
    seats: [...seatCheck(room.seats, facesOf(parts)).lines, ...waysShut(), ...notSent()],
    posts: postCheck(room, place).lines,
  };
  // (each walked off to his right till he's in something: the next guard, a wall, what the room is furnished with)
  const walkedOff = [2, 4, 6, 8, 12].some((far) => postCheck(room, place, far).lines.length > found.posts.length);
  if (!walkedOff) found.blind.push('posts');
  const raised = seatCheck(room.seats, facesOf(parts), 0.06);
  if (!raised.felt || raised.lines.length < raised.felt - found.seats.length) found.blind.push('seats');
  const comeTo = room.seats.filter(({ entry, bed }) => entry || bed).length;
  if (waysShut(3).length < comeTo) found.blind.push('ways in to the seats');
  if (notSent(3).length < room.seats.length) found.blind.push('who is sent to the seats');
  const wall = inside ? 'west' : 'castle wall 2';
  const big = parts.find(({ name, mesh }) => name.includes(wall) && mesh.geometry.type !== '' && !mesh.name)!;
  const twin = new Mesh(big.mesh.geometry, big.mesh.material);
  twin.matrixWorld.copy(big.mesh.matrixWorld);
  if (!faceCheck([big, { ...big, mesh: twin }]).length) found.blind.push('faces');
  // (every one of them pushed: one hung from a gallery's edge has no wall behind it)
  const cloths = parts.filter((part) => part.cloth);
  for (const { mesh } of cloths) mesh.position.z -= 0.5;
  // (nothing stirs on a floor with no banner of its own)
  if (cloths.length && clothCheck(room, parts, WIND.every).length <= found.cloth.length) found.blind.push('cloth');
  for (const { mesh } of cloths) mesh.position.z += 0.5;
  const light = parts.length ? firstLight(group) : null;
  if (light) {
    const { intensity } = light;
    light.intensity = intensity * 40;
    if (!glareCheck(group, parts).length) found.blind.push('glare');
    light.intensity = intensity;
  }
  return found;
}

function firstLight(group: Node): PointLight | null {
  let first: PointLight | null = null;
  group.traverse((node) => { if (!first && (node as PointLight).isPointLight) first = node as PointLight; });
  return first;
}
