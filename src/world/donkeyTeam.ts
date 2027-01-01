// The donkey and its cart going about the village as one (entities/models/donkey.ts, donkeyCart.ts): led along a way by
// the saddle its shafts hang from, the cart drawn after it round every bend as a cart is, its wheels turning by the
// ground each covers (the outer one further), its bed rocking over the stones. Backed, it goes straight behind itself.
// In the village's own frame.
import { type Node, Vec3 } from '../engine/api/index.ts';
import type { Donkey, DonkeyPose } from '../entities/models/donkey';
import { TUGS } from '../entities/models/donkeyTack';
import { clamp, damp } from '../util';
import { CART, type Cart } from './donkeyCart';
import { groundHeight } from './ground';

export type Spot = readonly [number, number];
export interface Stood { x: number; z: number; yaw: number }
/** its walk (m/s) and its pace backing, how fast it gets to it (m/s²), and how much it slows for a bend */
const PACE = { walks: 1.1, backs: 0.42, gets: 0.75, bends: 0.55 };
/** from the saddle back to the axle (m) */
export const DRAWS = TUGS.z - CART.axle.z;

/** A way as points a step apart, so it's walked at an even pace: a smooth line through `through`. */
export function wayThrough(through: readonly Spot[], step = 0.12): Spot[] {
  const at = (i: number): Spot => through[clamp(i, 0, through.length - 1)], fine: Spot[] = [];
  for (let i = 0; i + 1 < through.length; i++) {
    const [p, q, r, s] = [at(i - 1), at(i), at(i + 1), at(i + 2)], n = Math.max(4, Math.ceil(Math.hypot(r[0] - q[0], r[1] - q[1]) / 0.05));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      fine.push([0, 1].map((a) => 0.5 * (2 * q[a] + (r[a] - p[a]) * t + (2 * p[a] - 5 * q[a] + 4 * r[a] - s[a]) * t2 + (3 * q[a] - p[a] - 3 * r[a] + s[a]) * t3)) as unknown as Spot);
    }
  }
  fine.push(through[through.length - 1]);
  const out: Spot[] = [fine[0]];
  let left = step;
  for (let i = 1; i < fine.length; i++) {
    let [x, z] = fine[i - 1];
    for (let d = Math.hypot(fine[i][0] - x, fine[i][1] - z); d >= left; d = Math.hypot(fine[i][0] - x, fine[i][1] - z)) {
      x += ((fine[i][0] - x) * left) / d;
      z += ((fine[i][1] - z) * left) / d;
      out.push([x, z]);
      left = step;
    }
    left -= Math.hypot(fine[i][0] - x, fine[i][1] - z);
  }
  return out;
}

/** Continuous position and heading between the equal-distance samples. A carrier offset from
 *  the centre moves with the tangent too, so rounding just the heading to a sample kicks him
 *  sideways. Reflect the first and last neighbours to keep both end positions exact. */
export function alongWay(way: readonly Spot[], distance: number, reach: number): Stood {
  const last = way.length - 1;
  function point(k: number): Spot {
    const u = clamp(k, 0, last), i = Math.min(last - 1, Math.floor(u)), f = u - i;
    const b = way[i], c = way[i + 1], a = way[i - 1], d = way[i + 2];
    const left = (1 - f) ** 3 / 6, right = f ** 3 / 6;
    function value(n: number) {
      const start = b[n], end = c[n];
      return start + f * (end - start)
        + (a ? left * (a[n] - 2 * start + end) : 0)
        + (d ? right * (d[n] - 2 * end + start) : 0);
    }
    return [value(0), value(1)];
  }
  const [x, z] = point(distance);
  const [bx, bz] = point(distance - reach), [fx, fz] = point(distance + reach);
  return { x, z, yaw: Math.atan2(fx - bx, fz - bz) };
}

export class DonkeyTeam {
  /** where its saddle is over the ground, and the way it faces (rad about y: 0 faces +z) */
  x = 0;
  z = 0;
  yaw = 0;
  /** The castle journey is sampled from the shared delivery clock, including late arrivals. */
  follow(at: Stood & { bend: number; travel: number; speed: number }): void {
    this.x = at.x;
    this.z = at.z;
    this.yaw = at.yaw;
    this.speed = at.speed;
    this.bend = at.bend;
    // Absolute distance and continuous yaw let a late guest see the same spokes on a hairpin.
    this.rolled = at.travel;
    this.cart.wheels.forEach((wheel, i) => {
      wheel.rotation.x = (at.travel + (i ? -1 : 1) * at.yaw * CART.track) / CART.wheel;
    });
    this.mood.led = 1;
    this.mood.graze = 0;
    this.mood.look = null;
  }

  /** how fast it goes (m/s, back under 0) */
  speed = 0;
  /** somebody stands in its way: it stops for them */
  blocked = false;
  /** what's asked of the donkey besides its walk */
  readonly mood: Omit<DonkeyPose, 'speed' | 'bend'> = { look: null, graze: 0, led: 0 };
  private way: Spot[] = [];
  private gone = 0;
  private off: Spot = [0, 0];
  private backs = 0;
  private into: Stood | null = null;
  private bend = 0;
  private unseen = false;
  private rocks = 0;
  private rolled = 0;
  private dip = 0;
  private readonly v = new Vec3();

  constructor(readonly donkey: Donkey, readonly cart: Cart) {}

  /** Stood at once with its saddle over (x, z), facing `yaw`. */
  place(x: number, z: number, yaw: number): void {
    Object.assign(this, { x, z, yaw, speed: 0, way: [], backs: 0 });
    this.stand(0);
    this.donkey.placed();
  }

  /** Sent along `way`, its saddle over it. */
  go(way: Spot[]): void {
    this.way = way;
    this.gone = 0;
    // (begun from where it stands, a hand's breadth off the way's own start as it may be)
    this.off = [this.x - way[0][0], this.z - way[0][1]];
  }

  /** Backed `far` behind it (m), eased `to` a place as it goes: the last of its turn taken out. */
  back(far: number, to: Stood | null = null): void { this.backs = far; this.into = to; }

  /** Whether it has somewhere to go yet. */
  get going(): boolean { return this.way.length > 0 || this.backs > 0; }
  /** how much of its way is behind it (m) */
  get walked(): number { return this.gone; }

  /** A point of its own frame (x to its left, z ahead of the saddle's own frame) in the village's. */
  spot(x: number, z: number, out = this.v): Vec3 {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw), dz = z - TUGS.z;
    out.set(this.x + x * c + dz * s, 0, this.z - x * s + dz * c);
    out.y = groundHeight(out.x, out.z);
    return out;
  }

  /** A point of the cart's own frame in the village's, as it stands level behind the donkey: what men walk to by it, the
   *  same on every game of a party whatever each has drawn of it (`rides`: as it's drawn, rocking over the stones). */
  onCart(at: Vec3): Vec3 {
    const { y, z } = CART.axle, foot = this.spot(0, 0).y, axle = this.spot(0, CART.axle.z).y, tip = Math.atan2(foot - axle, DRAWS), c = Math.cos(tip), s = Math.sin(tip);
    const up = at.y - y, on = at.z - z, high = y + up * c + on * s, far = z - up * s + on * c, cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    const from = this.spot(0, 0);
    return at.set(from.x + at.x * cy + far * sy, axle + high, from.z - at.x * sy + far * cy);
  }
  rides(at: Vec3): Vec3 { return this.cart.body.localToWorld(at); }

  /** `dt` s of its way: where it and the cart are, nothing drawn. */
  tick(dt: number): void {
    const { way } = this, STEP = 0.12;
    if (this.backs > 0) {
      const wanted = this.blocked ? 0 : -Math.min(PACE.backs, Math.sqrt(2 * 0.4 * this.backs) + 0.02);
      this.speed += clamp(wanted - this.speed, -0.6 * dt, 0.9 * dt);
      const by = Math.min(this.backs, Math.max(0, -this.speed * dt));
      const share = Math.min(1, by / this.backs), { into } = this;
      if (into) {
        // (its way back bent, a share of what's left each frame, so it comes to the very place)
        this.yaw += Math.atan2(Math.sin(into.yaw - this.yaw), Math.cos(into.yaw - this.yaw)) * share;
        this.x += (into.x - this.x) * share;
        this.z += (into.z - this.z) * share;
      } else {
        this.x -= Math.sin(this.yaw) * by;
        this.z -= Math.cos(this.yaw) * by;
      }
      this.backs = this.backs - by < 0.004 ? 0 : this.backs - by;
      this.roll(-by, 0);
      this.bend = damp(this.bend, 0, 3, dt);
    } else if (way.length > 1) {
      const whole = (way.length - 1) * STEP, left = whole - this.gone;
      // (it bends toward where its way goes a stride ahead, and slows for a turn)
      const [ax, az] = this.on(this.gone + 0.95), off = Math.atan2(ax - this.x, az - this.z) - this.yaw, turn = Math.atan2(Math.sin(off), Math.cos(off));
      this.bend = damp(this.bend, clamp(turn * 1.15, -0.75, 0.75), 3.5, dt);
      const most = this.blocked ? 0 : Math.min(PACE.walks * (1 - PACE.bends * Math.min(1, Math.abs(turn))), Math.sqrt(2 * 0.45 * Math.max(0, left)) + 0.03);
      this.speed += clamp(most - this.speed, -(this.blocked ? 2.2 : 1.1) * dt, PACE.gets * dt);
      this.gone = Math.min(whole, this.gone + Math.max(0, this.speed) * dt);
      const axleX = this.x - Math.sin(this.yaw) * DRAWS, axleZ = this.z - Math.cos(this.yaw) * DRAWS, was = this.yaw;
      const [onX, onZ] = this.on(this.gone), astray = Math.max(0, 1 - this.gone / 2);
      this.x = onX + this.off[0] * astray;
      this.z = onZ + this.off[1] * astray;
      // (the axle is only ever drawn along: it never slides aside)
      this.yaw = Math.atan2(this.x - axleX, this.z - axleZ);
      const turned = Math.atan2(Math.sin(this.yaw - was), Math.cos(this.yaw - was));
      this.roll(Math.hypot(this.x - axleX, this.z - axleZ) - DRAWS, turned);
      if (whole - this.gone < 0.004) { this.way = []; this.gone = 0; this.speed = 0; }
    } else {
      this.speed = 0;
      this.bend = damp(this.bend, 0, 3, dt);
    }
  }
  /** A frame of it drawn; `seen` false, only it and the cart are stood where they are, no leg moved: nobody's there to see it. */
  draw(dt: number, seen = true): void { this.stand(dt, seen); }

  /** how much of its way is behind it (0 to 1; 1 with nowhere to go) */
  get share(): number { return this.way.length > 1 ? this.gone / ((this.way.length - 1) * 0.12) : 1; }

  /** A place by its way: `ahead` of its saddle along it (m), `aside` to its left, and the way it runs there. A man who
   *  goes with it keeps to this and not to its flank, which swings out from under him at every bend. */
  track(ahead: number, aside: number): Stood {
    const { way } = this;
    const at = (far: number): Spot => {
      if (way.length < 2) return [this.x + Math.sin(this.yaw) * (far - this.gone), this.z + Math.cos(this.yaw) * (far - this.gone)];
      const whole = (way.length - 1) * 0.12, in01 = clamp(far, 0, whole), over = far - in01, p = this.on(in01);
      if (!over) return p;
      const [a, b] = over < 0 ? [way[0], way[Math.min(4, way.length - 1)]] : [way[Math.max(0, way.length - 5)], way[way.length - 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [p[0] + ((b[0] - a[0]) / d) * over, p[1] + ((b[1] - a[1]) / d) * over];
    };
    const far = this.gone + ahead, [x, z] = at(far), [ax, az] = at(far - 0.35), [bx, bz] = at(far + 0.35), yaw = Math.atan2(bx - ax, bz - az);
    return { x: x + aside * Math.cos(yaw), z: z - aside * Math.sin(yaw), yaw };
  }
  /** Where (x, z) of the village is by it: ahead of its saddle, and to its left (m). */
  relative(x: number, z: number): { ahead: number; aside: number } {
    const dx = x - this.x, dz = z - this.z, c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    return { ahead: dx * s + dz * c, aside: dx * c - dz * s };
  }

  private on(far: number): Spot {
    const { way } = this, k = clamp(far / 0.12, 0, way.length - 1), i = Math.min(way.length - 2, Math.floor(k)), t = k - i;
    return [way[i][0] + (way[i + 1][0] - way[i][0]) * t, way[i][1] + (way[i + 1][1] - way[i][1]) * t];
  }

  /** its wheels turned by `by` along the ground, and the cart's own turn */
  private roll(by: number, turned: number): void {
    this.rolled += by;
    this.cart.wheels.forEach((wheel, i) => { wheel.rotation.x += (by + (i ? -1 : 1) * turned * CART.track) / CART.wheel; });
  }

  /** The donkey and the cart stood where it is. */
  private stand(dt: number, seen = true): void {
    const fresh = seen && this.unseen;
    this.unseen = !seen;
    const { donkey, cart, yaw } = this, at = this.spot(0, 0), foot = at.y;
    donkey.root.position.copy(at);
    donkey.root.rotation.set(0, yaw + this.bend * 0.18, 0);
    if (fresh) donkey.placed();
    // (over stones and ruts, a wheel at a time, the more the faster; and down on its springless axle as it stops)
    const pace = Math.min(1, Math.abs(this.speed) / PACE.walks), r = this.rolled;
    this.rocks = damp(this.rocks, pace, 5, dt || 1);
    const bump = (Math.sin(r * 5.1) * 0.5 + Math.sin(r * 11.7 + 1) * 0.3 + Math.sin(r * 23.3) * 0.2) * this.rocks;
    this.dip = damp(this.dip, 0, 6, dt || 1);
    const axle = this.spot(0, CART.axle.z).y;
    cart.node.position.copy(this.spot(0, 0)).setY(axle);
    cart.node.rotation.set(0, yaw, 0);
    // (tipped about its axle so its shafts stay in the saddle's loops)
    const lift = foot - axle + donkey.saddle() + 0.006 * bump, tip = Math.atan2(lift, DRAWS);
    cart.body.rotation.set(-tip, 0, 0.009 * bump);
    const { y, z } = CART.axle, c = Math.cos(-tip), s = Math.sin(-tip);
    cart.body.position.set(0, y - (y * c - z * s) + 0.004 * Math.abs(bump), z - (y * s + z * c));
    if (seen) donkey.pose(dt, { speed: this.speed, bend: this.bend, ...this.mood });
    else { donkey.root.updateMatrixWorld(false); cart.node.updateMatrixWorld(true); }
  }

  /** Where a wheel or a hoof is loudest: the cart's middle (a sound's place). */
  heart(out: Vec3): Vec3 { return this.spot(0, -0.8, out); }
}

/** The nodes of a team, under `parent`. */
export function harness(team: DonkeyTeam, parent: Node): void { parent.add(team.donkey.root, team.cart.node); }
