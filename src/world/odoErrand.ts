// Odo's share of a load of swords (world/swordPickup.ts): out of his shop and its door shut behind him, over the village
// to the forge, a pat for the donkey, a word with the smith, the crate loaded between them, the donkey led to his shop,
// the swords carried in, the donkey sent home, and his shop open again. In the village's frame.
import { Node, Vec3 } from '../engine/api/index.ts';
import { COTTAGES } from '../data/village';
import { MEETS, ODO_COMES, ODO_NEARS, type Place } from '../data/swordPickup';
import { clamp, damp, smooth } from '../util';
import { CART, CRATE } from './donkeyCart';
import { type Doer, Errands, type Work } from './errands';
import { groundHeight } from './ground';
import { ARMFUL_UP, type Man, type SwordPickup } from './swordPickup';
import { talks } from './swordTalk';
import { COTTAGE } from './villagePlan';

const V = (x = 0, y = 0, z = 0): Vec3 => new Vec3(x, y, z);
/** his shop, and a place before it in its own frame (x across, z out from its middle) */
const SHOP = COTTAGES[3], FACE = (COTTAGE.d / 2) * SHOP.size;
export function byShop(x: number, z: number, yaw = 0): Place {
  const c = Math.cos(SHOP.facing), s = Math.sin(SHOP.facing);
  return { x: SHOP.x + x * c + (z + FACE) * s, z: SHOP.z - x * s + (z + FACE) * c, yaw: SHOP.facing + yaw };
}
/** his door: its sill's height, its upper step's, how wide its leaf is, how far it opens (rad), and where on it his hand
 *  goes (m) */
const DOOR = { sill: 0.594, step: 0.446, wide: 0.92, opens: 1.45, hand: 1.02 };
/** his duck under his door's low head, hat and all: from how far in to how far out it's whole, how far before and after
 *  it he bends to it (m), how far he bends (rad), and sinks at the knees (m) */
const DUCKS = { from: -0.7, to: 0.12, eases: 0.55, lean: 0.62, sink: 0.13 };
/** his walk (m/s): brisker than the smith's; and with a load in his arms */
const PACE = { walks: 1.32, laden: 0.95 };

export class OdoErrand extends Errands {
  /** out of his shop: it's shut */
  out = false;
  /** where his shop's door is: 0 shut, 1 open */
  door = 0;
  /** a hero near enough to be looked at (the village's frame), or null */
  guest: Vec3 | null = null;
  private work: Work | null = null;
  private high = 0;
  private readonly man: Man;

  constructor(doer: Doer, scene: Node, private readonly pickup: SwordPickup) {
    super(doer, scene, byShop(0, -0.7));
    this.man = { life: this, side: -1, ground: { x: 0, z: 0, yaw: 0 } };
    this.tools = pickup.armfuls;
    this.pace = PACE.walks;
    doer.root.visible = false;
  }

  /** In his shop, his errand over or never begun. */
  inside(): void {
    Object.assign(this, { out: false, door: 0, work: null, look: null, left: null, right: null, bring: null, nod: 0 });
    Object.assign(this.at, byShop(0, -0.7));
    this.doer.root.visible = false;
  }

  step(dt: number, seen = true): void {
    if (!this.work && this.pickup.heard('come') && this.pickup.tell.mayLeave()) { this.out = true; this.work = this.round(); this.work.next(); }
    if (!this.work) return;
    this.dt = dt;
    const { x, z } = this.at;
    if (this.work.next(dt).done) { this.inside(); this.pickup.forget(); return; }
    if (!seen) { this.high = this.level(); this.unseen(); return; }
    this.high = damp(this.high, this.level(), 11, dt);
    this.show(x, z);
    this.follow(dt);
  }

  /** how far out of his door's face he is (m), or null beside it */
  private outOf(): number | null {
    const c = Math.cos(SHOP.facing), s = Math.sin(SHOP.facing), dx = this.at.x - SHOP.x, dz = this.at.z - SHOP.z;
    return Math.abs(dx * c - dz * s) < 1 ? dx * s + dz * c - FACE : null;
  }
  /** the ground under him: his upper doorstep's top through his door */
  private level(): number {
    const out = this.outOf();
    return out !== null && out < 0.33 ? DOOR.step : groundHeight(this.at.x, this.at.z);
  }
  override settle(lean: number, twist = 0, sink = 0.02, tip = 0): void {
    const out = this.outOf() ?? 9, past = Math.max(DUCKS.from - out, out - DUCKS.to, 0);
    const ducks = smooth(clamp(1 - past / DUCKS.eases, 0, 1));
    super.settle(lean + DUCKS.lean * ducks, twist, sink + DUCKS.sink * ducks, tip);
  }
  override floor(): number { return this.high; }

  override lookNow(): Vec3 | null {
    if (this.look || !this.guest) return super.lookNow();
    return this.ground.localToWorld(this.gaze.copy(this.guest));
  }

  // --- his errand -----------------------------------------------------------------------------------------------------

  private* round(): Work {
    const { pickup, man, doer } = this;
    // out through his door, and it drawn to behind him
    Object.assign(this.at, byShop(0.05, -0.75));
    this.high = DOOR.step;
    doer.placed();
    // (his feet found under him before he's seen)
    yield* this.act(0.1, () => this.settle(0.02));
    doer.root.visible = true;
    yield* this.act(0.75, (s) => { this.door = smooth(s); this.settle(0.06); });
    this.pace = 0.8;
    yield* this.walk(byShop(0.12, 1.15, Math.PI));
    yield* this.shutDoor();
    this.pace = PACE.walks;
    yield* this.walk({ ...byShop(0, 2.6), yaw: byShop(0, 0).yaw + 0.4 });
    const last = ODO_COMES[ODO_COMES.length - 1];
    yield* this.walk({ x: last[0], z: last[1], yaw: -2.2 }, ...ODO_COMES.slice(1, -1));
    // the donkey first: his hand down its neck
    yield* this.pats();
    pickup.say('odo is here');
    yield* this.walk(MEETS.odo, ...ODO_NEARS);
    yield* talks(man, 'odo', pickup);
    yield* pickup.tailboard(man, true, -0.1);
    const box = pickup.inBox(0, 0, CRATE.long / 2 + 0.55), aside = pickup.inBox(-0.75, 0, 0.35);
    yield* this.walk(pickup.beside(man, 0.06), [box.x - 0.15, box.z], [aside.x, aside.z]);
    yield* pickup.carries(man, 'odo');
    yield* this.act(0.5, () => this.settle(0.04, 0, 0.01));
    yield* pickup.tailboard(man, false, -0.1);
    yield* this.leads();
    yield* this.unloads();
    // the donkey sent home with a pat on its rump, and watched off
    yield* this.sendsHome();
    pickup.say('fetched');
    yield* this.walk(byShop(0, 0.75, Math.PI), at(byShop(0, 2.2)));
    this.pace = 0.8;
    yield* this.walk(byShop(0, -0.75, Math.PI));
    yield* this.act(0.7, (s) => { this.door = 1 - smooth(s); this.settle(0.03); });
    pickup.tell.knock(V(byShop(0, 0).x, 1.6, byShop(0, 0).z), 0.8);
    this.pace = PACE.walks;
  }

  /** where the door's free edge is (the village's frame), and the way its leaf lies */
  private leaf(along = DOOR.wide): Vec3 {
    const a = this.door * DOOR.opens, p = byShop(-0.49 + Math.cos(a) * along, 0.06 + Math.sin(a) * along);
    return V(p.x, DOOR.sill + DOOR.hand, p.z);
  }
  /** his hand on the leaf's edge */
  private onLeaf(i: 0 | 1): void {
    this.pickup.hand(this.man, i, 'door', this.leaf(), V(0, 1, 0), 0.02, 0.4);
    this.look = this.leaf(0.6);
  }

  /** The door drawn to after him, from the steps' foot. */
  private* shutDoor(): Work {
    yield* this.act(0.45, () => { this.onLeaf(1); this.settle(0.16, -0.1, 0.02); });
    yield* this.act(1.0, (s) => {
      this.door = 1 - smooth(s) * (0.55 + 0.45 * s);
      // (let go as it swings past him, home by itself)
      if (s < 0.62) this.onLeaf(1); else this.right = null;
      this.settle(0.16 + 0.1 * s, -0.1 + 0.25 * s, 0.02);
    });
    this.door = 0;
    this.pickup.tell.knock(this.leaf(0.5), 0.9);
    this.look = null;
    yield* this.act(0.25, () => this.settle(0.05));
  }

  /** and opened, coming back */
  private* openDoor(): Work {
    yield* this.walk(byShop(0.42, 1.0, Math.PI + 0.25));
    yield* this.act(0.5, () => { this.onLeaf(1); this.settle(0.2, 0.1, 0.02); });
    yield* this.act(0.95, (s) => {
      this.door = smooth(s);
      if (s < 0.6) this.onLeaf(1); else this.right = null;
      this.settle(0.2 - 0.1 * s, 0.1 - 0.3 * s, 0.02);
    });
    this.look = null;
  }

  /** The donkey's neck stroked, twice down it, the donkey's head round to him. */
  private* pats(): Work {
    const { pickup, man } = this, { team } = pickup, neck = V(), dir = V(), flat = V();
    yield* this.walk(pickup.byDonkey(0.62, 0.48, -Math.PI / 2));
    const palm = (s: number): void => {
      // (over its neck's side, from behind its ears down to its shoulder)
      const bone = team.donkey.bone('neck'), k = 0.5 - 0.5 * Math.cos(s * Math.PI * 4);
      bone.localToWorld(neck.set(0.118 + 0.02 * k, 0.2 - 0.15 * k, 0.14 - 0.16 * k));
      dir.set(1, 0.25, 0).transformDirection(team.donkey.root.matrixWorld);
      flat.set(-0.3, 0.5, 0.75).transformDirection(team.donkey.root.matrixWorld);
      pickup.hand(man, 1, 'pat', neck, dir, 0.01, 0.35, flat);
      this.look = team.donkey.bone('head').getWorldPosition(V());
    };
    pickup.tended = true;
    team.mood.graze = 0;
    // (its head round toward him, never into him)
    const by = pickup.byDonkey(0.5, 1.5);
    team.mood.look = V(by.x, 1.35, by.z);
    yield* this.act(0.6, () => { palm(0); this.settle(0.08, 0.1, 0.02); });
    yield* this.act(2.6, (s) => { palm(s); this.settle(0.08, 0.1 + 0.05 * Math.sin(s * Math.PI * 4), 0.02); });
    this.right = null;
    team.mood.look = this.look = null;
  }

  /** The lead untied from the saddle, the donkey walked by it to his shop, and tied up again. */
  private* leads(): Work {
    const { pickup, man } = this, { team, rope } = pickup, fist = V(), knot = V(), along = V();
    yield* this.walk(pickup.byDonkey(0.66, 0.2, -Math.PI / 2), at(pickup.byDonkey(0.5, CART.tail - 0.75)), at(pickup.byDonkey(1.15, CART.tail)), at(pickup.byDonkey(1.12, -0.7)));
    const ties = (): void => { rope.knot(team.donkey, knot); pickup.hand(man, 1, 'lead', knot, along.set(0, 0.4, 1).transformDirection(team.donkey.root.matrixWorld), 0.011, 0.45); this.look = knot; };
    yield* this.act(0.75, () => { ties(); this.settle(0.14, 0.1, 0.02); });
    // (his fist takes the rope with it, wherever it goes)
    const taken: [Vec3, Vec3] = [V(), V()];
    this.after = () => { this.doer.fists(taken); rope.hand = fist.copy(taken[1]); };
    const holds = (): void => {
      const x = -0.3, z = 0.2;
      pickup.hand(man, 1, 'led', this.mine(x, 1.02, z), this.mineWay(-0.75, 0.35, 0.35).normalize(), 0.011, 0.25);
    };
    this.look = null;
    this.bring = holds;
    yield* this.walk(pickup.byDonkey(0.62, 0.98));
    pickup.sendToShop();
    pickup.say('off');
    let led = 0;
    yield* pickup.wait(this, () => !team.going, (t) => {
      led = Math.min(1, t / 1.2);
      team.mood.led = led;
      // (by its cheek, a hand's breadth ahead round a bend)
      const p = pickup.byDonkey(0.62, 1.0 + 0.1 * led);
      const k = 1 - Math.exp(-7 * this.dt);
      this.at.x += (p.x - this.at.x) * k;
      this.at.z += (p.z - this.at.z) * k;
      const turn = Math.atan2(Math.sin(p.yaw - this.at.yaw), Math.cos(p.yaw - this.at.yaw));
      this.at.yaw += turn * (1 - Math.exp(-4 * this.dt));
      this.settle(0.05, 0, 0.012);
      holds();
    });
    team.mood.led = 0;
    this.bring = holds;
    yield* this.walk(pickup.byDonkey(0.66, 0.2, -Math.PI / 2));
    this.bring = null;
    yield* this.act(0.7, () => { ties(); this.settle(0.14, 0.1, 0.02); });
    this.after = null;
    rope.hand = null;
    yield* this.act(0.3, () => { ties(); this.settle(0.12, 0.1, 0.02); });
    this.right = this.look = null;
  }
  /** what goes by his fists once they're where they are */
  private after: (() => void) | null = null;
  override follow(dt: number): void { super.follow(dt); this.after?.(); }

  /** The swords carried into his shop in two armfuls. */
  private* unloads(): Work {
    const { pickup, man } = this;
    const back = pickup.byDonkey(1.15, CART.tail - 0.3);
    yield* this.walk({ ...byShop(0.45, 1.9, Math.PI) }, at(back));
    yield* this.openDoor();
    yield* pickup.tailboard(man, true, 0);
    // the crate drawn out onto the tailboard to where he can reach in it
    const end = -CRATE.long / 2 - 0.02, grips = (): void => {
      for (const i of [0, 1] as const) pickup.hand(man, i, 'end', pickup.inBox(i ? -0.13 : 0.13, CRATE.high - 0.02, end + 0.02), pickup.boxWay(1, 0, 0), 0.014, 0.4);
    };
    this.look = pickup.inBox(0, 0.3, end);
    yield* this.act(0.7, () => { grips(); this.settle(0.46, 0, 0.05); });
    const from = pickup.box.z, begun = pickup.inBox(0, 0, end), gap = Math.hypot(begun.x - this.at.x, begun.z - this.at.z);
    yield* pickup.slide(from, CART.tail - 0.4 + CRATE.long / 2, 1.3, (s) => {
      const p = pickup.inBox(0, 0, end - (gap + (0.4 - gap) * smooth(s)));
      Object.assign(this.at, { x: p.x, z: p.z });
      grips();
      this.settle(0.46 - 0.36 * smooth(s), 0, 0.05);
    });
    this.left = this.right = null;
    for (const [k, armful] of pickup.armfuls.entries()) {
      if (k) yield* this.walk(pickup.byTail(0, 0.82), at(pickup.byTail(0.35, 1.7)));
      this.look = pickup.inBox(0, 0.15, -0.15);
      // (their hilts to his right or his left, by which way they lay)
      const flip = k ? -1 : 1, lies = V(), turn = armful.turn, along = V(), under = (share: number): void => {
        // (his palms under them either side of their middle, up)
        for (const i of [0, 1] as const) {
          armful.point(0, lies);
          along.set(0, 0, i ? -1 : 1).applyQuaternion(armful.turn).multiplyScalar(0.19 * share + 0.07);
          const s = (i ? -1 : 1) * flip;
          pickup.hand(man, s > 0 ? 0 : 1, 'armful', lies.add(along).add(V(0, -0.045, 0)), V(0, -1, 0), 0.01, 0.25, this.mineWay(-s * 0.3, 0, 1));
        }
      };
      const inCrate = (): void => { pickup.team.cart.body.getWorldQuaternion(turn); armful.still = true; armful.to(pickup.inBox(0, ARMFUL_UP, 0, lies), turn.clone(), this.dt); };
      inCrate();
      yield* this.act(0.8, (s) => { inCrate(); under(0.2); this.settle(0.12 + 0.4 * smooth(s), 0, 0.03 + 0.05 * s); });
      for (const [n, sword] of pickup.crate.swords.entries()) if (n % 2 !== k % 2) sword.visible = false;
      armful.node.visible = true;
      pickup.tell.clink(pickup.inBox(0, 0.2, 0));
      armful.ease(0.95, 0.12);
      let spread = 0.2;
      const carried = (): void => {
        const facing = this.at.yaw + (flip * Math.PI) / 2;
        armful.still = false;
        armful.to(this.mine(0, 1.03 + this.high + 0.006 * Math.sin(this.at.x * 8 + this.at.z * 8), 0.4), this.q.setFromAxisAngle(UP, facing), this.dt);
        under(spread);
      };
      this.bring = carried;
      yield* this.act(0.95, (s) => { spread = 0.2 + 0.8 * smooth(s); carried(); this.settle(0.52 - 0.5 * smooth(s), 0, 0.08 - 0.07 * smooth(s)); });
      this.look = null;
      this.pace = PACE.laden;
      yield* this.walk(byShop(0.02, -0.8, Math.PI), at(pickup.byTail(0.3, 1.6)), at(byShop(0.02, 1.3)), at(byShop(0.02, 0.5)));
      this.pace = PACE.walks;
      this.bring = null;
      armful.node.visible = false;
      this.doer.root.visible = false;
      this.left = this.right = null;
      yield* this.act(1.9, () => undefined);
      this.at.yaw = byShop(0, 0).yaw;
      this.doer.placed();
      yield* this.act(0.1, () => this.settle(0.02));
      this.doer.root.visible = true;
      yield* this.walk({ ...byShop(0.05, 1.3) });
    }
    pickup.fill(0);
    // and the empty crate pushed home, the tailboard up
    yield* this.walk(pickup.byTail(0, 0.4 + 0.42), at(pickup.byTail(0.35, 1.7)));
    const push = (gap: number, lean: number): void => {
      const p = pickup.inBox(0, 0, end - gap);
      Object.assign(this.at, { x: p.x, z: p.z });
      for (const i of [0, 1] as const) pickup.hand(man, i, 'end', pickup.inBox(i ? -0.13 : 0.13, 0.2, end), pickup.boxWay(0, 0, -1), 0.01, 0.35, V(0, 1, 0));
      this.settle(lean, 0, 0.04);
    };
    const now = pickup.box.z;
    yield* this.act(0.5, (s) => push(0.42, 0.1 + 0.14 * s));
    yield* pickup.slide(now, (CART.front + CART.tail) / 2, 1.1, (s) => push(0.42 + 0.3 * smooth(s), 0.24 + 0.26 * smooth(s)));
    this.left = this.right = null;
    yield* this.act(0.3, () => this.settle(0.1));
    yield* pickup.tailboard(man, false, 0);
  }

  private* sendsHome(): Work {
    const { pickup, man } = this, { team } = pickup, rump = V(), dir = V(), flat = V();
    yield* this.walk(pickup.byDonkey(0.68, -0.32, -Math.PI / 2 + 0.3), at(pickup.byDonkey(1.15, CART.tail - 0.3)), at(pickup.byDonkey(1.15, CART.tail + 0.8)));
    const pat = (lift: number): void => {
      team.donkey.bone('body').localToWorld(rump.set(0.17 + 0.1 * lift, 0.13 + 0.07 * lift, -0.36));
      dir.set(0.8, 0.6, 0).transformDirection(team.donkey.root.matrixWorld);
      flat.set(-0.5, 0.6, -0.4).transformDirection(team.donkey.root.matrixWorld);
      pickup.hand(man, 1, 'pat', rump, dir, 0.01, 0.4, flat);
      this.look = rump;
    };
    yield* this.act(0.5, () => { pat(1); this.settle(0.1, 0.1, 0.02); });
    pickup.tell.say('odo', 'Off home with you.', 1.8);
    yield* this.act(0.9, (s) => { pat(Math.abs(Math.cos(s * Math.PI * 2))); this.settle(0.12, 0.1, 0.02); });
    this.right = null;
    pickup.sendHome();
    pickup.tended = false;
    const away = V();
    yield* this.act(2.6, (s) => {
      this.look = team.spot(0, 0.8, away).setY(1);
      // (a hand up after it)
      const up = clamp(Math.sin(s * Math.PI) * 2.2, 0, 1);
      if (s > 0.25 && s < 0.85) this.right = { key: 'wave', at: this.mine(-0.36 + 0.06 * Math.sin(s * 22), 1.25 + 0.3 * up, 0.24), dir: this.mineWay(0, -0.1, -1), r: 0.01, elbow: 0.5, flat: this.mineWay(0.25 * Math.sin(s * 22), 1, 0) };
      else this.right = null;
      this.settle(0.01, -0.1, 0.006);
    });
    this.right = this.look = null;
  }
}

const UP = V(0, 1, 0);
const at = ({ x, z }: Place): [number, number] => [x, z];
