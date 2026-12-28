// The receiving bay belongs to the outer ward. Use the driver's moving bed
// for stowed pieces, then world coordinates at the moment of pickup. Neither
// a reload nor opening a conversation starts a second shipment.
import { Quat, Vec3 } from '../../engine/api/index.ts';
import { hourNow } from '../../game/clock';
import { G } from '../../state';
import { BayQueue } from './bayQueue';
import { bayWatch, EAST_POST, WEST_POST } from './bayWatch';
import type { Built, Seating } from './company';
import { GOODS, roundAt, type Goods } from './dayBook';
import { freight, TUB } from './freight';
import { DELIVERY } from './freightRoute';
import { lading } from './lading';
import { porters } from './porter';
import { CLERK, clerkAtScale, receiving } from './receiving';
import { atTail, BAY, startOf, unloading } from './unload';

/** Measurements for the studio use the same builder and the same clock input. */
export function* provisioners({ group, mats, obstacles }: Pick<Built, 'group' | 'mats' | 'obstacles'>) {
  const train = yield* freight(group, mats, obstacles);
  const bearers = yield* porters(group, mats);
  const watch = yield* bayWatch(group, mats);
  const hoist = receiving(group, mats);
  const clerk = yield* clerkAtScale(hoist.base, mats);
  const barrel = bearers.cargo.barrel.getObjectByName('rolling cask')!;
  const p = new Vec3(), rotation = new Quat(), tilt = new Quat(), axis = new Vec3(1, 0, 0);
  const halfTurn = new Quat().setFromAxisAngle(new Vec3(0, 1, 0), Math.PI);
  const staticPost = (x: number, z: number, r: number, h: number) =>
    obstacles.push({ x, z, r, h, aloft: false });
  staticPost(TUB.x, TUB.z, TUB.radius, TUB.high);
  staticPost(CLERK.x, CLERK.z, 0.28, 1.75);
  staticPost(BAY.x, BAY.z, 0.64, 2.69);
  staticPost(BAY.x - 1.44, BAY.z, 0.51, 1.3);
  for (const x of [WEST_POST, EAST_POST]) staticPost(x, BAY.bar, 0.125, 1.2);
  staticPost(WEST_POST - 0.632, BAY.bar + 0.532, 0.3, 1.77);
  watch.update(0, 0, 0);
  clerk.update(0, 0, 0, unloading(0, 0));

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

  const crew = bearers.crew.map(() => ({ x: 0, z: 0, r: 0.255, h: 1.79, moves: true, aloft: false }));
  let active = false;
  let last = -2;
  function step(dt: number, index: number, time: number) {
    const visible = time >= 0 && time < DELIVERY.gone;
    if (time === last && !dt) return;
    last = time;
    train.update(dt, time);
    if (active !== visible) {
      if (visible) obstacles.push(...crew);
      else for (const body of crew) {
        const i = obstacles.indexOf(body);
        if (i >= 0) obstacles.splice(i, 1);
      }
    }
    if (!visible && !active) return;
    active = visible;
    const job = unloading(index, Math.max(0, time));
    const { action: a, u, rejected } = job;
    watch.update(dt, time, job.gate);
    hoist.move(job);
    clerk.update(dt, time, index, job);
    const onCart = rejected && u > 55.35;
    const delivery = lading(job);
    bearers.pose(dt, time, visible ? delivery : null);
    for (const [i, body] of crew.entries()) {
      body.x = bearers.crew[i].position.x;
      body.z = bearers.crew[i].position.z;
    }
    train.bed.getWorldQuaternion(rotation);
    for (const load of GOODS) {
      const before = time < startOf(load);
      const carried = a.load === load && (rejected || job.down < 0.38);
      const shown = visible && (before || carried);
      bearers.cargo[load].visible = shown;
      if (shown && (before || onCart)) stow(load, time);
    }
  }
  for (const node of Object.values(bearers.cargo)) node.visible = false;
  return { step, bearers, train, hoist, clerk };
}

export type ReceivingDay = (dt: number) => void;

/** Use the same host half hour as the cellar. Inactive rooms need no catch-up steps. */
export function* receivingDay(built: Built): Seating<ReceivingDay> {
  const { step } = yield* provisioners(built);
  const queue = new BayQueue();
  return (dt: number) => {
    const { index, time, open } = roundAt(hourNow());
    const { x, z } = G.player.pos;
    const blocked = Math.abs(x - BAY.x) < 1.54 && Math.abs(z - BAY.bar + 0.36) < 1.16;
    step(dt, index, queue.sample(open ? time : -1, blocked));
  };
}
