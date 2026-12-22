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
import * as shapes from '../../engine/api/shapes/index.ts';
import { alongPath, BACK_PATHS, CRACK, RUINS_BARE } from '../../data/sunkenTrials';
import { G } from '../../state';
import { boxWithUV } from '../props';
import { wornBox } from '../trials/worn';
import { trialColumn } from '../trials/columns';
import { outcropStone } from '../trials/crack';
import { buildStairSteps, driftMist, lantern, STAIR_BACK, STAIR_FOOT, type Stair } from '../trials/stair';
import { lookWake, RUINS_WAKE, settleFallen, wakeAll } from '../trials/stairWake';
import { moveAside, settleAside } from '../trials/stairRubble';
import { liftScene } from '../../core/renderer';
import { CHAMBER, STAIR } from '../../data/sunkenTrials';
import { flashFree, type LightSlot } from '../../fx/lights';
import { AHEAD } from '../../engine/pipelinesAside';
import { mulberry, TAU } from '../../util';
import type { PlaceKit } from '../placeKit';
import { isSolid } from '../trials/settle';
import { drawnAtHeight, piece, standing, type Standing } from '../solids';
import type { Obstacle } from '../../types';

/** the court of old paving before the stair: how far it reaches either side of the stair's middle and up toward the
 *  hall from its top step (m), a slab's size, the share of its slabs gone, and half the way kept clear of them up its
 *  middle to the stair (m: from play, the slabs lay across the walk to the stair as stones in the way) */
const COURT = { half: 4.6, up: 3.3, slab: 0.72, gone: 0.12, way: 0.8 };
/** an ashlar course's height, a block's length and a wall's thickness (m: the village's free stone) */
const COURSE = 0.42, BLOCK = 0.78, THICK = 0.6;
/** the colonnade east of the stair: where its columns stand (x, the line's z), their radius, and each one's height (a
 *  whole column carries its capital, the first two the architrave across them) */
const COLONNADE = { xs: [3.9, 5.8, 7.6, 9.2], z: -41.4, round: 0.3, tall: [3.0, 3.0, 1.45, 0.45] };
/** the hill's boulders heaped behind the stair against the palisade: each (x, z, round, seed) */
const HILL: readonly (readonly [number, number, number, number])[] = [
  [-4.6, -44.9, 0.95, 71], [-3.4, -45.4, 0.8, 72], [-2.2, -45.6, 0.7, 73], [-0.9, -45.6, 0.75, 74],
  [0.4, -45.3, 0.85, 75], [1.6, -44.8, 0.9, 76], [-4.0, -43.6, 0.55, 77], [1.2, -43.8, 0.5, 78],
  [2.8, -44.2, 0.6, 79], [-5.6, -44.0, 0.6, 80],
];

/** the lanterns on posts along the ways round the hall to the stair: each post's (x, z) and the way its arm turns
 *  (rad about y, its arm out along +z at 0), set beside the way, never on it */
const POSTS: readonly (readonly [number, number, number])[] = [
  [-12.2, -26.8, Math.PI / 2], [-11.7, -33.4, Math.PI / 2], [10.9, -26.8, -Math.PI / 2], [9.2, -33.4, -Math.PI / 2],
];
/** a lantern post: its side and height (m) */
const POST = { side: 0.32, tall: 2.3 };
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
  const stair = yield* buildStairSteps({ ashlar: M.freeAshlar, coping: M.freeCoping, field: M.fireStones, lantern: M.lantern,
    iron: M.lanternIron });
  stair.node.position.set(CRACK.x, 0, CRACK.z);
  stair.node.rotation.y = CRACK.facing;
  ruins.add(stair.node);
  // The key is turned from the court. Once the rubble clears only the sides and back stop a walk.
  const sealed: Obstacle[] = [];
  standing(stair.rubble, scene, sealed, { floor: STAIR_FOOT });
  obstacles.push(...sealed);
  let blocked = true;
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
  for (const [px, pz] of stair.pillars) {
    const [x, z] = fromStair(px, pz);
    obstacles.push({ x, z, r: 0.62, h: 3 });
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
  // (what wakes is hidden till the key turns, and a hidden mesh compiles nothing: handed to the engine as it's built,
  // so its pipelines are made under the loading screen, never as the cutscene first shows the key)
  let handed = false;
  const handOver = (): void => {
    if (handed || !AHEAD.prepare) return;
    handed = true;
    // (the stair whole, its hidden parts with it: what's met already costs the engine a lookup)
    AHEAD.prepare([stair.node]);
  };
  handOver();
  RUINS_WAKE.stair = stair;
  const [dx, dz] = fromStair(0, STAIR_BACK + DEPTHS.out);
  const depthsAt = { x: dx, y: STAIR_FOOT + DEPTHS.up, z: dz };
  let depths: LightSlot | null = null, depthsBorn = -1;
  kit.updaters.push((dt, t) => {
    handOver();
    RUINS_WAKE.tick?.(dt);
    const look = RUINS_WAKE.look ?? (RUINS_WAKE.isOpen() ? awake : asleep), life = look.life;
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
      RUINS_WAKE.lamps = lampOrder;
    }
    const litCount = Math.round(look.lanterns * lampOrder.length);
    lampOrder.forEach((glass, i) => {
      const lit = i < litCount ? M.lantern : M.lanternIron;
      if (glass.material !== lit) glass.material = lit;
    });
    // (the rubble floated off the landing, out over the walls to rest beside and behind the stair, the nearest the door
    // first: round 26; its motes and dust are game/ruinsWake.ts's)
    moveAside(stair.rubbleAside, look.rubble);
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
  // --- the court of old paving before it: slabs a little off each other, some gone, some cracked across ---
  yield;
  for (let up = 0.35; up < COURT.up; up += COURT.slab) {
    const row = Math.round(up / COURT.slab);
    for (let across = -COURT.half + (row % 2 ? COURT.slab / 2 : 0); across < COURT.half; across += COURT.slab) {
      if (rng() < COURT.gone) continue;
      // (thinning out toward its sides and the hall, as paving is lost at a court's edge)
      if (Math.abs(across) > COURT.half - 1.2 && rng() < 0.35) continue;
      const w = COURT.slab * (0.8 + rng() * 0.35), d = COURT.slab * (0.85 + rng() * 0.2);
      const [x, z] = fromStair(across + (rng() - 0.5) * 0.08, up + (rng() - 0.5) * 0.06);
      const pale = rng() < 0.75 ? M.freeCoping : M.freeAshlar;
      const turn = CRACK.facing + (rng() - 0.5) * 0.08;
      const cracked = rng() < 0.15;
      const tilt = cracked ? 0 : (rng() - 0.5) * 0.04;
      // (none on the way up its middle: rolled all the same, so every slab beside it and all drawn after lie as
      // they lay)
      if (Math.abs(across) - w / 2 < COURT.way) continue;
      if (cracked) {
        // (cracked across: two halves drawn a finger apart)
        for (const half of [-1, 1]) add(boxWithUV(w / 2 - 0.02, 0.06, d, 0.5), pale, x + half * w / 4, 0, z, turn);
      } else {
        const slab = add(boxWithUV(w - 0.04, 0.06, d - 0.04, 0.5), pale, x, 0, z, turn);
        slab.rotation.x = tilt;
      }
    }
  }
  // --- old flagstones along the ways round either side of the hall, the grass trodden over them ---
  for (const way of BACK_PATHS) {
    for (const [px, pz] of alongPath(way, 0.85)) {
      const x = px + (rng() - 0.5) * 0.3, z = pz + (rng() - 0.5) * 0.3;
      const w = 0.5 + rng() * 0.25, d = 0.45 + rng() * 0.2;
      add(boxWithUV(w, 0.05, d, 0.5), M.freeCoping, x, 0, z, rng() * TAU);
    }
  }
  // --- the walls' stubs: courses of ashlar, each block a little off its neighbours, broken off at ragged heights ---
  const stub = (x: number, z: number, turn: number, blocks: number, tallest: number): void => laid('wall stub', () => {
    const s = Math.sin(turn), c = Math.cos(turn);
    for (let b = 0; b < blocks; b++) {
      // (taller toward one end, as a wall falls)
      const courses = Math.max(1, Math.round(tallest * (1 - b / blocks) + rng() * 1.2 - 0.4));
      for (let k = 0; k < courses; k++) {
        const along = (b - (blocks - 1) / 2) * BLOCK + (k % 2 ? BLOCK / 2 : 0) * (b < blocks - 1 ? 1 : 0);
        const w = BLOCK - 0.03 - rng() * 0.05, h = COURSE - 0.02, d = THICK - rng() * 0.06;
        add(worn(w, h, d), M.freeAshlar, x + c * along, k * COURSE + h / 2, z - s * along,
          turn + (rng() - 0.5) * 0.06);
      }
    }
  });
  // (the old shrine's corner west of the stair: its back wall and its side, the corner tallest, a window's jambs)
  yield;
  stub(-8.6, -42.8, 0, 7, 6);
  yield;
  stub(-11.6, -40.9, Math.PI / 2, 4, 5);
  stub(-6.0, -42.8, 0, 1, 7);
  yield;
  // --- a fallen column by the shrine: its base and stump, its drums lying in a line where it fell ---
  {
    const [bx, bz] = [-9.6, -38.8];
    laid('fallen column\'s stump', () => {
      add(worn(0.95, 0.26, 0.95), M.freeAshlar, bx, 0.13, bz, 0.2);
      add(trialColumn(0.32, 0.9, 11, 'broken', 0.45), M.fireStones, bx, 0.26, bz, 0.7);
    }, { one: true });
    for (let k = 0; k < 4; k++) {
      const x = bx + 1.0 + k * 0.78, z = bz - 0.45 - k * 0.28;
      laid('fallen drum', () => {
        const drum = add(trialColumn(0.32, 0.7, 31 + k, 'drum', 0.12).translate(0, -0.35, 0),
          M.fireStones, x, 0.3, z, -0.34 + (rng() - 0.5) * 0.2);
        drum.rotation.z = Math.PI / 2;
      });
    }
    // (its capital fallen past them, on its side)
    laid('fallen capital', () => {
      const cap = add(worn(0.85, 0.3, 0.85), M.freeAshlar, bx + 4.1, 0.38, bz - 1.5, 0.6);
      cap.rotation.x = 1.2;
    }, { one: true });
  }
  // --- a statue's plinth in the shrine, only its feet left on it, its body lying broken by it ---
  {
    const [x, z] = [-8.4, -41.2];
    laid('statue\'s plinth', () => {
      add(worn(1.3, 0.35, 1.3), M.freeAshlar, x, 0.175, z, 0.15);
      add(worn(1.0, 0.5, 1.0), M.freeCoping, x, 0.6, z, 0.15);
      for (const side of [-1, 1]) {
        const foot = add(shapes.cylinder(0.11, 0.14, 0.5, 10), M.freeCoping, x + side * 0.17, 1.1, z + 0.05);
        foot.rotation.z = side * 0.06;
        add(worn(0.2, 0.1, 0.34), M.freeCoping, x + side * 0.17, 0.9, z + 0.12, 0.15);
      }
    }, { one: true });
    // (its body broken off at the shins, lying in the grass: a draped trunk, its head by it)
    laid('fallen statue', () => {
      const trunk = add(shapes.cylinder(0.24, 0.3, 1.3, 12), M.freeCoping, x + 1.5, 0.28, z + 1.0, 0.9);
      trunk.rotation.z = Math.PI / 2;
    });
    // (its head a piece of its own: in the trunk's, its hull reached over the grass between)
    laid('statue\'s head', () => add(shapes.sphere(0.2, 12, 8), M.freeCoping, x + 2.55, 0.18, z + 1.55), { one: true });
  }
  // --- the colonnade east of the stair ---
  yield;
  {
    const { xs, z, round, tall } = COLONNADE;
    xs.forEach((x, i) => laid('column', () => {
      add(worn(round * 3, 0.28, round * 3), M.freeAshlar, x, 0.14, z, 0.05);
      if (tall[i] > 2) {
        add(trialColumn(round, tall[i], 7 + i, 'whole'), M.fireStones, x, 0.28, z);
        add(worn(round * 2.8, 0.26, round * 2.8), M.freeAshlar, x, 0.28 + tall[i] + 0.13, z);
      } else {
        add(trialColumn(round, tall[i], 7 + i, 'broken', 0.6), M.fireStones, x, 0.28, z, i);
      }
    }, { one: true }));
    // (the architrave across the two whole ones, a crack across it, its far end broken off)
    const top = 0.28 + tall[0] + 0.26 + 0.22;
    const span = xs[1] - xs[0] + 0.9;
    add(worn(span * 0.55, 0.44, 0.62), M.freeAshlar, xs[0] + span * 0.27 - 0.45, top, z);
    add(worn(span * 0.43, 0.44, 0.62), M.freeAshlar, xs[1] - span * 0.2 + 0.45, top, z, 0.02);
    // (its drums and its fallen architrave's piece in the grass before it)
    for (const [dx, dz, turn] of [[-0.3, 1.6, 0.4], [0.6, 2.3, 1.4], [1.4, 1.2, 0.2]] as const) {
      laid('fallen drum', () => {
        const drum = add(trialColumn(round, 0.66, Math.round(100 * turn), 'drum', 0.16).translate(0, -0.33, 0),
          M.fireStones, xs[2] + dx, round - 0.015, z + dz, turn);
        drum.rotation.z = Math.PI / 2;
      });
    }
    laid('fallen architrave', () => {
      const fallen = add(worn(1.6, 0.44, 0.6), M.freeAshlar, xs[3] - 0.3, 0.2, z + 1.4, -0.4);
      fallen.rotation.x = 0.1;
    });
  }
  // (a wall's stub behind the colonnade, the building it fronted)
  yield;
  stub(6.3, -43.4, 0.05, 5, 4);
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
  const stone = { ashlar: M.freeAshlar, coping: M.freeCoping, field: M.fireStones, lantern: M.lantern, iron: M.lanternIron };
  for (const [x, z, turn] of POSTS) {
    const s = Math.sin(turn), c = Math.cos(turn);
    // (its lantern with it: hung off its side at a head's height, it stood 45 cm outside the post's own circle)
    laid('lantern post', () => {
      add(worn(POST.side, POST.tall, POST.side), M.freeAshlar, x, POST.tall / 2, z);
      add(worn(POST.side + 0.12, 0.14, POST.side + 0.12), M.freeCoping, x, POST.tall + 0.07, z);
      lamps.push(lantern(into, stone, x + s * POST.side / 2, POST.tall - 0.15, z + c * POST.side / 2, turn));
    }, { one: true });
  }
  lamps.push(lantern(ruins, stone, -6.0, 2.2, -42.8 + THICK / 2, 0));
  lamps.push(lantern(ruins, stone, COLONNADE.xs[0], 2.3, COLONNADE.z + COLONNADE.round, 0));
  // (each lantern's glass lit as the ruins wake, one by one: kept out of the village's merge)
  for (const glass of lamps) glass.userData.noMerge = glass.userData.noBake = true;
  // --- blocks lying in the grass where they fell, and rubble ---
  const BLOCKS: readonly (readonly [number, number])[] = [
    [-11.4, -43.6], [-7.2, -39.4], [-5.2, -40.6], [-10.3, -44.2], [2.8, -39.0], [4.6, -38.7], [9.4, -39.4],
    [3.6, -43.3], [8.8, -42.9], [-4.6, -38.9],
  ];
  for (const [x, z] of BLOCKS) {
    const w = 0.6 + rng() * 0.3;
    laid('fallen block', () => add(worn(w, COURSE, THICK), rng() < 0.5 ? M.freeAshlar : M.freeCoping, x,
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
  settleFallen(stair.wake, scene);
  // (each stood round where it's settled: read before, the cap's tilted corner was 0.31 m up there and had no circle)
  const fallenSolids = lostSolids(stair, scene);
  sealed.push(...fallenSolids);
  if (blocked) obstacles.push(...fallenSolids);
  yield;
  // (the rubble laid on the landing as it lies, and where it comes to rest out of the stair, on what's there: round 26)
  settleAside(stair.rubbleAside, scene, new Set(stair.wake.lost.map((stone) => stone.mesh as Node)));
  RUINS_WAKE.fallen = stair.wake.lost.map((stone) => {
    const [x, z] = fromStair(stone.fallen.at.x, stone.fallen.at.z);
    return stone.fallen.at.clone().set(x, stone.fallen.at.y, z);
  });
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
