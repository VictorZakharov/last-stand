// The swords fetched from the forge (from Kenneth: "Once rack full. Blacksmith placed them all in a crate ... Odo comes
// out, they help place the crate on, and it goes to Odos shop"): the smith takes the full rack's six down two by two into
// a crate on trestles, Odo shuts his shop and walks over, they shake hands, carry the crate between them onto the
// donkey's cart, and he leads it to his shop, carries the swords in and opens up again; the donkey walks home alone.
// Two men's errands told side by side (`SmithsPart`, odoErrand.ts `OdosPart`), each waiting on the other's word
// (`said`), and the crate moved by one hand of its own (`SwordPickup.load`), which both men's hands and feet follow. In the
// village's frame (data/swordPickup.ts). Each game's own: nothing of it is sent to a partner.
import { type Mesh, Node, Quat, Vec3 } from '../engine/api/index.ts';
import { FORGE } from '../data/forge';
import { BACKS, HOME, type Place, TRESTLES, TO_SHOP, WAITS } from '../data/swordPickup';
import type { HandOn } from '../entities/models/folkWork';
import { smooth } from '../util';
import { CART, CRATE, type Crate } from './donkeyCart';
import { type DonkeyTeam, type Spot, wayThrough } from './donkeyTeam';
import type { Errands, Mark, Work } from './errands';
import type { LeadRope } from './leadRope';
import { Tool } from './smithTools';

const V = (x = 0, y = 0, z = 0): Vec3 => new Vec3(x, y, z);
/** how many swords go in a load */
export const LOAD = 6;
/** how far either side of the crate's middle the men who carry it walk (m), how high they carry it, and how fast */
export const CARRY = { apart: 0.52, high: 0.66, pace: 0.5 };
/** how high the crate stands on the cart's floor and on its dropped tailboard, how far behind the tail its middle is set
 *  down there, and its middle in the bed (the cart's frame) */
const ON = { bed: CART.floor + 0.003, board: CART.floor + 0.019, back: 0.4, z: (CART.front + CART.tail) / 2 };
/** the tailboard dropped (rad) */
export const DROPPED = -Math.PI / 2;

/** What of it is heard and told. */
export interface PickupEvents {
  /** a word of `who`'s, shown over his head for `secs` */
  say(who: 'odo' | 'smith', line: string, secs: number): void;
  /** the shop's way out for Odo: whether he may go yet (nobody left inside) */
  mayLeave(): boolean;
  /** wood set on wood, a sword laid down, the tailboard down or up, the shop's door shut (`at` in the village's frame) */
  knock(at: Vec3, hard: number): void;
  clink(at: Vec3): void;
}

/** One of the two men, as the crate moves them: his errands, the side of it he's on (+1 its left), his ground's place and turn. */
export interface Man { life: Errands; side: 1 | -1; ground: Place }

export class SwordPickup {
  /** where the crate is (the village's frame) and its turn */
  readonly box = new Vec3();
  boxYaw = TRESTLES.yaw;
  /** what it stands on, or that it's in their hands */
  on: 'trestles' | 'hands' | 'cart' = 'trestles';
  /** the cart's tailboard: 0 up, `DROPPED` down */
  gate = 0;
  /** how many swords lie in it */
  full = 0;
  /** what has been done of this fetching, told by one man and waited for by the other */
  private readonly told = new Set<string>();
  private loading: Work | null = null;
  private readonly q = new Quat();
  private readonly v = V();
  /** the swords as he takes them in his arms: the crate's as they lie, three by three */
  readonly armfuls: Tool[];

  constructor(readonly team: DonkeyTeam, readonly rope: LeadRope, readonly crate: Crate, scene: Node, readonly tell: PickupEvents) {
    this.armfuls = [1, 0].map((odd) => {
      const node = new Node();
      node.name = `armful ${odd}`;
      node.visible = false;
      crate.swords.forEach((sword, k) => {
        if (k % 2 !== odd) return;
        const mesh = sword.clone() as Mesh;
        mesh.visible = true;
        crate.lie(k, mesh.position, mesh.quaternion);
        mesh.position.y -= ARMFUL_UP;
        node.add(mesh);
      });
      scene.add(node);
      return new Tool(node);
    });
    this.team.place(WAITS.x, WAITS.z, WAITS.yaw);
    this.home();
  }

  /** Everything as it is between times: the crate on its trestles with `full` in it, the donkey in its place. */
  home(full = 0): void {
    this.told.clear();
    this.loading = null;
    this.on = 'trestles';
    this.gate = 0;
    this.trip = null;
    this.tended = false;
    this.rope.hand = null;
    for (const armful of this.armfuls) armful.node.visible = false;
    this.box.set(TRESTLES.x, TRESTLES.high, TRESTLES.z);
    this.boxYaw = TRESTLES.yaw;
    this.team.place(WAITS.x, WAITS.z, WAITS.yaw);
    this.fill(full);
    this.lay();
  }

  // --- told and waited for --------------------------------------------------------------------------------------------

  say(word: string): void { this.told.add(word); }
  heard(word: string): boolean { return this.told.has(word); }
  forget(): void { this.told.clear(); }

  /** `man` stood waiting till `until`, `each` frame. */
  *wait(man: Errands, until: string | (() => boolean), each?: (t: number) => void): Work {
    const done = typeof until === 'string' ? () => this.heard(until) : until;
    for (let t = 0; !done(); ) {
      t += yield;
      if (each) each(t); else man.settle(0.02, 0, 0.008);
    }
  }

  // --- the crate ------------------------------------------------------------------------------------------------------

  /** `count` of the swords lying in it. */
  fill(count: number): void {
    this.full = count;
    this.crate.swords.forEach((sword, k) => {
      sword.visible = k < count;
      this.crate.lie(k, sword.position, sword.quaternion);
    });
  }

  /** A point of the crate's own frame in the village's (x to its left, y up, z along it). */
  inBox(x: number, y: number, z: number, out = V()): Vec3 {
    if (this.on === 'cart') return this.team.cart.body.localToWorld(out.set(x, this.box.y + y, this.box.z + z));
    const c = Math.cos(this.boxYaw), s = Math.sin(this.boxYaw);
    return out.set(this.box.x + x * c + z * s, this.box.y + y, this.box.z - x * s + z * c);
  }
  /** and a way of its */
  boxWay(x: number, y: number, z: number, out = V()): Vec3 {
    const yaw = this.on === 'cart' ? this.team.yaw : this.boxYaw, c = Math.cos(yaw), s = Math.sin(yaw);
    return out.set(x * c + z * s, y, -x * s + z * c);
  }

  /** The crate stood where it is: under the cart's bed once it's on it, so it rides with it. */
  private lay(): void {
    const { node } = this.crate;
    if (this.on === 'cart') {
      node.position.copy(this.team.cart.body.localToWorld(this.v.copy(this.box)));
      this.team.cart.body.getWorldQuaternion(node.quaternion);
    } else {
      node.position.copy(this.box);
      node.quaternion.setFromAxisAngle(UP, this.boxYaw);
    }
    this.team.cart.gate.rotation.x = this.gate;
    this.team.cart.gate.updateMatrixWorld(true);
    node.updateMatrixWorld(true);
  }

  /** A place behind the cart's tail, in its frame: x to its left, `back` behind the tail (m), turned `yaw` from its way. */
  byTail(x: number, back: number, yaw = 0): Place {
    const p = this.team.spot(x, CART.tail - back, this.v);
    return { x: p.x, z: p.z, yaw: this.team.yaw + yaw };
  }
  /** A place by the donkey, in its frame. */
  byDonkey(x: number, z: number, yaw = 0): Place {
    const p = this.team.spot(x, z, this.v);
    return { x: p.x, z: p.z, yaw: this.team.yaw + yaw };
  }

  /** A frame of it: the donkey on its way, then the crate; the men after it. */
  step(dt: number, seen = true): void {
    this.minds(dt);
    this.team.step(dt, seen);
    this.loading?.next(dt);
    if (seen) this.lay();
  }

  /** The crate lifted off its trestles, carried to the cart and set on its tailboard once both men have it; and once both
   *  are behind it, slid in. */
  load(): void {
    const pickup = this, act = act_;
    this.loading = (function* (): Work {
      while (!(pickup.heard('smith has it') && pickup.heard('odo has it'))) yield;
      yield* act(0.45, () => undefined);
      pickup.on = 'hands';
      const { box } = pickup, from = box.clone(), yaw = pickup.boxYaw;
      // (its foot comes up off the wood, a little uneven, as they straighten)
      yield* act(0.8, (s) => { box.y = from.y + (CARRY.high - from.y) * smooth(s); });
      pickup.say('up');
      const end = pickup.byTail(0, ON.back), swing = Math.atan2(Math.sin(end.yaw - yaw), Math.cos(end.yaw - yaw));
      const far = Math.hypot(end.x - from.x, end.z - from.z), secs = far / CARRY.pace, pull = far * 1.0;
      const a: Spot = [Math.sin(yaw) * pull, Math.cos(yaw) * pull], b: Spot = [Math.sin(end.yaw) * pull, Math.cos(end.yaw) * pull];
      yield* act(secs * 1.35, (s, t) => {
        // (gathered way and lost it at its ends)
        const k = s < 0.2 ? (s * s) / 0.2 / 1.6 : s > 0.8 ? 1 - ((1 - s) * (1 - s)) / 0.2 / 1.6 : (s - 0.1) / 0.8;
        const k2 = k * k, k3 = k2 * k, h0 = 2 * k3 - 3 * k2 + 1, h1 = k3 - 2 * k2 + k, h2 = 3 * k2 - 2 * k3, h3 = k3 - k2;
        box.x = h0 * from.x + h1 * a[0] + h2 * end.x + h3 * b[0];
        box.z = h0 * from.z + h1 * a[1] + h2 * end.z + h3 * b[1];
        box.y = CARRY.high + 0.007 * Math.sin(t * 6.4) * Math.sin(s * Math.PI);
        pickup.boxYaw = yaw + swing * smooth(k);
      });
      const low = box.y;
      yield* act(0.55, (s) => { box.y = low + 0.05 * smooth(s); });
      yield* act(0.45, (s) => { box.y = low + 0.05 + (ON.board - low - 0.05) * smooth(s); });
      pickup.tell.knock(box, 0.7);
      // (in the cart's own frame from here: it rides with it)
      pickup.on = 'cart';
      box.set(0, ON.board, CART.tail - ON.back);
      pickup.boxYaw = pickup.team.yaw;
      pickup.say('set down');
      while (!(pickup.heard('smith behind') && pickup.heard('odo behind'))) yield;
      yield* act(0.3, () => undefined);
      yield* pickup.slide(CART.tail - ON.back, ON.z, 1.7);
      pickup.tell.knock(pickup.inBox(0, 0, 0), 0.5);
      pickup.say('in');
    })();
    this.loading.next();
  }

  /** The crate slid along the bed from one place to another (the cart's frame), its foot off the tailboard onto the floor. */
  *slide(from: number, to: number, secs: number, each?: (share: number) => void): Work {
    yield* act_(secs, (s) => {
      const k = smooth(s) * 0.7 + s * 0.3, z = from + (to - from) * k;
      this.box.set(0, z - CRATE.long / 2 < CART.tail - 0.02 ? ON.board : ON.bed, z);
      each?.(s);
    });
  }

  // --- the two men by it ----------------------------------------------------------------------------------------------

  /** `place` as `man`'s own ground has it. */
  mark(man: Man, { x, z, yaw }: Place): Mark {
    const { ground } = man, c = Math.cos(ground.yaw), s = Math.sin(ground.yaw), dx = x - ground.x, dz = z - ground.z;
    return { x: dx * c - dz * s, z: dx * s + dz * c, yaw: yaw - ground.yaw };
  }
  spot(man: Man, [x, z]: Spot): Spot { const m = this.mark(man, { x, z, yaw: 0 }); return [m.x, m.z]; }
  /** `at` of the village's as his ground has it. */
  seen(man: Man, at: Vec3, out = V()): Vec3 { const m = this.mark(man, { x: at.x, z: at.z, yaw: 0 }); return out.set(m.x, at.y, m.z); }

  /** One of his hands on something of the village's: at `at`, along `dir` (a fist round it), or laid flat on it with its
   *  fingers `flat` way. */
  hand(man: Man, i: 0 | 1, key: string, at: Vec3, dir: Vec3, r: number, elbow: number, flat?: Vec3): void {
    const back = this.q.setFromAxisAngle(UP, -man.ground.yaw);
    const on: HandOn = { key, at: this.seen(man, at), dir: dir.clone().applyQuaternion(back), r, elbow };
    if (flat) on.flat = flat.clone().applyQuaternion(back);
    if (i) man.life.right = on; else man.life.left = on;
  }

  /** Where he stands to carry it: by its handle on his side, `ahead` of him. */
  beside(man: Man, ahead: number): Place {
    const p = this.inBox(man.side * CARRY.apart, 0, -ahead);
    return { x: p.x, z: p.z, yaw: this.on === 'cart' ? this.team.yaw : this.boxYaw };
  }
  /** His hands as he carries it: the near one round its rope, the other braced on his own thigh while it's lifted. */
  holdsRope(man: Man, both: boolean): void {
    const { side } = man, near = side > 0 ? 1 : 0;
    this.hand(man, near, 'rope', this.inBox(side * (CRATE.wide / 2 + 0.062), CRATE.grip + 0.002, 0), this.boxWay(0, 0, 1), 0.012, 0.12);
    const { life } = man, thigh: HandOn | null = both ? { key: 'thigh', at: life.mine(side * 0.2, 0.83, 0.17), dir: life.mineWay(side * 0.3, 0.35, 0.88), r: 0.01, elbow: 0.45, flat: life.mineWay(-side * 0.25, -0.9, 0.3) } : null;
    if (near) life.left = thigh; else life.right = thigh;
  }

  /** The two of them at the crate, `man`'s own share of it, from his hands on it till it's in and his hands off it. */
  *carries(man: Man, who: 'smith' | 'odo'): Work {
    const { life } = man;
    let ahead = 0.06;
    const stands = (): void => { Object.assign(life.at, this.mark(man, this.beside(man, ahead))); };
    yield* life.walk(this.mark(man, this.beside(man, ahead)));
    life.look = this.seen(man, this.inBox(0, 0.3, 0.2));
    yield* life.act(0.75, () => { this.holdsRope(man, true); life.settle(0.3, 0, 0.09, man.side * 0.05); });
    this.say(`${who} has it`);
    life.look = null;
    yield* this.wait(life, 'up', () => {
      this.holdsRope(man, true);
      const up = this.on === 'hands' ? 1 : 0;
      life.settle(0.3 - 0.2 * up, 0, 0.09 - 0.07 * up, man.side * 0.05);
    });
    // (walking with it, he leans out from its weight, his free arm out)
    yield* this.wait(life, 'set down', (t) => {
      ahead = 0.06 + 0.26 * smooth(Math.min(1, t / 2.4));
      stands();
      const lifting = this.box.y > CARRY.high + 0.012;
      this.holdsRope(man, lifting);
      life.look = this.seen(man, this.byTailAt(0, 0.7, 0));
      life.settle(0.08 + (lifting ? 0.12 : 0), 0, 0.02, man.side * (lifting ? 0.02 : 0.09));
    });
    life.left = life.right = null;
    life.look = this.seen(man, this.inBox(0, 0.3, -0.4));
    const x = man.side * 0.25;
    yield* life.walk(this.mark(man, this.byTail(x, ON.back + CRATE.long / 2 + 0.46)));
    const push = (gap: number, lean: number): void => {
      const end = -CRATE.long / 2 - 0.02, p = this.inBox(x, 0, end - gap);
      Object.assign(life.at, this.mark(man, { x: p.x, z: p.z, yaw: this.team.yaw }));
      const back = this.boxWay(0, 0, -1), up = V(0, 1, 0);
      for (const i of [0, 1] as const) this.hand(man, i, 'end', this.inBox(x + (i ? -0.11 : 0.11), 0.2, end), back, 0.01, 0.35, up);
      life.settle(lean, 0, 0.05);
    };
    yield* life.act(0.6, (s) => push(0.46, 0.12 + 0.12 * s));
    this.say(`${who} behind`);
    // (they lean into it and walk it in, their arms out at the end of it)
    const start = this.box.z;
    yield* this.wait(life, 'in', () => {
      const k = Math.min(1, Math.max(0, (this.box.z - start) / (ON.z - start)));
      push(0.46 + 0.28 * smooth(k), 0.24 + 0.26 * smooth(k));
    });
    life.left = life.right = null;
  }

  /** A point behind the cart's tail at height `y` (the village's frame). */
  byTailAt(x: number, y: number, back: number): Vec3 { return this.team.spot(x, CART.tail - back, V()).setY(y); }

  /** The tailboard let down or put up by `man`, from behind it, its edge in his hand. */
  *tailboard(man: Man, down: boolean, x: number): Work {
    const { life } = man, edge = V(), way = V(), { gate } = this.team.cart;
    const far = 0.8;
    yield* life.walk(this.mark(man, this.byTail(x, far)));
    const holds = (): void => {
      gate.localToWorld(edge.set(x, CART.high - 0.02, -0.01));
      way.set(1, 0, 0).transformDirection(gate.matrixWorld);
      this.hand(man, 1, 'tailboard', edge, way, 0.017, 0.35);
      life.look = this.seen(man, edge);
    };
    yield* life.act(0.6, () => { holds(); life.settle(down ? 0.32 : 0.3, 0, down ? 0.03 : 0.12); });
    const from = this.gate, to = down ? DROPPED : 0;
    yield* life.act(down ? 0.95 : 0.85, (s) => {
      // (down in his hand, let go of the last of the way; up, swung over its middle and home against its hooks)
      const k = down ? smooth(s) ** 0.9 : 1 - (1 - s) ** 1.8 * (1 + 0.5 * s);
      this.gate = from + (to - from) * k;
      holds();
      life.settle(down ? 0.32 + 0.1 * k : 0.42 - 0.14 * k, 0, down ? 0.03 + 0.09 * k : 0.12 - 0.09 * k);
    });
    this.gate = to;
    this.tell.knock(edge, down ? 0.5 : 0.8);
    yield* life.act(0.15, () => undefined);
    life.right = null;
    life.look = null;
  }

  /** The donkey sent off to the shop, and home from it. */
  sendToShop(): void { this.team.go(wayThrough(TO_SHOP)); this.trip = 'out'; }
  sendHome(): void { this.team.go(wayThrough(HOME)); this.trip = 'home'; }
  private trip: 'out' | 'home' | 'backs' | null = null;
  /** whether it's in its place by the forge */
  get waits(): boolean { return !this.trip; }

  /** Its own doings: home by itself and backed into its place; and stood there, grazing, its head up now and then. */
  private minds(dt: number): void {
    const { team } = this;
    if (this.trip === 'home' && !team.going) { team.back(BACKS, WAITS); this.trip = 'backs'; }
    if (this.trip === 'backs' && !team.going) this.trip = null;
    this.idles += dt;
    const { mood } = team;
    if (this.waits && !this.tended) {
      mood.graze = this.idles % 31 < 19 ? 1 : 0;
      mood.look = mood.graze ? null : this.guest;
    } else if (this.trip) mood.graze = 0;
  }
  private idles = 0;
  /** somebody's at it: it stands with its head up */
  tended = false;
  /** a hero near enough for it to look at (the village's frame), or null */
  guest: Vec3 | null = null;
}

const UP = V(0, 1, 0);
/** how high in the crate an armful's middle is (m) */
export const ARMFUL_UP = 0.15;

/** `secs` of the crate's own moving. */
function* act_(secs: number, each: (share: number, t: number) => void): Work {
  for (let t = 0; ;) {
    t += yield;
    each(Math.min(1, t / secs), Math.min(t, secs));
    if (t >= secs) return;
  }
}

/** The forge's own ground in the village. */
export const FORGE_GROUND: Place = { x: FORGE.x, z: FORGE.z, yaw: FORGE.facing };
