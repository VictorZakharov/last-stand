// Pure, worker-safe geometry builder for the old ruins behind the hall of heroes (`places/ruins.ts`).
// Contains zero page-only imports (`G`, `AHEAD`, `flashFree`, `RUINS_WAKE`, `behindWalls`) so `ruinsBuild.worker.ts`
// can build, settle, rasterize, shadow-bake and merge the entire ruins off the main thread during boot.
import { LitMaterial, Mesh, Node, Vec3, type Geometry, type Material } from '../engine/api/index.ts';
import { alongPath, BACK_PATHS, CRACK, RUINS_BARE, STAIR, stairHole } from '../data/sunkenTrials';
import { wornBox } from './trials/worn';
import { trialColumn } from './trials/columns';
import { outcropStone } from './trials/crack';
import { baseLines, capitalLines, copingLines, emblem, joinStone, type Moulding, moulded } from './trials/orderStone';
import { emptyFloor, type FloorSpot, floorLaid, layPaver, layRing, cutFloor } from './trials/paving';
import { BREACHES, corners, knocked } from './trials/broken';
import { brokenThrough, ruinWall } from './trials/ruinWall';
import { centuriesOverSteps, grassTufts } from './trials/centuries';
import { brokenWarden, pedestal, PEDESTAL_STONE } from './trials/wardenStand';
import { buildStairSteps, FINIAL, lantern, STAIR_BACK, STAIR_FOOT, type Stair, WARDENS } from './trials/stair';
import { settleFallenSteps } from './trials/stairWake';
import { settleAsideSteps } from './trials/stairRubble';
import { alsoOnGrass } from './meadowSolids';
import { mulberry, TAU } from '../util';
import { isSolid } from './trials/settle';
import { drawnAtHeight, piece, standing, type Standing } from './solids';
import { groundDisk } from './groundDisk';
import type { Obstacle } from '../types';

/** Material slots the ruins builder uses from the village's `Mats`. */
export type RuinMatKey = 'ruinStone' | 'fireStones' | 'ruinHorn' | 'ruinIron';
export type RuinMats = Record<RuinMatKey, Material>;

/** How wide the cells the ruins' still stones are merged in (m): each cell's merge culled on its own. */
export const RUINS_CELL = 6;

const COURT = { rings: [0.34, 1.0, 1.55, 1.72, 2.3, 2.9, 3.5, 4.1, 4.7], up: 3.45, long: 0.72, top: 0.022, lost: 2.9 };
const COURSE = 0.4, THICK = 0.56;
const COLONNADE = { xs: [3.9, 5.8, 7.6, 9.2], z: -41.4, round: 0.3, tall: [3.0, 1.95, 1.45, 0.45] };
const HILL: readonly (readonly [number, number, number, number])[] = [
  [-4.6, -44.9, 0.95, 71], [-3.4, -45.4, 0.8, 72], [-2.2, -45.6, 0.7, 73], [-0.9, -45.6, 0.75, 74],
  [0.4, -45.3, 0.85, 75], [1.6, -44.9, 0.8, 76], [-4.75, -44.2, 0.5, 77], [1.85, -44.0, 0.45, 78],
  [2.8, -44.2, 0.6, 79], [-5.6, -44.0, 0.6, 80],
];
const POSTS: readonly (readonly [number, number, number])[] = [
  [-12.2, -26.8, Math.PI / 2], [-11.7, -33.4, Math.PI / 2], [10.9, -26.8, -Math.PI / 2], [9.2, -33.4, -Math.PI / 2],
];
const POST = { side: 0.3, tall: 2.3 };
const POST_LINES: Moulding = [[0.13, -0.06, 0.6], [0.13, 0.12, 0.95], [0.1, 0.16, 1.06], [0.06, 0.18, 0.5], [0.07, 0.24, 0.95], [0.02, 0.32, 1],
  [0, 0.36, 0.7], [0, 0.8, 1], [0, 1.3, 1], [0, 1.72, 0.9], [0.03, 1.75, 0.5], [0.045, 1.79, 1], [0.03, 1.83, 1.05], [0, 1.85, 0.6],
  [0, 2.12, 0.9], [0.03, 2.16, 0.55], [0.1, 2.24, 0.9], [0.1, 2.31, 1.08], [-0.01, 2.42, 1.1], [-0.11, 2.6, 1.12]];
const LINTEL: Moulding = [[0, 0, 0.6], [0, 0.13, 1], [0.02, 0.15, 1.08], [0.02, 0.18, 0.95], [-0.012, 0.19, 0.5], [-0.012, 0.35, 0.85],
  [0.02, 0.37, 0.6], [0.08, 0.43, 0.9], [0.09, 0.5, 1.08], [0.04, 0.54, 1.1]];
const SHRINE = { x: -11.9, z: -42.8, back: 5.5, side: 3.4, window: { x: 2.15, half: 0.5, sill: 1.0, spring: 1.72 } };

/** A point `across` m across the stair and `up` m up from its top step's edge toward the hall, in the world. */
export function fromStair(across: number, up: number): [number, number] {
  const s = Math.sin(CRACK.facing), c = Math.cos(CRACK.facing);
  return [CRACK.x + c * across + s * up, CRACK.z - s * across + c * up];
}

const lowestOf = (mesh: Mesh): number => {
  const p = mesh.geometry.attributes.position, v = new Vec3();
  let low = Infinity;
  for (let i = 0; i < p.count; i++) low = Math.min(low, v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrix).y);
  return low;
};

/** What the pure ruins builder produces, ready to attach to the village scene (or pack across a worker). */
export interface BuiltRuins {
  ruins: Node;
  stair: Stair;
  lamps: Mesh[];
  obstacles: Obstacle[];
  sealed: Obstacle[];
  fallen: Vec3[];
  laid: { mesh: Mesh; geometry: Geometry; hangs: boolean }[];
}

/** Build the pure ruins geometry, obstacles, settling, grass and weathering.
 *  When `scene` is null (worker mode), attaches `ruins` temporarily beside a synthetic `groundDisk` for settling. */
export function* buildRuinsCoreSteps(
  mats: RuinMats, scene: Node | null, recordLaid: boolean,
): Generator<void, BuiltRuins, undefined> {
  const rng = mulberry(4403);
  const obstacles: Obstacle[] = [];
  const ruins = new Node();
  ruins.name = 'ruins';
  ruins.userData.mergeApart = true;
  ruins.userData.mergeCell = RUINS_CELL;

  // In worker mode, create a temporary root with the village's exact y=0 ground disk (cut for the stair hole)
  // so `settleFallenSteps` and `settleAsideSteps` produce bit-for-bit identical resting heights.
  const place = scene ?? new Node();
  let tempGround: Mesh | null = null;
  if (!scene) {
    tempGround = new Mesh(groundDisk(220, 96, [stairHole()]), new LitMaterial());
    place.add(tempGround);
  }
  place.add(ruins);

  let into: Node = ruins;
  const add = (geo: Geometry, m: Material, x: number, y: number, z: number, turn = 0): Mesh => {
    const mesh = new Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.rotation.y = turn;
    mesh.castShadow = mesh.receiveShadow = true;
    into.add(mesh);
    return mesh;
  };
  const laid = (name: string, lay: () => void, how: Standing = {}): void => {
    into = piece(ruins, name);
    lay();
    standing(into, place, obstacles, how);
    into = ruins;
  };
  let seed = 4400;
  const worn = (w: number, h: number, d: number): Geometry => wornBox(w, h, d, seed++);

  // --- the sunken stair, its walls, pillars, lanterns and glyphs ---
  const stone = { stone: mats.ruinStone, field: mats.fireStones, lantern: mats.ruinHorn, iron: mats.ruinIron };
  const stair = yield* buildStairSteps(stone);
  stair.node.position.set(CRACK.x, 0, CRACK.z);
  stair.node.rotation.y = CRACK.facing;
  ruins.add(stair.node);

  const sealed: Obstacle[] = [];
  standing(stair.rubble, place, sealed, { floor: STAIR_FOOT });
  obstacles.push(...sealed);
  for (const loosePiece of stair.loose) standing(loosePiece, place, obstacles);
  for (const b of BREACHES) {
    if (b.deep < 1) continue;
    for (const du of [-0.55, 0.35, 1.1]) {
      const [x, z] = fromStair(b.side * (STAIR.half - 0.42), -(b.u + du));
      obstacles.push({ x, z, r: 0.42, h: 0.8 });
    }
  }
  for (const side of [-1, 1]) {
    for (let down = 0.2; down < -STAIR_BACK + STAIR.wall; down += 0.8) {
      const [x, z] = fromStair(side * (STAIR.half + STAIR.wall / 2), -down);
      obstacles.push({ x, z, r: 0.45, h: 0.8 });
    }
  }
  for (let across = -STAIR.half; across <= STAIR.half + 0.01; across += 0.9) {
    const [x, z] = fromStair(across, STAIR_BACK - STAIR.wall / 2);
    obstacles.push({ x, z, r: 0.5, h: 1.0 });
  }
  for (const [px, pz, top] of stair.pillars) {
    const [x, z] = fromStair(px, pz);
    obstacles.push({ x, z, r: 0.62, h: 3, sight: { r: 0.5, h: top } });
  }
  for (const side of [-1, 1]) {
    const [x, z] = fromStair(side * WARDENS.out, STAIR_BACK - WARDENS.behind);
    obstacles.push({ x, z, r: 0.6, h: 3 });
  }

  const lamps: Mesh[] = [];
  stair.node.userData.aheadHidden = true;

  // --- the court of old paving ---
  yield;
  const paved = (floor: ReturnType<typeof emptyFloor>): void => {
    const mesh = add(floorLaid(floor), mats.ruinStone, 0, 0, 0);
    mesh.castShadow = false;
    mesh.name = 'ruins paving';
  };
  {
    const head: FloorSpot = [CRACK.x, CRACK.z], lost = mulberry(4417);
    for (let k = 0; k + 1 < COURT.rings.length; k++) {
      const court = emptyFloor(), r0 = COURT.rings[k], r1 = COURT.rings[k + 1], narrow = r1 - r0 < 0.3;
      layRing(court, { seed: 4420 + k, tone: 0.8, moss: 0.9, joint: 0.034, top: COURT.top, gone: k < 2 ? 0 : 0.13, cracked: narrow ? 0.14 : 0.32, warm: 0.08 },
        head, r0, r1, narrow ? 0.5 : COURT.long, {
          from: CRACK.facing - Math.PI / 2, to: CRACK.facing + Math.PI / 2, shade: narrow ? 1.22 : k % 2 ? 0.92 : 1.04,
          trim: (poly) => cutFloor(poly, [head[0], head[1] + 0.335], [0, -1]),
          allow: (x, z) => z - head[1] < COURT.up && lost() > Math.max(0, (Math.hypot(x - head[0], z - head[1]) - COURT.lost) / 2.6),
        });
      paved(court);
    }
  }

  // --- old flagstones along the ways round either side of the hall ---
  for (const [n, way] of BACK_PATHS.entries()) {
    const spots = alongPath(way, 0.62), stones = mulberry(4461 + n);
    for (let from = 0; from < spots.length; from += 10) {
      const path = emptyFloor();
      for (let i = from; i < Math.min(spots.length - 1, from + 10); i++) {
        const [ax, az] = spots[i], [bx, bz] = spots[i + 1], long = Math.hypot(bx - ax, bz - az) || 1;
        const dx = (bx - ax) / long, dz = (bz - az) / long, split = (stones() - 0.5) * 0.3;
        for (const side of [-1, 1]) {
          const lost = stones() < 0.16, edge = 0.5 + stones() * 0.2, k = 0.74 + stones() * 0.24, lean = (stones() - 0.5) * 0.02;
          const at = (u: number, v: number): FloorSpot => [ax + dx * v - dz * u + (stones() - 0.5) * 0.06, az + dz * v + dx * u + (stones() - 0.5) * 0.06];
          const slab = [at(split + side * 0.025, 0.03), at(side * edge, 0.05), at(side * edge * (0.86 + stones() * 0.2), 0.3),
            at(side * edge * 0.95, 0.58), at(split + side * 0.025, 0.6)];
          if (!lost) layPaver(path, slab, { top: 0.018, tint: [k * 1.03, k, k * 0.95], bevel: 0.03, moss: 0.9, lean: [lean, -lean] });
        }
      }
      paved(path);
    }
  }

  // --- the old shrine's corner west of the stair ---
  yield;
  laid('shrine\'s back wall', () => add(ruinWall({ long: SHRINE.back, thick: THICK, seed: 21, window: SHRINE.window, ivy: 9, ivyFront: true,
    crack: 3.35, top: brokenThrough([[0, 3.35], [0.75, 3.1], [1.1, 2.55], [1.75, 2.75], [2.25, 2.5], [2.6, 1.6], [3.0, 1.5], [3.25, 2.45], [4.2, 2.2], [4.45, 1.0], [5.5, 0.7]]) }), mats.ruinStone, SHRINE.x, 0, SHRINE.z));
  yield;
  laid('shrine\'s side wall', () => add(ruinWall({ long: SHRINE.side, thick: THICK, seed: 22, ivy: 6,
    crack: 1.45, top: brokenThrough([[0, 3.2], [0.5, 2.7], [0.95, 1.5], [1.3, 1.35], [1.75, 1.95], [2.15, 1.6], [2.5, 0.7], [3.4, 0.45]]) }), mats.ruinStone, SHRINE.x + THICK / 2, 0, SHRINE.z + THICK / 2 + 0.07, -Math.PI / 2));
  yield;
  laid('shrine\'s pier', () => {
    const [x, z] = [SHRINE.x + SHRINE.back + 0.38, SHRINE.z];
    add(moulded(0.68, 0.64, baseLines(0.32, 0.11), { seed: 23, moss: 0.95 }), mats.ruinStone, x, 0, z);
    const bits = mulberry(4437);
    for (let k = 0; k < 4; k++) {
      const [dx, dz] = k ? [(bits() - 0.5) * 0.11, (bits() - 0.5) * 0.07] : [0, 0];
      add(knocked(worn(0.68, 0.53, 0.64), corners(bits, 0.68, 0.53, 0.64, 2, 0.05, 0.14), k), mats.ruinStone, x + dx, 0.32 + (k + 0.5) * 0.54, z + dz, (bits() - 0.5) * 0.12);
    }
    add(knocked(moulded(0.68, 0.64, capitalLines(0.24, 0.11), { seed: 24, moss: 0.8, foot: 0.01 }, 2),
      [{ at: new Vec3(0.12, 0.14, 0), out: new Vec3(1, 0.7, 0.35).normalize() }], 24), mats.ruinStone, x, 2.48, z);
    add(emblem(0.1), mats.ruinStone, x, 1.12, z + 0.315);
  }, { one: true });

  // --- a fallen column by the shrine ---
  {
    const [bx, bz] = [-9.6, -38.8];
    laid('fallen column\'s stump', () => {
      add(moulded(0.74, 0.74, baseLines(0.28, 0.11), { seed: 25, moss: 0.95 }), mats.ruinStone, bx, 0, bz, 0.2);
      add(trialColumn(0.32, 0.9, 11, 'broken', 0.45), mats.ruinStone, bx, 0.27, bz, 0.7);
    }, { one: true });
    for (let k = 0; k < 4; k++) {
      const x = bx + 1.0 + k * 0.78, z = bz - 0.45 - k * 0.28;
      laid('fallen drum', () => {
        const drum = add(trialColumn(0.32, 0.7, 31 + k, 'drum', 0.12).translate(0, -0.35, 0),
          mats.ruinStone, x, 0.3, z, -0.34 + (rng() - 0.5) * 0.2);
        drum.rotation.z = Math.PI / 2;
      });
    }
    laid('fallen capital', () => {
      const cap = add(moulded(0.62, 0.62, capitalLines(0.28, 0.13), { seed: 26, moss: 0.9, foot: 0.01 }).translate(0, -0.14, 0),
        mats.ruinStone, bx + 4.1, 0.36, bz - 1.5, 0.6);
      cap.rotation.x = 1.2;
    }, { one: true });
  }

  // --- a third Warden, thrown down in the shrine ---
  yield;
  {
    const [x, z] = [-8.5, -41.35], big = 1.3, { feet, fallen } = brokenWarden(0.09, 0.85, 61);
    laid('broken Warden\'s pedestal', () => {
      add(pedestal(62, big), mats.ruinStone, x, 0, z, 0.12);
      add(feet, mats.ruinStone, x, PEDESTAL_STONE.high * big - 0.01, z, 0.12);
    }, { one: true });
    laid('fallen Warden', () => add(fallen, mats.ruinStone, x - 0.85, 0, z + 0.95, 2.05));
  }

  // --- the colonnade east of the stair ---
  yield;
  {
    const { xs, z, round, tall } = COLONNADE;
    xs.forEach((x, i) => laid('column', () => {
      add(moulded(round * 2.4, round * 2.4, baseLines(0.3, 0.1), { seed: 27 + i, moss: 0.95 }), mats.ruinStone, x, 0, z, 0.05);
      if (tall[i] > 2) {
        add(trialColumn(round, tall[i], 7 + i, 'whole'), mats.ruinStone, x, 0.28, z);
        add(moulded(round * 2.1, round * 2.1, capitalLines(0.26, 0.12), { seed: 32 + i, moss: 0.6, foot: 0.01 }), mats.ruinStone, x, 0.28 + tall[i], z);
      } else {
        add(trialColumn(round, tall[i], 7 + i, 'broken', 0.6), mats.ruinStone, x, 0.28, z, i);
      }
    }, { one: true }));
    const top = 0.28 + tall[0] + 0.26, bits = mulberry(4483);
    const broken = (long: number, s: number, end: number, lean: number): Geometry =>
      knocked(moulded(long, 0.58, LINTEL, { seed: s, moss: 0.8, foot: 0.01 }, 2), [
        { at: new Vec3(end * (long / 2 - 0.12), 0.27, 0), out: new Vec3(end, lean, 0.25).normalize() },
        ...corners(bits, long, 0.54, 0.58, 3, 0.05, 0.14, 0.27)], s);
    add(broken(1.42, 36, 1, -0.55), mats.ruinStone, xs[0] + 0.16, top, z, 0.05);
    add(emblem(0.05), mats.ruinStone, xs[0], top + 0.27, z + 0.276);
    laid('fallen lintel', () => {
      const fallen = add(broken(1.5, 37, -1, 0.5).translate(0, -0.27, 0), mats.ruinStone, xs[1] - 0.98, 0.7, z + 0.06, 0);
      fallen.rotation.z = 0.72;
      fallen.updateMatrix();
      fallen.position.y -= lowestOf(fallen) + 0.05;
    });
    laid('fallen capital', () => {
      const cap = add(moulded(round * 2.1, round * 2.1, capitalLines(0.26, 0.12), { seed: 33, moss: 0.9, foot: 0.01 }, 2).translate(0, -0.13, 0),
        mats.ruinStone, xs[1] - 0.35, 0.36, z + 1.25, 0.5);
      cap.rotation.x = 1.05;
      cap.updateMatrix();
      cap.position.y -= lowestOf(cap) + 0.05;
    }, { one: true });
    for (const [dx, dz, turn] of [[-0.3, 1.6, 0.4], [0.6, 2.3, 1.4], [1.4, 1.2, 0.2]] as const) {
      laid('fallen drum', () => {
        const drum = add(trialColumn(round, 0.66, Math.round(100 * turn), 'drum', 0.16).translate(0, -0.33, 0),
          mats.ruinStone, xs[2] + dx, round - 0.015, z + dz, turn);
        drum.rotation.z = Math.PI / 2;
      });
    }
    laid('fallen architrave', () => {
      const fallen = add(moulded(1.6, 0.56, LINTEL, { seed: 38, moss: 0.9, foot: 0.1 }).translate(0, -0.27, 0), mats.ruinStone, xs[3] - 0.3, 0.2, z + 1.4, -0.4);
      fallen.rotation.x = 0.1;
    });
  }

  // --- wall behind the colonnade ---
  yield;
  laid('wall behind the colonnade', () => add(ruinWall({ long: 4.2, thick: THICK, seed: 23, ivy: 7, ivyFront: true,
    crack: 2.5,
    window: { x: 1.35, half: 0.42, sill: 0.95, spring: 1.45 }, top: brokenThrough([[0, 2.6], [0.5, 2.45], [1.2, 2.3], [1.5, 1.45], [2.3, 1.25], [2.7, 1.9], [3.1, 1.5], [3.4, 0.7], [4.2, 0.45]]) }), mats.ruinStone, 4.3, 0, -43.45, -0.04));
  yield;

  // --- the hill's boulders heaped behind the stair ---
  let boulderCount = 0;
  for (const [x, z, round, s] of HILL) {
    laid('boulder', () => {
      const bStone = new Mesh(outcropStone(s, round, s), mats.fireStones);
      bStone.position.set(x, round * 0.35, z);
      bStone.rotation.set((s % 3) * 0.2, s * 1.7, (s % 2) * 0.15);
      bStone.castShadow = bStone.receiveShadow = true;
      into.add(bStone);
    }, { one: true });
    if (++boulderCount % 3 === 0) yield;
  }
  yield;

  // --- lanterns ---
  for (const [x, z, turn] of POSTS) {
    const s = Math.sin(turn), c = Math.cos(turn);
    laid('lantern post', () => {
      add(joinStone([moulded(POST.side, POST.side, POST_LINES, { seed: Math.round(40 + x), moss: 0.8 }),
        emblem(0.06).translate(0, 1.0, POST.side / 2 - 0.003)]), mats.ruinStone, x, 0, z, turn);
      lamps.push(lantern(into, stone, x + s * POST.side / 2, POST.tall - 0.15, z + c * POST.side / 2, turn));
    }, { one: true });
  }
  lamps.push(lantern(ruins, stone, SHRINE.x + SHRINE.back + 0.38, 2.2, SHRINE.z + 0.31, 0));
  lamps.push(lantern(ruins, stone, COLONNADE.xs[0], 2.3, COLONNADE.z + COLONNADE.round, 0));
  for (const glass of lamps) glass.userData.noMerge = glass.userData.noBake = true;

  // --- gable peak & coping ---
  laid('gable\'s peak', () => {
    const [x, z] = fromStair(4.35, STAIR_BACK + 1.0);
    add(moulded(0.4, 0.52, FINIAL, { seed: 53, moss: 0.9, foot: 0.01 }).translate(0, -0.2, 0), mats.ruinStone, x, 0.2, z, 0.7).rotation.x = 1.45;
  }, { one: true });
  {
    const [x, z] = fromStair(4.7, STAIR_BACK + 2.5);
    add(moulded(1.05, 0.5, copingLines(0.15, 0.05), { seed: 48, moss: 1, foot: 0.01 }), mats.ruinStone, x, -0.02, z, 1.2).rotation.z = 0.05;
  }

  // --- fallen blocks and rubble ---
  const BLOCKS: readonly (readonly [number, number])[] = [
    [-11.4, -43.6], [-7.2, -39.4], [-5.2, -40.6], [-10.3, -44.2], [2.8, -39.0], [4.6, -38.7], [9.4, -39.4],
    [3.6, -43.3], [8.8, -42.9], [-4.6, -38.9],
  ];
  for (const [x, z] of BLOCKS) {
    const w = 0.6 + rng() * 0.3;
    laid('fallen block', () => add(worn(w, COURSE, THICK), mats.ruinStone, x,
      COURSE / 2 - 0.05, z, rng() * TAU), { one: true });
  }
  yield;
  for (let k = 0; k < 26; k++) {
    const [x0, z0, x1, z1] = RUINS_BARE[1];
    const x = x0 + rng() * (x1 - x0), z = z0 + rng() * (z1 - z0), r = 0.08 + rng() * 0.12;
    if (Math.abs(x - CRACK.x) < STAIR.half + STAIR.wall + 0.8) continue;
    const rStone = new Mesh(outcropStone(120 + k, r, k), mats.fireStones);
    rStone.position.set(x, r * 0.3, z);
    rStone.rotation.y = rng() * TAU;
    ruins.add(rStone);
    if (k % 6 === 5) yield;
  }
  yield;

  // --- settle gate stones and landing rubble onto court and ground ---
  yield* settleFallenSteps(stair.wake, place);
  const fallenSolids = lostSolids(stair, place);
  sealed.push(...fallenSolids);
  obstacles.push(...fallenSolids);
  yield;
  yield* settleAsideSteps(stair.rubbleAside, place, new Set(stair.wake.lost.map((s) => s.mesh as Node)));
  for (const { mesh, to } of stair.rubbleAside) alsoOnGrass(mesh, to.at, to.turn);
  const fallen = stair.wake.lost.map((s) => {
    const [x, z] = fromStair(s.fallen.at.x, s.fallen.at.z);
    return s.fallen.at.clone().set(x, s.fallen.at.y, z);
  });
  yield;

  // --- grass tufts ---
  {
    const sown = mulberry(4490), spots: [number, number, number][] = [];
    for (let ring = 1; ring < COURT.rings.length; ring++) {
      const r = COURT.rings[ring];
      for (let a = -Math.PI / 2 + 0.05; a < Math.PI / 2; a += (0.16 + 0.5 * sown()) / r) {
        const out = r + (sown() - 0.5) * (sown() < 0.3 ? 0.5 : 0.05), [x, z] = [CRACK.x + Math.sin(a) * out, CRACK.z + Math.cos(a) * out];
        if (z - CRACK.z < COURT.up && z - CRACK.z > 0.38 && sown() < 0.25 + 0.12 * ring) spots.push([x, 0.004, z]);
      }
    }
    for (let k = 0; k < STAIR.steps; k++) {
      for (const side of [-1, 1]) {
        if (sown() > 0.6) continue;
        const [x, z] = fromStair(side * (STAIR.half - 0.05 - sown() * 0.12), -(k + 0.2 + 0.2 * sown()) * STAIR.tread);
        spots.push([x, -(k + 1) * STAIR.rise - 0.01, z]);
      }
    }
    for (const [px, pz] of stair.pillars) {
      for (let k = 0; k < 14; k++) {
        const a = sown() * 4, side = Math.floor(a), t = (a - side - 0.5) * 1.05, at = 0.51 + sown() * 0.05;
        const [u, v] = [[t, at], [at, t], [t, -at], [-at, t]][side], [x, z] = fromStair(px + u, pz + v);
        spots.push([x, 0, z]);
      }
    }
    for (const side of [-1, 1]) {
      for (let down = 0.3; down < -STAIR_BACK; down += 0.12 + 0.3 * sown()) {
        const [x, z] = fromStair(side * (STAIR.half + STAIR.wall + 0.03 + sown() * 0.08), -down);
        spots.push([x, 0, z]);
      }
    }
    const grass = add(grassTufts(81, spots), mats.ruinStone, 0, 0, 0);
    grass.name = 'ruins grass';
    grass.castShadow = false;
    grass.userData.noSettle = true;
  }

  // --- weathering over all of it ---
  yield* centuriesOverSteps(ruins, mats.ruinStone);
  yield;

  const laidPieces = recordLaid
    ? collectLaid(ruins, new Set([...lamps, ...stair.glass].map((glass) => glass.parent as Node)))
    : [];

  if (tempGround) {
    place.remove(ruins);
    place.remove(tempGround);
  }
  return { ruins, stair, lamps, obstacles, sealed, fallen, laid: laidPieces };
}

function lostSolids(stair: Stair, place: Node): Obstacle[] {
  const circles: Obstacle[] = [];
  for (const stone of stair.wake.lost) {
    placeStone(stone.mesh, stone.fallen.at, stone.fallen.turn);
    if (drawnAtHeight(stone.mesh, place)) standing(stone.mesh, place, circles, { one: true });
  }
  return circles;
}

function placeStone(mesh: Node, at: Vec3, turn: { x: number; y: number; z: number }): void {
  mesh.position.copy(at);
  mesh.rotation.set(turn.x, turn.y, turn.z);
  mesh.updateMatrix();
  mesh.updateWorldMatrix(true, false);
}

function collectLaid(ruins: Node, hung: ReadonlySet<Node>): { mesh: Mesh; geometry: Geometry; hangs: boolean }[] {
  ruins.updateMatrixWorld(true);
  const hangs = (mesh: Node): boolean => {
    for (let at: Node | null = mesh; at; at = at.parent) if (hung.has(at)) return true;
    return false;
  };
  const pieces: { mesh: Mesh; geometry: Geometry; hangs: boolean }[] = [];
  ruins.traverse((object) => {
    if (!isSolid(object)) return;
    pieces.push({ mesh: object, geometry: object.geometry.clone().applyMatrix4(object.matrixWorld), hangs: hangs(object) });
  });
  return pieces;
}
