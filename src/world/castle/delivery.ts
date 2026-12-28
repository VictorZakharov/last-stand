// The receiving bay belongs to the outer ward. Use the driver's moving bed
// for stowed pieces, then world coordinates at the moment of pickup. Neither
// a reload nor opening a conversation starts a second shipment.
import { COURT } from '../../data/castlePlan';
import { Quat, Vec3 } from '../../engine/api/index.ts';
import { hourNow } from '../../game/clock';
import { G } from '../../state';
import { armouryFreight } from './armouryFreight';
import { caravanRound, closedFor, returningToYard } from './bayQueue';
import { barStops, bayWatch, EAST_POST, WEST_POST } from './bayWatch';
import type { Built, Seating } from './company';
import { GOODS, type Goods } from './dayBook';
import { freight, TUB } from './freight';
import { DELIVERY } from './freightRoute';
import { staffBlock, waterBrake } from './freightTraffic';
import { millVisit, WRITING } from './inspection';
import { lading, YARD_POSTS, YARD_WORK_END } from './lading';
import { porters, type PorterMark } from './porter';
import { addMillStops } from './porterMill';
import { receiptSounds } from './receiptSounds';
import { CLERK, clerkAtScale, DESK, receiving } from './receiving';
import type { DoorWatch } from './sentry';
import { atTail, BAY, startOf, unloading } from './unload';
import { YardShift } from './yardShift';

/** Measurements for the studio use the same builder and the same clock input. */
export function* provisioners({ group, mats, obstacles }: Pick<Built, 'group' | 'mats' | 'obstacles'>) {
  const train = yield* freight(group, mats, obstacles);
  const bearers = yield* porters(group, mats);
  const fitChest = armouryFreight(bearers.cargo.chest, mats);
  const watch = yield* bayWatch(group, mats);
  const hoist = receiving(group, mats);
  const clerk = yield* clerkAtScale(hoist.base, mats, train.driver);
  const barrel = bearers.cargo.barrel.getObjectByName('rolling cask')!;
  const p = new Vec3(), rotation = new Quat(), tilt = new Quat(), axis = new Vec3(1, 0, 0);
  const halfTurn = new Quat().setFromAxisAngle(new Vec3(0, 1, 0), Math.PI);
  const staticPost = (x: number, z: number, r: number, h: number) =>
    obstacles.push({ x, z, r, h, aloft: false });
  staticPost(TUB.x, TUB.z, TUB.radius, TUB.high);
  addMillStops(obstacles);
  for (const side of [-1, 1]) staticPost(WRITING.x, WRITING.z + side * 0.167, 0.226, 1.05);
  const scribe = staffBlock(obstacles, 0.28, 1.75);
  staticPost(BAY.x, BAY.z, 0.64, 2.69);
  for (const z of [-0.39, 0, 0.39]) staticPost(DESK.x + 0.03, DESK.z + z, 0.25, 1.3);
  for (const x of [WEST_POST, EAST_POST]) staticPost(x, BAY.bar, 0.125, 1.2);
  staticPost(WEST_POST - 0.632, BAY.bar + 0.532, 0.3, 1.77);
  const bar = barStops(obstacles);
  const carried = staffBlock(obstacles, 0.276, 1.34);
  const crew = bearers.crew.map(() => staffBlock(obstacles, 0.255, 1.79));

  function stow(load: Goods, time: number) {
    const node = bearers.cargo[load];
    const deck = atTail(load, time);
    train.bed.localToWorld(p.set(-deck.x, deck.y, -deck.z));
    node.position.copy(p);
    node.quaternion.copy(rotation);
    if (load === 'chest') node.quaternion.multiply(halfTurn);
    else if (load === 'barrel') barrel.rotation.x = deck.roll;
    else node.quaternion.multiply(tilt.setFromAxisAngle(axis, -Math.atan(0.06)));
  }

  let asleep = 0;
  const rustle = receiptSounds();
  function step(dt: number, index: number, time: number, clock = time, marks?: PorterMark[], moving = false) {
    const visible = time >= DELIVERY.begins && time < DELIVERY.gone;
    const job = unloading(index, time);
    const delivery = lading(job);
    // Keep walking and grinding at the full rate, even between deliveries.
    const working = !marks && (millVisit(time) || delivery.crew?.some(place => place.mill));
    if (!visible && time >= YARD_WORK_END && !working && !train.root.visible && !moving && dt > 0) {
      asleep += dt;
      if (asleep < 1 / 12) return;
      dt = asleep;
    }
    asleep = 0;
    train.update(dt, time, index);
    fitChest(index);
    const { action: a, u, rejected } = job;
    watch.update(dt, clock, job.gate, job.crank);
    bar(job.gate);
    hoist.move(job);
    clerk.update(dt, clock, index, job, time, marks?.[2]);
    rustle(time, job.brokenSeal, clerk.root.position);
    scribe(clerk.root.position, clerk.root.visible);
    const onCart = rejected && u > 55.35;
    delivery.x += job.slide;
    if (marks) delivery.crew = marks;
    if (job.catchGrip) delivery.catcher = { handle: hoist.handle, grip: job.catchGrip };
    bearers.pose(dt, clock, delivery);
    for (const [i, block] of crew.entries()) block(bearers.crew[i].position, bearers.crew[i].visible);
    carried(a, visible && a.lift > 0);
    train.bed.getWorldQuaternion(rotation);
    for (const load of GOODS) {
      const before = time < startOf(load);
      const carried = a.load === load && (rejected || u < 43);
      const shown = visible && (before || carried);
      bearers.cargo[load].visible = shown;
      if (shown && (before || onCart)) stow(load, time);
    }
  }
  for (const node of Object.values(bearers.cargo)) node.visible = false;
  step(0, 0, DELIVERY.gone);
  return { step, bearers, train, hoist, clerk };
}

export type ReceivingDay = (dt: number) => void;

/** Use the same host half hour as the cellar. Inactive rooms need no catch-up steps. */
export function* receivingDay(built: Built, door?: DoorWatch): Seating<ReceivingDay> {
  const { step } = yield* provisioners(built);
  const shift = door && new YardShift(door, [...YARD_POSTS, { ...CLERK, yaw: Math.PI / 2, floor: COURT }]);
  let last = -Infinity, clock = -Infinity;
  return (dt: number) => {
    const hour = hourNow();
    if (dt === 0 && last === G.time && clock === hour) return;
    last = G.time;
    clock = hour;
    const { x, z } = G.player.pos;
    const blocked = Math.abs(x - BAY.x) < 1.54 && Math.abs(z - BAY.bar + 0.36) < 1.16;
    if (shift && !shift.ready && returningToYard()) shift.rejoin();
    const round = caravanRound(hour, blocked, shift && !shift.ready ? 'awaitCrew' : waterBrake);
    const marks = shift?.update(dt, hour, closedFor(round));
    step(dt, round.index, round.open && !marks ? round.time : DELIVERY.gone, G.time, marks, shift?.moving);
  };
}
