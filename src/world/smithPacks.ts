// The smith's share of a load of swords (world/swordPickup.ts), run in his round once the rack is full (smithLife.ts
// `order`): the empty crate fetched off the cart if it came home on it, the swords taken down two by two and laid in the
// straw, some work found till Odo comes, a word with him, and the crate carried out between them. In the forge's frame.
import { Vec3 } from '../engine/api/index.ts';
import { SWORD_RACK } from '../data/forge';
import { MEETS, TRESTLES } from '../data/swordPickup';
import { clamp, smooth } from '../util';
import { CART, CRATE } from './donkeyCart';
import type { Work } from './errands';
import type { ForgeParts } from './forgeTools';
import type { SmithLife } from './smithLife';
import { laid, type Tool } from './smithTools';
import { FORGE_GROUND, LOAD, type Man, type SwordPickup } from './swordPickup';
import { talks } from './swordTalk';

const V = (x = 0, y = 0, z = 0): Vec3 => new Vec3(x, y, z);
/** a sword held by its grip: how far up it from its guard, and how thick (m) */
const GRIP = { along: 0.066, r: 0.0155 };
/** how far from the crate's middle he stands to lay them in it (m) */
const LAYS = 0.53;

/** His part of it. `carried`: the two swords he has in hand between the rack and the crate, shown only then. */
export function* smithPacks(life: SmithLife, pickup: SwordPickup, parts: ForgeParts, carried: readonly [Tool, Tool]): Work {
  const man: Man = { life, side: 1, ground: FORGE_GROUND };
  // (the donkey's not home from the last of them: something else to do till it is)
  for (let k = 0; !pickup.waits; k++) yield* life.chore(k);
  if (pickup.on === 'cart') yield* fetchCrate(man, life, pickup);
  while (life.hung > 0) {
    yield* twoDown(man, life, pickup, parts, carried);
    // (Odo sets out as the last of them come down)
    if (pickup.full >= LOAD - 2) pickup.say('come');
  }
  // the crate looked over, and a slap on its end: packed
  life.doing = 'packed';
  life.look = pickup.seen(man, pickup.inBox(0, 0.2, 0));
  yield* life.act(0.8, (s) => { life.settle(0.12, 0, 0.01); life.nod = 0.12 * Math.sin(s * Math.PI * 2); });
  life.nod = 0;
  life.look = null;
  pickup.say('packed');
  for (let k = 0; !pickup.heard('odo is here'); k++) yield* life.chore(k);
  life.doing = 'talk';
  yield* life.walk(pickup.mark(man, MEETS.smith));
  pickup.say('smith is here');
  yield* talks(man, 'smith', pickup);
  life.doing = 'load';
  pickup.load();
  yield* pickup.carries(man, 'smith');
  // back a step from it, his hands knocked clean of straw, and a nod to Odo
  yield* life.walk(pickup.mark(man, pickup.byTail(0.75, 1.35, -0.5)));
  yield* dusts(life);
  life.look = pickup.seen(man, pickup.byTailAt(-0.3, 1.6, 0.8));
  yield* life.act(1.1, (s) => { life.settle(0.02, 0, 0.008); life.nod = 0.16 * Math.sin(Math.min(1, s * 1.6) * Math.PI); });
  life.nod = 0;
  life.look = null;
}

/** His hands slapped together, one over the other and back. */
export function* dusts(life: SmithLife): Work {
  const l = V(), r = V(), a = V(), b = V();
  const hands = (t: number, off: number): void => {
    const slide = 0.035 * Math.sin(t * 13);
    life.mine(0.02 + off, 1.06 + slide, 0.33, l);
    life.mine(-0.02 - off, 1.06 - slide, 0.33, r);
    a.copy(life.mineWay(1, 0, 0));
    b.copy(life.mineWay(-1, 0, 0));
    life.left = { at: l, dir: a, r: 0.01, key: 'dust', elbow: 0.5, flat: life.mineWay(-0.1, 0.35, 1) };
    life.right = { at: r, dir: b, r: 0.01, key: 'dust', elbow: 0.5, flat: life.mineWay(0.1, 0.35, 1) };
  };
  yield* life.act(1.5, (s, t) => { hands(t, 0.05 * Math.abs(Math.sin(t * 6.5)) + 0.05 * (1 - Math.min(1, s * 4))); life.settle(0.06, 0, 0.01); });
  life.left = life.right = null;
}

/** Two swords lifted off their pegs, one in each hand, carried points down to the crate and laid in the straw. */
function* twoDown(man: Man, life: SmithLife, pickup: SwordPickup, parts: ForgeParts, carried: readonly [Tool, Tool]): Work {
  const { facing } = SWORD_RACK, nx = Math.sin(facing), nz = Math.cos(facing), count = life.hung, first = pickup.full;
  const slots = [parts.slot(count - 1, V()), parts.slot(count - 2, V())], mid = slots[0].clone().lerp(slots[1], 0.5);
  yield* life.walk({ x: mid.x + nx * 0.6, z: mid.z + nz * 0.6, yaw: facing + Math.PI }, ...(first ? [[mid.x + nx * 1.1, mid.z + nz * 1.1] as const] : []));
  life.doing = 'take';
  // (his left hand to the sword on his left)
  const left = life.mineWay(1, 0, 0), swap = slots[0].clone().sub(slots[1]).dot(left) < 0;
  const at = swap ? [slots[1], slots[0]] : slots, up = V(0, 1, 0), face = V(nx, 0, nz), to = V();
  const hangs = (i: number, out: number, high: number): void => { carried[i].still = false; carried[i].to(to.copy(at[i]).add(V(nx * out, high, nz * out)), laid(up, face, life.q), life.dt); };
  const grips = (i: 0 | 1): void => {
    const grip = { tool: carried[i], ...GRIP, elbow: 0.42 };
    if (i) life.right = grip; else life.left = grip;
  };
  life.look = mid.clone().setY(1.4);
  for (const i of [0, 1] as const) { hangs(i, 0, 0); carried[i].node.position.copy(carried[i].at); }
  // one and then the other, so they don't move as one
  grips(0);
  yield* life.act(0.22, () => { life.settle(0.08, 0.06, 0.01); });
  grips(1);
  yield* life.act(0.42, () => { hangs(0, 0, 0); hangs(1, 0, 0); life.settle(0.1, 0, 0.01); });
  for (const tool of carried) tool.node.visible = true;
  parts.hang(life.hung = count - 2);
  yield* life.act(0.62, (s) => {
    for (const i of [0, 1] as const) {
      const k = clamp(s * 1.25 - i * 0.2, 0, 1);
      hangs(i, 0.22 * smooth(clamp(k * 1.5 - 0.5, 0, 1)), 0.075 * smooth(Math.min(1, k * 1.8)));
    }
    life.settle(0.08 - 0.06 * s, 0, 0.01);
  });
  // (carried point down before him and a little out, each clear of his legs)
  life.look = null;
  for (const tool of carried) tool.ease(0.6);
  let trails = false;
  const stands = pickup.mark(man, { ...point(pickup, LAYS, 0), yaw: pickup.boxYaw - Math.PI / 2 });
  const trail = (i: 0 | 1): void => { const s = i ? -1 : 1; life.carry(carried[i], s * 0.36, 0.93, 0.1, V(-s * 0.12, 0.42, 0.9), V(s, 0.1, 0.1)); };
  life.bring = () => {
    // (come to the crate, their points swung back past his hips, clear of it)
    if (!trails && Math.hypot(life.at.x - stands.x, life.at.z - stands.z) < 1.05) { trails = true; for (const tool of carried) tool.ease(0.7); }
    for (const i of [0, 1] as const) {
      const s = i ? -1 : 1;
      if (trails) trail(i); else life.carry(carried[i], s * 0.3, 0.92, 0.27, V(-s * 0.16, 0.82, -0.55), V(0, 0.55, 0.82));
    }
  };
  yield* life.act(0.4, () => { life.settle(0.05); life.bring!(); });
  yield* life.walk(stands, [mid.x + nx * 1.15 + nz * 0.1, mid.z + nz * 1.15 - nx * 0.1]);
  life.doing = 'pack';
  life.bring = null;
  // each laid where the crate has it, hilt to one end or the other: brought over its place, let down, and let go
  const lies = [first, first + 1].map((k) => { const p = V(), q = life.q.clone(); pickup.crate.lie(k, p, q); return { k, p, z: p.z, up: V(0, 1, 0).applyQuaternion(q), face: V(0, 0, 1).applyQuaternion(q) }; });
  // (the crate's length runs from his right to his left)
  const mine = lies[0].z > lies[1].z === life.mineWay(1, 0, 0).dot(turned(man, pickup.boxWay(0, 0, 1))) > 0 ? lies : [lies[1], lies[0]];
  const over = (i: 0 | 1, high: number): void => {
    const lie = mine[i];
    pickup.seen(man, pickup.inBox(lie.p.x, lie.p.y + high, lie.p.z), to);
    carried[i].to(to, laid(turned(man, pickup.boxWay(lie.up.x, lie.up.y, lie.up.z)), turned(man, pickup.boxWay(lie.face.x, lie.face.y, lie.face.z)), life.q), life.dt);
  };
  life.look = pickup.seen(man, pickup.inBox(0, 0.15, 0));
  for (const i of [0, 1] as const) {
    const other = (i ? 0 : 1) as 0 | 1;
    carried[i].ease(0.75, 0.1);
    const held = (): void => { if (carried[other].node.visible) trail(other); };
    yield* life.act(0.8, (s) => { over(i, 0.26); held(); life.settle(0.12 + 0.2 * smooth(s), (i ? -1 : 1) * 0.12, 0.02); });
    yield* life.act(0.5, (s) => { over(i, 0.26 * (1 - smooth(s))); held(); life.settle(0.32 + 0.16 * smooth(s), (i ? -1 : 1) * 0.12, 0.02 + 0.05 * smooth(s)); });
    carried[i].node.visible = false;
    pickup.crate.swords[mine[i].k].visible = true;
    pickup.tell.clink(pickup.inBox(0, 0.15, mine[i].p.z));
    if (i) life.right = null; else life.left = null;
    yield* life.act(0.28, () => { held(); life.settle(0.3, 0, 0.03); });
  }
  pickup.fill(first + 2);
  life.look = null;
  yield* life.act(0.35, () => { life.settle(0.05); });
}

/** a place by the crate, in its frame */
function point(pickup: SwordPickup, x: number, z: number): { x: number; z: number } { const p = pickup.inBox(x, 0, z); return { x: p.x, z: p.z }; }
/** a way of the village's in the forge's frame */
function turned(man: Man, way: Vec3): Vec3 {
  const c = Math.cos(man.ground.yaw), s = Math.sin(man.ground.yaw);
  return way.set(way.x * c - way.z * s, way.y, way.x * s + way.z * c);
}

/** The empty crate brought back from the cart it came home on: the tailboard down, the crate drawn out to its middle,
 *  taken up across him and set on its trestles. */
function* fetchCrate(man: Man, life: SmithLife, pickup: SwordPickup): Work {
  life.doing = 'crate';
  yield* pickup.tailboard(man, true, 0);
  const half = CRATE.long / 2, end = (): number => -half - 0.02;
  // drawn out by its end, his weight back
  const pull = (gap: number, lean: number): void => {
    const p = pickup.inBox(0, 0, end() - gap);
    Object.assign(life.at, pickup.mark(man, { x: p.x, z: p.z, yaw: pickup.team.yaw }));
    for (const i of [0, 1] as const) pickup.hand(man, i, 'end', pickup.inBox(i ? -0.13 : 0.13, CRATE.high - 0.02, end() + 0.02), pickup.boxWay(1, 0, 0), 0.014, 0.4);
    life.settle(lean, 0, 0.03);
  };
  life.look = pickup.seen(man, pickup.inBox(0, 0.3, -half));
  yield* life.act(0.7, () => {
    for (const i of [0, 1] as const) pickup.hand(man, i, 'end', pickup.inBox(i ? -0.13 : 0.13, CRATE.high - 0.02, end() + 0.02), pickup.boxWay(1, 0, 0), 0.014, 0.4);
    life.settle(0.46, 0, 0.05);
  });
  const from = pickup.box.z, start = pickup.seen(man, pickup.inBox(0, 0, end())), gap0 = Math.hypot(start.x - life.at.x, start.z - life.at.z);
  yield* pickup.slide(from, CART.tail - 0.47, 1.6, (s) => pull(gap0 + (0.4 - gap0) * smooth(s), 0.46 - 0.4 * smooth(s)));
  life.left = life.right = null;
  // round to its side, one hand to its rope, the other under its end: up, and across him
  const beside = pickup.mark(man, { ...point(pickup, 0.53, -0.1), yaw: pickup.team.yaw - Math.PI / 2 });
  yield* life.walk(beside, pickup.spot(man, [pickup.byTail(0.62, 1.45).x, pickup.byTail(0.62, 1.45).z]));
  const box = pickup.box, across = (share: number): void => {
    // (facing its side, its length runs from his one hand to the other)
    for (const i of [0, 1] as const) {
      const z = (i ? -1 : 1) * (half + 0.012), near = V(0.03, 0.1, z);
      pickup.hand(man, i, 'ends', pickup.inBox(near.x, near.y, near.z), pickup.boxWay(0, 0, i ? -1 : 1), 0.01, 0.5, pickup.boxWay(-1, -0.15, 0));
    }
    life.look = pickup.seen(man, pickup.inBox(0, 0.3, 0));
    life.settle(0.3 - 0.24 * share, 0, 0.06 - 0.05 * share);
  };
  yield* life.act(0.7, () => across(0));
  const p = pickup.inBox(0, 0, 0), yaw = pickup.team.yaw;
  pickup.on = 'hands';
  box.copy(p);
  pickup.boxYaw = yaw;
  const low = box.y;
  yield* life.act(0.7, (s) => { box.y = low + 0.16 * smooth(s); across(smooth(s)); });
  // (carried across him, wherever he turns)
  const at = V(), up = 0.16 + low, dx = V();
  life.bring = () => {
    life.mine(0, 0, 0.53, at);
    const g = man.ground, c = Math.cos(g.yaw), s = Math.sin(g.yaw);
    dx.set(g.x + at.x * c + at.z * s, 0, g.z - at.x * s + at.z * c);
    const k = 1 - Math.exp(-14 * life.dt);
    box.x += (dx.x - box.x) * k; box.z += (dx.z - box.z) * k;
    box.y = up + 0.008 * Math.sin(pickup.box.x * 9 + pickup.box.z * 7);
    pickup.boxYaw = life.at.yaw + g.yaw + Math.PI / 2;
    across(1);
  };
  const out = pickup.byTail(1.1, 1.0), side = pickup.mark(man, { x: TRESTLES.x + Math.cos(TRESTLES.yaw) * 0.53, z: TRESTLES.z - Math.sin(TRESTLES.yaw) * 0.53, yaw: TRESTLES.yaw - Math.PI / 2 });
  yield* life.walk(side, pickup.spot(man, [out.x, out.z]), pickup.spot(man, [TRESTLES.x + 1.0, TRESTLES.z + 0.75]));
  life.bring = null;
  const [x, z, y] = [box.x, box.z, box.y];
  yield* life.act(0.8, (s) => {
    const k = smooth(s);
    box.set(x + (TRESTLES.x - x) * k, y + (TRESTLES.high - y) * k, z + (TRESTLES.z - z) * k);
    pickup.boxYaw += Math.atan2(Math.sin(TRESTLES.yaw - pickup.boxYaw), Math.cos(TRESTLES.yaw - pickup.boxYaw)) * k;
    across(1 - k);
  });
  pickup.on = 'trestles';
  pickup.tell.knock(box, 0.6);
  life.left = life.right = null;
  life.look = null;
  yield* life.act(0.4, () => life.settle(0.05));
  yield* pickup.tailboard(man, false, 0);
}
