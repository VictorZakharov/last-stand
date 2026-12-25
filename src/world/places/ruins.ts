// The old ruins behind the hall of heroes (data/trials.ts `RUINS`, `CRACK`, `STAIR`; its object data/places/ruins.ts):
// what's left of a building older than the village, over the whole ground between the hall's back wall and the
// palisade, reached round either side of the hall (Kenneth's round 14: "More decor in the back, more ruins, more
// detail, make sure accesible from both sides, move entry, redo it, make entry wiser as well"). On the hall's middle
// line the sunken stair goes down into the hill (world/trials/stair.ts), a court of old paving before it; to the west
// an old shrine's corner, its walls in courses broken off at ragged heights, a fallen column and a statue's plinth
// with only its feet left; to the east a colonnade, two columns still carrying their architrave, one broken, one a
// stump, its drums fallen in the grass; behind the stair the hill's boulders heaped against the palisade; blocks and
// rubble lying where they fell; and old flagstones along the ways round the hall to it. In the village's own
// materials, so it's lit and thinned as what stands free round it is; its circles into the obstacles, never the wall,
// each way round the hall left clear (`lab trials` walks both). The way down is shut and the ruins dead till the
// Sunken Key Hollis gives turns in its door (round 20, game/trialsQuest.ts, game/ruinsWake.ts): fallen stone chokes
// its foot, its glyphs, lanterns and the light up it are dark, its door sealed and the gate's stones lie fallen; as
// the key turns they wake, as the cutscene has them (`RUINS_WAKE`), and stay awake after.
// Built with the village's other places by world/places.ts.
import { Mesh, Node, Vec3, type Geometry, type Material } from '../../engine/api/index.ts';
import { alongPath, BACK_PATHS, CRACK, RUINS_BARE, stairHole } from '../../data/sunkenTrials';
import { G } from '../../state';
import { wornBox } from '../trials/worn';
import { trialColumn } from '../trials/columns';
import { outcropStone } from '../trials/crack';
import { baseLines, capitalLines, copingLines, emblem, joinStone, type Moulding, moulded } from '../trials/orderStone';
import { emptyFloor, type FloorSpot, floorLaid, layPaver, layRing, cutFloor } from '../trials/paving';
import { BREACHES, corners, knocked } from '../trials/broken';
import { brokenThrough, ruinWall } from '../trials/ruinWall';
import { centuriesOverSteps, grassTufts } from '../trials/centuries';
import { brokenWarden, pedestal, PEDESTAL_STONE } from '../trials/wardenStand';
import { buildStairSteps, driftMist, FINIAL, lantern, STAIR_BACK, STAIR_FOOT, type Stair, WARDENS } from '../trials/stair';
import { lookWake, RUINS_WAKE, settleFallenSteps, wakeAll } from '../trials/stairWake';
import { moveAside, settleAsideSteps } from '../trials/stairRubble';
import { liftScene } from '../../core/renderer';
import { CHAMBER, STAIR } from '../../data/sunkenTrials';
import { flashFree, type LightSlot } from '../../fx/lights';
import { AHEAD } from '../../engine/pipelinesAside';
import { mulberry, TAU } from '../../util';
import type { PlaceKit } from '../placeKit';
import { isSolid } from '../trials/settle';
import { onTheMove, standsElsewhere } from '../behindWalls';
import { drawnAtHeight, piece, standing, type Standing } from '../solids';
import type { MergeDeep } from '../stillMerge';
import { lieUnder, STAIR_DEPTHS } from '../underGround';
import type { Obstacle } from '../../types';

/** the court of old paving before the stair, laid in half rings about its top step's middle: each ring's reach (m), how
 *  far up toward the hall the paving goes, a slab's length round, its tops' height (m: level and low, as slabs standing
 *  proud read as stones in the way to the stair), and from where out its slabs are lost, more the farther */
const COURT = { rings: [0.34, 1.0, 1.55, 1.72, 2.3, 2.9, 3.5, 4.1, 4.7], up: 3.45, long: 0.72, top: 0.022, lost: 2.9 };
/** a fallen block's height, a wall's thickness (m) */
const COURSE = 0.4, THICK = 0.56;
/** the colonnade east of the stair: where its columns stand (x, the line's z), their radius, and each one's height (the
 *  first whole, its capital on it and what's left of the architrave across to the next, which snapped) */
const COLONNADE = { xs: [3.9, 5.8, 7.6, 9.2], z: -41.4, round: 0.3, tall: [3.0, 1.95, 1.45, 0.45] };
/** the hill's boulders heaped behind the stair against the palisade: each (x, z, round, seed) */
const HILL: readonly (readonly [number, number, number, number])[] = [
  [-4.6, -44.9, 0.95, 71], [-3.4, -45.4, 0.8, 72], [-2.2, -45.6, 0.7, 73], [-0.9, -45.6, 0.75, 74],
  [0.4, -45.3, 0.85, 75], [1.6, -44.9, 0.8, 76], [-4.75, -44.2, 0.5, 77], [1.85, -44.0, 0.45, 78],
  [2.8, -44.2, 0.6, 79], [-5.6, -44.0, 0.6, 80],
];

/** the lanterns on posts along the ways round the hall to the stair: each post's (x, z) and the way its arm turns
 *  (rad about y, its arm out along +z at 0), set beside the way, never on it, and clear of the north watchtower's foot
 *  (one stood in it, a brace of the tower through its cap) */
const POSTS: readonly (readonly [number, number, number])[] = [
  [-12.2, -26.8, Math.PI / 2], [-11.7, -33.4, Math.PI / 2], [11.2, -23.6, -Math.PI / 2], [9.2, -33.4, -Math.PI / 2],
];
/** a lantern post: its side and height (m), and its mouldings: a base, a shaft with a band, a cap run up to a point */
const POST = { side: 0.3, tall: 2.3 };
const POST_LINES: Moulding = [[0.13, -0.06, 0.6], [0.13, 0.12, 0.95], [0.1, 0.16, 1.06], [0.06, 0.18, 0.5], [0.07, 0.24, 0.95], [0.02, 0.32, 1],
  [0, 0.36, 0.7], [0, 0.8, 1], [0, 1.3, 1], [0, 1.72, 0.9], [0.03, 1.75, 0.5], [0.045, 1.79, 1], [0.03, 1.83, 1.05], [0, 1.85, 0.6],
  [0, 2.12, 0.9], [0.03, 2.16, 0.55], [0.1, 2.24, 0.9], [0.1, 2.31, 1.08], [-0.01, 2.42, 1.1], [-0.11, 2.6, 1.12]];
/** the lintel over the colonnade: a plain band, a sunk frieze and a cornice (m) */
const LINTEL: Moulding = [[0, 0, 0.6], [0, 0.13, 1], [0.02, 0.15, 1.08], [0.02, 0.18, 0.95], [-0.012, 0.19, 0.5], [-0.012, 0.35, 0.85],
  [0.02, 0.37, 0.6], [0.08, 0.43, 0.9], [0.09, 0.5, 1.08], [0.04, 0.54, 1.1]];
/** where the shrine's back wall starts (x, z) and its length, its side wall's length, and its window (m) */
const SHRINE = { x: -11.9, z: -42.8, back: 5.5, side: 3.4, window: { x: 2.15, half: 0.5, sill: 1.0, spring: 1.72 } };
/** the height of `mesh`'s lowest point as it's placed and turned (m, its parent's frame) */
const lowestOf = (mesh: Mesh): number => {
  const p = mesh.geometry.attributes.position, v = new Vec3();
  let low = Infinity;
  for (let i = 0; i < p.count; i++) low = Math.min(low, v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrix).y);
  return low;
};

/** the cold light coming up the stair from the depths (a pooled light): where it stands, up from the landing's floor
 *  and toward the court from the door (m), its strength by night and once the way is open (candela), its reach (m),
 *  how near the hero must be for it to be held (m), and how long it outlasts the last frame that held it (s: the
 *  village's updaters stop as a run, a room or the hall is shown, and it goes out of itself then) */
const DEPTHS = { up: 2.4, out: 2.6, night: 13, open: 8, reach: 15, near: 30, outlasts: 0.2 };
/** the dormant ruins' gloom (round 22, Kenneth: "the cave should look DARKER while dormant"): the frame's exposure at
 *  the stair's head while they sleep, eased back to the village's own by `far` m from it */
const GLOOM = { at: 0.82, near: 8, far: 24 };

/** how wide the cells the ruins' still stones are merged in (m): each cell's merge culled on its own */
const RUINS_CELL = 6;

/** Every solid piece of the ruins as built, its geometry placed in the world and the mesh it was (dev builds, for
 *  `lab trialrocks`: the village merges what stands still as its build ends, so no piece is left to read after). The
 *  lantern's iron, hung off its post or wall, is marked `hangs`. */
export const RUINS_LAID: { pieces: { mesh: Mesh; geometry: Geometry; hangs: boolean }[] } = { pieces: [] };

/** The ruins and the stair, built in slices so the loading screen stays responsive. */
export function* buildSteps(kit: PlaceKit): Generator<void, void, undefined> {
  const { scene, M, obstacles } = kit, rng = mulberry(4403);
  const ruins = new Node();
  ruins.name = 'ruins';
  // (its still stones merged among themselves, culled with it: merged into the village's they were drawn from every
  // stand, `mergeStill` in world/stillMerge.ts)
  ruins.userData.mergeApart = true;
  // (in cells, so the hall of heroes hides those behind it and those beside it stay: world/behindWalls.ts)
  ruins.userData.mergeCell = RUINS_CELL;
  // (the sunken stair's stones deep in the ground apart from those over them: left out where the ground hides them)
  ruins.userData.mergeDeep = { under: STAIR_DEPTHS, made: lieUnder(stairHole()) } satisfies MergeDeep;
  scene.add(ruins);
  /** what `add` lays its stones into: the ruins, or the piece `laid` is laying */
  let into: Node = ruins;
  const add = (geo: Geometry, m: Material, x: number, y: number, z: number, turn = 0): Mesh => {
    const mesh = new Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.rotation.y = turn;
    mesh.castShadow = mesh.receiveShadow = true;
    into.add(mesh);
    return mesh;
  };
  /** A prop of the ruins laid by `lay` into a piece of its own, `name`, and stood round as drawn once it's whole
   *  (`standing` in world/solids.ts): its circles from its stones at a body's height, never typed beside them.
   *  Typed, a wall's stub kept bodies off in circles 1.2 m apart, and its blocks' ends stood outside them. */
  const laid = (name: string, lay: () => void, how: Standing = {}): void => {
    into = piece(ruins, name);
    lay();
    standing(into, scene, obstacles, how);
    into = ruins;
  };
  // (old stone: every block a hand's height or more worn, chipped, dented, a long one cracked now and then; Kenneth's
  // round 16, "look like perfect bricks"; the paving, 5 or 6 cm thick, stays plain slabs)
  let seed = 4400;
  const worn = (w: number, h: number, d: number): Geometry => wornBox(w, h, d, seed++);
  /** a point `across` m across the stair and `up` m up from its top step's edge toward the hall, in the world */
  const fromStair = (across: number, up: number): [number, number] => {
    const s = Math.sin(CRACK.facing), c = Math.cos(CRACK.facing);
    return [CRACK.x + c * across + s * up, CRACK.z - s * across + c * up];
  };
  // --- the sunken stair, its walls, pillars, lanterns and glyphs ---
  const stone = { stone: M.ruinStone, field: M.fireStones, lantern: M.ruinHorn, iron: M.ruinIron };
  const stair = yield* buildStairSteps(stone);
  stair.node.position.set(CRACK.x, 0, CRACK.z);
  stair.node.rotation.y = CRACK.facing;
  ruins.add(stair.node);
  // The key is turned from the court. Once the rubble clears only the sides and back stop a walk.
  const sealed: Obstacle[] = [];
  standing(stair.rubble, scene, sealed, { floor: STAIR_FOOT });
  obstacles.push(...sealed);
  for (const piece of stair.loose) standing(piece, scene, obstacles);
  // (the great breach's stones on the steps: he goes down past them)
  for (const b of BREACHES) {
    if (b.deep < 1) continue;
    for (const du of [-0.55, 0.35, 1.1]) {
      const [x, z] = fromStair(b.side * (STAIR.half - 0.42), -(b.u + du));
      obstacles.push({ x, z, r: 0.42, h: 0.8 });
    }
  }
  let blocked = true;
  /** how the stair's loose stones lie, as the culls were last told */
  let told: 'asleep' | 'waking' | 'awake' = 'asleep';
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
    // (to the eye as high as it's built: read as 3 m, the whole one stood solid over him from above, #1670)
    obstacles.push({ x, z, r: 0.62, h: 3, sight: { r: 0.5, h: top } });
  }
  for (const side of [-1, 1]) {
    const [x, z] = fromStair(side * WARDENS.out, STAIR_BACK - WARDENS.behind);
    obstacles.push({ x, z, r: 0.6, h: 3 });
  }
  // (dead till the key turns: fallen stone at its foot, no glyph lit, no light, its lanterns dark, its door sealed;
  // woken, the glyphs and the light up it glow, brighter by night)
  const asleep = wakeAll(false), awake = wakeAll(true);
  // (the ruins' lanterns, the stair's pillars' first, the posts' and the shrine's and colonnade's after: built below,
  // ordered by their distance from the stair's head as the updater first runs, so they light from the stair outward)
  const lamps: Mesh[] = [];
  let lampOrder: Mesh[] | null = null;
  const [headX, headZ] = fromStair(0, 0);
  const _lamp = new Vec3();
  // (what wakes is hidden till the key turns, and a hidden mesh compiles nothing: marked `aheadHidden` so
  // `handSceneOver` hands the stair's hidden parts over in slices during Kindling the lamps instead of
  // synchronously mid-build during Raising the walls, where it triggered an on-the-spot `mips` compile on Mac
  // Metal, traces VQ5X-ZYKW, 3H56-RD95)
  stair.node.userData.aheadHidden = true;
  let handed = false;
  const handOver = (): void => {
    if (handed || stair.node.userData.aheadHanded || !AHEAD.prepare) return;
    handed = true;
    // (fallback when the stair is updated outside the boot's `handSceneOver` walk)
    AHEAD.prepare([stair.node]);
  };
  RUINS_WAKE.stair = stair;
  const [dx, dz] = fromStair(0, STAIR_BACK + DEPTHS.out);
  const depthsAt = { x: dx, y: STAIR_FOOT + DEPTHS.up, z: dz };
  let depths: LightSlot | null = null, depthsBorn = -1;
  kit.updaters.push((dt, t) => {
    handOver();
    RUINS_WAKE.tick?.(dt);
    const lies = RUINS_WAKE.look ? 'waking' : RUINS_WAKE.isOpen() ? 'awake' : 'asleep';
    const look = RUINS_WAKE.look ?? (lies === 'awake' ? awake : asleep), life = look.life;
    const closed = look.rubble < 1;
    if (closed !== blocked) {
      if (closed) obstacles.push(...sealed);
      else for (const o of sealed) {
        const at = obstacles.indexOf(o);
        if (at >= 0) obstacles.splice(at, 1);
      }
      blocked = closed;
    }
    const night = G.arena?.village?.night ?? 0;
    const breathe = 0.85 + 0.15 * Math.sin(t * Math.PI * 2 * 0.22);
    stair.glyphs.opacity = (0.6 + 0.4 * night) * breathe * Math.min(1, look.runes * 4);
    stair.runes.mesh.geometry.setDrawRange(0, Math.round(look.runes * stair.runes.count) * stair.runes.per);
    stair.runes.mesh.visible = look.runes > 0;
    stair.breath.opacity = (0.57 + 0.28 * night) * breathe * life;
    if (!lampOrder) {
      const far = (glass: Mesh): number => {
        glass.getWorldPosition(_lamp);
        return Math.hypot(_lamp.x - headX, _lamp.z - headZ);
      };
      lampOrder = [...stair.glass, ...lamps].sort((a, b) => far(a) - far(b));
      // (the lit glass named for a harness: `lab ruinswake` reads which glass shows)
      for (const glass of lampOrder) glass.userData.lit = M.lantern;
      RUINS_WAKE.lamps = lampOrder;
    }
    const litCount = Math.round(look.lanterns * lampOrder.length);
    lampOrder.forEach((glass, i) => {
      const lit = i < litCount ? M.lantern : M.ruinHorn;
      if (glass.material !== lit) glass.material = lit;
    });
    // (the rubble floated off the landing, out over the walls to rest beside and behind the stair, the nearest the door
    // first: round 26; its motes and dust are game/ruinsWake.ts's)
    moveAside(stair.rubbleAside, look.rubble);
    // (what a building hides is read from where it lies, world/behindWalls.ts: the rubble, the gate's stones and the
    // door's leaves drawn whatever stands before them while they move, and read again as they lie still elsewhere)
    if (lies !== told) {
      told = lies;
      if (lies === 'waking') onTheMove(stair.node);
      else standsElsewhere(stair.node);
    }
    // (asleep, the ruins stand in a gloom as he nears them: the frame's light eased down, back as they wake)
    const him = G.player?.pos;
    if (him && !RUINS_WAKE.look && life < 0.5) {
      const d = Math.hypot(him.x - headX, him.z - headZ);
      const k = Math.max(0, Math.min(1, (GLOOM.far - d) / (GLOOM.far - GLOOM.near)));
      if (k > 0) liftScene(1 - (1 - GLOOM.at) * k);
    }
    lookWake(stair.wake, look, t, RUINS_WAKE.eye);
    driftMist(stair.mist, t);
    // (by night the stair stood near black under the hall's shadow, its stone lit by nothing: the light up it from
    // the depths lights its walls, steps and court, held only while he's near, so the pool's lights stay free)
    const p = G.player?.pos;
    const near = p ? Math.hypot(p.x - depthsAt.x, p.z - depthsAt.z) < DEPTHS.near : false;
    const strength = (DEPTHS.night * night + DEPTHS.open) * breathe * life;
    if (!near || strength < 0.3) return;
    // (a slot gone out while the ruins slept or he was away is taken afresh: held again, its life stayed none)
    if (!depths || depths.born !== depthsBorn || depths.life <= 0) {
      depths = flashFree({ color: CHAMBER.vein, intensity: strength, distance: DEPTHS.reach, life: DEPTHS.outlasts,
        hold: DEPTHS.outlasts, pos: depthsAt });
      depthsBorn = depths?.born ?? -1;
      return;
    }
    depths.peak = strength;
    depths.hold = DEPTHS.outlasts;
  });
  // --- the court of old paving before it: half rings about the stair's head, pale borders between them ---
  yield;
  /** laid paving as a mesh of the ruins, `floor`'s slabs whole */
  const paved = (floor: ReturnType<typeof emptyFloor>): void => {
    const mesh = add(floorLaid(floor), M.ruinStone, 0, 0, 0);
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
          // (cut along the threshold, and lost toward the court's edge)
          trim: (poly) => cutFloor(poly, [head[0], head[1] + 0.335], [0, -1]),
          allow: (x, z) => z - head[1] < COURT.up && lost() > Math.max(0, (Math.hypot(x - head[0], z - head[1]) - COURT.lost) / 2.6),
        });
      paved(court);
    }
  }
  // --- old flagstones along the ways round either side of the hall, two abreast, trodden level with the grass ---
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
  // --- the old shrine's corner west of the stair: its back wall with a round window left in it, and its side ---
  yield;
  laid('shrine\'s back wall', () => add(ruinWall({ long: SHRINE.back, thick: THICK, seed: 21, window: SHRINE.window, ivy: 9, ivyFront: true,
    crack: 3.35, top: brokenThrough([[0, 3.35], [0.75, 3.1], [1.1, 2.55], [1.75, 2.75], [2.25, 2.5], [2.6, 1.6], [3.0, 1.5], [3.25, 2.45], [4.2, 2.2], [4.45, 1.0], [5.5, 0.7]]) }), M.ruinStone, SHRINE.x, 0, SHRINE.z));
  yield;
  laid('shrine\'s side wall', () => add(ruinWall({ long: SHRINE.side, thick: THICK, seed: 22, ivy: 6,
    crack: 1.45, top: brokenThrough([[0, 3.2], [0.5, 2.7], [0.95, 1.5], [1.3, 1.35], [1.75, 1.95], [2.15, 1.6], [2.5, 0.7], [3.4, 0.45]]) }), M.ruinStone, SHRINE.x + THICK / 2, 0, SHRINE.z + THICK / 2 + 0.07, -Math.PI / 2));
  yield;
  // (the pier its back wall ended on, still whole)
  laid('shrine\'s pier', () => {
    const [x, z] = [SHRINE.x + SHRINE.back + 0.38, SHRINE.z];
    add(moulded(0.68, 0.64, baseLines(0.32, 0.11), { seed: 23, moss: 0.95 }), M.ruinStone, x, 0, z);
    // (its drums slid out of line, corners gone; its capital half gone)
    const bits = mulberry(4437);
    for (let k = 0; k < 4; k++) {
      const [dx, dz] = k ? [(bits() - 0.5) * 0.11, (bits() - 0.5) * 0.07] : [0, 0];
      add(knocked(worn(0.68, 0.53, 0.64), corners(bits, 0.68, 0.53, 0.64, 2, 0.05, 0.14), k), M.ruinStone, x + dx, 0.32 + (k + 0.5) * 0.54, z + dz, (bits() - 0.5) * 0.12);
    }
    add(knocked(moulded(0.68, 0.64, capitalLines(0.24, 0.11), { seed: 24, moss: 0.8, foot: 0.01 }, 2),
      [{ at: new Vec3(0.12, 0.14, 0), out: new Vec3(1, 0.7, 0.35).normalize() }], 24), M.ruinStone, x, 2.48, z);
    add(emblem(0.1), M.ruinStone, x, 1.12, z + 0.315);
  }, { one: true });
  // --- a fallen column by the shrine: its base and stump, its drums lying in a line where it fell ---
  {
    const [bx, bz] = [-9.6, -38.8];
    laid('fallen column\'s stump', () => {
      add(moulded(0.74, 0.74, baseLines(0.28, 0.11), { seed: 25, moss: 0.95 }), M.ruinStone, bx, 0, bz, 0.2);
      add(trialColumn(0.32, 0.9, 11, 'broken', 0.45), M.ruinStone, bx, 0.27, bz, 0.7);
    }, { one: true });
    for (let k = 0; k < 4; k++) {
      const x = bx + 1.0 + k * 0.78, z = bz - 0.45 - k * 0.28;
      laid('fallen drum', () => {
        const drum = add(trialColumn(0.32, 0.7, 31 + k, 'drum', 0.12).translate(0, -0.35, 0),
          M.ruinStone, x, 0.3, z, -0.34 + (rng() - 0.5) * 0.2);
        drum.rotation.z = Math.PI / 2;
      });
    }
    // (its capital fallen past them, on its side)
    laid('fallen capital', () => {
      const cap = add(moulded(0.62, 0.62, capitalLines(0.28, 0.13), { seed: 26, moss: 0.9, foot: 0.01 }).translate(0, -0.14, 0),
        M.ruinStone, bx + 4.1, 0.36, bz - 1.5, 0.6);
      cap.rotation.x = 1.2;
    }, { one: true });
  }
  // --- a third Warden, thrown down in the shrine: his feet on his pedestal, the rest of him on his back in the grass ---
  yield;
  {
    const [x, z] = [-8.5, -41.35], big = 1.3, { feet, fallen } = brokenWarden(0.09, 0.85, 61);
    laid('broken Warden\'s pedestal', () => {
      add(pedestal(62, big), M.ruinStone, x, 0, z, 0.12);
      add(feet, M.ruinStone, x, PEDESTAL_STONE.high * big - 0.01, z, 0.12);
    }, { one: true });
    laid('fallen Warden', () => add(fallen, M.ruinStone, x - 0.85, 0, z + 0.95, 2.05));
  }
  // --- the colonnade east of the stair ---
  yield;
  {
    const { xs, z, round, tall } = COLONNADE;
    xs.forEach((x, i) => laid('column', () => {
      add(moulded(round * 2.4, round * 2.4, baseLines(0.3, 0.1), { seed: 27 + i, moss: 0.95 }), M.ruinStone, x, 0, z, 0.05);
      if (tall[i] > 2) {
        add(trialColumn(round, tall[i], 7 + i, 'whole'), M.ruinStone, x, 0.28, z);
        add(moulded(round * 2.1, round * 2.1, capitalLines(0.26, 0.12), { seed: 32 + i, moss: 0.6, foot: 0.01 }), M.ruinStone, x, 0.28 + tall[i], z);
      } else {
        add(trialColumn(round, tall[i], 7 + i, 'broken', 0.6), M.ruinStone, x, 0.28, z, i);
      }
    }, { one: true }));
    // (what's left of the lintel over the whole one, snapped off past it; its other length come down with the next
    // column's head, one end in the grass and the other against the shaft, that column's capital lying before them)
    const top = 0.28 + tall[0] + 0.26, bits = mulberry(4483);
    const broken = (long: number, seed: number, end: number, lean: number): Geometry =>
      knocked(moulded(long, 0.58, LINTEL, { seed, moss: 0.8, foot: 0.01 }, 2), [
        { at: new Vec3(end * (long / 2 - 0.12), 0.27, 0), out: new Vec3(end, lean, 0.25).normalize() },
        ...corners(bits, long, 0.54, 0.58, 3, 0.05, 0.14, 0.27)], seed);
    add(broken(1.42, 36, 1, -0.55), M.ruinStone, xs[0] + 0.16, top, z, 0.05);
    add(emblem(0.05), M.ruinStone, xs[0], top + 0.27, z + 0.276);
    laid('fallen lintel', () => {
      const fallen = add(broken(1.5, 37, -1, 0.5).translate(0, -0.27, 0), M.ruinStone, xs[1] - 0.98, 0.7, z + 0.06, 0);
      fallen.rotation.z = 0.72;
      fallen.updateMatrix();
      fallen.position.y -= lowestOf(fallen) + 0.05;
    });
    laid('fallen capital', () => {
      const cap = add(moulded(round * 2.1, round * 2.1, capitalLines(0.26, 0.12), { seed: 33, moss: 0.9, foot: 0.01 }, 2).translate(0, -0.13, 0),
        M.ruinStone, xs[1] - 0.35, 0.36, z + 1.25, 0.5);
      cap.rotation.x = 1.05;
      cap.updateMatrix();
      cap.position.y -= lowestOf(cap) + 0.05;
    }, { one: true });
    // (its drums and its fallen architrave's piece in the grass before it)
    for (const [dx, dz, turn] of [[-0.3, 1.6, 0.4], [0.6, 2.3, 1.4], [1.4, 1.2, 0.2]] as const) {
      laid('fallen drum', () => {
        const drum = add(trialColumn(round, 0.66, Math.round(100 * turn), 'drum', 0.16).translate(0, -0.33, 0),
          M.ruinStone, xs[2] + dx, round - 0.015, z + dz, turn);
        drum.rotation.z = Math.PI / 2;
      });
    }
    laid('fallen architrave', () => {
      const fallen = add(moulded(1.6, 0.56, LINTEL, { seed: 38, moss: 0.9, foot: 0.1 }).translate(0, -0.27, 0), M.ruinStone, xs[3] - 0.3, 0.2, z + 1.4, -0.4);
      fallen.rotation.x = 0.1;
    });
  }
  // (a wall's stub behind the colonnade, the building it fronted)
  yield;
  laid('wall behind the colonnade', () => add(ruinWall({ long: 4.2, thick: THICK, seed: 23, ivy: 7, ivyFront: true,
    crack: 2.5,
    window: { x: 1.35, half: 0.42, sill: 0.95, spring: 1.45 }, top: brokenThrough([[0, 2.6], [0.5, 2.45], [1.2, 2.3], [1.5, 1.45], [2.3, 1.25], [2.7, 1.9], [3.1, 1.5], [3.4, 0.7], [4.2, 0.45]]) }), M.ruinStone, 4.3, 0, -43.45, -0.04));
  yield;
  // --- the hill's boulders heaped behind the stair against the palisade ---
  let boulderCount = 0;
  for (const [x, z, round, seed] of HILL) {
    laid('boulder', () => {
      const stone = new Mesh(outcropStone(seed, round, seed), M.fireStones);
      stone.position.set(x, round * 0.35, z);
      stone.rotation.set((seed % 3) * 0.2, seed * 1.7, (seed % 2) * 0.15);
      stone.castShadow = stone.receiveShadow = true;
      into.add(stone);
    }, { one: true });
    if (++boulderCount % 3 === 0) yield;
  }
  yield;
  // --- lanterns: on posts along the ways in, on the shrine's corner and on the colonnade's column (lit by night) ---
  for (const [x, z, turn] of POSTS) {
    const s = Math.sin(turn), c = Math.cos(turn);
    // (its lantern with it: hung off its side at a head's height, it stood 45 cm outside the post's own circle)
    laid('lantern post', () => {
      add(joinStone([moulded(POST.side, POST.side, POST_LINES, { seed: Math.round(40 + x), moss: 0.8 }),
        emblem(0.06).translate(0, 1.0, POST.side / 2 - 0.003)]), M.ruinStone, x, 0, z, turn);
      lamps.push(lantern(into, stone, x + s * POST.side / 2, POST.tall - 0.15, z + c * POST.side / 2, turn));
    }, { one: true });
  }
  lamps.push(lantern(ruins, stone, SHRINE.x + SHRINE.back + 0.38, 2.2, SHRINE.z + 0.31, 0));
  lamps.push(lantern(ruins, stone, COLONNADE.xs[0], 2.3, COLONNADE.z + COLONNADE.round, 0));
  // (each lantern's glass lit as the ruins wake, one by one: kept out of the village's merge)
  for (const glass of lamps) glass.userData.noMerge = glass.userData.noBake = true;
  // --- what came down of the gable over the door: its peak's stone and a length of its coping, in the grass below ---
  laid('gable\'s peak', () => {
    const [x, z] = fromStair(4.35, STAIR_BACK + 1.0);
    add(moulded(0.4, 0.52, FINIAL, { seed: 53, moss: 0.9, foot: 0.01 }).translate(0, -0.2, 0), M.ruinStone, x, 0.2, z, 0.7).rotation.x = 1.45;
  }, { one: true });
  {
    // (lower than a shin: stepped over, so nothing stands round it)
    const [x, z] = fromStair(4.7, STAIR_BACK + 2.5);
    add(moulded(1.05, 0.5, copingLines(0.15, 0.05), { seed: 48, moss: 1, foot: 0.01 }), M.ruinStone, x, -0.02, z, 1.2).rotation.z = 0.05;
  }
  // --- blocks lying in the grass where they fell, and rubble ---
  const BLOCKS: readonly (readonly [number, number])[] = [
    [-11.4, -43.6], [-7.2, -39.4], [-5.2, -40.6], [-10.3, -44.2], [2.8, -39.0], [4.6, -38.7], [9.4, -39.4],
    [3.6, -43.3], [8.8, -42.9], [-4.6, -38.9],
  ];
  for (const [x, z] of BLOCKS) {
    const w = 0.6 + rng() * 0.3;
    laid('fallen block', () => add(worn(w, COURSE, THICK), M.ruinStone, x,
      COURSE / 2 - 0.05, z, rng() * TAU), { one: true });
  }
  yield;
  for (let k = 0; k < 26; k++) {
    // (rubble over the ruins' ground, kept off the court and the ways round)
    const [x0, z0, x1, z1] = RUINS_BARE[1];
    const x = x0 + rng() * (x1 - x0), z = z0 + rng() * (z1 - z0), r = 0.08 + rng() * 0.12;
    if (Math.abs(x - CRACK.x) < STAIR.half + STAIR.wall + 0.8) continue;
    const stone = new Mesh(outcropStone(120 + k, r, k), M.fireStones);
    stone.position.set(x, r * 0.3, z);
    stone.rotation.y = rng() * TAU;
    ruins.add(stone);
    if (k % 6 === 5) yield;
  }
  yield;
  // (the gate's lost stones set down on the court and the ground as drawn, now both are built)
  yield* settleFallenSteps(stair.wake, scene);
  // (each stood round where it's settled: read before, the cap's tilted corner was 0.31 m up there and had no circle)
  const fallenSolids = lostSolids(stair, scene);
  sealed.push(...fallenSolids);
  if (blocked) obstacles.push(...fallenSolids);
  yield;
  // (the rubble laid on the landing as it lies, and where it comes to rest out of the stair, on what's there: round 26)
  yield* settleAsideSteps(stair.rubbleAside, scene, new Set(stair.wake.lost.map((stone) => stone.mesh as Node)));
  RUINS_WAKE.fallen = stair.wake.lost.map((stone) => {
    const [x, z] = fromStair(stone.fallen.at.x, stone.fallen.at.z);
    return stone.fallen.at.clone().set(x, stone.fallen.at.y, z);
  });
  yield;
  // (grass come up in the court's joints, thicker toward its edge, on the stair's steps by its walls and at the walls'
  // and the pillars' feet: laid once everything's settled, so no stone rests on a blade)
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
    const grass = add(grassTufts(81, spots), M.ruinStone, 0, 0, 0);
    grass.name = 'ruins grass';
    grass.castShadow = false;
    grass.userData.noSettle = true;
  }
  // (last, over all of it as it lies: the weather of the place)
  yield* centuriesOverSteps(ruins, M.ruinStone);
  yield;
  if (import.meta.env.DEV) layDown(ruins, new Set([...lamps, ...stair.glass].map((glass) => glass.parent as Node)));
}

/**
 * The gate's stones where they lie fallen while the ruins sleep, stood round as drawn (`standing` in world/solids.ts;
 * with the stair's rubble, read over its landing, they're the ruins' `sealed`: typed, the rubble's two circles stood
 * 2.7 m up the stair from it, and nothing kept a body off the stones, `lab solids --rooms village`). Each is laid
 * there for it and put back: as the ruins sleep, their look lays them there each frame (`lookWake`). They lie in a
 * band by the gate, the lane along the hall's back left clear (`LOST.deep`, world/trials/stairWake.ts).
 */
function lostSolids(stair: Stair, place: Node): Obstacle[] {
  const circles: Obstacle[] = [];
  for (const stone of stair.wake.lost) {
    // (left where it lies, so the meadow's map of what stands over the grass, made once later in the build, holds
    // it: put back home, the grass grew up through every stone in the court. The ruins' updater places them each
    // frame as the wake has them, and once they're home a stone leaves its patch of the grass flattened)
    placeStone(stone.mesh, stone.fallen.at, stone.fallen.turn);
    // (one lying lower than a shin, the cap flat on its face, is stepped over)
    if (drawnAtHeight(stone.mesh, place)) standing(stone.mesh, place, circles, { one: true });
  }
  return circles;
}

/** `mesh` placed at `at`, turned `turn`, its matrices made again. */
function placeStone(mesh: Node, at: Vec3, turn: { x: number; y: number; z: number }): void {
  mesh.position.copy(at);
  mesh.rotation.set(turn.x, turn.y, turn.z);
  mesh.updateMatrix();
  mesh.updateWorldMatrix(true, false);
}

/** The ruins and the stair. */
export function build(kit: PlaceKit): void {
  for (const _ of buildSteps(kit)) { /* run synchronously */ }
}

/** Every solid piece under `ruins` recorded as it stands (`RUINS_LAID`), those under `hung` marked hanging. */
function layDown(ruins: Node, hung: ReadonlySet<Node>): void {
  ruins.updateMatrixWorld(true);
  const hangs = (mesh: Node): boolean => {
    for (let at: Node | null = mesh; at; at = at.parent) if (hung.has(at)) return true;
    return false;
  };
  RUINS_LAID.pieces = [];
  ruins.traverse((object) => {
    if (!isSolid(object)) return;
    RUINS_LAID.pieces.push({ mesh: object, geometry: object.geometry.clone().applyMatrix4(object.matrixWorld),
      hangs: hangs(object) });
  });
}
