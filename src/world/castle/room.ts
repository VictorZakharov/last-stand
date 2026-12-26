// Highwarden's ward put together as a place (data/houses/castle.ts), a chunk of its own that world/houses/castle.ts
// fetches as the castle is first asked for: its walls and ground (ward.ts), what stands in it (yard.ts), the way back
// (arch.ts) and its folk and beasts (life.ts), under the village's own sky at the village's own hour. Lit as a place
// is (ten point lights, two casting: arena.ts' `checkLights`) and by the place's shared sun, whose shadow box takes in
// the whole ward. Built on the page, not in a worker.
import { WARD, WAY_BACK } from '../../data/castle';
import { GARDEN, POSTERN } from '../../data/castleGarden';
import { Maths, Node, PointLight, Vec3 } from '../../engine/api/index.ts';
import { hourNow } from '../../game/clock';
import { G } from '../../state';
import type { Obstacle } from '../../types';
import { hullOf } from '../hull';
import type { Updater } from '../propKit';
import type { BiomeLook } from '../props';
import { RoomLadder } from '../roomLadder';
import { keepApart, type Room } from '../rooms';
import { sunHeight } from '../skyClock';
import { lookAt, VILLAGE_ENV } from '../villageLook';
import { buildHourSky } from '../villageSky';
import { Wall } from '../wall';
import { stoneAhead } from './ahead';
import { archObstacles, buildArch } from './arch';
import { buildGarden } from './garden';
import { greenMats } from './greenery';
import { onlyLargeCast } from './kit';
import { castleLife } from './life';
import { castleMats } from './mats';
import { dressWard } from './provisions';
import { buildWard, climbing, SIDES, type Side } from './ward';
import { cullAcross } from './wardSight';
import { buildYard, LAMP } from './yard';

/** the way back's light: its glass's blue */
const ARCH_LIGHT = { color: 0x6fa0ff, intensity: 7, reach: 6 };
/** the lit windows' and lanterns' glow by day and by night */
const GLOW = { day: 0.12, night: 1.1 };
/** the keep's leaded windows seen from the ward: the sky in them by day, its lamps behind them by night */
const GLASS = { day: 0.07, night: 1.5 };
/** how far past the walls' outer faces the eye must stand for a side to be cut away (m) */
const CUT_PAST = -0.4;
/** how wide the cells its still parts are merged in are (m), and the fewest triangles of a material worth a cell's draw */
const CELL = { size: 13, least: 3000 };
/** where he is with no hero in the game (the studio) */
const NOWHERE = { x: 0, z: 0 };
/** how far out what bounds the floor may be (m: the corners' towers) */
const BOUND = Math.hypot(GARDEN.x1 + 3, GARDEN.z1 + 3);
/** the sun's shadows drawn over the ward and the garden both */
const SUN = { x: 13, z: 1, reach: 40 };
/** how far past the east wall's middle he's in the garden (m), and how many of the ward's lamps' lights go with him */
const OUT = WARD.half + WARD.thick / 2, LIT_THERE = 4;

/** Highwarden built into `group`. */
export function* buildCastle(group: Node): Generator<void | PromiseLike<unknown>, Room, undefined> {
  yield stoneAhead();
  const mats = castleMats();
  yield;
  const obstacles: Obstacle[] = [];
  const updaters: Updater[] = [];
  const ward = buildWard(group, mats);
  yield;
  const seats: Room['seats'] = [];
  const lamps = yield* buildYard({ group, mats, obstacles, updaters, seats }, ward);
  yield;
  const arch = buildArch(group, mats, ['Wardenhollow', 'mind the step'], updaters);
  arch.position.set(WAY_BACK.x, 0, WAY_BACK.z);
  arch.rotation.y = WAY_BACK.facing;
  keepApart(arch, true);
  obstacles.push(...archObstacles(WAY_BACK));
  const archLight = new PointLight(ARCH_LIGHT.color, ARCH_LIGHT.intensity, ARCH_LIGHT.reach, 2);
  archLight.position.set(WAY_BACK.x + 1.3, 2.3, WAY_BACK.z);
  group.add(archLight);
  yield;
  const green = greenMats();
  yield* dressWard({ group, mats, obstacles, updaters }, green);
  climbing(ward, green);
  yield;
  // (merged apart from the ward: the wall between hides either from the other, wardSight.ts)
  const grounds = new Node();
  grounds.name = 'castle garden';
  group.add(grounds);
  const garden = yield* buildGarden({ group: grounds, mats, obstacles, updaters, seats }, ward, green);
  yield;
  onlyLargeCast(group);
  // (merged in cells, so what's behind him isn't drawn)
  for (const place of [group, grounds]) {
    place.userData.mergeCell = CELL.size;
    place.userData.mergeCellLeast = CELL.least;
  }
  grounds.userData.mergeApart = true;
  // (each side merged apart from the rest, so it's left out alone; its shadow is the baked caster's, cut away or not)
  for (const node of [...Object.values(ward.sides), ...ward.corners.map((corner) => corner.node)]) {
    node.userData.mergeApart = true;
  }
  const wall = new Wall('village', BOUND);
  // (each stood round by its outline: there's floor on both sides of the east wall)
  for (const { geometry, at, name } of ward.solids) {
    const hull = hullOf(geometry);
    wall.addGeometry(hull.geometry, at, false, 'wall', hull.planes, name);
  }
  wall.seal();
  const sky = buildHourSky();
  group.add(sky.mesh);
  keepApart(sky.mesh);
  updaters.push(sky.update);
  const life = castleLife({ group, mats, obstacles });
  const ladder = new RoomLadder(group);
  const walls = new Set<Node>([...Object.values(ward.sides), ...ward.corners.map((corner) => corner.node), sky.mesh]);
  const across = cullAcross(group, walls, () => SIDES.every((side) => shown[side]));
  yield;

  const shown: Record<Side, boolean> = { north: true, south: true, west: true, east: true };
  const showSide = (side: Side, on: boolean): void => {
    shown[side] = on;
    ward.sides[side].visible = on;
    for (const corner of ward.corners) corner.node.visible = corner.sides.every((name) => shown[name]);
    life.showWalls(shown);
  };
  const cutNow = (): Side[] => SIDES.filter((side) => !shown[side]);
  /** The sides between the eye and him: in the garden, the east wall alone can be. */
  const eyeOutside = (eye: Vec3): Record<Side, boolean> => {
    const edge = WARD.half - CUT_PAST;
    const player = G.player?.pos ?? NOWHERE;
    const gardenSide = player.x > OUT;
    let east = gardenSide ? eye.x < edge : eye.x > edge;
    if (Math.abs(player.z - POSTERN.z) < POSTERN.half + 0.35) {
      // Keep the wall cut throughout an overhead crossing. In the close view leave the
      // arch visible if the sightline clears BOTH the near and far edges of the tunnel.
      const dx = eye.x - player.x;
      const first = Math.min(player.x, eye.x), last = Math.max(player.x, eye.x);
      const obscures = (x: number) => {
        const t = Math.abs(dx) < 0.001 ? 1 : (x - player.x) / dx;
        const lateral = Math.abs(player.z + (eye.z - player.z) * t - POSTERN.z) + 0.18;
        if (lateral >= POSTERN.half) return true;
        const crown = POSTERN.spring + Math.sqrt(POSTERN.half ** 2 - lateral ** 2);
        return 1.65 + (eye.y - 1.65) * t + 0.18 > crown;
      };
      const enter = Math.max(first, WARD.half - 0.24), leave = Math.min(last, WARD.half + WARD.thick + 0.24);
      east = enter <= leave && (obscures(enter) || obscures(leave));
      if (eye.y > 3 && Math.abs(player.x - OUT) < WARD.thick / 2 + (shown.east ? 0.4 : 0.84)) east = true;
    }
    return { north: !gardenSide && -eye.z > edge, south: !gardenSide && eye.z > edge,
      west: !gardenSide && -eye.x > edge, east };
  };
  const homes = lamps.map((lamp) => lamp.position.clone());
  let strength = LAMP.intensity;
  /** A lantern moves only in darkness. Stagger the four handovers along the gravel walk
   *  so turning round under the arch exactly retraces the same light levels. */
  const lightGarden = (): void => {
    const progress = (G.player?.pos.x ?? 0) - OUT;
    lamps.forEach((lamp, k) => {
      if (k >= LIT_THERE) { lamp.intensity = strength; return; }
      const delta = progress + 1.35 - 0.9 * k;
      const place = delta > 0 ? garden.lanterns[k] : homes[k];
      lamp.intensity = strength * Maths.smoothstep(Math.abs(delta), 0.03, 2.5);
      if (!lamp.position.equals(place)) {
        lamp.position.copy(place);
        lamp.updateMatrixWorld(true);
      }
    });
  };
  /** the look at the hour it's asked for: read as the ward is shown (arena.ts' `showRoom`) */
  const lookNow = (): BiomeLook => {
    const hour = hourNow();
    const look = { ...lookAt(hour), env: VILLAGE_ENV };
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
    get look() { return lookNow(); },
    byHour: 'sky',
    sun: SUN,
    relief: { half: 1, cell: 1, n: 3, heights: new Float32Array(9), dais: false },
    update(dt, t) {
      for (const update of updaters) update(dt, t);
      life.update(dt, t);
      lightGarden();
      garden.butterflies.update(dt, t, G.player?.pos ?? NOWHERE);
      ladder.step();
    },
    cutAway(eye) {
      const outside = eyeOutside(eye);
      for (const side of SIDES) if (shown[side] === outside[side]) showSide(side, !outside[side]);
    },
    cutNow,
    ghostNow: () => [],
    showSide() {},
    showAll() { for (const side of SIDES) showSide(side, true); },
    *seatFolk() {
      yield* life.seatFolk();
      yield* ladder.find();
      across.changed();
    },
  };
}
