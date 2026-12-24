// Odo alone in his shop with the crate of swords (from Kenneth: "Then Odo grabs the swords, and places them somwehre on a
// rack"; "odo carrying swords with bare hands, he would never"), after odoErrand.ts has seen the smith off: his thick
// leather gloves drawn on, each sword lifted out and hung in the rack on his west wall, the gloves off again, and round
// his counter to his desk. In the village's frame, where his shop's room lies in it (shopWay.ts `inShop`).
import { Quat, Vec3 } from '../engine/api/index.ts';
import { SHOP_RACK } from '../data/swordPickup';
import { smooth } from '../util';
import type { CrateBox } from './crateBox';
import type { Mark, Work } from './errands';
import { oneSword, type SwordPlace } from './oneSword';
import { DOOR, inShop } from './shopWay';
import { abreast, inCrate } from './smithPacks';
import { type Hilted, laid } from './smithTools';
import type { Man, SwordPickup } from './swordPickup';
import { SWORD } from './forgeTools';

const V = (x = 0, y = 0, z = 0): Vec3 => new Vec3(x, y, z);
/** a way of his room's in the village */
const way = (x: number, y: number, z: number): Vec3 => { const a = inShop(0, 0), b = inShop(x, z); return V(b.x - a.x, y, b.z - a.z); };
/** how far off the crate's middle he kneels (m) */
const KNEELS = 0.53;
/** the way round his counter's end to his desk (his room's frame) */
const TO_DESK = [[-2.55, -1.35], [-2.42, -2.5], [-1.9, -2.98]] as const, DESK = { x: 0.1, z: -2.95 };

/** Slot `k` of his rack, from the top: a sword's guard there, its hilt to the door (`to` 1) or away from it. */
export function rackPlace(k: number, to: 1 | -1): SwordPlace {
  const z = SHOP_RACK.z + to * (SWORD.blade / 2 - SWORD.grip / 2 - 0.02), p = inShop(SHOP_RACK.x + 0.125, z);
  return { at: V(p.x, DOOR.step + SHOP_RACK.low + (SHOP_RACK.slots - 1 - k) * SHOP_RACK.gap, p.z), up: way(0, 0, to), face: way(1, 0, 0), off: way(0.22, 0, 0).add(V(0, 0.05, 0)) };
}
/** and how a sword in it is turned */
export const rackTurn = (k: number, to: 1 | -1): Quat => { const { up, face } = rackPlace(k, to); return laid(up, face, new Quat()); };

/** What his gloves and his rack are told. */
export interface Racks {
  /** each hand's glove on or off, his left's first */
  glove(i: 0 | 1, on: boolean): void;
  /** a sword hung in slot `k`, its hilt to the door or not */
  hang(k: number, to: 1 | -1): void;
  /** how many hang there */
  readonly hung: number;
}

/** His gloves drawn on, or off: each pulled by the other hand, from its fingers to its wrist. */
function* gloves(man: Man, pickup: SwordPickup, racks: Racks, on: boolean): Work {
  const { life } = man, belt = V(), hand = V(), pulls = V();
  // (from his belt, or back to it)
  const toBelt = (): void => { life.right = { key: 'belt', at: life.mine(-0.16, 0.98, 0.2, belt), dir: life.mineWay(0, 1, 0.1), r: 0.016, elbow: 0.5 }; };
  life.look = null;
  if (on) yield* life.act(0.7, () => { toBelt(); life.nod = 0.16; life.settle(0.06, -0.08, 0.01); });
  for (const i of [0, 1] as const) {
    const s = i ? -1 : 1;
    let told = false;
    // (his hands let down between the one and the other)
    if (i) { life.left = life.right = null; yield* life.act(0.35, () => { life.nod = 0.12; life.settle(0.05, 0, 0.01); }); }
    // (that hand up before him, its fingers in; the other's fist from its tips to its wrist, or back off it)
    yield* life.act(0.95, (t) => {
      const k = smooth(Math.min(1, Math.max(0, (t - 0.25) / 0.6))), run = on ? k : 1 - k;
      life.mine(s * 0.07, 1.1, 0.33, hand);
      const drawn = { key: `gloved ${i}`, at: hand.clone(), dir: life.mineWay(s * 0.35, 0, 1).normalize(), r: 0.01, elbow: 0.45, flat: life.mineWay(-s * 0.85, 0.35, 0.2), curl: 0.3 };
      const pull = { key: `draws ${i}`, at: life.mine(-s * 0.05 + s * 0.17 * run, 1.14 - 0.07 * run, 0.33, pulls).clone(), dir: life.mineWay(s, -0.35, 0).normalize(), r: 0.03, elbow: 0.5 };
      if (i) { life.right = drawn; life.left = pull; } else { life.left = drawn; life.right = pull; }
      if (k > 0.55 && !told) { told = true; racks.glove(i, on); }
      life.nod = 0.2;
      life.settle(0.05, 0.04 * s, 0.01);
    });
  }
  if (!on) { life.left = null; yield* life.act(0.5, () => { toBelt(); life.settle(0.06, -0.08, 0.01); }); }
  life.left = life.right = null;
  life.nod = 0;
  yield* life.act(0.3, () => life.settle(0.04));
}

/** Every sword of the crate's hung in his rack, `tool` the one in his hands. */
export function* racksThem(man: Man, pickup: SwordPickup, box: CrateBox, tool: Hilted, racks: Racks): Work {
  const { life } = man;
  // (down on his knee before the crate, abreast of the sword he's to take: both his hands on it, near his middle)
  const facing = inShop(0, 0, -Math.PI / 2).yaw, beside = (z: number): Mark => { const p = box.point(KNEELS, 0, z); return { x: p.x, z: p.z, yaw: facing }; };
  const before = beside(0);
  yield* life.walk(before);
  yield* gloves(man, pickup, racks, true);
  const stand = inShop(SHOP_RACK.x + 0.66, SHOP_RACK.z, -Math.PI / 2), mid = inShop(-2.75, -0.95), out = way(0, 0, 1);
  while (box.full > 0) {
    const k = box.full - 1, slot = racks.hung, lies = inCrate(man, pickup, box, k), from: SwordPlace = { ...lies, bends: 1.2 + 1.9 * (0.03 + lies.at.clone().sub(box.at).dot(box.way(-1, 0, 0))) + 4 * (0.18 - lies.at.y + box.at.y), sinks: 0, kneels: true }, to: 1 | -1 = from.up.dot(out) > 0 ? 1 : -1;
    const high = (SHOP_RACK.slots - 1 - slot) / (SHOP_RACK.slots - 1), hangs = { ...rackPlace(slot, to), bends: 0.3 - 0.22 * high, sinks: 0.1 * (1 - high) };
    tool.wears(slot);
    yield* oneSword(life, tool, from, beside(abreast(k)), hangs, stand, [[mid.x, mid.z]], () => { box.fill(k); }, () => { racks.hang(slot, to); pickup.tell.clink(hangs.at); });
    if (box.full > 0) { const b = inShop(-2.75, -0.95); yield* life.walk(before, [b.x, b.z]); }
  }
  yield* life.act(0.8, (s) => { life.look = rackPlace(2, 1).at; life.settle(-0.02, 0, 0.01); life.nod = 0.1 * Math.sin(s * Math.PI); });
  life.look = null;
  yield* gloves(man, pickup, racks, false);
  const desk = inShop(DESK.x, DESK.z);
  yield* life.walk(desk, ...TO_DESK.map(([x, z]): [number, number] => { const q = inShop(x, z); return [q.x, q.z]; }));
}
