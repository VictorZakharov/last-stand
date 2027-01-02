// Highwarden's supply run. The village donkey and its harness are the ones
// from Odo's sword run (#1706). The route, bodywork and keeper are the ward's.
import { deliveryTime, rowanThanks } from './bayQueue';
import { COURT } from '../../data/castlePlan';
import { Node, Quat, Vec3 } from '../../engine/api/index.ts';
import { circle, torus } from '../../engine/api/shapes/index.ts';
import { donkeySteps, type Donkey } from '../../entities/models/donkey';
import { NECK, onHead } from '../../entities/models/donkeyForm';
import { askDonkey } from '../../entities/models/donkeyParts';
import { markRoom } from '../roomMarks';
import { G } from '../../state';
import { donkeySounds } from '../../core/sounds/highroad';
import type { Obstacle } from '../../types';
import { clamp, smooth } from '../../util';
import { groundHeight } from '../ground';
import { keepApart } from '../rooms';
import { folkSteps, type Body } from './folk';
import { CART, freightCart } from './freightCart';
import { freightDriver } from './freightDriver';
import { merchantLooks } from './freightMerchant';
import { MERCHANTS, merchantFor } from './freightOrigins';
import { DELIVERY, freightAt, gateHeight, TUB } from './freightRoute';
import { CART_TUGS } from './freightStrap';
import { freightTalk } from './freightTalk';
import { trainObstacles } from './freightTraffic';
import { BRIDGE } from './gate';
import { framed } from './joinery';
import { add } from './kit';
import type { CastleMats } from './mats';
import { SUPPLY_POST } from './outfit';
import { passWatch, WATCHMAN } from './passWatch';
import { coopered } from './stores';
import { easeIn, startOf } from './unload';

export interface Freight {
  root: Node;
  driver: Body;
  bed: Node;
  /** Seconds relative to the bell. The approach begins a minute earlier. */
  update(dt: number, time: number, index?: number): void;
}

/** The centre of the lips, in the actual head bone's frame. */
export const LIP = new Vec3(...onHead(0, 0.337, 0.0745)).sub(new Vec3(...NECK[2]));
export { TUB };

function watering(parent: Node, mats: CastleMats, donkey: Donkey) {
  const tub = framed(parent, TUB.x, COURT, TUB.z);
  tub.name = 'donkey tub';
  coopered(tub, mats, [[0.164, 0], [0.19, 0.19], [TUB.radius, TUB.high]], 0, 0, 0,
    { hoops: [0.054, 0.299], broad: 0.031, wood: mats.planks, iron: mats.iron, staves: 18, thick: 0.018 });
  add(tub, circle(0.181, 24).rotateX(-Math.PI / 2), mats.pool, 0, TUB.water, 0).name = 'donkey water';
  const waves = [0, 0.5].map(() => {
    const wave = add(tub, torus(1, 0.024, 5, 28).rotateX(Math.PI / 2), mats.pool);
    wave.visible = false;
    keepApart(wave);
    return wave;
  });
  const head = donkey.bone('head'), neck = donkey.bone('neck');
  const swivel = new Quat(), pitch = new Vec3(1, 0, 0), up = new Vec3(0, 1, 0);
  const mouth = new Vec3(), pivot = new Vec3();
  return (t: number, drink: number) => {
    // Turn at the withers to drink on the far side. The tub is outside
    // the path of the forefeet when the driver starts the turn home.
    if (drink > 0) {
      neck.quaternion.premultiply(swivel.setFromAxisAngle(up, -0.865 * drink));
      neck.updateWorldMatrix(true, true);
    }
    const weight = smooth(clamp((drink - 0.9) * 10, 0, 1));
    // The neck, not a moving tub, takes up the last few millimetres of each
    // swallow. Keep the lips just through the surface and the nostrils dry.
    if (weight) {
      head.localToWorld(mouth.copy(LIP));
      const dy = mouth.y - (COURT + TUB.water - 0.008 + Math.sin(t * 7.2) * 0.003);
      neck.getWorldPosition(pivot);
      const arm = Math.max(0.2, Math.hypot(pivot.x - mouth.x, pivot.z - mouth.z));
      neck.quaternion.multiply(swivel.setFromAxisAngle(pitch, weight * clamp(dy / arm, -0.09, 0.09)));
      neck.updateWorldMatrix(true, true);
      tub.worldToLocal(head.localToWorld(mouth.copy(LIP)));
    }
    waves.forEach((wave, k) => {
      wave.visible = !!weight && mouth.y < TUB.water;
      if (!wave.visible) return;
      const u = (t * 0.92 + k * 0.5) % 1;
      const radius = 0.025 + 0.093 * u;
      wave.scale.set(radius, 0.11 * Math.sin(u * Math.PI), radius);
      wave.position.set(mouth.x, TUB.water - 0.0006, mouth.z);
    });
  };
}

/** A loaded approach, quiet stand at the drinking tub and empty return. */
export function* freight(parent: Node, mats: CastleMats, obstacles?: Obstacle[]):
  Generator<void | PromiseLike<unknown>, Freight, undefined> {
  const waiting = askDonkey(CART_TUGS.x);
  const driver = yield* folkSteps(MERCHANTS[0].role, undefined, SUPPLY_POST);
  markRoom('castle', 'driver seated');
  yield waiting;
  markRoom('castle', 'cart harness joined');
  const donkey = yield* donkeySteps(CART_TUGS.x);
  const footsteps = donkeySounds('castle');
  const dress = yield* merchantLooks(driver, donkey);
  const root = new Node();
  root.name = 'supply train';
  parent.add(root);
  root.add(donkey.root);
  const cart = freightCart(root, mats, donkey);
  yield;
  const chat = freightTalk(driver);
  const lead = freightDriver(root, mats, donkey, driver, cart.bed, chat.pose);
  const ear = donkey.bone('earR'), thud = startOf('chest') + 24.15;
  const water = watering(parent, mats, donkey);
  const tail = ['tail', 'tailMid', 'tailTip'].map(name => donkey.bone(name));
  yield;
  const watch = passWatch(parent, yield* folkSteps('guard', undefined, 4));
  obstacles?.push({ ...WATCHMAN, r: 0.3, h: 1.83, aloft: false });
  const bars = parent.getObjectByName('main gate bars');
  const occupy = obstacles && trainObstacles(obstacles, donkey.root, driver.root, cart.bed);
  keepApart(root);
  root.visible = false;
  let previous = -Infinity;
  if (import.meta.env.DEV) root.userData.draft = { donkey, driver };

  function update(dt: number, t: number, index = 0): void {
    const merchant = merchantFor(index);
    if (root.userData.merchant !== merchant) {
      chat.clear();
      dress(merchant);
      root.userData.merchant = merchant;
    }
    // Keep the cart's pitch and the donkey's stride on a camera refresh.
    if (dt === 0 && t === previous && root.visible) return;
    watch(dt, t);
    if (bars) {
      const hero = G.player?.pos;
      const occupied = hero && Math.abs(hero.x - bars.position.x) < 2.3 && hero.z > bars.position.z - 0.62
        && hero.z < BRIDGE.centre + BRIDGE.span / 2 && (G.player.obj?.position.y ?? 0) < 2.1;
      // A pedestrian approaches from the bridge too. The guard checks
      // an escorted load first. Never lock a trailing visitor outside.
      const arriving = deliveryTime();
      const leaving = hero && Math.abs(hero.x - bars.position.x) < 1.9 &&
        hero.z > bars.position.z - 4.7 && hero.z < bars.position.z && (G.player.obj?.position.y ?? 0) < 2.1;
      const letIn = (occupied || leaving) && (arriving === undefined || arriving >= DELIVERY.admitted);
      const height = gateHeight(t, bars.position.y, dt, !!occupied);
      bars.position.y = letIn ? Math.max(height, Math.min(2.64, bars.position.y + dt * 1.55)) : height;
    }
    if (t < DELIVERY.begins || t >= DELIVERY.gone) {
      if (root.visible) {
        chat.clear();
        water(0, 0);
        occupy?.(false);
      }
      root.visible = false;
      previous = -Infinity;
      return;
    }
    const fresh = previous < DELIVERY.begins || t < previous || Math.abs(t - previous) > 0.3;
    // Read actual travel, including a yield to a water carrier. A stopped
    // team can still breathe and set its remaining raised hoof down.
    const rate = fresh ? 1 : dt > 0 ? clamp((t - previous) / dt, 0, 1) : 0;
    previous = t;
    root.visible = true;
    const p = freightAt(t);
    const { x, z, yaw, ax, az, distance, curve } = p;
    const bend = Math.atan2(curve * -CART.axle, 1);
    const slope = Math.sin(yaw), across = Math.cos(yaw);
    const left = groundHeight(ax + across * CART.track, az - slope * CART.track);
    const right = groundHeight(ax - across * CART.track, az + slope * CART.track);
    const axle = (left + right) / 2;
    const bank = Math.atan2(left - right, 2 * CART.track);
    const hoof = groundHeight(x, z);
    // Carry the trunk parallel to the ramp. On level ground the village
    // walk already leaves enough knee bend. On a tight turn its outside
    // pair has further to reach as the cart swings past the inside foot.
    const way = yaw + 0.25 * bend;
    const dx = Math.sin(way) * 0.4, dz = Math.cos(way) * 0.4;
    const rise = groundHeight(x + dx, z + dz) - groundHeight(x - dx, z - dz);
    const hock = 0.032 * smooth(clamp(Math.abs(bend), 0, 1));
    donkey.root.position.set(x, hoof - hock, z);
    donkey.root.rotation.set(-Math.atan2(rise, 0.8), way, 0, 'YXZ');
    if (fresh) donkey.placed();
    const sip = t - (t < 110 ? 52 : 157);
    const drink = smooth(clamp(Math.min(sip, 9 - sip) / 1.7, 0, 1));
    const speed = rate * p.speed * Math.hypot(1, curve * CART.axle);
    donkey.pose(fresh && drink ? 3 : dt,
      { speed, bend: bend * 0.55, led: Math.min(1, Math.abs(speed) * 2), graze: 0.635 * drink, look: null });
    footsteps(donkey.legs, donkey.root.position, fresh);
    // The crate hits the pan. Swivel the near ear back towards the cart
    // after a short reaction, then let the donkey resume listening at rest.
    const listen = easeIn(t - thud, 0.08, 0.32) * easeIn(t - thud, 0.98, 0.49);
    if (listen > 0) {
      const { x, y, z } = ear.rotation;
      ear.rotation.set(x + (-0.49 - x) * listen, y + (-1.35 - y) * listen, z + (0.355 - z) * listen);
      ear.updateWorldMatrix(false, true);
    }
    // The hitched donkey has less room to swat flies. Keep the small
    // flicks and the lag at the tip but ease out of a big swish before
    // the tuft reaches a shaft, especially on the inside of a bend.
    const limit = 0.27 - 0.12 * Math.abs(bend);
    for (const bone of tail) bone.rotation.z = limit * Math.tanh(bone.rotation.z / limit);
    tail[0].rotation.x = 0.19 * Math.tanh(tail[0].rotation.x / 0.19);
    tail[0].updateWorldMatrix(false, true);
    water(t, drink);
    // The bed stays level at the stop so the parcels sit on it throughout
    // unloading. The two shaft ends still flex separately with each breath.
    const pace = Math.min(1, Math.abs(speed) / 0.9);
    const bump = pace * (0.003 * Math.sin(distance * 5.1) + 0.002 * Math.sin(distance * 11.7 + 1));
    cart.draw(axle, distance, yaw, hoof - axle + donkey.saddle() * pace + bump, bank, t);
    // The escort can lag behind even after the bend. Distinguish this
    // pause from the scheduled stop to talk to the gate guard.
    const escorted = deliveryTime() !== undefined;
    const thanks = escorted && index === 0 ? rowanThanks : undefined;
    const waiting = !thanks && escorted && t < 0 ? (dt && rate < 0.5 ? G.player.pos : null) : undefined;
    chat.step(dt, t, merchant, escorted, fresh);
    lead(t, dt, p, fresh, undefined, waiting, thanks);
    occupy?.(true);
  }
  return { root, bed: cart.bed, driver, update };
}
