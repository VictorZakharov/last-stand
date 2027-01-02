// Highwarden's ward put together as a place (data/houses/castle.ts), a chunk of its own that world/houses/castle.ts
// fetches as the castle is first asked for: its walls and ground (ward.ts), what stands in it (yard.ts), the way back
// (arch.ts) and its folk and beasts (life.ts), under the village's own sky at the village's own hour. Lit as a place
// is (ten point lights, two casting: arena.ts' `checkLights`) and by the place's shared sun, whose shadow box takes in
// the whole ward. Assembled on the page from worker batches and live pieces.
import { PLACES, WAY_BACK } from '../../data/castle';
import { GARDEN } from '../../data/castleGarden';
import { COURT, FRONT, FRONT_FOOT, GATE, groundAt, KEEP, KEEP_ROOF, POSTERN_AT, TURRET, within } from '../../data/castlePlan';
import { ROOF_LANTERNS } from '../../data/castleRoof';
import { viewMode } from '../../core/renderer';
import { RUST } from '../../engine';
import { askDonkey } from '../../entities/models/donkeyParts';
import { Maths, Mesh, Node, PointLight, Vec3 } from '../../engine/api/index.ts';
import { hourNow } from '../../game/clock';
import { G } from '../../state';
import type { Obstacle } from '../../types';
import { painted } from '../arena';
import { showUpper, standAt, standsAloft } from '../ground';
import { hullOf } from '../hull';
import type { Updater } from '../propKit';
import type { BiomeLook } from '../props';
import { drawnInShadowsOnly } from '../culling';
import { markRoom, roomBuildShare, wardWork } from '../roomMarks';
import { RoomLadder } from '../roomLadder';
import { keepApart, mergeRoomSteps, type Room } from '../rooms';
import { sunHeight } from '../skyClock';
import { lookAt, VILLAGE_ENV } from '../villageLook';
import { buildHourSky } from '../villageSky';
import { FloorWall } from './floorWall';
import { stoneAhead } from './ahead';
import { archObstacles, buildArch } from './arch';
import { forgeMet } from './forge';
import { CART_TUGS } from './freightStrap';
import { buildGarden, type Garden } from './garden';
import { greenMats } from './gardenMaps';
import { castingSteps, CELL } from './kit';
import { CutAway } from './cutaway';
import { archLanding, LANDING_HIGH } from './archLanding';
import { cutClothes, finishClothes } from './clothes';
import { grille } from './gate';
import { staffBlock } from './freightTraffic';
import { castleLife } from './life';
import { castleMats } from './mats';
import { dressWard } from './provisions';
import { roofMet } from './roofing';
import { FORGE, SMITHY_ROOF } from './smithy';
import { STABLE_ROOF } from './stable';
import { buildWard } from './ward';
import { marbleAhead } from './marble';
import { paintAhead } from './surfaceMaps';
import { plantTurf } from './turf';
import { earthAhead, startTurf } from './wardGround';
import { wardRelief } from './wardFloors';
import { decorAhead } from './wardPrep';
import type { Scenery } from './scenery';
import { AHEAD } from '../../engine/pipelinesAside';
import { perfClock } from '../../core/perfClock';
import { landLooks } from './pass/highland';
import { bindRoad } from './pass/roadJoin';
import { cullPastWalls } from './pastWalls';
import { wardMap } from './map/wardMap';
import { cullAcross, gardenUploads } from './wardSight';
import { furnishYard, LAMP, lightYard, POSTS } from './yard';

/** how far off the air hides what's seen from its walls (m): the farther ridge's crest is at 196 */
const CLEAR_TO = 380;
/** the way back's light: its glass's blue */
const ARCH_LIGHT = { color: 0x6fa0ff, intensity: 7, reach: 6 };
/** the lit windows' and lanterns' glow by day and by night */
const GLOW = { day: 0.12, night: 1.1 };
/** the keep's leaded windows seen from the ward: the sky in them by day, its lamps behind them by night */
const GLASS = { day: 0.07, night: 1.5 };
/** where he is with no hero in the game (the studio) */
const NOWHERE = new Vec3();
/** How far the floor can reach, including the garden beyond the east curtain. */
const BOUND = Math.hypot(GARDEN.x1 + 3, GARDEN.z1 + 3);
/** the sun's shadows drawn over the ward and the garden both */
const SUN = { x: 14, z: -14, reach: 56 };
/** how many of the ward's lamps' lights go with him to the garden, or up onto the keep's roof */
const LIT_THERE = 4;
/** the garden's small plants: how far before its gate they're begun and seen (m), and how long they take to come up (s); and
 *  how far up from the court he is once he's climbing the walls (m) */
const GROWN = { begun: 24, seen: 6, takes: 0.8, climbed: 0.5 };

/** Highwarden built into `group`. */
export function* buildCastle(group: Node, workers = false, floors?: Promise<Room['relief'] | null>, scenery?: Scenery): Generator<void | PromiseLike<unknown>, Room, undefined> {
  // The studio also drives this generator synchronously. In play overlap both floors with the scenery.
  const reached = (share: number): void => {
    roomBuildShare.set('castle', share);
    if (workers) markRoom('castle', `scenery ${Math.round(share * 100)}%`);
  };
  reached(0);
  if (workers) {
    cutClothes();
    // The wider harness has its own worker and cache key. Start it with the
    // scenery so freight can join the same request instead of waiting at the door.
    void askDonkey(CART_TUGS.x).then(() => markRoom('castle', 'cart harness prepared'));
  }
  const earth = earthAhead(workers);
  let painting: Promise<void> | undefined;
  if (workers) painting = Promise.all([stoneAhead(), marbleAhead(), paintAhead()]).then(() => {
    painting = undefined;
    markRoom('castle', 'surfaces painted');
  });
  if (workers) yield; // End the first hold step as soon as the initial workers are running.
  else yield stoneAhead();
  const mats = castleMats();
  if (workers) {
    markRoom('castle', 'materials ready');
    yield;
    // (asked for as the land was hung, the door waited on them)
    for (const look of landLooks()) {
      RUST.bridge?.ahead.readyRigidMaterial(look());
      yield;
    }
  }
  reached(0.08);
  yield;
  const obstacles: Obstacle[] = [];
  const updaters: Updater[] = [];
  const seats: Room['seats'] = [];
  const yard = { group, mats, obstacles, updaters, seats, floorAt: groundAt };
  const newels = new Set<Obstacle>();
  const indoors = workers && navigator.hardwareConcurrency >= 6 &&
    !(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  const green = greenMats();
  if (workers) markRoom('castle', 'garden materials ready');
  yield;
  const ward = yield* buildWard(group, mats, green, obstacles, updaters, reached, (parent) => {
    // Earth and turf load the same worker module. Let the first start alone,
    // then sow while the yard is furnished, before its footprints are needed.
    if (workers) startTurf();
    if (indoors) decorAhead();
    // The turrets' newels stand on both floors. Record them before the first yard obstacle.
    for (const obstacle of obstacles) newels.add(obstacle);
    return furnishYard({ ...yard, group: parent }, scenery);
  }, scenery);
  // Keep the indoor chunk off the yard's critical path.
  if (indoors) void import('./keepRoom').then(module => module.indoorAhead()).catch(() => undefined);
  // Start the grass and flower pipelines before building the garden. Their first use tended
  // to come after the entire room was merged and handed over.
  const ahead = workers && RUST.bridge?.ahead;
  if (ahead) {
    // Worker-baked shadows and separate land tiles keep their geometry through
    // the final merge. Give the upload an explicit pause, otherwise the engine
    // switches from 1 to 25 ms turns as soon as the opening bar comes up.
    const fixed = group.children.filter(node => node.userData.bakedCaster ||
      (!painting && node.name === 'land' && node.userData.mergeApart));
    if (fixed.length && AHEAD.handOver) {
      void AHEAD.handOver(fixed, 2, painted).then(
        () => markRoom('castle', 'early geometry uploaded'),
        () => markRoom('castle', 'early geometry deferred'),
      );
    }
    ahead.readyRigidMaterial(green.turf);
    yield;
    ahead.readyRigidMaterial(green.tuft);
    ahead.readyRigidMaterial(green.blossom);
    ahead.readyCountedMaterial(green.petal);
    yield;
  }
  const lamps = yield* lightYard(yard, ward);
  reached(0.41);
  yield;
  const arch = buildArch(group, mats, ['Wardenhollow', 'mind the step'], updaters);
  arch.position.set(WAY_BACK.x, LANDING_HIGH, WAY_BACK.z);
  yield* archLanding(group, mats);
  arch.rotation.y = WAY_BACK.facing;
  keepApart(arch, true);
  obstacles.push(...archObstacles(WAY_BACK));
  const archLight = new PointLight(ARCH_LIGHT.color, ARCH_LIGHT.intensity, ARCH_LIGHT.reach, 2);
  archLight.position.set(WAY_BACK.x + Math.sin(WAY_BACK.facing) * 1.3, 2.3, WAY_BACK.z + Math.cos(WAY_BACK.facing) * 1.3);
  group.add(archLight);
  yield;
  if (ahead && !painting) {
    ahead.readyRigidMaterial(green.hedge);
    yield;
  }
  const turf = yield* dressWard(yard, green, workers, scenery);
  reached(0.62);
  if (ahead && !painting) {
    for (const material of [mats.wall, mats.flags, mats.carved, mats.marble, mats.ground, mats.cobbles, mats.gravel]) {
      ahead.readyRigidMaterial(material);
      yield;
    }
  }
  yield;
  // (merged apart from the ward: the wall between hides either from the other, wardSight.ts)
  const grounds = new Node();
  grounds.name = 'castle garden';
  grounds.position.y = COURT;
  group.add(grounds);
  const garden = yield* buildGarden({ group: grounds, mats, obstacles, updaters, seats }, ward, green, scenery, workers && viewMode() !== 'top');
  yield;
  // Keep baked shadows outside the garden's visibility and upload filters.
  for (const child of [...grounds.children]) if (child.userData.bakedCaster) {
    group.add(child);
    child.position.y += COURT;
    child.updateMatrix();
  }
  if (workers) markRoom('castle', 'garden built');
  for (const { geometry, material } of yield* earth()) {
    const mesh = new Mesh(geometry, mats[material]);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  if (workers) markRoom('castle', 'earth laid');
  plantTurf(group, green.turf, yield* turf());
  if (workers) markRoom('castle', 'turf laid');
  yield;
  let prepared: Room['relief'] | null = null;
  if (floors) yield floors.then((grid) => { prepared = grid; });
  const relief = prepared ?? (yield* wardRelief());
  reached(0.8);
  yield* castingSteps(group);
  yield;
  // (merged in cells, so what's behind him isn't drawn)
  for (const place of [group, grounds]) {
    place.userData.mergeCell = CELL.size;
    place.userData.mergeCellLeast = CELL.least;
  }
  grounds.userData.mergeApart = true;
  // (each stretch and tower merged apart from the rest, so it's left out alone; its shadow is the baked caster's, cut away or not)
  for (const { node } of ward.cuts) node.userData.mergeApart = true;
  for (const { upper } of ward.windings) upper.userData.mergeApart = true;
  const wall = new FloorWall(BOUND, BOUND);
  // (each stood round by its outline: there's floor on both sides of the walls)
  // The cache carries only the turret's corner. Bind its live cutaway state here.
  const bars = grille(group, mats);
  keepApart(bars, true);
  // A cast can pass a raised grille, but a floor outline is permanent.
  // Keep the ray hull and close the walk with the actual moving uprights.
  const uprights = Array.from({ length: 9 }, (_, i) => ({
    at: { x: bars.position.x + (i - 4) * 0.43, z: bars.position.z },
    block: staffBlock(obstacles, 0.18, 2.02),
  }));
  const closeGate = () => {
    for (const post of uprights) post.block(post.at, bars.position.y <= 2.02);
  };
  closeGate();
  const passages = new Map(ward.windings.map(w => [w.spiral.nth, () => w.open]));
  for (const { geometry, at, name, aloft, line, turret } of ward.solids) {
    const passes = name === 'portcullis' ? () => bars.position.y > 2.02 : turret === undefined ? undefined : passages.get(turret);
    yield;
    const hull = hullOf(geometry);
    const use = name === 'portcullis' ? 'beyond' : line ? 'keep' : 'wall';
    wall.addGeometry(hull.geometry, at, false, use, hull.planes, name, aloft, passes);
  }
  // (a lean-to's roof is the camera's alone: he's under it, and over it the slates were all it saw; and so is the forge's hood)
  const roofs = [roofMet(PLACES.smithy, ...SMITHY_ROOF), roofMet(PLACES.stable, ...STABLE_ROOF)];
  for (const { geometry, at } of [...roofs, forgeMet(within(PLACES.smithy, FORGE.left, FORGE.out, FORGE.turn))]) {
    const hull = hullOf(geometry);
    wall.addGeometry(hull.geometry, at, false, 'beyond', hull.planes, 'castle lean-to');
  }
  yield;
  yield* wall.sealing(128);
  yield;
  const sky = buildHourSky();
  const addRoadPatch = bindRoad(group);
  group.add(sky.mesh);
  keepApart(sky.mesh);
  updaters.push(sky.update);
  for (const obstacle of obstacles) if (!newels.has(obstacle)) obstacle.aloft ??= false;
  const cutting = new CutAway(ward.cuts, ward.windings.map(({ upper }) => upper));
  yield;
  const life = yield* castleLife({ group, mats, obstacles, floorAt: groundAt, swing: ward.swing }, ward.perches);
  reached(0.9);
  const later: Mesh[] = [];
  const ladder = new RoomLadder(group);
  const walls = new Set<Node>([...ward.cuts.map(({ node }) => node), sky.mesh]);
  const across = cullAcross(group, walls, () => !cutting.now().length);
  cullPastWalls(group, () => !cutting.now().length);

  /** What the walls, the towers and the keep are seen through as: their pipelines asked for here, before any is. */
  function* ghosts(): Generator<void> {
    yield* cutting.prepare((twin, meshes) => {
      walls.add(twin);
      AHEAD.prepare?.(meshes);
    });
  }

  // Work only while the ward is active. Finish the small plants out of sight and
  // upload a mesh at a time before showing them together, with their distance levels.
  function* finishGarden(details: Generator<void, Node>): Generator<void> {
    const plants = yield* details;
    plants.name = 'garden planting';
    plants.userData.mergeCell = CELL.size;
    plants.userData.mergeCellLeast = CELL.least;
    plants.userData.mergeApart = true;
    plants.visible = false;
    grounds.add(plants);
    yield* castingSteps(plants);
    yield* mergeRoomSteps(plants, true);
    const meshes: Mesh[] = [];
    plants.traverse((node) => { if ((node as Mesh).isMesh) meshes.push(node as Mesh); });
    for (const mesh of meshes) {
      AHEAD.prepare?.([mesh]);
      yield;
    }
    yield* ladder.find(plants);
    yield* across.prepare();
    plants.visible = true;
    // (come in whole before his eyes, every bed blinked: near the gate they come up out of the ground instead)
    if ((G.player?.pos.x ?? -Infinity) > POSTERN_AT.x - GROWN.seen && viewMode() !== 'top') growing = { plants, share: 0 };
    markRoom('castle', 'garden planting ready');
  }
  /** The open ground's plants the walls hide from the yard, sown in play: each uploaded unseen, all of them shown at once. */
  function* finishLand({ wood, sow }: NonNullable<Garden['land']>): Generator<void> {
    const known = new Set(wood.children), fresh: Node[] = [];
    const take = (): void => {
      for (const child of wood.children) if (!known.has(child)) {
        known.add(child);
        fresh.push(child);
        child.visible = false;
      }
    };
    for (const _ of sow) { take(); yield; }
    take();
    for (const patch of fresh) {
      yield* castingSteps(patch);
      AHEAD.prepare?.([patch as Mesh]);
      yield;
    }
    yield* ladder.find(wood);
    yield* across.prepare();
    for (const patch of fresh) {
      patch.visible = true;
      addRoadPatch(patch);
    }
    markRoom('castle', 'land planting ready');
  }
  let growing: { plants: Node; share: number } | null = null;
  const grow = (dt: number): void => {
    if (!growing) return;
    growing.share = Math.min(1, growing.share + dt / GROWN.takes);
    const left = 1 - growing.share;
    growing.plants.scale.y = Math.max(0.01, 1 - left * left * left);
    growing.plants.updateMatrixWorld(true);
    if (growing.share === 1) growing = null;
  };
  let firstView = true;
  let planting = garden.details && finishGarden(garden.details), sowing = garden.land && finishLand(garden.land);
  if (planting) markRoom('castle', 'garden planting queued');
  yield;

  const homes = lamps.map((lamp) => lamp.position.clone());
  const lanterns = garden.lanterns.map((spot) => spot.clone().setY(spot.y + COURT));
  const roofLanterns = ROOF_LANTERNS.map(([x, z]) => new Vec3(x + 0.4, KEEP_ROOF + 1.5, z + 0.45));
  let strength = LAMP.intensity;
  /** where he stands, his feet's height among it */
  const himAt = (): Vec3 => G.player?.obj?.position ?? NOWHERE;
  /** A lantern moves only in darkness. Stagger the four handovers along the gravel walk
   *  so turning round under the arch exactly retraces the same light levels. */
  const lightGarden = (): void => {
    const progress = (G.player?.pos.x ?? 0) - POSTERN_AT.x;
    // (come to by a stair of the keep's: he's there or he isn't)
    const onRoof = himAt().y > KEEP_ROOF - 1;
    lamps.forEach((lamp, k) => {
      if (k >= LIT_THERE) { lamp.intensity = strength; return; }
      const delta = progress + 1.35 - 0.9 * k;
      const place = onRoof ? roofLanterns[k] : delta > 0 ? lanterns[k] : homes[k];
      lamp.intensity = strength * (onRoof ? 1 : Maths.smoothstep(Math.abs(delta), 0.03, 2.5));
      if (!lamp.position.equals(place)) {
        lamp.position.copy(place);
        lamp.updateMatrixWorld(true);
      }
    });
  };
  /** the look at the hour it's asked for: read as the ward is shown (arena.ts' `showRoom`) */
  const lookNow = (): BiomeLook => {
    const hour = hourNow();
    const seen = lookAt(hour);
    // (the air clearer than in the hollow: with the village's, the hills over the walls were one pale shape on the sky)
    const look = { ...seen, env: VILLAGE_ENV, fog: { ...seen.fog, far: CLEAR_TO - (135 - seen.fog.far) * 4.3 } };
    sky.set(hour, look);
    const night = 1 - Maths.smoothstep(sunHeight(hour), 0.01, 0.46);
    mats.window.emissiveIntensity = Maths.lerp(GLOW.day, GLOW.night, night);
    ward.glass.emissiveIntensity = Maths.lerp(GLASS.day, GLASS.night, night);
    garden.hour(1 - night);
    strength = LAMP.intensity * Maths.lerp(GLOW.day, 1, night);
    lightGarden();
    return look;
  };
  return {
    id: 'castle', group, wall, obstacles, seats,
    firstStances: life.firstStances,
    prepareCasters() {
      if (!workers || painting || !AHEAD.handOver) return;
      // Baked runs are hidden, so the visible merge never replaces them.
      // The ordinary upload checks them again and covers a failed early attempt.
      const runs = group.children.filter(node => (node as Mesh).isMesh && drawnInShadowsOnly(node as Mesh));
      if (!runs.length) return;
      markRoom('castle', 'shadow upload begun');
      painting = AHEAD.handOver(runs, 3, painted).then(
        () => markRoom('castle', 'shadows uploaded'),
        () => markRoom('castle', 'shadow upload deferred'),
      ).finally(() => { painting = undefined; });
    },
    get painting() { return painting; },
    arrivalUploads(roots) {
      later.length = 0;
      if (viewMode() === 'top' || !roots.includes(grounds) || !AHEAD.prepare) return roots;
      const first = roots.filter((root) => root !== grounds);
      const immediate = gardenUploads(grounds, later);
      first.push(...immediate);
      markRoom('castle', 'garden deferred ' + later.length + '/' + (immediate.length + later.length));
      return first;
    },
    get look() { return lookNow(); },
    byHour: 'sky',
    map: wardMap([...POSTS, ...garden.lanterns.map(({ x, z }) => [x, z] as const)]),
    sun: SUN,
    relief,
    update(dt, t) {
      const start = import.meta.env.DEV ? perfClock.now() : 0;
      standAt(himAt().y);
      cutting.ease(dt);
      for (const update of updaters) update(dt, t);
      const living = import.meta.env.DEV ? perfClock.now() : 0;
      life.update(dt, t);
      closeGate();
      if (import.meta.env.DEV) {
        wardWork.scenery = living - start;
        wardWork.otherLife = perfClock.now() - living - wardWork.company;
      }
      lightGarden();
      // The arch is well south of the postern, but almost as far east.
      // Keep the full planting budget once through the gate, even at the far end.
      const pos = G.player?.pos;
      const nearGarden = pos && (pos.x >= POSTERN_AT.x ||
        Math.hypot(pos.x - POSTERN_AT.x, pos.z - POSTERN_AT.z) < GROWN.begun);
      // The keep steps also rise above the court. They lead indoors, with
      // no view over the walls. Keep the landing budget for the door there.
      const onSteps = pos && Math.abs(pos.x - KEEP.x) <= FRONT.half && pos.z <= FRONT_FOOT &&
        pos.z >= FRONT.wall - FRONT.passage.depth && himAt().y < KEEP_ROOF - 1;
      const climbing = !onSteps && himAt().y > COURT + GROWN.climbed;
      const buildingKeep = !nearGarden && (roomBuildShare.get('castleKeep') ?? 1) < 1;
      // The doorway stays busy past construction while its people and meshes
      // are uploaded. Keep distant planting behind that work too. The postern
      // approach and the overhead view still get their details immediately.
      const deferGarden = (firstView || buildingKeep) && !nearGarden && !climbing && viewMode() !== 'top';
      // A single planting step can overrun. Do not give each subsequent
      // queue a fresh allowance when the earlier work used up the frame.
      const plants = perfClock.now();
      // (come out on the keep's roof before it's all in, he sees the most of it there: in as he's shown)
      const plantUntil = plants + (himAt().y > KEEP_ROOF - 1 ? 10 : nearGarden || climbing ? 4 : 0.7);
      while ((planting || sowing) && !deferGarden) {
        if (sowing && (climbing || !planting)) {
          if (sowing.next().done) sowing = undefined;
        } else if (planting?.next().done) planting = undefined;
        if (perfClock.now() >= plantUntil) break;
      }
      grow(dt);
      garden.butterflies?.update(dt, t, G.player?.pos ?? NOWHERE);
      const detail = import.meta.env.DEV ? perfClock.now() : 0;
      const detailUntil = plantUntil + 1;
      // The overhead camera sees the garden immediately. Keep its plants
      // visible, but let new simplification jobs wait for the indoor build.
      ladder.step(firstView || buildingKeep ? 0 : Math.max(0, Math.min(1, detailUntil - perfClock.now())));
      if (!firstView && !deferGarden && later.length) {
        const until = Math.min(detailUntil, perfClock.now()) + 0.7;
        for (let i = 0; i < 4 && later.length && perfClock.now() < until; i++) AHEAD.prepare?.([later.pop()!]);
      }
      if (import.meta.env.DEV) {
        wardWork.planting = detail - plants;
        wardWork.detail = perfClock.now() - detail;
      }
      firstView = false;
    },
    cutAway(eye, close) {
      for (const _ of ghosts()) { /* all at once where nobody was seated: the studio's empty ward */ }
      const him = himAt();
      const within = close && viewMode() === 'first';
      for (const winding of ward.windings) {
        const { spiral: { at: { x, z } }, upper } = winding;
        const off = Math.hypot(him.x - x, him.z - z);
        // (a turret he climbs has no room for the camera over his shoulder: it's opened round him, and shut as he's out of it)
        winding.open = !within && off < (winding.open ? TURRET.r + 0.15 : TURRET.room - 0.1);
        // (the stair over his head is in the way in any view but his own)
        cutting.thin(upper, !(within || standsAloft() || off > TURRET.r));
      }
      // (near him the camera keeps clear of the walls by itself)
      // At street level the camera sees along the vault. Its solid
      // cutaway hull would otherwise erase the arch behind Rowan.
      const underArch = G.player?.inScene && Math.abs(him.x - GATE.x) < GATE.half
        && him.z > GATE.z - 13 && him.z < GATE.z + 10 && G.camera.position.y < 2.95;
      if (close || underArch) cutting.whole(ward.windings.filter(({ open }) => open).map(({ shell }) => shell));
      else cutting.look(eye, him);
      const cuts = cutting.now();
      life.showGuards(!close && him.y < KEEP_ROOF - 1, cuts.includes('castle gatehouse'));
      showUpper(close || standsAloft() || !cuts.length);
    },
    camera: wall,
    cutNow: () => cutting.now(),
    ghostNow: () => [],
    showSide() {},
    showAll() {
      cutting.whole();
      life.showGuards(false, false);
      for (const { upper } of ward.windings) cutting.thin(upper, false);
      showUpper(true);
    },
    *seatFolk() {
      try { yield* life.seatFolk(); } finally { if (workers) finishClothes(); }
      yield* ladder.find();
      yield* ghosts();
      yield* across.prepare();
    },
  };
}
