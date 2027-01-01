// The trail a swung weapon leaves: the band its striking part swept over the last tenth of a second, white, brightest
// along the path of its edge and fading behind it, so a strike's arc reads in every view. It follows the weapons a
// strike swings (`Model.swung`) in the hero's own frame (his model's root): through the eyes his arms are placed in the
// view and drawn by a camera of their own (`drawArms`), and the trail is drawn with them, on their layer, so it lies
// where the weapon is seen and a turn of the view carries it round with them. Only a weapon swung fast leaves one: a
// wind-up and a walk's swing of the arm leave none. Each frame's place of the weapon is a point of a curve through
// them (centripetal Catmull-Rom), cut into steps a few centimetres long, so a swing a frame crosses half a metre in
// stays round. Light adds up: added white, dimmed with distance (`nearGlow`), a thin edge over a faint band.
import { Attribute, Mesh, Node, Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { NEAR_GLOW } from '../core/materials';
import { tunable } from '../core/tuning';
import { armsLayerOf } from '../entities/viewModel';
import type { Blade, Model } from '../types';
import { WORLD_LAYER } from '../core/layers';
import { col, particles } from './particles';
import { trailGeometry, trailMaterial as material } from './trailLook';

/** how long a point of the trail lasts (s); the speed of the striking part's edge (m/s) it begins to leave one at, and
 *  leaves it whole from; how bright the edge's path is, and the band behind it (a share of that) */
const TRAIL = tunable('swingTrail', { life: 0.2, slow: 4, fast: 10, glow: 1.6, band: 1.25,
  // (how wide the band is at the least, drawn down the weapon from its striking part, and how far past its edge, m)
  reach: 0.5, past: 0.03,
  // (a long trail's: how long a point lasts, s, how many times as bright, and how far it's drawn nearer the eye, m,
  // along its line of sight: where it is on the screen, but over the body it cuts. The tip passes inside that body,
  // whose front hid the trail through the whole of the blow)
  longLife: 0.38, longGlow: 3.1, longNear: 2.4,
  // (a full strike's: long enough that a side one's whole way round is seen at once)
  fullLife: 0.45,
  // (and how much of what a glow loses near the eye, `NEAR_GLOW`, it's given back: over the shoulder, 4 m off, a
  // thin line at 30% was lost against the floor)
  longKept: 0.6,
  // (one not long, through his eyes)
  eyesGlow: 3.4,
  // (and how wide it's laid across its path where the eye is in the plane it swept, m: a cut across at the waist seen
  // from behind was a hairline)
  longWide: 0.3,
  // (a full strike's: how wide it's laid, how wide it may be for its length, and how many times as bright: across three foes
  // it was a hairline at their chests, and the eye followed the streak on the floor)
  fullWide: 0.8, fullSlim: 0.3, fullGlow: 2.3,
  // (...and how wide it's laid at the least, however edge-on the blade is seen, m: a pair's axes swept level at the eye's own height
  // left a sliver)
  fullLeast: 0.5,
  // (...and how fast it goes out once the weapon has slowed, `stops`)
  fullStops: 6,
  // (a pair's colours light its whole band: how bright it is beside a lone weapon's)
  pairGlow: 1.5,
  // (how its tail runs to a point: the power its length is raised to)
  tapers: 0.6,
  // (its front drawn in to the weapon's edge over this last share of it, and how much of its width goes)
  front: 0.6,
  // (through his eyes, where the whole of it is near and thin: drawn in as far, it was a thread)
  eyesDrawnIn: 0.8,
  // (a one-hander's as the others see it)
  oneDrawnIn: 0.95,
  // (and whole in its width only once its edge has gone this far, m: a frame or two old, it was as wide as it was long, a
  // pale slab at the tip)
  young: 1.6,
  // (and how soon after the strike has let go of it its front has run to a point, s)
  letGo: 0.015,
  // (over the shoulder it thins out: gone in a frame, a great sweep blinked)
  letGoFar: 0.13,
  // (how fast a trail goes out once its weapon has slowed, of its whole light a second)
  stops: 14,
  // (...after this long, s: a blow checked in a body drives on, and its trail with it)
  checked: 0.09,
  // (how far along its way each place is drawn from its neighbours', m: a blow checked in a body kinked its trail there)
  evens: 0.3,
  // (...and its band's width over so many times that: its hand's side waved where the width had changed from frame to frame)
  evensWide: 5,
  // (through his eyes hardly: evened as far, a one-hander's lay outside where the blade had been)
  evensEyes: 0.7,
  // (over the shoulder, how much of its width a blow straight down keeps: his own head hides its lower point, and whole it was a wedge)
  // (over the shoulder: how wide it may be for its length, and where along it it's widest)
  slim: 0.17, widest: 0.6,
  fallsWide: 0.45,
  // (faster than this, m/s, a pair's weapon is put elsewhere)
  put: 40,
  // (a thrust's streak: how wide, m, and how many times its speed it counts as: a point goes at half an edge's pace)
  thrustWide: 0.12, thrustPace: 3,
  // (sparks a strike sheds along its way, a second: one of full strength, and any other)
  sheds: 190, shedsLess: 60,
  // (the strands that come loose of it: how far off its edge they curl as they age, m, how wide each is, and how bright)
  strays: 0.17, strand: 0.03, strandGlow: 0.42 });
/** what each tint sheds: hot of full strength, a pair's blue and orange, else the steel's own */
const SHEDS: Record<string, readonly [ReturnType<typeof col>, ReturnType<typeof col>]> = {
  '2': [col(0xffb45a, 3.2), col(0xff3a08, 0.4)], '1': [col(0xffb45a, 2.2), col(0xff3a08, 0.3)],
  '-1': [col(0x8fdcff, 2.2), col(0x0a5cff, 0.3)], '0': [col(0xb4dcff, 2.2), col(0x1e55ff, 0.3)],
};
/** each strand's place off the edge (a share of `strays`, less than 0 outside it), where its waves begin, and how many */
const STRANDS = [[-0.42, 0, 7], [0.55, 2.1, 9], [1, 4.4, 6]] as const;
/** at most this many frames kept (a 240 Hz screen's fifth of a second) */
const SAMPLES = 50;
/** each gap between two frames' places cut into steps of about this length along the edge's path (m), at most this
 *  many */
const STEP = 0.05, STEPS_MOST = 24;
/** how many frames back a blow looks for the way its weapon went */
const SWEPT_OVER = 5;
const COLUMNS = SAMPLES * STEPS_MOST + 1;
/** the most columns drawn, the strands' with them */
const MOST = COLUMNS + 600;
/** over the shoulder a trail shows from here ahead of him to here (m): none beside or behind him */
const BEHIND = [0.05, 0.5] as const;
/** ...but a full strike's beside him too, out past here to here (m) to either side of him and no further back than this: a short
 *  axe swung across ends at his side, and its streak stopped at his back */
const BESIDE = { aside: [0.35, 0.6], back: [-0.5, -0.2] } as const;
/** his body as it hides one from behind: half its width, and its height (m) */
const BODY = { wide: 0.3, tall: 1.85 } as const;
/** the least distance between two points of the curve counted (m): one frame's place twice */
const EPS = 1e-4;
/** each kept place's band across the way, as `evenWidths` reads them */
/** how far along the trail each of its columns is (0 its tail, 1 at the weapon), by the length of its edge's path. (By their number
 *  the whole of a crescent's narrowing fell in the one gap a quick frame had filled with columns: a flap, a wave behind it.) */
const _along = new Float32Array(COLUMNS);
let _length = 0;
const _wide = Array.from({ length: SAMPLES }, () => new Vec3());

/** The longest any of a trail is seen (s): the lab reads its light against where the weapon went over that. */
export const trailLasts = (): number => Math.max(TRAIL.life, TRAIL.longLife, TRAIL.fullLife);

/** A frame's place of the striking part (the model's root's space) and when, how fast its edge moved there (m/s), and
 *  how fast it was swung (0..1: `add`) */
interface Sample { from: Vec3; to: Vec3; /** the weapon's own way there */ lie: Vec3; t: number; v: number; w: number }

type V3 = Vec3;
const _a1 = new Vec3(), _a2 = new Vec3(), _a3 = new Vec3();
const _b1 = new Vec3(), _b2 = new Vec3(), _p = new Vec3(), _eye = new Vec3(), _side = new Vec3(), _look = new Vec3(), _move = new Vec3();
const _across = new Vec3(), _flat = new Vec3();

/** `out` set to `a` and `b` weighed by how far `t` is from `ta` to `tb` (Barry and Goldman's step). */
function between(a: V3, b: V3, ta: number, tb: number, t: number, out: V3): V3 {
  return out.copy(a).multiplyScalar((tb - t) / (tb - ta)).addScaledVector(b, (t - ta) / (tb - ta));
}

/** The point `u` of the way from `p1` to `p2` on the centripetal Catmull-Rom curve through `p0` to `p3`, into `out`. */
function curveAt(p0: V3, p1: V3, p2: V3, p3: V3, u: number, out: V3): V3 {
  const t1 = Math.sqrt(Math.max(EPS, p0.distanceTo(p1)));
  const t2 = t1 + Math.sqrt(Math.max(EPS, p1.distanceTo(p2)));
  const t3 = t2 + Math.sqrt(Math.max(EPS, p2.distanceTo(p3)));
  const t = t1 + (t2 - t1) * u;
  between(p0, p1, 0, t1, t, _a1);
  between(p1, p2, t1, t2, t, _a2);
  between(p2, p3, t2, t3, t, _a3);
  between(_a1, _a2, 0, t2, t, _b1);
  between(_a2, _a3, t1, t3, t, _b2);
  return between(_b1, _b2, t1, t2, t, out);
}

const smooth = (a: number, b: number, x: number): number => {
  const k = Math.min(1, Math.max(0, (x - a) / Math.max(1e-6, b - a)));
  return k * k * (3 - 2 * k);
};

/** One weapon's trail. */
class Trail {
  readonly mesh = new Mesh(trailGeometry(MOST), material);
  private readonly ring: Sample[] = Array.from({ length: SAMPLES }, () => ({
    from: new Vec3(), to: new Vec3(), lie: new Vec3(), t: 0, v: 0, w: 0,
  }));
  private readonly evened: Sample[] = Array.from({ length: SAMPLES }, () => ({
    from: new Vec3(), to: new Vec3(), lie: new Vec3(), t: 0, v: 0, w: 0,
  }));
  private readonly gone = new Float64Array(SAMPLES);
  private first = 0;
  private count = 0;
  /** whether the last frame swung the weapon too: this frame's place carries on from it */
  private following = false;
  private tint = 0;
  /** the sparks it owes (`shed`), and what is left of one */
  private owed = 0;
  private life = TRAIL.life;
  /** a full strike's */
  private full = false;
  /** the share of its full width it has (`Blade.thin`) */
  private share = 1;
  private glow = 1;
  private near = 0;
  /** how much of it is left to see (0..1): all while the weapon flies, little once it has slowed, and when that was read */
  private flies = 0;
  private slowFor = 0;
  private readAt = 0;
  /** which way the band was last laid across a path seen edge on: kept from place to place, or it crosses itself */
  private readonly laid = new Vec3(0, -1, 0);

  constructor() {
    this.mesh.name = 'swing trail';
    this.mesh.matrixAutoUpdate = false;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    G.scene.add(this.mesh);
  }

  /** the hero's size, as last drawn */
  private scale = 1;

  private at(i: number): Sample { return this.ring[(this.first + i) % SAMPLES]; }

  /** The frame's place of `blade` added if a strike swings it (`swinging`), the old ones let go, and the trail drawn
   *  in `root`'s space on `layer`. */
  update(root: Node, blade: Blade, swinging: boolean, now: number, layer: number): void {
    if (swinging) {
      this.life = blade.long ? blade.trail === 2 ? TRAIL.fullLife : TRAIL.longLife : TRAIL.life;
      this.glow = blade.long ? TRAIL.longGlow : TRAIL.eyesGlow;
      this.near = blade.long ? TRAIL.longNear : 0;
      this.full = !!blade.long && blade.trail === 2;
      this.share = blade.thin ?? 1;
    }
    while (this.count && now - this.at(0).t > this.life) { this.first = (this.first + 1) % SAMPLES; this.count--; }
    root.worldToLocal(_eye.copy(G.camera.position));
    if (swinging) { this.add(root, blade, now); this.shed(root, blade, now, layer); }
    else this.following = false;
    if (this.near) {
      const off = root.worldToLocal(_eye.copy(G.camera.position)).length() * root.scale.x;
      const kept = (NEAR_GLOW.ref / Math.max(1, off)) ** (NEAR_GLOW.pow * TRAIL.longKept);
      this.glow = TRAIL.longGlow * Math.max(1, kept) * (Math.abs(this.tint) === 1 ? TRAIL.pairGlow : 1)
        * (this.full ? TRAIL.fullGlow : 1);
    }
    this.glow *= this.flying(swinging, now);
    this.draw(root, now, layer);
  }

  /** How bright the whole trail is by how fast the weapon goes now. (Left to fade by its age alone, its last stretch hung
   *  at the end of a sweep as a bright block after the blade had stopped.) */
  private flying(swinging: boolean, now: number): number {
    const speed = swinging && this.count ? this.at(this.count - 1).w : 0, step = Math.max(0, now - this.readAt);
    this.readAt = now;
    // (let go of, at once through his eyes; over the shoulder it thins out, `letGoFar`, or a great sweep blinked)
    this.slowFor = !swinging && !this.near ? TRAIL.checked + step : speed < this.flies ? this.slowFor + step : 0;
    this.flies = Math.max(speed, this.flies - (this.slowFor > TRAIL.checked ? step * (this.full ? TRAIL.fullStops : TRAIL.stops) : 0));
    return this.flies;
  }

  /** The way it went at its fastest of late and the weapon's own way there (the world's), if it flies. */
  swept(root: Node): { way: Vec3; length: Vec3 } | undefined {
    let best = 0;
    for (let i = Math.max(1, this.count - SWEPT_OVER); i < this.count; i++) if (!best || this.at(i).v > this.at(best).v) best = i;
    if (!best || this.at(best).v < TRAIL.slow) return undefined;
    const now = this.at(best);
    return { way: now.to.clone().sub(this.at(best - 1).to).transformDirection(root.matrixWorld),
      length: now.lie.clone().transformDirection(root.matrixWorld) };
  }

  private add(root: Node, blade: Blade, now: number): void {
    // (a strike begun again after a pause starts a trail of its own: joined to the last one's end, a band crossed
    // the gap between them)
    if (!this.following) { this.count = 0; this.laid.set(0, -1, 0); }
    this.tint = blade.trail ?? 0;
    const last = this.count ? this.at(this.count - 1) : null;
    if (last && now <= last.t) return;
    if (this.count === SAMPLES) { this.first = (this.first + 1) % SAMPLES; this.count--; }
    const s = this.at(this.count);
    root.worldToLocal(blade.from.getWorldPosition(s.from));
    root.worldToLocal(blade.to.getWorldPosition(s.to));
    s.lie.subVectors(s.to, s.from).normalize();
    // (of a pair through his eyes, the hand that rests is put from one side of the view to the other: no swing goes so
    // fast by its near end too, and joined up it was a beam across the whole view)
    if (Math.abs(blade.trail ?? 0) === 1 && last && s.from.distanceTo(last.from) * root.scale.x / (now - last.t) > TRAIL.put) {
      const kept = this.ring[0];
      kept.from.copy(s.from);
      kept.to.copy(s.to);
      kept.t = now;
      kept.v = kept.w = 0;
      this.first = 0;
      this.count = 1;
      return;
    }
    else if (!blade.thrust) this.reachDown(s, root.scale.x);
    if (blade.thrust) {
      // (a point goes along its own blade, which sweeps no band: one is laid across its path, facing the eye)
      _side.subVectors(s.to, s.from).cross(_look.copy(_eye).sub(s.to)).normalize();
      s.from.copy(s.to).addScaledVector(_side, -TRAIL.thrustWide / root.scale.x);
    }
    else if ((blade.long || blade.laid) && last) this.widen(s, last, root.scale.x, blade.long ? this.full ? TRAIL.fullWide : TRAIL.longWide : blade.laid!);
    // (its speed as it is, however fast: taken for a jump past 80 m/s, Thunder Crescent's blow through the eyes, 93,
    // was cut out)
    const pace = blade.thrust ? TRAIL.thrustPace : 1;
    const speed = last ? s.to.distanceTo(last.to) * root.scale.x * pace / (now - last.t) : 0;
    s.t = now;
    s.v = speed;
    // a place is swung as fast as the slower of the moves into it and on from it, the newest's by the move before:
    // a weapon put elsewhere in a frame is no swing (by its own move, Steel Tempest's blade put back 53 cm in a frame
    // as it ended through the eyes left a slash across the top of the view)
    s.w = smooth(TRAIL.slow, TRAIL.fast, Math.min(speed, last?.v ?? 0));
    if (last) last.w = s.w;
    this.count++;
    this.following = true;
  }

  /** The band at `s` drawn down the weapon to its least width, and a little past its edge. (As wide as a maul's head alone
   *  it was a wire, a greatsword's a sheet.) */
  private reachDown(s: Sample, scale: number): void {
    const wide = _across.subVectors(s.from, s.to).length() * scale;
    if (wide < 1e-3) return;
    _across.multiplyScalar(1 / wide);
    s.to.addScaledVector(_across, -TRAIL.past);
    if (wide < TRAIL.reach) s.from.copy(s.to).addScaledVector(_across, TRAIL.reach);
  }

  /** Sparks shed from its edge as it flies: some thrown on with it, some left hanging where it went. */
  private shed(root: Node, blade: Blade, now: number, layer: number): void {
    if (layer !== WORLD_LAYER || this.count < 2) return;
    const full = blade.trail === 2, [hot, cold] = SHEDS[blade.trail ?? 0];
    const [last, before] = [this.at(this.count - 1), this.at(this.count - 2)], gone = now - before.t;
    if (last.t !== now || last.w < 0.5 || gone <= 0) return;
    this.owed += gone * (full ? TRAIL.sheds : TRAIL.shedsLess);
    for (; this.owed >= 1; this.owed--) {
      const back = Math.random();
      root.localToWorld(_p.copy(last.to).lerp(before.to, back));
      root.localToWorld(_side.copy(last.to)).sub(root.localToWorld(_look.copy(before.to)));
      const hangs = Math.random() < 0.4;
      _side.multiplyScalar((hangs ? 0.05 : 0.22) / gone);
      const stray = (): number => (Math.random() - 0.5) * 1.6;
      particles.glow.spawn({
        x: _p.x, y: _p.y, z: _p.z, vx: _side.x + stray(), vy: _side.y + stray() + 0.6, vz: _side.z + stray(),
        life: (hangs ? 0.45 : 0.2) + Math.random() * 0.4, size: 0.02 + Math.random() * (full ? 0.04 : 0.028), sizeEnd: 0.004,
        color: hot, colorEnd: cold, gravity: hangs ? -0.8 : 7, drag: hangs ? 3.5 : 2.5,
      });
    }
  }

  /** The band at `s`, come from `last`, given width across its path as far as the eye is in the plane it swept. */
  private widen(s: Sample, last: Sample, scale: number, wide: number): void {
    _move.subVectors(s.to, last.to);
    if (_move.lengthSq() < EPS) return;
    _look.subVectors(_eye, s.to).normalize();
    _across.subVectors(s.from, s.to);
    const seen = Math.abs(_flat.crossVectors(_across, _move).normalize().dot(_look));
    _side.crossVectors(_move, _look).normalize();
    if (_side.dot(this.laid) < 0) _side.negate();
    this.laid.copy(_side);
    // (by the plane it swings in: its tip sets off forward, and only falls once past the foe)
    const upright = smooth(0.5, 0.85, 1 - Math.abs(_flat.y));
    s.from.addScaledVector(_side, wide * (1 - seen) / scale);
    if (this.near) s.from.lerp(s.to, (1 - TRAIL.fallsWide) * upright);
  }

  private draw(root: Node, now: number, layer: number): void {
    const mesh = this.mesh;
    mesh.layers.set(layer);
    let swept = 0;
    for (let i = 0; i < this.count; i++) swept = Math.max(swept, this.at(i).w);
    const columns = this.count >= 2 && swept > 0 ? this.fill(root.scale.x, now) : 0;
    mesh.visible = columns >= 2;
    if (!mesh.visible) return;
    const g = mesh.geometry;
    g.setDrawRange(0, (columns - 1) * 6);
    for (const name of ['position', 'trail']) {
      const attribute = g.getAttribute(name) as Attribute;
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, columns * 6);
      attribute.needsUpdate = true;
    }
    mesh.matrix.copy(root.matrixWorld);
    mesh.matrixWorldNeedsUpdate = true;
    material.uniforms.uGlow.value = TRAIL.glow;
    material.uniforms.uBand.value = TRAIL.band;
    material.uniforms.uClock.value = now % 64;
  }

  /** The places as they are drawn: each a mean of those round it by how far along the way they lie, the newest at the
   *  weapon as it is. By the way and not by time, as a blow checked in a body stays there for frames: it bent the trail
   *  and put its light out there. */
  private even(scale: number): void {
    this.evenPlaces(scale);
    this.evenWidths();
  }

  /** Each place's band across the way, as `even` left its edge, and when it was laid, means of those round it over a longer
   *  stretch. (Its hand's side is eaten away by its age: a sword slowed in a body laid two places there a frame apart, and the
   *  step between them was a wave in it.) */
  private evenWidths(): void {
    const { count, evened, gone } = this, over = TRAIL.evens * (this.near ? TRAIL.evensWide : TRAIL.evensEyes);
    for (let i = 0; i < count; i++) _wide[i].subVectors(evened[i].from, evened[i].to);
    for (let i = 0; i < count; i++) {
      _side.set(0, 0, 0);
      let sum = 0, laid = 0;
      for (let k = 0; k < count; k++) {
        const off = (gone[k] - gone[i]) / over;
        if (Math.abs(off) > 2) continue;
        // (frames at one place count once: by the length of way each stands for)
        const share = Math.exp(-off * off) * (gone[Math.min(count - 1, k + 1)] - gone[Math.max(0, k - 1)] + EPS);
        _side.addScaledVector(_wide[k], share);
        laid += this.at(k).t * share;
        sum += share;
      }
      evened[i].from.copy(evened[i].to).addScaledVector(_side, 1 / sum);
      // (its newest as new as it is, or it went out short of the blade)
      evened[i].t += (laid / sum - evened[i].t) * smooth(0, TRAIL.evens, gone[count - 1] - gone[i]);
    }
  }

  private evenPlaces(scale: number): void {
    const { count, evened, gone } = this;
    gone[0] = 0;
    for (let i = 1; i < count; i++) gone[i] = gone[i - 1] + this.at(i).to.distanceTo(this.at(i - 1).to) * scale;
    const whole = gone[count - 1];
    for (let i = 0; i < count; i++) {
      const own = this.at(i), out = evened[i], reach = Math.min(TRAIL.evens, gone[i] / 2, (whole - gone[i]) / 2);
      out.from.copy(own.from);
      out.to.copy(own.to);
      out.t = own.t;
      out.w = own.w;
      if (reach < 0.02) continue;
      let sum = 0, light = 0;
      out.from.set(0, 0, 0);
      out.to.set(0, 0, 0);
      for (let k = 0; k < count; k++) {
        const off = (gone[k] - gone[i]) / reach;
        if (Math.abs(off) > 2) continue;
        // (by the length of way it stands for)
        const share = Math.exp(-off * off) * (gone[Math.min(count - 1, k + 1)] - gone[Math.max(0, k - 1)]);
        const { from, to, w } = this.at(k);
        out.from.addScaledVector(from, share);
        out.to.addScaledVector(to, share);
        light += w * share;
        sum += share;
      }
      if (sum < 1e-6) {
        out.from.copy(own.from);
        out.to.copy(own.to);
        continue;
      }
      out.from.multiplyScalar(1 / sum);
      out.to.multiplyScalar(1 / sum);
      out.w = Math.max(own.w, light / sum);
    }
  }

  /** The columns along the curve through the frames' places, oldest first; returns how many. */
  private fill(scale: number, now: number): number {
    this.scale = scale;
    this.even(scale);
    const last = this.count - 1, drawn = this.evened;
    let c = 0, gone = 0;
    for (let i = 0; i < last; i++) {
      gone += drawn[i].to.distanceTo(drawn[i + 1].to) * scale;
      const p0 = drawn[Math.max(0, i - 1)], p1 = drawn[i], p2 = drawn[i + 1], p3 = drawn[Math.min(last, i + 2)];
      const steps = Math.min(STEPS_MOST, Math.max(1, Math.ceil(p1.to.distanceTo(p2.to) * scale / STEP)));
      for (let k = 0; k < steps; k++) c = this.column(c, p0, p1, p2, p3, k / steps, now);
    }
    const end = drawn[last], columns = this.column(c, end, end, end, end, 0, now);
    this.measure(columns);
    this.taper(columns);
    this.crescent(columns, smooth(0, this.near ? TRAIL.letGoFar : TRAIL.letGo, now - this.at(last).t), 1 - smooth(0, TRAIL.young, gone));
    this.narrow(columns);
    return this.strands(columns, now);
  }

  private measure(columns: number): void {
    const position = this.mesh.geometry.getAttribute('position') as Attribute;
    _along[0] = 0;
    for (let c = 1; c < columns; c++) {
      _p.fromBufferAttribute(position, c * 2 + 1);
      _move.copy(_p).sub(_side.fromBufferAttribute(position, c * 2 - 1));
      // (as the eye sees it, over the shoulder: where the blade swung away from the eye a metre of it was a few pixels, all of
      // its narrowing in them, and both its ends were square)
      if (this.near) _move.addScaledVector(_look.subVectors(_eye, _p).normalize(), -_move.dot(_look));
      _along[c] = _along[c - 1] + _move.length();
    }
    const whole = Math.max(EPS, _along[columns - 1]);
    _length = whole;
    for (let c = 1; c < columns; c++) _along[c] /= whole;
  }

  /** The oldest of it counted as spent, whenever it was laid: it runs to a point. (By its time alone a quick blow's was all
   *  new, as wide and bright at its tail as at the blade: a strip of cloth.) */
  private taper(columns: number): void {
    const trail = this.mesh.geometry.getAttribute('trail') as Attribute;
    for (let i = 0; i < columns * 2; i++) {
      const along = _along[Math.floor(i / 2)];
      trail.setX(i, 1 - (1 - trail.getX(i)) * along ** TRAIL.tapers);
    }
  }

  /** The band drawn in to the edge's own path towards the blade: a crescent, a point at both ends. (As wide there as behind,
   *  it ended in a straight bright side at a slant to the blade: a slab.) Once the strike has let go of it (the blade goes on
   *  to its rest, and lays no more) it all runs to a point: it stood square in the air where the blade had left it.
   *  `young`, 1 as it begins, it is a thread all along. */
  private crescent(columns: number, parted: number, young: number): void {
    const position = this.mesh.geometry.getAttribute('position') as Attribute;
    if (this.near) return this.slim(columns, position, (1 - parted) * (1 - young));
    // (a one-hander's too where the others see it: drawn in as little as through his eyes, an overhead was a wedge cut off square)
    const pair = Math.abs(this.tint) === 1, seen = this.mesh.layers.isEnabled(WORLD_LAYER);
    const whole = seen && !pair ? TRAIL.oneDrawnIn : TRAIL.eyesDrawnIn;
    const furthest = whole + (1 - whole) * parted;
    const from = 1 - TRAIL.front - (0.9 - TRAIL.front) * parted;
    for (let c = 0; c < columns; c++) {
      const drawn = Math.max(young, furthest * smooth(from, 1, _along[c]));
      if (drawn <= 0) continue;
      _p.fromBufferAttribute(position, c * 2).lerp(_side.fromBufferAttribute(position, c * 2 + 1), drawn);
      position.setXYZ(c * 2, _p.x, _p.y, _p.z);
    }
  }

  /** One long thin crescent, its width by its length alone: as wide as the blade was laid, a short trail
   *  was a flap beside him, and a long one jumped in width where the blade had turned. */
  private slim(columns: number, position: Attribute, kept: number): void {
    // (laid across its path as the eye sees it, all of it to the one side, the blade's: along the blade it was a thread
    // where the blade pointed at the eye, and a triangle where it turned away)
    let sided = 0;
    for (let c = 0; c < columns; c++) {
      this.acrossPath(c, columns, position);
      sided += _across.dot(_p.fromBufferAttribute(position, c * 2).sub(_side));
    }
    // (no wider than the blade swept as it's seen, by its mean: one number a trail, so it never jumps)
    const most = TRAIL.widest, high = Math.sign(sided) * kept * this.share * Math.min(_length * (this.full ? TRAIL.fullSlim : TRAIL.slim),
      Math.max(Math.abs(sided) / columns, this.full ? TRAIL.fullLeast / this.scale : 0));
    for (let c = 0; c < columns; c++) {
      const at = _along[c], ahead = Math.max(0, (at - most) / (1 - most));
      // (rounded to its point by the blade: narrowed evenly it went out short of it, and left wide there it was cut off square)
      const swell = at < most ? smooth(0, most, at) : Math.sqrt(Math.max(0, 1 - ahead * ahead));
      this.acrossPath(c, columns, position);
      _p.copy(_side).addScaledVector(_across, high * swell);
      position.setXYZ(c * 2, _p.x, _p.y, _p.z);
    }
  }

  /** Into `_across` the way across the edge's path at a column as the eye sees it, and into `_side` the edge there. */
  private acrossPath(c: number, columns: number, position: Attribute): void {
    const reach = 3;
    _side.fromBufferAttribute(position, Math.max(0, c - reach) * 2 + 1);
    _move.fromBufferAttribute(position, Math.min(columns - 1, c + reach) * 2 + 1).sub(_side);
    _side.fromBufferAttribute(position, c * 2 + 1);
    _look.subVectors(_eye, _side);
    _across.crossVectors(_move, _look).normalize();
  }

  /** Its front drawn in once the weapon has slowed, thinner towards its hand's side. (Its light alone going, the band ended square
   *  in the air where the blade had been quick.) */
  private narrow(columns: number): void {
    const over = smooth(TRAIL.checked * 0.3, TRAIL.checked, this.slowFor);
    if (over < 0.02) return;
    const trail = this.mesh.geometry.getAttribute('trail') as Attribute;
    for (let i = 0; i < columns * 2; i++) {
      const along = _along[Math.floor(i / 2)];
      trail.setX(i, Math.max(trail.getX(i), over * smooth(0.45, 1, along)));
    }
  }

  /** Strands of it come loose and curl away behind the blade, laid after its own columns: returns how many there are now. */
  private strands(columns: number, now: number): number {
    if (columns < 8) return columns;
    const g = this.mesh.geometry, position = g.getAttribute('position') as Attribute, trail = g.getAttribute('trail') as Attribute;
    let hand = 0;
    for (let c = 0; c < columns; c += 3) {
      this.acrossPath(c, columns, position);
      hand += _across.dot(_p.fromBufferAttribute(position, c * 2).sub(_side));
    }
    const step = columns > 60 ? 2 : 1, inward = Math.sign(hand) || 1;
    // (none till there's a trail for them to come off: at its start they were an octopus on the blade)
    const long = smooth(0.6, 1.6, _length * this.scale);
    if (!long) return columns;
    let to = columns;
    for (const [off, from, waves] of STRANDS) {
      if (to + columns / step + 3 > MOST) break;
      // (a quad joins each strand to what was laid before it: with both its ends' columns shut it covers nothing)
      _p.fromBufferAttribute(position, (to - 1) * 2 + 1);
      to = this.shut(to, _p);
      for (let c = 0; c < columns; c += step) {
        const age = trail.getX(c * 2 + 1), lit = trail.getZ(c * 2 + 1);
        this.acrossPath(c, columns, position);
        const strays = TRAIL.strays * long * off * age ** 0.7 * (1 + 0.45 * Math.sin(from + _along[c] * waves + now * 5));
        const wide = TRAIL.strand * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, _along[c]))) * (this.full ? 1.5 : 1);
        _side.addScaledVector(_across, inward * strays / this.scale);
        if (!c) to = this.shut(to, _side);
        position.setXYZ(to * 2 + 1, _side.x, _side.y, _side.z);
        _side.addScaledVector(_across, inward * wide / this.scale);
        position.setXYZ(to * 2, _side.x, _side.y, _side.z);
        const glow = lit * long * TRAIL.strandGlow * smooth(0.02, 0.2, age);
        trail.setXYZ(to * 2, age * 0.8, 2 * this.tint + 0.55, glow);
        trail.setXYZ(to * 2 + 1, age * 0.8, 2 * this.tint + 1, glow);
        to++;
      }
    }
    return to;
  }

  /** A column of no width and no light at `p`; returns the next one's number. */
  private shut(c: number, p: V3): number {
    const g = this.mesh.geometry, position = g.getAttribute('position') as Attribute, trail = g.getAttribute('trail') as Attribute;
    for (const k of [c * 2, c * 2 + 1]) { position.setXYZ(k, p.x, p.y, p.z); trail.setXYZ(k, 1, 2 * this.tint + 1, 0); }
    return c + 1;
  }

  /** How clear of his own body `p` is seen from behind (0: he hides it). Brought towards the eye from there, a stroke before
   *  him was drawn over his back. */
  private clear(p: V3): number {
    if (_eye.z >= 0 || p.z <= 0) return 1;
    const way = p.z / (p.z - _eye.z), x = Math.abs(p.x + (_eye.x - p.x) * way), y = p.y + (_eye.y - p.y) * way;
    return Math.max(smooth(BODY.wide, BODY.wide + 0.25, x * this.scale), smooth(BODY.tall, BODY.tall + 0.25, y * this.scale));
  }

  /** `p` brought `near` towards the eye, no more than half of the way. */
  private nearer(p: V3): void {
    if (this.near) p.lerp(_eye, this.clear(p) * Math.min(0.45, this.near / Math.max(EPS, p.distanceTo(_eye))));
  }

  /** Column `c`, `u` of the way from `p1` to `p2`; returns the next column's number. */
  private column(c: number, p0: Sample, p1: Sample, p2: Sample, p3: Sample, u: number, now: number): number {
    const g = this.mesh.geometry;
    const position = g.getAttribute('position') as Attribute;
    const trail = g.getAttribute('trail') as Attribute;
    const age = Math.min(1, (now - (p1.t + (p2.t - p1.t) * u)) / this.life), w = (p1.w + (p2.w - p1.w) * u) * this.glow;
    // (of a stroke that starts behind him, seen from behind: brought towards the eye it lay over his own back)
    const ahead = (p1.to.z + (p2.to.z - p1.to.z) * u) * this.scale, aside = Math.abs(p1.to.x + (p2.to.x - p1.to.x) * u) * this.scale;
    const beside = this.full ? smooth(BESIDE.aside[0], BESIDE.aside[1], aside) * smooth(BESIDE.back[0], BESIDE.back[1], ahead) : 0;
    const fades = this.near ? Math.max(beside, smooth(BEHIND[0], BEHIND[1], ahead)) : 1;
    // (its hand's side laid off the edge's own curve: on a curve of its own it swung wide between two frames a metre apart, a wave)
    curveAt(p0.to, p1.to, p2.to, p3.to, u, _p);
    _across.subVectors(p1.from, p1.to).multiplyScalar(1 - u).addScaledVector(_side.subVectors(p2.from, p2.to), u);
    this.nearer(_across.add(_p));
    position.setXYZ(c * 2, _across.x, _across.y, _across.z);
    this.nearer(_p);
    position.setXYZ(c * 2 + 1, _p.x, _p.y, _p.z);
    trail.setXYZ(c * 2, age, 2 * this.tint, w * fades);
    trail.setXYZ(c * 2 + 1, age, 2 * this.tint + 1, w * fades);
    return c + 1;
  }

  dispose(): void {
    G.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
  }
}

/** every hero's model followed, and each of its weapons' trails */
const followed = new Map<Model, Map<Blade, Trail>>();

/** Each hero's weapons' trails: the places a strike swings them to this frame added, the old ones let go. Call after
 *  the camera has moved and the eyes' view placed the arms (entities/viewModel.ts `viewArms`). */
export function updateSwingTrails(): void {
  const models = new Set(G.players.map((p) => p.model));
  // Road brigands own their bodies. Never sample a crowd's shared rig or walk a wave here.
  if (G.arena?.room === 'wagon') for (const e of G.enemies) {
    if (e.type !== 'brigand' || !e.alive || e.removed || !e.obj.visible) continue;
    const model = e.model;
    if (followed.has(model) || model.swung?.some(blade => !blade.quiet)) models.add(model);
  }
  for (const [model, trails] of followed) {
    if (models.has(model)) continue;
    for (const trail of trails.values()) trail.dispose();
    followed.delete(model);
  }
  for (const model of models) {
    const swung = model.swung;
    if (!swung) continue;
    let trails = followed.get(model);
    if (!trails) followed.set(model, trails = new Map());
    for (const blade of swung) if (!trails.has(blade)) trails.set(blade, new Trail());
    const layer = armsLayerOf(model);
    for (const [blade, trail] of trails) trail.update(model.root, blade, swung.includes(blade) && !blade.quiet, G.time, layer);
  }
}

/** The way `blade` of `model`'s was seen to go as it struck, and its own way then: a blow told by its strike's name alone was a
 *  level one the way he faced, whatever the arc drawn (none: it isn't flying). */
export function sweptBy(model: Model, blade: Blade | undefined): { way: Vec3; length: Vec3 } | undefined {
  return blade && followed.get(model)?.get(blade)?.swept(model.root);
}

/** The meshes `model`'s trails draw, in the scene though they're his (through the eyes on his arms' layer). */
export function swingTrailsOf(model: Model): Node[] {
  return [...(followed.get(model)?.values() ?? [])].map((trail) => trail.mesh);
}

/** A trail's material on a quad, for the boot's warm-up (game/warmup.ts). */
export function swingTrailSamples(): Node[] {
  const g = trailGeometry(2);
  (g.getAttribute('position') as Attribute).set([0, 0, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0]);
  (g.getAttribute('trail') as Attribute).set([0, 0, 1, 0, 1, 1, 0, 0, 1, 0, 1, 1]);
  return [new Mesh(g, material)];
}
