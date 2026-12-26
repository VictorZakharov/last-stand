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
import { HOUSE as KEEP } from '../../src/data/houses/castleKeep';
import { G } from '../../src/state';
import { resolveWorld } from '../../src/world/collision';
import { groundHeight, onStorey, setAloft, standAt, upperFloor } from '../../src/world/ground';
import type { Room } from '../../src/world/rooms';
import { SOLID_BAND } from '../../src/world/solids';
import { insideSolid, sharedPlanes, type Faces } from './faces';
import { entryCheck, seatCheck } from './seatCheck';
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
  return { corners: new Float32Array(corners), parts: new Int32Array(owners) };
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

/** Where the upper floor is open to the one under it, as triangles: no floor of its own to be walked. */
function holes(half: { x: number; z: number }): Ground['drawn'] {
  const found: Ground['drawn'] = [];
  const { from } = upperFloor()!;
  for (let x = -half.x; x < half.x; x += HOLE) {
    for (let z = -half.z; z < half.z; z += HOLE) {
      if (groundHeight(x + HOLE / 2, z + HOLE / 2) >= from) continue;
      const [a, b, c, d] = [{ x, z }, { x: x + HOLE, z }, { x: x + HOLE, z: z + HOLE }, { x, z: z + HOLE }];
      found.push([a, b, c], [a, c, d]);
    }
  }
  return found;
}

/** The floors walked, each from where he comes onto it: the place's own, and the one over it if it has one. */
function walkCheck(room: Room, parts: readonly Part[], inside: boolean): { lines: string[]; floor: [number, number] } {
  const below = walkFloor(room, parts, inside, false);
  if (!upperFloor()) return below;
  setAloft(true);
  const above = onStorey(true, () => walkFloor(room, parts, inside, true));
  setAloft(false);
  return {
    lines: [...below.lines, ...above.lines.map((line) => `upstairs: ${line}`), ...climbed()],
    floor: [below.floor[0] + above.floor[0], below.floor[1] + above.floor[1]],
  };
}

/** a body's pace as the stairs are climbed, the most a step may rise, and the most he may be pushed off his way (m) */
const CLIMB = { pace: 0.05, rise: 0.25, off: 0.15 };

/** Each stair climbed and come down as the hero does it, his floor told by his feet: where he's held or dropped. */
function climbed(): string[] {
  const { stair, others = [], top } = upperFloor()!;
  const lines: string[] = [];
  for (const way of [stair, ...others].flatMap((up) => [[...up], [...up].reverse()])) {
    const at = { x: way[0][0], z: way[0][1] };
    const goesUp = way[0][1] > way[way.length - 1][1];
    let height = goesUp ? 0 : top;
    standAt(height);
    for (const [x, z] of way.slice(1)) {
      const steps = Math.ceil(Math.hypot(x - at.x, z - at.z) / CLIMB.pace);
      const [dx, dz] = [(x - at.x) / steps, (z - at.z) / steps];
      for (let k = 0; k < steps; k++) {
        const [wantX, wantZ] = [at.x + dx, at.z + dz];
        Object.assign(at, { x: wantX, z: wantZ });
        resolveWorld(at, HERO_RADIUS);
        const next = groundHeight(at.x, at.z);
        const where = `${at.x.toFixed(2)}, ${at.z.toFixed(2)} going ${goesUp ? 'up' : 'down'}`;
        if (Math.hypot(at.x - wantX, at.z - wantZ) > CLIMB.off) {
          return [...lines, `the stair: pushed off his way at ${where}`];
        }
        if (Math.abs(next - height) > CLIMB.rise) {
          return [...lines, `the stair: ${(next - height).toFixed(2)} m in a step at ${where}`];
        }
        height = next;
        standAt(height);
      }
    }
    if (Math.abs(height - (goesUp ? top : 0)) > 0.01) {
      lines.push(`the stair at ${way[0][0]}: ends ${height.toFixed(2)} m high going ${goesUp ? 'up' : 'down'}`);
    }
  }
  standAt(0);
  return lines;
}

/** What a floor's walk says: what's wrong with it, and how much of its open floor was walked (m²). */
interface Walked { lines: string[]; floor: [number, number] }

/** One floor walked, from where he comes in: what's shut that looks open, what's walked through, who's out of reach. */
function walkFloor(room: Room, parts: readonly Part[], inside: boolean, up: boolean): Walked {
  const { corners, parts: owners } = facesOf(parts);
  const drawn: Ground['drawn'] = [];
  const past: Ground['drawn'] = [];
  for (let face = 0; face < owners.length; face++) {
    if (parts[owners[face]].trodden) continue;
    const into = parts[owners[face]].past ? past : drawn;
    into.push(...inBand(corners, face));
  }
  // (in the arch he's away to the village)
  const { x: ax, z: az } = WAY_BACK;
  if (!inside) past.push([{ x: ax, z: az - 1.4 }, { x: ax, z: az + 1.4 }, { x: ax + 0.1, z: az }]);
  const half = inside ? { x: INSIDE.x + 0.5, z: INSIDE.z + 0.5 } : { x: GARDEN.x1 + 0.5, z: GARDEN.z1 + 0.5 };
  // (nobody walks among a bed's flowers, nor is asked to)
  if (!inside) {
    for (const piece of bedPieces()) {
      const [a, b, c, d] = piece.map(([x, z]) => ({ x, z }));
      past.push([a, b, c], [a, c, d]);
    }
  }
  if (up) past.push(...holes(half));
  const start = up ? { x: 4.9, z: 4 } : inside ? { x: 0, z: 10.2 } : { x: ARRIVE.x, z: ARRIVE.z };
  const walked = walkOver({
    drawn, past, half, from: start, radius: HERO_RADIUS,
    resolve: (at) => {
      for (let pass = 0; pass < 3; pass++) resolveWorld(at, HERO_RADIUS);
      // (down the stairs he's on the other floor)
      if (up && groundHeight(at.x, at.z) < upperFloor()!.from) at.x += 1;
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
      + `${metres(by.z)}, between ${pinching(parts, by)}`
    )),
  ];
  if (up) {
    // (no one under it talked to through it: they'd be taken to stand on the hero's own floor)
    for (const { use, name, floor } of KEEP.objects?.([INSIDE.x, INSIDE.z]) ?? []) {
      if (use === 'talk' && floor === undefined) lines.push(`talked to through the floor: ${name}`);
    }
    // (each room up there, and both galleries)
    for (const [x, z] of [[-9, 4], [-9, -6], [8.4, -4.4], [8.6, 4], [-4.9, -5], [4.9, -5], [0, 4]]) {
      if (!walked.comesTo({ x, z }, 0.6)) lines.push(`out of reach: ${x}, ${z}, ${UPPER.top} m up`);
    }
    return { lines, floor: [walked.open, walked.reached] };
  }
  const folk: readonly CastleFolk[] = inside ? KEEP_FOLK : [...CASTLE_FOLK, ...GARDEN_FOLK];
  for (const { name, round } of folk) {
    for (const { at: [x, z] } of round) {
      if (!walked.comesTo({ x, z }, TALK)) lines.push(`out of reach: ${name} at ${x}, ${z}`);
    }
  }
  const [x, z] = inside ? [0, 10.9] : KEEP_DOOR.stand;
  if (!walked.comesTo({ x, z }, 0.6)) lines.push(`out of reach: the door at ${x}, ${z}`);
  if (!room.obstacles.length) lines.push('nothing stands here at all');
  return { lines, floor: [walked.open, walked.reached] };
}

/** What's drawn at a body's height within reach of `at`, a name each. */
function pinching(parts: readonly Part[], at: FloorPoint): string {
  const { corners, parts: owners } = facesOf(parts);
  const found = new Set<string>();
  owners.forEach((owner, face) => {
    if (parts[owner].trodden) return;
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
  return `${color ? `#${color.getHexString()} ` : ''}${size.toArray().map((side) => (side * 100).toFixed(1)).join(' × ')}`;
}

/** Two parts' names, colours and sizes, so a face is found in the builders. */
const both = (one: Part, other: Part): string => (
  `${one.name === other.name ? one.name : `${one.name} and ${other.name}`} (${told(one)}; ${told(other)})`
);

/** The surfaces lying on each other. (What faces down onto the floor, met just under it, is never seen.) */
function faceCheck(parts: readonly Part[]): string[] {
  return sharedPlanes(facesOf(parts)).filter(({ at: [, y] }) => y > 0.0002)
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
export function checkPlace(room: Room, inside: boolean, half: Half): Checked {
  const { group } = room;
  Object.assign(G.arena, { obstacles: room.obstacles, wall: room.wall });
  room.update(0, 0);
  group.updateMatrixWorld(true);
  const parts = partsOf(group);
  return half === 'walk' ? walked(room, parts, inside) : lookedOver(room, parts);
}

/** The floor walked; its canary a pillar nobody can see. */
function walked(room: Room, parts: readonly Part[], inside: boolean): Checked {
  const { lines: walk, floor } = walkCheck(room, parts, inside);
  const found: Checked = { walk, floor, faces: [], glare: [], cloth: [], seats: [], blind: [] };
  const spot = inside ? { x: 0, z: 7.5 } : { x: 0, z: 8 };
  room.obstacles.push({ ...spot, r: 1.2, h: 2 });
  if (walkCheck(room, parts, inside).lines.length <= walk.length) found.blind.push('walk');
  room.obstacles.pop();
  return found;
}

/** What's drawn looked over; its canaries a light at a wall, a sheet on a wall, a banner pushed back into its wall and
 *  every seat said to be 6 cm higher than it is. */
function lookedOver(room: Room, parts: Part[]): Checked {
  const { group } = room;
  const found: Checked = {
    walk: [], floor: [0, 0], blind: [],
    faces: faceCheck(parts), glare: glareCheck(group, parts), cloth: clothCheck(room, parts),
    seats: [...seatCheck(room.seats, facesOf(parts)).lines, ...entryCheck(room.seats, room.obstacles)],
  };
  const raised = seatCheck(room.seats, facesOf(parts), 0.06);
  if (!raised.felt || raised.lines.length < raised.felt - found.seats.length) found.blind.push('seats');
  const drawnOut = room.seats.filter(({ entry }) => entry).length;
  if (entryCheck(room.seats, room.obstacles, 3).length < drawnOut) found.blind.push('ways in to the seats');
  const big = parts.find(({ name, mesh }) => name.includes('west') && mesh.geometry.type !== '' && !mesh.name)!;
  const twin = new Mesh(big.mesh.geometry, big.mesh.material);
  twin.matrixWorld.copy(big.mesh.matrixWorld);
  if (!faceCheck([big, { ...big, mesh: twin }]).length) found.blind.push('faces');
  // (every one of them pushed: one hung from a gallery's edge has no wall behind it)
  const cloths = parts.filter((part) => part.cloth);
  for (const { mesh } of cloths) mesh.position.z -= 0.5;
  if (clothCheck(room, parts, WIND.every).length <= found.cloth.length) found.blind.push('cloth');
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
