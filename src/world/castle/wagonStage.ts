import { roadBeacons, roadTrees } from '../../data/wagonWoods';
import { roadsideStops } from '../../data/wagonStops';
import { GOODS } from './dayBook';
import { freight } from './porterCargo';
import { atTail } from './unload';
import { keepOnRoad, roadClearance, roadX, roadSlope, WAGON_END, WAGON_START } from '../../data/wagon';
import { Node } from '../../engine/api/index.ts';
import { donkeySteps } from '../../entities/models/donkey';
import { askDonkey } from '../../entities/models/donkeyParts';
import type { Obstacle } from '../../types';
import { keepApart, type Room } from '../rooms';
import { hourNow } from '../../game/clock';
import { lookAt, VILLAGE_ENV } from '../villageLook';
import { buildHourSky } from '../villageSky';
import { buildWagonRoad } from '../wagonRoad';
import { roadElder } from '../wagonElder';
import { woodlandLife } from '../roadWildlife';
import { forestVisit } from '../forestVisit';
import { groundHeight } from '../ground';
import { G } from '../../state';
import { donkeySounds, ravenLift } from '../../core/sounds/highroad';
import { wagonOdo } from '../wagonOdo';
import type { EscortThanks } from './bayQueue';
import { FloorWall } from './floorWall';
import { folkSteps } from './folk';
import { freightCart, CART } from './freightCart';
import { freightDriver } from './freightDriver';
import { merchantLooks } from './freightMerchant';
import { MERCHANTS } from './freightOrigins';
import { CART_TUGS } from './freightStrap';
import { trainObstacles } from './freightTraffic';
import { framed } from './joinery';
import { castleMats } from './mats';
import { SUPPLY_POST } from './outfit';


class Verge extends FloorWall {
  override keepIn(p: { x: number; z: number }, r: number) { keepOnRoad(p, r); }
  override standsIn(x: number, z: number, radius: number, tolerance: number) {
    const p = { x, z };
    keepOnRoad(p, radius);
    return Math.hypot(p.x - x, p.z - z) < tolerance;
  }
  override reachAt(x: number, z: number) {
    return Math.hypot(x, z) + roadClearance(x, z);
  }
  override get near() { return 1.9; }
}

export interface WagonStage extends Room {
  forest: ReturnType<typeof forestVisit> extends Generator<unknown, infer T> ? T : never;
  readonly driver: Node;
  greeter: ReturnType<typeof wagonOdo> extends Generator<unknown, infer T> ? T : never;
  conversation(cue?: EscortThanks): void;
  drive(z: number, dt: number, elapsed: number, waitFor?: { x: number; z: number } | null, fresh?: boolean): void;
  onFoot(): void;
}

export function* wagonStage(group: Node): Generator<void | PromiseLike<unknown>, WagonStage, undefined> {
  const waiting = askDonkey(CART_TUGS.x);
  const wall = new Verge(147, 147);
  wall.seal();
  const obstacles: Obstacle[] = [...roadTrees, ...roadBeacons].map(o => ({ ...o, h: 3.4, aloft: false }));
  const sky = buildHourSky();
  sky.mesh.position.z = (WAGON_START + WAGON_END) / 2;
  function light() {
    const hour = hourNow();
    const view = lookAt(hour);
    const look = { ...view, env: VILLAGE_ENV, fog: { ...view.fog, far: Math.min(79, view.fog.far) } };
    sky.set(hour, look);
    return look;
  }
  light();
  group.add(sky.mesh);
  keepApart(sky.mesh);
  const { relief, floor, detail } = buildWagonRoad(group);
  yield;
  const forest = yield* forestVisit(group, (x, z) => floor(x - roadX(z), z));
  obstacles.push(...roadsideStops());
  const wildlife = yield* woodlandLife(group, obstacles, ravenLift, detail.wildlife);
  const visit = yield* roadElder(group);
  const odo = yield* wagonOdo(group);
  let talk: EscortThanks | undefined;
  function conversation(cue?: EscortThanks) {
    if (talk !== cue) talk?.stop?.();
    talk = cue;
    if (!cue) odo.dismiss();
  }
  const driver = yield* folkSteps(MERCHANTS[0].role, undefined, SUPPLY_POST);
  yield waiting;
  const donkey = yield* donkeySteps(CART_TUGS.x);
  const listen = donkeySounds('wagon', group.position);
  const dress = yield* merchantLooks(driver, donkey);
  dress(MERCHANTS[0]);
  const root = new Node();
  root.name = 'Last Wagon';
  group.add(root);
  root.add(donkey.root);
  const mats = castleMats();
  const cart = freightCart(root, mats, donkey);
  const lead = freightDriver(root, mats, donkey, driver, cart.bed);
  const occupy = trainObstacles(obstacles, donkey.root, driver.root, cart.bed);
  // Use the receiving crew's real pieces and roller coordinates. The same
  // consignment is on Rowan's cart as the guard comes to inspect it.
  const load = framed(cart.bed, 0, 0, 0);
  load.name = 'Infirmary stores';
  for (const name of GOODS) {
    const piece = freight(load, mats, name);
    const deck = atTail(name, -30);
    piece.root.position.set(-deck.x, deck.y, -deck.z);
    if (name === 'chest') piece.root.rotation.y = Math.PI;
    else if (piece.roll) piece.roll.rotation.x = deck.roll;
    else piece.root.rotation.x = -Math.atan(0.06);
  }
  // The room finish otherwise takes the hair, supplies and wheels off their
  // moving parents, and leaves their shadows at the departure point.
  keepApart(root);
  root.traverse(part => { part.userData.noBake = true; });
  let lastZ = WAGON_START, lastX = roadX(lastZ), travel = 0;
  function roll(ax: number, az: number, yaw: number, curve: number, dt: number, elapsed: number,
    fresh: boolean, waitFor?: { x: number; z: number } | null) {
    const x = ax - CART.axle * Math.sin(yaw), nose = az - CART.axle * Math.cos(yaw);
    const step = fresh ? 0 : Math.hypot(ax - lastX, az - lastZ);
    lastX = ax;
    lastZ = az;
    travel = fresh ? 0 : travel + step;
    const speed = dt ? step / dt : 0;
    const bend = Math.atan(-CART.axle * curve);
    donkey.root.position.set(x, 0, nose);
    donkey.root.rotation.y = yaw + bend * 0.25;
    if (fresh) donkey.placed();
    donkey.pose(dt, { speed: speed * Math.hypot(1, curve * CART.axle), bend: bend * 0.55,
      led: Math.min(1, speed * 2), graze: 0, look: null });
    listen(donkey.legs, donkey.root.position, fresh);
    // Stay in the walking portion of the driver's routine even on a long fight.
    cart.draw(0, travel, yaw, donkey.saddle() * Math.min(1, speed), 0, 0);
    lead(elapsed % 40, dt, { ax, az, x, z: nose, yaw, curve, distance: travel, speed }, fresh, elapsed, waitFor, talk);
    donkey.root.updateWorldMatrix(true, false);
    driver.root.updateWorldMatrix(true, false);
    cart.bed.updateWorldMatrix(true, false);
    occupy(true);
  }
  function drive(z: number, dt: number, elapsed: number, waitFor?: { x: number; z: number } | null, fresh = false) {
    root.visible = true;
    const slope = roadSlope(z);
    const curve = (roadSlope(z - 0.01) - roadSlope(z + 0.01)) / 0.02 / Math.hypot(1, slope) ** 3;
    roll(roadX(z), z, Math.PI + Math.atan(slope), curve, dt, elapsed, fresh, waitFor);
  }
  function onFoot() {
    conversation();
    root.visible = false;
    occupy(false);
  }
  onFoot();
  return {
    id: 'wagon', group, wall, obstacles, seats: [], driver: driver.root,
    get look() { return light(); }, byHour: 'sky', drive, onFoot,
    relief, greeter: odo, conversation, forest,
    update(dt, t) {
      sky.update(dt, t);
      visit(dt, t, forest.peaceful);
      if (G.player) wildlife(dt, t, G.player.pos, root.visible ? donkey.root.position : undefined, groundHeight, G.enemies);
    },
    cutAway() {}, cutNow: () => [], ghostNow: () => [], showSide() {}, showAll() {},
  };
}
