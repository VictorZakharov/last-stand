// Highwarden's ward put together as a place (data/houses/castle.ts), a chunk of its own that world/houses/castle.ts
// fetches as the castle is first asked for: its walls and ground (ward.ts), what stands in it (yard.ts), the way back
// (arch.ts) and its folk and beasts (life.ts), under the village's own sky at the village's own hour. Lit as a place
// is (ten point lights, two casting: arena.ts' `checkLights`) and by the place's shared sun, whose shadow box takes in
// the whole ward. Built on the page, not in a worker.
import { Maths, Node, PointLight, Vec3 } from '../../engine/api/index.ts';
import { WARD, WAY_BACK } from '../../data/castle';
import { GARDEN } from '../../data/castleGarden';
import { hourNow } from '../../game/clock';
import { G } from '../../state';
import type { Obstacle } from '../../types';
import type { BiomeLook } from '../props';
import type { Updater } from '../propKit';
import { hullOf } from '../hull';
import { keepApart, type Room } from '../rooms';
import { sunHeight } from '../skyClock';
import { buildHourSky } from '../villageSky';
import { lookAt, VILLAGE_ENV } from '../villageLook';
import { Wall } from '../wall';
import { archObstacles, buildArch } from './arch';
import { greenMats } from './greenery';
import { dressWard } from './provisions';
import { buildGarden } from './garden';
import { castleLife } from './life';
import { castleMats } from './mats';
import { buildWard, SIDES, type Side } from './ward';
import { buildYard, LAMP } from './yard';

/** the way back's light: its glass's blue */
const ARCH_LIGHT = { color: 0x6fa0ff, intensity: 7, reach: 6 };
/** the lit windows' and lanterns' glow by day and by night */
const GLOW = { day: 0.12, night: 1.1 };
/** how far past the walls' outer faces the eye must stand for a side to be cut away (m) */
const CUT_PAST = -0.4;
/** where he is with no hero in the game (the studio) */
const NOWHERE = { x: 0, z: 0 };
/** how far out what bounds the floor may be (m: the corners' towers) */
const BOUND = Math.hypot(GARDEN.x1 + 3, GARDEN.z1 + 3);
/** the sun's shadows drawn over the ward and the garden both */
const SUN = { x: 13, z: 1, reach: 40 };
/** how far past the east wall's middle he's in the garden (m), and how many of the ward's lamps' lights go with him */
const OUT = WARD.half + WARD.thick / 2, LIT_THERE = 4;

/** Highwarden built into `group`. */
export function* buildCastle(group: Node): Generator<void, Room, undefined> {
  const mats = castleMats();
  const obstacles: Obstacle[] = [];
  const updaters: Updater[] = [];
  const ward = buildWard(group, mats);
  yield;
  const lamps = buildYard({ group, mats, obstacles, updaters }, ward);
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
  dressWard({ group, mats, obstacles, updaters }, green);
  yield;
  const garden = yield* buildGarden({ group, mats, obstacles, updaters }, ward, green);
  yield;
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
    if (inGarden()) return { north: false, south: false, west: false, east: eye.x < edge };
    return { north: -eye.z > edge, south: eye.z > edge, west: -eye.x > edge, east: eye.x > edge };
  };
  const inGarden = (): boolean => !!G.player && G.player.pos.x > OUT;
  const homes = lamps.map((lamp) => lamp.position.clone());
  let lampsOut = false;
  /** The ward's lamps' lights out by the garden's lanterns while he's there: a place has ten lights, all the ward's. */
  const lightGarden = (out: boolean): void => {
    if (out === lampsOut) return;
    lampsOut = out;
    lamps.forEach((lamp, k) => {
      lamp.position.copy(out && k < LIT_THERE ? garden.lanterns[k] : homes[k]);
      lamp.updateMatrixWorld(true);
    });
  };
  /** the look at the hour it's asked for: read as the ward is shown (arena.ts' `showRoom`) */
  const lookNow = (): BiomeLook => {
    const hour = hourNow();
    const look = { ...lookAt(hour), env: VILLAGE_ENV };
    sky.set(hour, look);
    const night = 1 - Maths.smoothstep(sunHeight(hour), 0.01, 0.46);
    mats.window.emissiveIntensity = Maths.lerp(GLOW.day, GLOW.night, night);
    garden.hour(1 - night);
    for (const lamp of lamps) lamp.intensity = LAMP.intensity * Maths.lerp(GLOW.day, 1, night);
    return look;
  };
  return {
    id: 'castle', group, wall, obstacles, seats: [],
    get look() { return lookNow(); },
    byHour: 'sky',
    sun: SUN,
    relief: { half: 1, cell: 1, n: 3, heights: new Float32Array(9), dais: false },
    update(dt, t) {
      for (const update of updaters) update(dt, t);
      life.update(dt, t);
      lightGarden(inGarden());
      garden.butterflies.update(dt, t, G.player?.pos ?? NOWHERE);
    },
    cutAway(eye) {
      const outside = eyeOutside(eye);
      for (const side of SIDES) if (shown[side] === outside[side]) showSide(side, !outside[side]);
    },
    cutNow,
    ghostNow: () => [],
    showSide() {},
    showAll() { for (const side of SIDES) showSide(side, true); },
    seatFolk: life.seatFolk,
  };
}
