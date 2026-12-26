// The inside of Highwarden's keep put together as a place (data/houses/castleKeep.ts), a chunk of its own that
// world/houses/castleKeep.ts fetches as it's first asked for: its shell (keep.ts), what stands in it (keepRooms.ts), and
// its folk and the hound (company.ts, hound.ts). Two floors: a body's on the one his feet are at (`standAt`, each frame). Lit by its fires and candles, and by the hour through its lancets.
import { Color, Maths, Node, type Vec3 } from '../../engine/api/index.ts';
import { HALL, INSIDE, KEEP_FOLK, KEEP_HANDS, UPPER } from '../../data/castleKeep';
import { hourNow } from '../../game/clock';
import type { Obstacle } from '../../types';
import type { Updater } from '../propKit';
import type { BiomeLook } from '../props';
import { showUpper, standAt } from '../ground';
import { hullOf } from '../hull';
import { G } from '../../state';
import { ROOM_LOOK, keepApart, type Room } from '../rooms';
import { dayness } from '../villageSky';
import { Wall } from '../wall';
import { keepAhead } from './ahead';
import { Company } from './company';
import { buildHound } from './hound';
import { buildShell } from './keep';
import { dress } from './dressing';
import { greatStair } from './greatStair';
import { furnish, LAMPS_UP } from './keepRooms';
import { castleMats } from './mats';
import { stairFade } from './stairFade';
import { keepRelief } from './storey';
import { furnishAbove } from './upperRooms';
import { SIDES, type Side } from './ward';

/** the lancets' glass by night and by day, and the sky's light that comes in with it */
const GLASS = { night: new Color(0x0a1226), dim: 0.34, bright: 0.4 };
const SKY = { night: 1.36, day: 2.04 };
/** how far past a wall's inner face the eye stands before it's cut away (m) */
const OUTSIDE = 0.05;
/** how high the eye may be in the close views before the upper floor is left out with him under it (m) */
const EYE_UNDER = 4.0;

/** The keep's inside built into `group`. */
export function* buildKeep(group: Node): Generator<void, Room, undefined> {
  const mats = castleMats();
  const obstacles: Obstacle[] = [];
  const updaters: Updater[] = [];
  const shell = buildShell(group, mats, obstacles);
  yield;
  const seats: Room['seats'] = [];
  const yard = { group, mats, obstacles, updaters, seats };
  const { lamps, dough, linen } = yield* furnish(yard, shell);
  yield;
  yield* dress(yard, shell);
  yield;
  // (what stands below is walked round there alone, and what's above up there)
  for (const obstacle of obstacles) obstacle.aloft ??= false;
  const up = new Node();
  up.name = 'keep upper rooms';
  up.position.y = UPPER.top;
  shell.storey.add(up);
  const stair = greatStair(yard);
  yield;
  const upstairs: Obstacle[] = [];
  yield* furnishAbove({ group: up, mats, obstacles: upstairs, updaters, seats }, shell);
  for (const obstacle of upstairs) {
    obstacle.aloft = true;
    obstacles.push(obstacle);
  }
  // (the great chimney's breast rises through the gallery)
  obstacles.push({ x: -HALL.half + 0.12, z: 0, r: 0.6, h: 2, aloft: true });
  yield;
  const beasts = new Node();
  beasts.name = 'keep beasts';
  group.add(beasts);
  const hound = buildHound(beasts, obstacles);
  keepApart(beasts);
  const relief = keepRelief();
  const wall = new Wall('village', Math.hypot(INSIDE.x + 1, INSIDE.z + 1));
  // (the outer walls bound the floor; an inner one is stood round by its own outline, by its hull. What bounds the floor
  // is read by rays from the middle of the hall, so an inner wall among it shut off all the floor it hides from there:
  // half of each side room)
  for (const { geometry, at, name, inner, aloft } of shell.solids) {
    const hull = inner ? hullOf(geometry) : null;
    wall.addGeometry(hull?.geometry ?? geometry, at, false, aloft ? 'keep' : 'wall', hull?.planes, name, aloft);
  }
  for (const { geometry, at, name, aloft } of [...shell.offs, ...stair]) {
    const hull = hullOf(geometry);
    wall.addGeometry(hull.geometry, at, false, 'keep', hull.planes, name, aloft);
  }
  wall.seal();
  yield;
  const company = new Company({ group, mats, obstacles, storey: shell.storey, dough, linen });

  const shown: Record<Side, boolean> = { north: true, south: true, west: true, east: true };
  const reveal = stairFade([shell.storey, ...Object.values(shell.inner), ...Object.values(shell.above)]);
  let roofed = true;
  let storeyed = true;
  const roomLights = lamps.map(lamp => ({ lamp, low: lamp.position.y, bright: lamp.intensity }));
  const showSide = (side: Side, on: boolean): void => {
    shown[side] = on;
    shell.sides[side].visible = on;
  };
  const showRoof = (on: boolean): void => {
    roofed = on;
    shell.ceiling.visible = on;
  };
  /** the walls between the rooms whole: below, above */
  const showWalls = (below: boolean, above: boolean): void => {
    for (const node of Object.values(shell.inner)) node.visible = below;
    for (const node of Object.values(shell.above)) node.visible = above;
  };
  const showStorey = (on: boolean): void => {
    storeyed = on;
    shell.storey.visible = on;
    showUpper(on);
  };
  const lookNow = (): BiomeLook => {
    const day = dayness(hourNow());
    for (const { material, day: bright } of shell.glass) {
      material.emissive.lerpColors(GLASS.night, bright, day);
      material.emissiveIntensity = Maths.lerp(GLASS.dim, GLASS.bright, day);
    }
    return {
      ...ROOM_LOOK, fog: { color: ROOM_LOOK.background, near: 34, far: 70 },
      hemi: { sky: 0xa3b0c2, ground: 0x8a6d58, intensity: Maths.lerp(SKY.night, SKY.day, day) },
    };
  };
  return {
    id: 'castleKeep', group, wall, obstacles, seats,
    get look() { return lookNow(); },
    byHour: 'windows',
    relief,
    update(dt, t) {
      const height = G.player?.obj?.position.y ?? 0;
      standAt(height);
      // Change storeys with the lamps dimmed, so the gallery never flashes on at the turn.
      const delta = height - relief.upper!.from;
      const strength = Maths.smoothstep(Math.abs(delta), 0, 0.87);
      for (const { lamp, low, bright } of roomLights) {
        lamp.position.y = low + (delta >= 0 ? LAMPS_UP : 0);
        lamp.intensity = bright * strength;
      }
      for (const update of updaters) update(dt, t);
      hound.update(dt, t, company.update(dt, t));
    },
    cutAway(eye: Vec3, close?: boolean) {
      const outside: Record<Side, boolean> = {
        north: -eye.z > INSIDE.z + OUTSIDE, south: eye.z > INSIDE.z + OUTSIDE,
        west: -eye.x > INSIDE.x + OUTSIDE, east: eye.x > INSIDE.x + OUTSIDE,
      };
      for (const side of SIDES) if (shown[side] === outside[side]) showSide(side, !outside[side]);
      // (the roof only from under it; the upper floor with him on it, or from under it too; the walls between the rooms
      // whole on a floor that has its ceiling over it)
      const roof = !!close && eye.y < HALL.high;
      const storey = reveal(G.player?.obj?.position.y ?? 0, close ? Maths.smoothstep(EYE_UNDER - eye.y, -0.4, 0.4) : 0);
      if (roof !== roofed) showRoof(roof);
      if (storey !== storeyed) showStorey(storey);
      showUpper(storey);
      showWalls(storey, storey && roof);
    },
    cutNow: () => [...SIDES.filter((side) => !shown[side]), ...(roofed ? [] : ['ceiling']), ...(storeyed ? [] : ['upper floor'])],
    ghostNow: () => [],
    showSide() {},
    showAll() {
      for (const side of SIDES) showSide(side, true);
      reveal(UPPER.top, 1);
      showRoof(true);
      showStorey(true);
      showWalls(true, true);
    },
    *seatFolk() {
      void keepAhead();
      yield* company.seating(KEEP_HANDS, KEEP_FOLK);
    },
  };
}
