// The swords fetched from the forge (from Kenneth: "Once rack full. Blacksmith placed them all in a crate ... Odo comes
// out, they help place the crate on, and it goes to Odos shop"; "have the blacksmith walk with Odo to his shop, then say
// bye, and then take donkey back"; "have them carry it together in"): the smith packs the full rack's six in a crate on
// trestles, Odo shuts his shop and walks over, they shake hands and carry the crate to the donkey's cart, Odo pushes it on
// and they walk the donkey to his shop; there they carry it in between them, say goodbye, and the smith leads the donkey
// home as Odo hangs the swords in his rack.
// Two men's errands told side by side (smithPacks.ts and smithTrip.ts, odoErrand.ts and odoRacks.ts), each waiting on the
// other's word (`say`), and the crate moved by a hand of its own (crateCarry.ts), which both men's hands and feet follow.
// All in the village's frame, in at Odo's door and on (shopWay.ts). It goes on by exact steps (`tick`) and is drawn a
// frame at a time (`draw`), so every game of a party has the same of it (game/forgeRound.ts).
import { type Node, Quat, Vec3 } from '../engine/api/index.ts';
import { FORGE } from '../data/forge';
import { BACKS, HOME, type Place, STACK, TRESTLES, TO_SHOP, WAITS } from '../data/swordPickup';
import type { HandOn } from '../entities/models/folkWork';
import { smooth } from '../util';
import { HOOK_OFF } from './cartTailboard';
import { CrateBox, ON } from './crateBox';
import { passes } from './crateCarry';
import { CART, CRATE, type Crate } from './donkeyCart';
import type { DonkeyHay } from './donkeyHay';
import { type DonkeyTeam, type Spot, wayThrough } from './donkeyTeam';
import type { Errands, Mark, Work } from './errands';
import type { LeadRope } from './leadRope';
import { groundThere, ShopStage } from './shopWay';

const V = (x = 0, y = 0, z = 0): Vec3 => new Vec3(x, y, z);
/** how many swords go in a load */
export const LOAD = 6;

/** how long after each word the donkey sets off (s), less what untying it takes */
const DUE: Record<string, number> = { come: 111, 'odo is here': 56, 'smith is here': 42, 'on: up': 18, 'crate is on': 5 };

/** What of it is heard and told. */
export interface PickupEvents {
  /** a word of `who`'s, shown over his head for `secs` */
  say(who: 'odo' | 'smith', line: string, secs: number): void;
  /** wood set on wood, a sword laid down or a hook dropped, the shop's door shut (`at` in the village's frame) */
  knock(at: Vec3, hard: number): void;
  clink(at: Vec3): void;
}

/** One of the two men, as the crate moves them: his errands, and his ground's place and turn. */
export interface Man { life: Errands; ground: Place }

/** All that's left to tell of it while it's idle: how many loads have gone, where the empty crate is that's in Odo's shop
 *  yet (x, y, z, yaw), and what the donkey has left of its hay (how much, how long till it's due, x, z, yaw). */
export interface PickupStands {
  trips: number;
  shop: [number, number, number, number] | null;
  hay: [number, number, number, number, number] | null;
}

export class SwordPickup {
  /** the crate the smith packs next, or is packing; and the one in Odo's shop, till it's gone from it */
  box: CrateBox;
  shop: CrateBox | null = null;
  private readonly boxes: readonly CrateBox[];
  /** the cart's tailboard: 0 up, `DROPPED` down; its hooks, 0 on and 1 off, its left one first */
  gate = 0;
  readonly hooks: [number, number] = [0, 0];
  /** Odo's shop's door: 0 shut, 1 open */
  door = 0;
  /** where the two men and the crates are drawn */
  readonly stage: ShopStage;
  /** somebody stands in the crate's way: it waits for them */
  held = false;
  /** what has been done of this fetching, told by one man and waited for by the other */
  private readonly told = new Map<string, number>();
  /** how long it has run (s) */
  private clock = 0;
  private loading: Work | null = null;
  private readonly q = new Quat();
  private readonly v = V();

  constructor(readonly team: DonkeyTeam, readonly rope: LeadRope, crates: readonly [Crate, Crate], scene: Node, readonly tell: PickupEvents) {
    this.stage = new ShopStage(scene);
    this.boxes = crates.map((crate) => { this.stage.node.add(crate.node); return new CrateBox(crate, team); });
    [this.box] = this.boxes;
    this.team.place(WAITS.x, WAITS.z, WAITS.yaw);
    this.home();
  }

  /** Everything as it is between times: a crate on its trestles, the other on the stack or left in Odo's shop, the donkey
   *  in its place. */
  home({ trips, shop, hay }: PickupStands = { trips: 0, shop: null, hay: null }): void {
    this.told.clear();
    this.loading = null;
    this.gate = this.hooks[0] = this.hooks[1] = this.door = 0;
    this.trip = null;
    this.tended = this.held = false;
    this.rope.hand = null;
    this.shop = null;
    for (const box of this.boxes) box.fill(0);
    this.box.put('trestles', TRESTLES.x, TRESTLES.high, TRESTLES.z, TRESTLES.yaw);
    this.stacked(this.other());
    if (shop) { this.shop = this.other(); this.shop.put('floor', ...shop); }
    this.trips = trips;
    this.team.place(WAITS.x, WAITS.z, WAITS.yaw);
    this.hay?.clear();
    if (hay) { const [left, due, x, z, yaw] = hay; this.hay?.set(x, z, yaw, due, left); }
    this.lay();
  }
  private other(): CrateBox { return this.boxes[0] === this.box ? this.boxes[1] : this.boxes[0]; }
  /** (turned end for end, so that it's the right way round as he sets it on the trestles from the lawn's side) */
  private stacked(box: CrateBox): void { box.put('stack', STACK.x, groundThere(STACK.x, STACK.z) + CRATE.high + 0.012, STACK.z, STACK.yaw + 0.06 + Math.PI); }

  /** The crate left in Odo's shop; the next is the one on the stack. */
  leave(): void {
    // (one a hero has kept his eye on since the last load: it's back by now all the same)
    if (this.shop) this.stacked(this.shop);
    this.shop = this.box;
    this.box = this.other();
  }
  /** The one in his shop is empty: it can be put back on the stack, once nobody looks at either. */
  get spent(): boolean { return !!this.shop && !this.shop.full; }
  returns(): void {
    if (!this.shop) return;
    this.stacked(this.shop);
    this.shop = null;
  }
  /** Nothing of it is under way: a crate stands ready on its trestles, the donkey in its place. */
  get idle(): boolean { return this.waits && !this.told.size && !this.loading && this.box.on === 'trestles' && !this.box.full && !this.shop?.full; }
  /** As it stands `idle`, to be stood so on another game (`home`). */
  stands(): PickupStands {
    const { shop, hay } = this, left = hay?.tempts ? hay.lies : null;
    return { trips: this.trips, shop: shop && [shop.at.x, shop.at.y, shop.at.z, shop.yaw], hay: left && hay && [hay.left, hay.due, left.x, left.z, left.yaw] };
  }

  // --- told and waited for --------------------------------------------------------------------------------------------

  say(word: string): void {
    // (how long the donkey has yet with its hay, told again at each thing done before it goes)
    const { hay } = this, due = DUE[word];
    if (hay?.tempts && due !== undefined && !this.told.has(word)) hay.due = due;
    this.told.set(word, this.clock);
  }
  heard(word: string): boolean { return this.told.has(word); }
  /** how long ago the last of `words` was told (s): one clock for what two men do together, whichever began a frame late */
  since(...words: string[]): number { return this.clock - Math.max(...words.map((word) => this.told.get(word) ?? this.clock)); }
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

  /** The crate's own next move (crateCarry.ts). */
  moves(work: Work): void { this.loading = work; work.next(); }

  private lay(): void {
    const { cart } = this.team, seen = (x: number, z: number): boolean => this.stage.sees(x, z);
    for (const box of this.boxes) box.lay(seen);
    cart.gate.rotation.x = this.gate;
    cart.hooks.forEach((hook, i) => { hook.rotation.x = HOOK_OFF * this.hooks[i]; });
    cart.gate.updateMatrixWorld(true);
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

  /** `dt` s of it, `time` s into the village's round: the donkey on its way, then the crate; the men after it. */
  tick(dt: number, time: number): void {
    this.clock += dt;
    if (!this.castleRun) {
      this.minds(time);
      this.team.tick(dt);
    }
    this.hay?.tick(dt, this.waits && !this.tended && this.team.mood.graze > 0.5);
    if (this.loading?.next(this.held ? 0 : dt).done) this.loading = null;
  }
  /** A frame of it drawn. */
  draw(dt: number, seen = true): void {
    if (!this.castleRun) this.team.draw(dt, seen);
    this.hay?.draw(seen);
    this.lay();
  }

  /** `box` slid along the bed from one place to another (the cart's frame), its foot off the tailboard onto the floor. */
  *slide(box: CrateBox, from: number, to: number, secs: number, each?: (share: number) => void): Work {
    yield* passes(secs, (s) => {
      const k = smooth(s) * 0.7 + s * 0.3, z = from + (to - from) * k;
      box.at.set(0, z - CRATE.long / 2 < CART.tail - 0.02 ? ON.board : ON.bed, z);
      each?.(s);
    });
  }

  /** It pushed in off the tailboard by `man` alone, from behind it, his weight in it (from Kenneth: "have only odo push it
   *  himself"); or, `out`, drawn out onto it by its end, he leaning back. */
  *pushes(man: Man, out = false): Work {
    const { life } = man, { box } = this, end = (): number => -CRATE.long / 2 - 0.02;
    const at = (gap: number, lean: number, high: number): void => {
      const p = box.point(0, 0, end() - gap);
      Object.assign(life.at, this.mark(man, { x: p.x, z: p.z, yaw: this.team.yaw }));
      const back = box.way(0, 0, -1), up = V(0, 1, 0);
      for (const i of [0, 1] as const) {
        const x = i ? -0.12 : 0.12;
        if (out) this.hand(man, i, 'end', box.point(x, CRATE.high - 0.015, -CRATE.long / 2 + 0.012), box.way(1, 0, 0), 0.014, 0.35);
        else this.hand(man, i, 'end', box.point(x, high, end()), back, 0.01, 0.35, up);
      }
      life.look = this.seen(man, box.point(0, 0.3, 0));
      life.settle(lean, 0, 0.03 + 0.05 * Math.max(0, lean));
    };
    const from = box.at.z, to = out ? CART.tail - ON.back : ON.z, near = 0.46, far = 0.76;
    const start = this.byTail(0, (CART.tail - from) - end() + (out ? far : near));
    // (round its corner, where he comes from its side)
    const c = Math.cos(this.team.yaw), s = Math.sin(this.team.yaw), m = box.point(0, 0, 0), g = man.ground, gc = Math.cos(g.yaw), gs = Math.sin(g.yaw);
    const hx = g.x + life.at.x * gc + life.at.z * gs - m.x, hz = g.z - life.at.x * gs + life.at.z * gc - m.z, aside = hx * c - hz * s;
    const round = Math.abs(aside) > 0.35 && Math.abs(aside) < 1 ? [box.point(Math.sign(aside) * 0.66, 0, end() - 0.12)] : [];
    yield* life.walk(this.mark(man, start), ...round.map((p) => this.spot(man, [p.x, p.z])));
    if (out) {
      // (it stands in the bed's fore end: he leans in for it)
      // (and past the dropped board: any nearer he stood in it)
      yield* life.act(0.7, (s) => at(far, 0.1 + 0.52 * smooth(s), 0.2));
      yield* this.slide(box, from, to, 1.35, (s) => at(near + (far - near) * (1 - smooth(s)), 0.62 - 0.62 * Math.sin(Math.PI * Math.min(1, s * 1.1) * 0.5) + 0.2 * smooth(s), 0.2));
    } else {
      yield* life.act(0.7, (s) => at(near - 0.04 * smooth(s), 0.1 + 0.2 * smooth(s), 0.2));
      // (it sticks, and goes: his arms bent into it, then straightening as his feet come after)
      yield* life.act(0.28, (s) => at(near - 0.04 - 0.05 * smooth(s), 0.3 + 0.12 * smooth(s), 0.2));
      yield* this.slide(box, from, to, 1.7, (s) => at(near - 0.09 + (far - near + 0.09) * smooth(s), 0.42 + 0.2 * smooth(s), 0.2));
      this.tell.knock(box.point(0, 0, 0), 0.5);
      yield* life.act(0.25, () => at(far, 0.6, 0.2));
    }
    life.left = life.right = null;
    life.look = null;
  }

  // --- the two men ----------------------------------------------------------------------------------------------------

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

  /** The donkey sent off to the shop, and home from it. */
  sendToShop(): void { this.team.go(wayThrough(TO_SHOP)); this.trip = 'out'; this.trips++; }
  /** how many times it has gone there */
  trips = 0;
  sendHome(): void { this.team.go(wayThrough(HOME)); this.trip = 'home'; }
  private trip: 'out' | 'home' | 'backs' | null = null;
  /** whether it's in its place by the forge, and whether it's being backed into it */
  get waits(): boolean { return !this.trip; }
  get backing(): boolean { return this.trip === 'backs'; }

  /** Its own doings: backed into its place as it comes home; and stood there, grazing, its head up now and then. */
  private minds(time: number): void {
    const { team } = this;
    if (this.trip === 'home' && !team.going) { team.back(BACKS, WAITS); this.trip = 'backs'; }
    if (this.trip === 'backs' && !team.going) this.trip = null;
    const { mood } = team;
    if (this.waits && !this.tended) {
      // (longer at hay than at grass, and hardly up from it once it's nearly time to go)
      const { hay } = this, down = hay?.tempts ? (hay.due < 25 ? 29 : 25) : 19;
      mood.graze = time % 31 < down ? 1 : 0;
      mood.look = mood.graze ? null : this.guest;
    } else if (this.trip) mood.graze = 0;
  }
  /** Castle consignments are independent of the two shop crates. */
  castleRun = false;
  /** its hay, once it's built */
  hay: DonkeyHay | null = null;
  /** somebody's at it: it stands with its head up */
  tended = false;
  /** a hero near enough for it to look at (the village's frame), or null */
  guest: Vec3 | null = null;
}

const UP = V(0, 1, 0);

/** The forge's own ground in the village. */
export const FORGE_GROUND: Place = { x: FORGE.x, z: FORGE.z, yaw: FORGE.facing };
