// The inside of Highwarden's keep put together as a place (data/houses/castleKeep.ts), a chunk of its own that
// world/houses/castleKeep.ts fetches as it's first asked for: its shell (keep.ts), what stands in it (keepRooms.ts), and
// its folk and the hound (company.ts, hound.ts). Two floors: a body's on the one his feet are at (`standAt`, each frame). Lit by its fires and candles, and by the hour through its lancets.
import { HALL, INSIDE, KEEP_FOLK, KEEP_HANDS, UPPER } from '../../data/castleKeep';
import { KEEP_PLAN } from '../../data/castleRooms';
import { viewMode } from '../../core/renderer';
import { RUST } from '../../engine';
import { Maths, Node, type Material, type Mesh, type Vec3 } from '../../engine/api/index.ts';
import { G } from '../../state';
import type { Obstacle } from '../../types';
import { showUpper, standAt } from '../ground';
import { hullOf } from '../hull';
import type { Updater } from '../propKit';
import { markRoom, roomBuildShare } from '../roomMarks';
import { RoomLadder } from '../roomLadder';
import { keepApart, type Room } from '../rooms';
import { Wall } from '../wall';
import { keepAhead, stoneAhead } from './ahead';
import { Company } from './company';
import { dress } from './dressing';
import { greatStair } from './greatStair';
import { buildHound } from './hound';
import { buildShell } from './keep';
import { InnerCut } from './innerCut';
import { furnish } from './keepRooms';
import { onlyLargeCast } from './kit';
import { castleMats } from './mats';
import { SIDES, type Side } from './outerWalls';
import { gatherPlaces, tallPieces } from './roomed';
import { cullRooms } from './roomSight';
import { byTheHour, meetWalls, sidesPast } from './shellShown';
import { fading, shownFrom } from './stairFade';
import { keepRelief } from './storey';
import { furnishAbove } from './upperRooms';

/** the sky's light that comes in by the lancets, by night and by day */
const SKY = { night: 1.8, day: 2.7 };
/** how high the eye may be in the close views before the upper floor is left out with him under it (m) */
const EYE_UNDER = 4.0;
/** how far up the stair he's clear of the upper floor, which then stays whole to an eye behind his shoulder (m) */
const CLEAR_OF_IT = { from: 0.1, to: 0.8 };
/** where he's taken to be before he's anywhere: by the way in */
const NOWHERE = { x: 0, z: INSIDE.z };

/** The keep's inside built into `group`. */
export function* buildKeep(group: Node): Generator<void | PromiseLike<unknown>, Room, undefined> {
  const reached = (share: number) => {
    roomBuildShare.set('castleKeep', share);
    markRoom('castleKeep', 'scenery ' + Math.round(share * 100) + '%');
  };
  reached(0);
  void keepAhead();
  yield stoneAhead();
  const mats = castleMats(true);
  yield;
  const obstacles: Obstacle[] = [];
  const updaters: Updater[] = [], above: Updater[] = [];
  const shell = yield* buildShell(group, mats, obstacles);
  reached(0.2);
  yield;
  const seats: Room['seats'] = [];
  const yard = { group, mats, obstacles, updaters, seats };
  const { lamps, dough } = yield* furnish(yard, shell);
  yield;
  // Request the actual hall finishes (including the windows and lamps)
  // before building upstairs. Geometry is still merged before uploading.
  const ahead = RUST.bridge?.ahead;
  if (ahead) {
    const finishes = new Set<Material>();
    group.traverse((node) => {
      const mesh = node as Mesh;
      if (!mesh.isMesh) return;
      if (Array.isArray(mesh.material)) for (const part of mesh.material) finishes.add(part);
      else finishes.add(mesh.material);
    });
    for (const finish of finishes) {
      ahead.readyRigidMaterial(finish);
      yield;
    }
  }
  reached(0.35);
  yield* dress(yard, shell);
  reached(0.5);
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
  const linen = yield* furnishAbove({ group: up, mats, obstacles: upstairs, updaters: above, seats }, shell);
  for (const obstacle of upstairs) {
    obstacle.aloft = true;
    obstacles.push(obstacle);
  }
  reached(0.7);
  yield;
  onlyLargeCast(group);
  const tall = [group, up, shell.storey].flatMap((parent) => tallPieces(KEEP_PLAN, parent));
  const gathered = [...tall, ...[group, up, shell.storey].flatMap((parent) => gatherPlaces(KEEP_PLAN, parent))];
  // (the great chimney's breast rises through the gallery)
  obstacles.push({ x: -HALL.half + 0.12, z: 0, r: 0.6, h: 2, aloft: true });
  yield;
  const beasts = new Node();
  beasts.name = 'keep beasts';
  group.add(beasts);
  const hound = buildHound(beasts, mats, obstacles);
  keepApart(beasts);
  const relief = keepRelief();
  const wall = new Wall('village', Math.hypot(INSIDE.x + 1, INSIDE.z + 1));
  meetWalls(wall, shell.solids);
  for (const { geometry, at, name, aloft } of [...shell.offs, ...stair]) {
    const hull = hullOf(geometry);
    wall.addGeometry(hull.geometry, at, false, 'keep', hull.planes, name, aloft);
  }
  yield* wall.sealing(128);
  reached(0.85);
  yield;
  const company = new Company({ group, mats, obstacles, storey: shell.storey, dough, linen });

  const shown: Record<Side, boolean> = { north: true, south: true, west: true, east: true };
  const reveal = fading([shell.storey, ...Object.values(shell.inner), ...Object.values(shell.above)]);
  const walls = new InnerCut(KEEP_PLAN, [shell.inner, shell.above], tall, shell.corners);
  let roofed = true;
  let storeyed = true;
  /** whether the upper floor and the walls between the rooms are neither gone nor see-through */
  let solid = true;
  cullRooms(KEEP_PLAN, group, gathered, () => roofed && solid, () => walls.opened());
  const showSide = (side: Side, on: boolean): void => {
    shown[side] = on;
    shell.sides[side].visible = on;
  };
  const showRoof = (on: boolean): void => {
    roofed = on;
    shell.ceiling.visible = on;
  };
  const showStorey = (on: boolean): void => {
    storeyed = on;
    shell.storey.visible = on;
    showUpper(on);
  };
  const ladder = new RoomLadder(group);
  return {
    id: 'castleKeep', group, wall, obstacles, seats,
    get look() { return byTheHour(shell.glass, SKY); },
    byHour: 'windows',
    relief,
    update(dt, t) {
      const height = G.player?.obj?.position.y ?? 0;
      standAt(height);
      // Change storeys with the lamps dimmed, so the gallery never flashes on at the turn.
      const delta = height - relief.upper!.from;
      const strength = Maths.smoothstep(Math.abs(delta), 0, 0.87);
      const { x, z } = G.player?.obj?.position ?? NOWHERE;
      lamps.update(dt, x, z, delta >= 0, strength);
      for (const update of updaters) update(dt, t);
      // (the Marshal's fire throws its sparks into the air of the whole place: with the upper floor cut away they'd hang there)
      if (storeyed) for (const update of above) update(dt, t);
      hound.update(dt, t, company.update(dt, t));
      walls.step(dt);
      ladder.step();
    },
    cutAway(eye: Vec3, close?: boolean) {
      const outside = sidesPast(eye);
      for (const side of SIDES) if (shown[side] === outside[side]) showSide(side, !outside[side]);
      // (the roof only from under it; the upper floor with him on it, or from under it too; the walls between the rooms
      // whole on a floor that has its ceiling over it)
      const roof = !!close && eye.y < HALL.high;
      const him = G.player?.obj?.position;
      const stands = him?.y ?? 0;
      const share = shownFrom(stands, close ? Math.max(
        Maths.smoothstep(EYE_UNDER - eye.y, -0.4, 0.4), Maths.smoothstep(stands, CLEAR_OF_IT.from, CLEAR_OF_IT.to),
      ) : 0);
      // (both blend the walls: one at a time)
      if (share === 1 && close && him && viewMode() !== 'first') walls.look(eye, him, stands >= relief.upper!.from);
      else walls.whole();
      reveal(share);
      const storey = share > 0;
      solid = share === 1;
      if (roof !== roofed) showRoof(roof);
      if (storey !== storeyed) showStorey(storey);
      showUpper(storey);
      walls.show(storey, storey && roof, shown);
    },
    cutNow: () => [...SIDES.filter((side) => !shown[side]), ...(roofed ? [] : ['ceiling']), ...(storeyed ? [] : ['upper floor']), ...walls.now()],
    ghostNow: () => [],
    showSide() {},
    showAll() {
      for (const side of SIDES) showSide(side, true);
      walls.whole();
      reveal(1);
      solid = true;
      showRoof(true);
      showStorey(true);
      walls.show(true, true, shown);
    },
    *seatFolk() {
      yield* company.seating(KEEP_HANDS, KEEP_FOLK);
      yield* ladder.find();
    },
  };
}
