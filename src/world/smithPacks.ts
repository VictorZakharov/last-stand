// The smith's share of a load of swords (world/swordPickup.ts), run in his round once the rack is full (smithLife.ts
// `order`): the swords taken down one by one and laid in the crate's straw, some work found till Odo comes, a word with
// him, the crate carried out between them; then off with him (smithTrip.ts). In the forge's frame.
import { Vec3 } from '../engine/api/index.ts';
import { SWORD_RACK } from '../data/forge';
import { MEETS } from '../data/swordPickup';
import { smooth } from '../util';
import { type CrateBox, ON } from './crateBox';
import { byRopes, takesRope } from './crateCarry';
import { CART, CRATE } from './donkeyCart';
import type { Work } from './errands';
import type { ForgeParts } from './forgeTools';
import { oneSword, type SwordPlace } from './oneSword';
import type { SmithLife } from './smithLife';
import type { Hilted } from './smithTools';
import { smithTrip } from './smithTrip';
import { FORGE_GROUND, LOAD, type Man, type SwordPickup } from './swordPickup';
import { talks } from './swordTalk';

const V = (x = 0, y = 0, z = 0): Vec3 => new Vec3(x, y, z);
/** how far from the crate's middle he stands to lay them in it (m) */
const LAYS = 0.6;
/** and how far along it from there, to the hilt's side of the sword `k` in it: both his hands near his own middle (m) */
export const abreast = (k: number): number => (k % 2 ? 0.13 : -0.13);
/** his way from the rack to where he lays them, round its end (the crate's frame, m) */
const ROUND: readonly (readonly [number, number])[] = [[0.1, -1.0], [0.66, -0.86], [1.05, 0.1]];

/** His part of it. `carried`: the sword he has in hand between the rack and the crate, shown only then. */
export function* smithPacks(life: SmithLife, pickup: SwordPickup, parts: ForgeParts, carried: Hilted): Work {
  const man = { life, ground: FORGE_GROUND };
  const { box } = pickup;
  while (life.hung > 0) {
    yield* packs(man, life, pickup, box, parts, carried);
    // (Odo sets out as the last of them come down)
    if (pickup.box.full >= LOAD - 2) pickup.say('come');
  }
  // the crate looked over: packed
  life.doing = 'packed';
  life.look = pickup.seen(man, box.point(0, 0.2, 0));
  yield* life.act(0.8, (s) => { life.settle(0.12, 0, 0.01); life.nod = 0.12 * Math.sin(s * Math.PI * 2); });
  life.nod = 0;
  life.look = null;
  for (let k = 0; !pickup.heard('odo is here'); k++) yield* life.chore(k);
  life.doing = 'talk';
  yield* life.walk(pickup.mark(man, MEETS.smith));
  pickup.say('smith is here');
  yield* talks(man, 'smith', pickup);
  life.doing = 'load';
  const tail = pickup.byTail(0, ON.back), { team } = pickup;
  pickup.moves(byRopes(pickup, box, 'on', { x: tail.x, z: tail.z, yaw: tail.yaw, y: team.onCart(V(0, ON.board, CART.tail)).y }, false, () => box.put('cart', 0, ON.board, CART.tail - ON.back, 0)));
  yield* takesRope(man, 'smith', pickup, box, 'on', 1);
  yield* smithTrip(man, life, pickup);
}

/** A sword of the crate's as he lays it there: straight down on the straw. */
export function inCrate(man: Man, pickup: SwordPickup, box: CrateBox, k: number): SwordPlace {
  const at = V(), q = box.crate.node.quaternion.clone();
  box.crate.lie(k, at, q);
  const turned = (way: Vec3): Vec3 => pickup.seen(man, box.way(way.x, way.y, way.z).add(V(man.ground.x, 0, man.ground.z)));
  return { at: pickup.seen(man, box.point(at.x, at.y, at.z)), up: turned(V(0, 1, 0).applyQuaternion(q)), face: turned(V(0, 0, 1).applyQuaternion(q)), off: V(0, 0.32, 0) };
}

/** The last sword on the rack lifted off its pegs, carried over and laid in the straw. */
function* packs(man: Man, life: SmithLife, pickup: SwordPickup, box: CrateBox, parts: ForgeParts, carried: Hilted): Work {
  const { facing } = SWORD_RACK, nx = Math.sin(facing), nz = Math.cos(facing), k = box.full, slot = parts.slot(life.hung - 1, V());
  life.doing = 'take';
  const from: SwordPlace = { at: slot, up: V(0, 1, 0), face: V(nx, 0, nz), off: V(nx * 0.24, 0.075, nz * 0.24) };
  const p = box.point(LAYS, 0, abreast(k)), there = pickup.mark(man, { x: p.x, z: p.z, yaw: box.yaw - Math.PI / 2 });
  const to: SwordPlace = { ...inCrate(man, pickup, box, k), bends: k % 3 === 1 ? 0.95 : 0.7, sinks: 0.14 };
  // (round the crate's near end, wide of it: straight to the rack's last swords he walked through its corner)
  const round = ROUND.map(([x, z]) => pickup.spot(man, [box.point(x, 0, z).x, box.point(x, 0, z).z]));
  carried.wears(life.hung - 1);
  yield* oneSword(life, carried, from, { x: slot.x + nx * 0.56, z: slot.z + nz * 0.56, yaw: facing + Math.PI }, to, there, round,
    () => { life.doing = 'pack'; parts.hang(--life.hung); }, () => { box.fill(k + 1); pickup.tell.clink(box.point(0, 0.15, 0)); }, k ? [...round].reverse() : []);
}

/** The crate on the stack taken up across him and set on its trestles, for the next load. */
export function* nextCrate(man: Man, life: SmithLife, pickup: SwordPickup, to: { x: number; z: number; yaw: number; high: number }): Work {
  life.doing = 'crate';
  const { box } = pickup, half = CRATE.long / 2;
  const beside = (x: number, z: number, yaw: number, off: number): { x: number; z: number; yaw: number } => ({ x: x + Math.cos(yaw) * off, z: z - Math.sin(yaw) * off, yaw: yaw - Math.PI / 2 });
  yield* life.walk(pickup.mark(man, beside(box.at.x, box.at.z, box.yaw, 0.53)));
  const across = (share: number): void => {
    // (its length runs from his one hand to the other, a hand under each end)
    for (const i of [0, 1] as const) {
      const end = i ? -1 : 1;
      pickup.hand(man, i, 'ends', box.point(0.03, 0.1, end * (half + 0.012)), box.way(0, 0, end), 0.01, 0.5, box.way(-1, -0.15, 0));
    }
    life.look = pickup.seen(man, box.point(0, 0.3, 0));
    life.settle(0.3 - 0.24 * share, 0, 0.06 - 0.05 * share);
  };
  const low = box.at.y, up = Math.max(low, to.high) + 0.14;
  yield* life.act(0.7, () => across(0));
  box.on = 'hands';
  yield* life.act(0.75, (s) => { box.at.y = low + (up - low) * smooth(s); across(smooth(s)); });
  // (carried across him, wherever he turns)
  const at = V(), g = man.ground, c = Math.cos(g.yaw), s = Math.sin(g.yaw);
  life.bring = () => {
    life.mine(0, 0, 0.53, at);
    const k = 1 - Math.exp(-14 * life.dt), x = g.x + at.x * c + at.z * s, z = g.z - at.x * s + at.z * c;
    box.at.set(box.at.x + (x - box.at.x) * k, up + 0.008 * Math.sin(x * 9 + z * 7), box.at.z + (z - box.at.z) * k);
    box.yaw = life.at.yaw + g.yaw + Math.PI / 2;
    across(1);
  };
  const back = beside(box.at.x, box.at.z, box.yaw, 1.25), near = beside(to.x, to.z, to.yaw, 1.15);
  yield* life.walk(pickup.mark(man, beside(to.x, to.z, to.yaw, 0.53)), pickup.spot(man, [back.x, back.z]), pickup.spot(man, [near.x, near.z]));
  life.bring = null;
  const { x, y, z } = box.at, yaw = box.yaw, turn = Math.atan2(Math.sin(to.yaw - yaw), Math.cos(to.yaw - yaw));
  yield* life.act(0.85, (t) => {
    const k = smooth(t);
    box.at.set(x + (to.x - x) * k, y + (to.high - y) * k, z + (to.z - z) * k);
    box.yaw = yaw + turn * k;
    across(1 - k);
  });
  box.on = 'trestles';
  pickup.tell.knock(box.at, 0.6);
  life.left = life.right = null;
  life.look = null;
  yield* life.act(0.4, () => life.settle(0.05));
}
