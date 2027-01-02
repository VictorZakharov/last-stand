// The inside of Highwarden's keep put together as a place (data/houses/castleKeep.ts), a chunk of its own that
// world/houses/castleKeep.ts fetches as it's first asked for: its shell (keep.ts), what stands in it (keepRooms.ts), and
// its folk and the hound (company.ts, hound.ts). Two floors: a body's on the one his feet are at (`standAt`, each frame). Lit by its fires and candles, and by the hour through its lancets.
import { HALL, INSIDE, KEEP_FOLK, KEEP_HANDS, UPPER } from '../../data/castleKeep';
import { KEEP_PLAN } from '../../data/castleRooms';
import { viewMode } from '../../core/renderer';
import { RUST } from '../../engine';
import { Maths, Node, type Box3, type Material, type Mesh, type Vec3 } from '../../engine/api/index.ts';
import { G } from '../../state';
import { hourNow } from '../../game/clock';
import type { Obstacle } from '../../types';
import { showUpper, standAt } from '../ground';
import { hullOf } from '../hull';
import type { Updater } from '../propKit';
import { pieceIn } from '../pieceNamed';
import { markRoom, roomBuildShare } from '../roomMarks';
import { RoomLadder } from '../roomLadder';
import { keepApart, type Room } from '../rooms';
import { FloorWall } from './floorWall';
import { keepAhead, stoneAhead } from './ahead';
import { armourDetail } from './armourDetail';
import { kitchenDelivery } from './cellarDeliveryLift';
import { Company } from './company';
import { cutClothes, finishClothes } from './clothes';
import { dressAhead, takeDecor, withDecor, type Stock } from './decorAhead';
import { decorAhead } from './wardPrep';
import { greatStair } from './greatStair';
import { buildHound } from './hound';
import { buildShell } from './keep';
import { InnerCut } from './innerCut';
import { furnish } from './keepRooms';
import { castingSteps } from './kit';
import { castleMats } from './mats';
import { SIDES, type Side } from './outerWalls';
import { gatherPlacesSteps, tallPiecesSteps } from './roomed';
import { cullRooms } from './roomSight';
import { dressWalls } from './roomWalls';
import { byTheHour, meetWalls, sidesPast } from './shellShown';
import { HallDoor } from './hallDoor';
import { hallWatch } from './hallWatch';
import { fading, shownFrom } from './stairFade';
import { keepRelief } from './storey';
import { keepMap } from './map/keepMaps';
import { furnishAbove } from './upperRooms';
import { boardAhead } from './boardAhead';

export function indoorAhead(): void {
  void boardAhead();
}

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
  cutClothes(true);
  const board = boardAhead();
  decorAhead();
  void keepAhead();
  yield stoneAhead();
  pieceIn('keep materials');
  const mats = castleMats(true);
  yield;
  const obstacles: Obstacle[] = [];
  const updaters: Updater[] = [], above: Updater[] = [];
  pieceIn('keep shell');
  const shell = yield* buildShell(group, mats, obstacles);
  reached(0.2);
  yield;
  const seats: Room['seats'] = [];
  const yard = { group, mats, obstacles, updaters, seats };
  pieceIn('keep unpack');
  const stock: Stock = new Map();
  yield* takeDecor(yard, stock);
  pieceIn('keep wall finishes');
  const beforeWalls = stock.size;
  yield* withDecor(yard, stock, 'walls', dressWalls(shell, group, mats));
  markRoom('castleKeep', 'wall finishes from worker ' + (beforeWalls - stock.size));
  yield;
  pieceIn('keep unpack');
  yield* takeDecor(yard, stock);
  const initial = stock.size;
  pieceIn('keep furnish');
  const { lamps, dough } = yield* withDecor(yard, stock, 'hall', furnish(yard, shell));
  markRoom('castleKeep', 'hall furnishings from worker ' + (initial - stock.size));
  yield;
  // Request the actual hall finishes (including the windows and lamps)
  // before building upstairs. Geometry is still merged before uploading.
  pieceIn('keep finishes');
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
  pieceIn('keep dress');
  yield* dressAhead(yard, shell, stock);
  reached(0.5);
  yield;
  // (what stands below is walked round there alone, and what's above up there)
  for (const obstacle of obstacles) obstacle.aloft ??= false;
  const up = new Node();
  up.name = 'keep upper rooms';
  up.position.y = UPPER.top;
  shell.storey.add(up);
  pieceIn('keep stairs');
  const beforeStairs = stock.size;
  const stair = yield* withDecor(yard, stock, 'knights', greatStair(yard));
  yield;
  markRoom('castleKeep', 'stair furnishings from worker ' + (beforeStairs - stock.size));
  const upstairsStock = stock.size;
  const upstairs: Obstacle[] = [];
  pieceIn('keep upstairs');
  if (board) yield board;
  const linen = yield* furnishAbove({ group: up, mats, obstacles: upstairs, updaters: above, seats }, shell, stock);
  markRoom('castleKeep', 'upstairs furnishings from worker ' + (upstairsStock - stock.size));
  for (const obstacle of upstairs) {
    obstacle.aloft = true;
    obstacles.push(obstacle);
  }
  reached(0.7);
  yield;
  pieceIn('keep gather');
  const overhead: Node[] = [];
  yield* castingSteps(group, overhead);
  yield;
  const parents = [group, up, shell.storey];
  const boxes = new Map<Node, Box3>();
  const tall = [];
  for (const parent of parents) tall.push(...(yield* tallPiecesSteps(KEEP_PLAN, parent, boxes)));
  yield;
  const gathered = [...tall];
  for (const parent of parents) gathered.push(...(yield* gatherPlacesSteps(KEEP_PLAN, parent, boxes)));
  // (the great chimney's breast rises through the gallery)
  obstacles.push({ x: -HALL.half + 0.12, z: 0, r: 0.6, h: 2, aloft: true });
  yield;
  pieceIn('keep hound');
  const beasts = new Node();
  beasts.name = 'keep beasts';
  group.add(beasts);
  const hound = yield* buildHound(beasts, mats, obstacles);
  keepApart(beasts);
  yield;
  pieceIn('keep walls');
  const relief = keepRelief();
  const wall = new FloorWall(Math.hypot(INSIDE.x + 1, INSIDE.z + 1), INSIDE.x + 0.5);
  meetWalls(wall, shell.solids);
  yield;
  let hulls = 0;
  for (const { geometry, at, name, aloft } of [...shell.offs, ...stair]) {
    const hull = hullOf(geometry);
    wall.addGeometry(hull.geometry, at, false, 'keep', hull.planes, name, aloft);
    if (++hulls % 8 === 0) yield;
  }
  yield;
  yield* wall.sealing(128);
  reached(0.85);
  yield;
  pieceIn('keep hall watch');
  const hallDoor = new HallDoor();
  const company = new Company({ group, mats, obstacles, storey: shell.storey, dough, linen,
    hallDoor, swing: shell.swing });
  const tend = yield* hallWatch(group, mats, obstacles, shell.sides.south, hallDoor);
  yield;
  pieceIn('keep culling');

  const shown: Record<Side, boolean> = { north: true, south: true, west: true, east: true };
  const reveal = fading([shell.storey, ...Object.values(shell.inner), ...Object.values(shell.above)]);
  const walls = yield* InnerCut.build(KEEP_PLAN, [shell.inner, shell.above], tall, shell.corners);
  yield;
  let roofed = true;
  let storeyed = true;
  /** whether the upper floor and the walls between the rooms are neither gone nor see-through */
  let solid = true;
  cullRooms(KEEP_PLAN, group, gathered, () => roofed && solid, () => walls.opened());
  const showSide = (side: Side, on: boolean): void => {
    shown[side] = on;
    shell.sides[side].visible = on;
    if (side === 'south') company.showVestibule(on);
  };
  const showRoof = (on: boolean): void => {
    roofed = on;
    shell.ceiling.visible = on;
    for (const part of overhead) part.visible = on;
  };
  const showStorey = (on: boolean): void => {
    storeyed = on;
    shell.storey.visible = on;
    showUpper(on);
  };
  pieceIn('keep ladder');
  const ladder = new RoomLadder(group);
  /** how much of the upper floor is there, as he's seen */
  let upper = 1;
  /** a floor drawn from above for the minimap: no roof, every wall whole, nobody in it, the upper floor its own picture's */
  const drawnWhole = (floor: number, draw: () => void): void => {
    const [sides, roof, storey, whole] = [{ ...shown }, roofed, storeyed, solid];
    for (const side of SIDES) showSide(side, true);
    walls.held(() => {
      showRoof(false);
      showStorey(floor > 0);
      reveal(1);
      walls.show(true, floor > 0, shown);
      beasts.visible = false;
      try { company.leftOut(draw); }
      finally {
        beasts.visible = true;
        for (const side of SIDES) showSide(side, sides[side]);
        showRoof(roof);
        showStorey(storey);
        reveal(upper);
        solid = whole;
      }
    });
    walls.show(storeyed, storeyed && roofed, shown);
  };
  pieceIn('keep ready');
  return {
    id: 'castleKeep', group, wall, obstacles, seats,
    get look() { return byTheHour(shell.glass, SKY); },
    byHour: 'windows',
    map: keepMap({ drawnWhole }),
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
      tend(dt, t);
      if (!shown.south) company.showVestibule(false);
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
      reveal(upper = share);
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
      reveal(upper = 1);
      solid = true;
      showRoof(true);
      showStorey(true);
      walls.show(true, true, shown);
    },
    *seatFolk() {
      try { yield* company.seating(KEEP_HANDS, KEEP_FOLK); }
      finally { finishClothes(true); }
      updaters.push(yield* kitchenDelivery(group, mats, obstacles));
      const detail = yield* armourDetail(yard);
      updaters.push((dt, t) => detail(dt, t, hourNow()));
      yield* ladder.find();
    },
  };
}
