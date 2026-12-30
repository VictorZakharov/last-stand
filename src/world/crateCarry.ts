// The crate carried by the two men between them (world/swordPickup.ts): by its ropes, one each side, over the yard; and
// by its ends through Odo's narrow door, the one ahead going backwards. The crate goes its own way (`Leg`, run by the
// pickup), and each man's feet and hands follow it, so neither is ever a step off the other.
import { clamp, smooth } from '../util';
import { BESIDE, type CrateBox } from './crateBox';
import { CRATE } from './donkeyCart';
import { type Spot, wayThrough } from './donkeyTeam';
import type { Work } from './errands';
import { groundThere } from './shopWay';
import type { Man, SwordPickup } from './swordPickup';

/** how high its foot is carried by its ropes and by its ends over their feet, how fast (m/s), and how far off an end
 *  its man stands */
const CARRY = { ropes: 0.66, ends: 0.5, pace: 0.66, in: 0.68, gap: 0.37 };
/** by the cart, with the crate at its tail: how far off its middle he stands, and how far behind it (m), clear of the
 *  dropped board and the cart's sides */
const BY_CART = { off: 0.66, behind: 0.4 };

/** `secs` of the crate's own moving. */
export function* passes(secs: number, each: (share: number, t: number) => void): Work {
  for (let t = 0; ;) {
    t += yield;
    each(Math.min(1, t / secs), Math.min(t, secs));
    if (t >= secs) return;
  }
}
/** a way's share as it's gathered and lost at its ends */
const paced = (s: number): number => (s < 0.2 ? (s * s) / 0.2 / 1.6 : s > 0.8 ? 1 - ((1 - s) * (1 - s)) / 0.2 / 1.6 : (s - 0.1) / 0.8);

/** the share of its way it goes straight on, off the trestles, before it's borne aside and turned to the cart: turned at
 *  once, the man inside the turn walked through a trestle */
const STRAIGHT = 0.4;

/** By its ropes from where it stands to `end` (its foot's height there `y`), once both have it: `leg` names what's told. */
export function* byRopes(pickup: SwordPickup, box: CrateBox, leg: string, end: { x: number; z: number; yaw: number; y: number }, back: boolean, landed: () => void): Work {
  while (!(pickup.heard(`${leg}: smith has it`) && pickup.heard(`${leg}: odo has it`))) yield;
  yield* passes(0.15, () => undefined);
  const from = box.point(0, 0, 0), yaw = box.on === 'cart' ? pickup.team.yaw : box.yaw;
  box.put('hands', from.x, from.y, from.z, yaw);
  const { at } = box, high = Math.max(CARRY.ropes, from.y + 0.05);
  // (its foot comes up off the wood as they straighten)
  yield* passes(0.8, (s) => { at.y = from.y + (high - from.y) * smooth(s); });
  pickup.say(`${leg}: up`);
  const swing = Math.atan2(Math.sin(end.yaw - yaw), Math.cos(end.yaw - yaw)), far = Math.hypot(end.x - from.x, end.z - from.z), way = back ? -far : far;
  const aside = (k: number): number => smooth(clamp((k - STRAIGHT) / (1 - STRAIGHT), 0, 1)), on = (end.x - from.x) * Math.sin(yaw) + (end.z - from.z) * Math.cos(yaw);
  const a: Spot = [Math.sin(yaw) * way, Math.cos(yaw) * way], b: Spot = [Math.sin(end.yaw) * way, Math.cos(end.yaw) * way];
  yield* passes(Math.max(1.6, (far / CARRY.pace) * 1.35 + Math.abs(swing) * 0.9), (s, t) => {
    const k = paced(s), k2 = k * k, k3 = k2 * k, h0 = 2 * k3 - 3 * k2 + 1, h1 = k3 - 2 * k2 + k, h2 = 3 * k2 - 2 * k3, h3 = k3 - k2;
    if (back) {
      at.x = h0 * from.x + h1 * a[0] + h2 * end.x + h3 * b[0];
      at.z = h0 * from.z + h1 * a[1] + h2 * end.z + h3 * b[1];
    } else {
      const gone = on * (1 - (1 - k) ** 1.7), across = aside(k);
      at.x = from.x + Math.sin(yaw) * gone + (end.x - from.x - Math.sin(yaw) * on) * across;
      at.z = from.z + Math.cos(yaw) * gone + (end.z - from.z - Math.cos(yaw) * on) * across;
    }
    at.y = high + 0.007 * Math.sin(t * 6.4) * Math.sin(s * Math.PI);
    box.yaw = yaw + swing * (back ? smooth(k) : aside(k));
  });
  pickup.say(`${leg}: there`);
  // (up a hair over the edge of what it's set on, and down)
  const over = end.y > 0.3 ? 0.05 : 0;
  if (over) yield* passes(0.5, (s) => { at.y = high + over * smooth(s); });
  yield* passes(end.y > 0.3 ? 0.45 : 0.7, (s) => { at.y = high + over + (end.y - high - over) * smooth(s); });
  pickup.tell.knock(at, 0.7);
  landed();
  pickup.say(`${leg}: down`);
}

/** By its ends along `through`, the man at its `lead` end going first, backwards; set down at the last of it. */
export function* byEnds(pickup: SwordPickup, box: CrateBox, leg: string, through: readonly Spot[], lead: 1 | -1): Work {
  while (!(pickup.heard(`${leg}: smith has it`) && pickup.heard(`${leg}: odo has it`))) yield;
  yield* passes(0.15, () => undefined);
  const { at } = box, half = CRATE.long / 2 + CARRY.gap, way = wayThrough(through, 0.05), long = (way.length - 1) * 0.05;
  box.on = 'hands';
  const low = at.y, feet = { far: 0, near: 0 };
  const under = (end: 1 | -1): number => { const p = box.point(0, 0, end * half); return groundThere(p.x, p.z); };
  feet.far = under(1);
  feet.near = under(-1);
  const level = (): number => (feet.far + feet.near) / 2 + CARRY.ends;
  yield* passes(0.8, (s) => {
    at.y = low + (level() - low) * smooth(s);
    box.tip = Math.atan2(feet.far - feet.near, half * 2) * smooth(s);
  });
  pickup.say(`${leg}: up`);
  let gone = 0, speed = 0;
  const on = (far: number): Spot => { const k = clamp(far / 0.05, 0, way.length - 1), i = Math.min(way.length - 2, Math.floor(k)), t = k - i; return [way[i][0] + (way[i + 1][0] - way[i][0]) * t, way[i][1] + (way[i + 1][1] - way[i][1]) * t]; };
  while (long - gone > 0.004) {
    const dt: number = yield;
    speed += clamp(Math.min(CARRY.in, Math.sqrt(2 * 0.6 * (long - gone)) + 0.02) - speed, -1.2 * dt, 0.6 * dt);
    gone = Math.min(long, gone + speed * dt);
    // (each end keeps to the way: it's turned as the two of them stand on it)
    const [fx, fz] = on(Math.min(long, gone + 0.5)), [bx, bz] = on(Math.max(0, gone - 0.5)), [x, z] = on(gone);
    const yaw = Math.atan2(fx - bx, fz - bz) + (lead < 0 ? Math.PI : 0), k = 1 - Math.exp(-7 * dt);
    box.yaw += Math.atan2(Math.sin(yaw - box.yaw), Math.cos(yaw - box.yaw)) * k;
    // (up a step and down it at each man's own feet)
    feet.far += (under(1) - feet.far) * (1 - Math.exp(-6 * dt));
    feet.near += (under(-1) - feet.near) * (1 - Math.exp(-6 * dt));
    at.set(x, level() + 0.006 * Math.sin(gone * 9), z);
    box.tip = Math.atan2(feet.far - feet.near, half * 2);
  }
  pickup.say(`${leg}: there`);
  const high = at.y, floor = groundThere(at.x, at.z);
  yield* passes(1.05, (s) => { at.y = high + (floor - high) * smooth(s); box.tip *= 1 - s; });
  box.tip = 0;
  box.on = 'floor';
  pickup.tell.knock(at, 0.7);
  pickup.say(`${leg}: down`);
}

/** `man`'s share of a carry by its ropes, on its `side` (1 its left), facing along it: from his hand on it till it's
 *  down and his hands off it. Off the cart's tail they go backwards with it. */
export function* takesRope(man: Man, who: 'smith' | 'odo', pickup: SwordPickup, box: CrateBox, leg: string, side: 1 | -1, back = false): Work {
  const { life } = man, near: 0 | 1 = side > 0 ? 1 : 0, out = near ? 1 : -1;
  let ahead = 0.06, cart = 0;
  const stands = (): { x: number; z: number; yaw: number } => { cart = smooth(box.byCart()); return box.beside(side, ahead + (BY_CART.behind - ahead) * cart, BESIDE + (BY_CART.off - BESIDE) * cart); };
  const holds = (both: boolean): void => {
    pickup.hand(man, near, 'rope', box.point(side * (CRATE.wide / 2 + 0.062), CRATE.grip + 0.002, 0), box.way(0, 0, 1), 0.012, 0.12);
    // (the other braced on his own thigh while it's lifted)
    const thigh = both ? { key: 'thigh', at: life.mine(out * 0.2, 0.83, 0.17), dir: life.mineWay(out * 0.3, 0.35, 0.88), r: 0.01, elbow: 0.45, flat: life.mineWay(-out * 0.25, -0.9, 0.3) } : null;
    if (near) life.left = thigh; else life.right = thigh;
  };
  yield* life.walk(pickup.mark(man, stands()));
  life.look = pickup.seen(man, box.point(0, 0.3, 0.2));
  // (its rope's height says how far he goes down to it)
  const bends = (): number => { const p = stands(); return clamp((CARRY.ropes - (box.point(0, 0, 0).y - groundThere(p.x, p.z))) / CARRY.ropes, 0, 1); };
  yield* life.act(0.6, () => { holds(true); life.settle(0.3 + 0.55 * bends() + 0.12 * cart, 0, 0.09 + 0.2 * bends(), out * 0.05); });
  pickup.say(`${leg}: ${who} has it`);
  life.look = null;
  yield* pickup.wait(life, `${leg}: up`, () => {
    holds(true);
    const up = box.on === 'hands' ? 1 : 0;
    life.settle((0.3 + 0.55 * bends()) * (1 - 0.65 * up) + 0.16 * cart, 0, 0.09 - 0.07 * up + 0.2 * bends(), out * 0.05);
  });
  // (walking with it, he leans out from its weight)
  yield* pickup.wait(life, `${leg}: down`, (t) => {
    ahead = 0.06 + (back ? 0.06 : 0.26) * smooth(Math.min(1, t / 2.4));
    Object.assign(life.at, pickup.mark(man, stands()));
    const there = pickup.heard(`${leg}: there`);
    holds(there);
    life.settle(0.08 + (there ? 0.12 : 0) + 0.6 * bends() + 0.24 * cart, 0, 0.02 + 0.2 * bends(), out * (there ? 0.02 : 0.09));
  });
  life.left = life.right = null;
}

/** `man`'s share of a carry by its ends, at its `end`. */
export function* takesEnd(man: Man, who: 'smith' | 'odo', pickup: SwordPickup, box: CrateBox, leg: string, end: 1 | -1): Work {
  const { life } = man;
  let aside = 0;
  const holds = (): void => {
    for (const i of [0, 1] as const) pickup.hand(man, i, 'end', box.point((i ? -0.13 : 0.13) * -end, CRATE.high - 0.015, end * (CRATE.long / 2 - 0.012)), box.way(1, 0, 0), 0.014, 0.18);
  };
  const low = (): number => { const p = box.point(0, 0, end * (CRATE.long / 2 + CARRY.gap)); return clamp((CARRY.ends - (box.point(0, 0, end * CRATE.long / 2).y - groundThere(p.x, p.z))) / CARRY.ends, 0, 1); };
  yield* life.walk(pickup.mark(man, box.byEnd(end, CARRY.gap + 0.04)));
  life.look = pickup.seen(man, box.point(0, 0.2, 0));
  yield* life.act(0.6, (s) => { holds(); life.settle(0.16 + 0.66 * low() * smooth(s), 0, 0.02 + 0.27 * low() * smooth(s)); });
  pickup.say(`${leg}: ${who} has it`);
  yield* pickup.wait(life, `${leg}: down`, () => {
    if (box.on !== 'hands') { holds(); life.settle(0.16 + 0.66 * low(), 0, 0.02 + 0.27 * low()); return; }
    const { x, z, yaw } = pickup.mark(man, box.byEnd(end, CARRY.gap + 0.04 * low()));
    // (his hips turned a little to the way his feet go, round the way's bend with it)
    const vx = life.dt > 0 ? (x - life.at.x) / life.dt : 0, vz = life.dt > 0 ? (z - life.at.z) / life.dt : 0, off = Math.hypot(vx, vz) > 0.15 ? Math.atan2(vx, vz) - yaw : 0, to = Math.atan2(Math.sin(off), Math.cos(off));
    aside += (clamp(Math.abs(to) > Math.PI / 2 ? to - Math.sign(to) * Math.PI : to, -0.5, 0.5) - aside) * (1 - Math.exp(-5 * life.dt));
    Object.assign(life.at, { x, z, yaw: yaw + aside });
    holds();
    // (his eyes up on his way once he's under it; the one behind on the one ahead)
    life.look = pickup.seen(man, box.point(0, 0.75 - 0.5 * low(), -end * 0.9));
    life.settle(0.1 + 0.72 * low(), 0, 0.02 + 0.27 * low());
  });
  life.left = life.right = null;
  life.look = null;
  yield* life.act(0.45, () => life.settle(0.05));
}
