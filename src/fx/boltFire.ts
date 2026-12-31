// What a crossbow's bolts light up (#1685; Victor: "Crossbow needs VFX uplift, especially Powderhead, looks very lame"):
// the string's gust as one leaves, the splinters where it strikes, and Powderhead's charge: its burning fuse, the sparks
// it draws in as it's about to go, and its blast, in layers that each have their own time: a white pop, spikes and a
// crown of fire, a soft ring over the floor, embers that bounce, a column of powder smoke and a scorched, glowing floor.
// Meshes of the Ranger's own light (`windLight`, warmed with his arrows), their brightness falling to nothing at every
// edge, and the particle pools: no pipeline of their own. The lights are the pool's.
import { floats, Geometry, Mesh, Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { mulberry, rand, TAU } from '../util';
import { groundHeight } from '../world/arena';
import { addEffect, crackDecal, glowRing } from './effects';
import { flash } from './lights';
import { mark, scorchMark } from './marks';
import { burst, col, debris, particles, smokePuff } from './particles';
import { windLight } from './rangerWind';

export const POWDER = 0xb06bff;
const HOT = 0xfff0ff, GOLD = 0xffb648, SMOULDER = 0x4a1c86;
const FWD = new Vec3(0, 0, 1);

type Point = [number, number, number];
/** One leaf of light: bright along its middle, nothing at its sides. `at` its middle, `side` its half-width's way. */
interface Leaf { steps: number; at(t: number): Point; side(t: number): Point; light(t: number): Point }

function leaves(all: Leaf[]): Geometry {
  const pos: number[] = [], colors: number[] = [];
  const put = (p: Point, c: Point): void => { pos.push(...p); colors.push(...c); };
  const none: Point = [0, 0, 0];
  for (const leaf of all) for (let i = 0; i < leaf.steps; i++) {
    const a = i / leaf.steps, b = (i + 1) / leaf.steps;
    const pa = leaf.at(a), pb = leaf.at(b), sa = leaf.side(a), sb = leaf.side(b), la = leaf.light(a), lb = leaf.light(b);
    for (const s of [-1, 1]) {
      const ea: Point = [pa[0] + s * sa[0], pa[1] + s * sa[1], pa[2] + s * sa[2]];
      const eb: Point = [pb[0] + s * sb[0], pb[1] + s * sb[1], pb[2] + s * sb[2]];
      put(pa, la); put(ea, none); put(pb, lb);
      put(pb, lb); put(ea, none); put(eb, none);
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(pos, 3));
  g.setAttribute('color', floats(colors, 3));
  g.userData.shared = true;
  return g;
}

/** a needle from `root` to `tip` along (dx, dy, dz), drawn in two planes across each other so it shows from any side */
function needle([dx, dy, dz]: Point, root: number, tip: number, wide: number, light: (t: number) => Point): Leaf[] {
  const flat = Math.hypot(dx, dz) || 1, a: Point = [dz / flat, 0, -dx / flat];
  const b: Point = [dy * a[2] - dz * a[1], dz * a[0] - dx * a[2], dx * a[1] - dy * a[0]];
  return [a, b].map((s) => ({
    steps: 4, light,
    at: (t) => { const r = root + (tip - root) * t; return [dx * r, dy * r, dz * r]; },
    side: (t) => { const w = wide * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)); return [s[0] * w, s[1] * w, s[2] * w]; },
  }));
}

/** the gust off the string: needles in a narrow cone along +z, 1 m long */
const gust = leaves((() => {
  const r = mulberry(1685), all: Leaf[] = [];
  for (let i = 0; i < 9; i++) {
    const turn = (i + r()) * TAU / 9, off = i ? 0.1 + r() * 0.3 : 0;
    const way: Point = [Math.sin(off) * Math.cos(turn), Math.sin(off) * Math.sin(turn), Math.cos(off)];
    all.push(...needle(way, 0.04, i ? 0.35 + r() * 0.4 : 1, i ? 0.03 : 0.055, (t) => { const k = (1 - t) ** 1.4; return [k, k, k]; }));
  }
  return all;
})());

/** the blast's spikes: long needles out over the upper half of a ball 1 m round, white at the root, violet out */
const spikes = leaves((() => {
  const r = mulberry(749), all: Leaf[] = [];
  for (let i = 0; i < 26; i++) {
    const a = (i + r()) * TAU / 26, up = 0.04 + r() * 1.05;
    all.push(...needle([Math.sin(a) * Math.cos(up), Math.sin(up), Math.cos(a) * Math.cos(up)], 0.1 + r() * 0.1, 0.55 + r() * 0.45,
      0.02 + r() * 0.025, (t) => { const k = (1 - t) ** 0.8; return [k * (1.5 - 0.7 * t), k * (1.35 - 1.1 * t), k * 1.7]; }));
  }
  return all;
})());

/** the crown of fire: broad billows rolling out and up, gold at the heart of each and violet to its ragged top */
const crown = leaves((() => {
  const r = mulberry(32), all: Leaf[] = [];
  for (let i = 0; i < 17; i++) {
    const a = (i + r() * 0.8) * TAU / 17, high = 0.55 + r() * 0.5, wide = 0.075 + r() * 0.06, curl = (r() - 0.5) * 0.9, inner = i % 3 === 0 ? 0.5 : 1;
    all.push({
      steps: 9,
      at: (t) => { const b = a + curl * t, out = inner * (0.12 + 0.78 * Math.sin(t * 1.9)); return [Math.sin(b) * out, high * Math.sin(t * 1.75), Math.cos(b) * out]; },
      side: (t) => { const b = a + curl * t, w = wide * Math.sin(Math.PI * (0.1 + 0.9 * t)) * (1 + 0.35 * Math.sin(11 * t + i)); return [Math.cos(b) * w, 0.1 * w, -Math.sin(b) * w]; },
      light: (t) => { const k = Math.min(1, t * 6 + 0.2) * (1 - t) ** 1.1; return [k * (1.35 - 0.75 * t), k * (0.62 * (1 - t) ** 2 + 0.1), k * (0.3 + 1.05 * t)]; },
    });
  }
  return all;
})());

/** a bolt's streak: one straight line of light from its point (z 0) back to z -1, 1 m thick before it is scaled, hot just
 *  behind the point and nothing at its sides and its end. (An arrow's own streak, `flight`, has a barbed head and two
 *  strands beside it: stretched to a bolt's length and five a second, each stood in the air as a yellow kite of loose
 *  lines; Victor: "full auto has a weird arrow animation effect", "it doesn't really fit".) */
const streak = leaves([[1, 0, 0], [0, 1, 0]].map(([x, y]): Leaf => ({
  steps: 8,
  at: (t) => [0, 0, -t],
  side: (t) => { const w = 0.5 * Math.min(1, t * 9) * (1 - 0.6 * t); return [x * w, y * w, 0]; },
  light: (t) => { const k = Math.min(1, 0.3 + t * 8) * (1 - t) ** 1.6; return [k, k, k]; },
})));

/** What the crossbow's shots draw with, for their `warm` hooks. */
export const warmBoltFire = (): Mesh[] => [gust, spikes, crown, streak].map((g) => new Mesh(g, windLight(HOT, 1)));

/** A mesh of light that lives `life` s, `step(k)` placing it and giving its strength; stepped once as it's made (an effect
 *  is drawn before its first update). */
function light(geo: Geometry, tint: number, gain: number, life: number, step: (mesh: Mesh, k: number) => number): void {
  const mat = windLight(tint, gain), mesh = new Mesh(geo, mat);
  mesh.frustumCulled = false;
  mat.opacity = step(mesh, 0);
  G.scene.add(mesh);
  let t = 0;
  addEffect({
    update(dt) { t += dt; const k = Math.min(1, t / life); mat.opacity = step(mesh, k); return k < 1; },
    dispose() { G.scene.remove(mesh); mat.dispose(); },
  });
}

/** What a bolt in flight tells its streak. */
interface Flying { alive: boolean; pos: Vec3; vel: Vec3; tip: number }
const _point = new Vec3(), _on = new Vec3();

/** The streak a bolt from `origin` draws behind its point, `long` m at the most and `thick` m through: gone within
 *  `STREAK_OUT` s of its end, shrinking up into where it struck, so a stream of them never lies in the air. */
const STREAK_OUT = 0.05;
export function boltStreak(bolt: Flying, origin: Vec3, tint: number, long: number, thick: number, gain: number): void {
  const mat = windLight(tint, gain), mesh = new Mesh(streak, mat), from = origin.clone();
  mesh.visible = false;
  mesh.frustumCulled = false;
  G.scene.add(mesh);
  let gone = 0;
  addEffect({
    update(dt) {
      if (bolt.alive) {
        _on.copy(bolt.vel).normalize();
        _point.copy(bolt.pos).addScaledVector(_on, bolt.tip);
        mesh.position.copy(_point);
        mesh.quaternion.setFromUnitVectors(FWD, _on);
        mesh.scale.set(thick, thick, Math.max(0.01, Math.min(long, _point.distanceTo(from))));
        mesh.visible = true;
      } else gone += dt;
      const left = Math.max(0, 1 - gone / STREAK_OUT);
      if (gone > 0) mesh.scale.z = Math.max(0.01, mesh.scale.z * left);
      mat.opacity = left;
      return gone < STREAK_OUT;
    },
    dispose() { G.scene.remove(mesh); mat.dispose(); },
  });
}

const _side = new Vec3(), _up = new Vec3(), _way = new Vec3();
/** `n` sparks from `at` in a cone of `wide` round `way` (unit), `speed` m/s at the most. */
function spray(at: Vec3, way: Vec3, n: number, speed: number, wide: number, color: number, colorEnd: number, size: number, life: number, gravity = 7): void {
  _side.set(way.z, 0, -way.x);
  if (_side.lengthSq() < 1e-6) _side.set(1, 0, 0);
  _side.normalize();
  _up.crossVectors(way, _side);
  const c = col(color, 3), ce = col(colorEnd, 1);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, r = wide * Math.sqrt(Math.random()), s = speed * rand(0.35, 1), x = Math.cos(a) * r, y = Math.sin(a) * r;
    particles.glow.spawn({
      x: at.x, y: at.y, z: at.z,
      vx: (way.x + _side.x * x + _up.x * y) * s, vy: (way.y + _side.y * x + _up.y * y) * s, vz: (way.z + _side.z * x + _up.z * y) * s,
      life: life * rand(0.5, 1.2), size: size * rand(0.6, 1.3), sizeEnd: 0.01, color: c, colorEnd: ce, gravity, drag: 2.4, ground: groundHeight(at.x, at.z),
    });
  }
}

/** A bolt leaving the string at `at` along `dir`: a gust of light, sparks off the rail and a breath of smoke. `size` 1 is
 *  a single shot's; a stream's are smaller, as five leave a second. */
export function boltGust(at: Vec3, dir: Vec3, tint: number, size = 1): void {
  const long = 1.15 * size;
  light(gust, tint, 1.7, 0.13, (mesh, k) => {
    mesh.position.copy(at).addScaledVector(dir, 0.12 + 0.35 * k * size);
    mesh.quaternion.setFromUnitVectors(FWD, dir);
    const f = 1 - (1 - k) ** 3;
    mesh.scale.set(size * (0.5 + 0.6 * f), size * (0.5 + 0.6 * f), long * (0.45 + 0.55 * f));
    return (1 - k) ** 1.3;
  });
  spray(at, dir, Math.round(9 * size), 9 * size, 0.42, HOT, tint, 0.055, 0.22, 3);
  smokePuff(at, { count: Math.round(3 * size), color: 0x8d8894, alpha: 0.16, size: 0.16, sizeEnd: 0.6 * size, life: 0.5, speed: 0.5, rise: 0.4 });
}

/** A bolt going into a body at `at`, flying `vel`: sparks and splinters thrown back off it, and a spark that stands a
 *  moment. */
export function boltStruck(at: Vec3, vel: Vec3, tint: number, size = 1): void {
  _way.copy(vel).normalize().negate();
  _way.y += 0.25;
  const back = _way.normalize().clone();
  light(gust, tint, 1.5, 0.16, (mesh, k) => {
    mesh.position.copy(at);
    mesh.quaternion.setFromUnitVectors(FWD, back);
    const f = 1 - (1 - k) ** 3, s = size * (0.35 + 0.65 * f);
    mesh.scale.set(s * 1.7, s * 1.7, s * 0.8);
    return 1 - k * k;
  });
  spray(at, back, Math.round(12 * size), 6.5, 0.85, HOT, tint, 0.07 * size, 0.32);
  debris(at, { count: Math.round(3 * size), color: 0x6a4a2a, speed: 2.4, size: 0.05, life: 0.5 });
}

/** Powderhead's charge alight: `flying` it leaves a burning tail and smoke, `burning` its fuse spits, faster and brighter
 *  as `k` goes to 1, and draws the light about it in. */
export function powderFuse() {
  const at = new Vec3();
  let owed = 0, puff = 0, glow = 0;
  const lamp = { position: at };
  const slot = flash({ color: POWDER, intensity: 5, distance: 5, life: 0.12, hold: 6, follow: lamp });
  /** a soft light on the charge itself, laid sixty times a second and gone as soon: it stands steady, never blinks */
  const halo = (dt: number, size: number, gain: number): void => {
    for (glow = Math.min(2, glow + dt * 60); glow >= 1; glow--) {
      particles.glow.spawn({ x: at.x, y: at.y, z: at.z, life: 0.07, size, sizeEnd: size * 0.7, color: col(0xd9b0ff, gain), colorEnd: col(POWDER, gain * 0.3) });
    }
  };
  return {
    flying(pos: Vec3, vel: Vec3, dt: number): void {
      at.copy(pos);
      halo(dt, 0.42, 1.2);
      // (laid along the whole of the frame's flight: a metre of it a frame, they stood in clumps)
      const n = Math.min(12, Math.round((owed += dt * 260)));
      owed -= n;
      const hot = col(0xffd9a0, 3), cool = col(POWDER, 0.9);
      for (let i = 0; i < n; i++) {
        const b = (i + Math.random()) / n * dt;
        particles.glow.spawn({
          x: pos.x - vel.x * b, y: pos.y - vel.y * b, z: pos.z - vel.z * b,
          vx: vel.x * 0.05 + rand(-1.1, 1.1), vy: rand(-0.5, 1.4), vz: vel.z * 0.05 + rand(-1.1, 1.1),
          life: rand(0.2, 0.5), size: rand(0.06, 0.15), sizeEnd: 0.01, color: hot, colorEnd: cool, gravity: 4, drag: 1.5,
        });
      }
      const m = Math.min(4, Math.floor(puff += dt * 55));
      puff -= m;
      for (let i = 0; i < m; i++) {
        const b = (i + Math.random()) / m * dt;
        particles.smoke.spawn({
          x: pos.x - vel.x * b, y: pos.y - vel.y * b, z: pos.z - vel.z * b, vx: rand(-0.2, 0.2), vy: rand(0.2, 0.6), vz: rand(-0.2, 0.2),
          life: rand(0.5, 0.9), size: 0.14, sizeEnd: 0.55, color: col(0x3a3046), alpha: 0.34, drag: 1.5,
        });
      }
    },
    burning(pos: Vec3, k: number, radius: number, dt: number): void {
      at.copy(pos);
      halo(dt, 0.45 + 0.65 * k * k, 1.2 + 2 * k * k);
      const spits = Math.min(16, Math.floor(owed += dt * (90 + 190 * k)));
      owed -= spits;
      const hot = col(0xffe2b8, 3.2), cool = col(POWDER, 1);
      for (let i = 0; i < spits; i++) {
        const a = Math.random() * TAU, out = rand(0.6, 2.6);
        particles.glow.spawn({
          x: pos.x, y: pos.y, z: pos.z, vx: Math.cos(a) * out, vy: rand(1.5, 5.5), vz: Math.sin(a) * out,
          life: rand(0.18, 0.42), size: rand(0.04, 0.11), sizeEnd: 0.01, color: hot, colorEnd: cool, gravity: 12, drag: 1,
        });
      }
      // (motes drawn in from as far as the blast will reach: it says how wide, and that it's coming)
      const motes = Math.min(6, Math.floor(puff += dt * 80));
      puff -= motes;
      for (let i = 0; i < motes; i++) {
        const a = Math.random() * TAU, r = radius * rand(0.45, 0.95), up = rand(0.1, 1.5), life = 0.26;
        particles.glow.spawn({
          x: pos.x + Math.cos(a) * r, y: pos.y + up - 0.4, z: pos.z + Math.sin(a) * r,
          vx: -Math.cos(a) * r / life, vy: (0.4 - up) / life, vz: -Math.sin(a) * r / life,
          life, size: 0.05, sizeEnd: 0.13, color: col(POWDER, 0.5), colorEnd: col(0xe6c8ff, 2.2),
        });
      }
    },
    /** its light let go (unless the pool has lent it on) */
    out(): void { if (slot.follow === lamp) slot.life = 0; },
  };
}

/** The charge going off at `at`, reaching `radius` m. */
export function powderBlast(at: Vec3, radius: number): void {
  const ground = groundHeight(at.x, at.z), foot = { x: at.x, y: ground, z: at.z }, turn = Math.random() * TAU;
  const low = new Vec3(at.x, ground + Math.min(0.6, at.y - ground), at.z);
  // the flash: a white pop at the charge, gone in a tenth of a second
  const pop = col(HOT, 2.6), popEnd = col(POWDER, 0.9);
  for (let i = 0; i < 8; i++) particles.glow.spawn({
    x: at.x + rand(-0.15, 0.15), y: at.y + rand(-0.1, 0.25), z: at.z + rand(-0.15, 0.15), vx: rand(-1.5, 1.5), vy: rand(0, 2), vz: rand(-1.5, 1.5),
    life: rand(0.1, 0.18), size: rand(0.8, 1.25), sizeEnd: 0.3, color: pop, colorEnd: popEnd, drag: 4,
  });
  flash({ color: 0xc88cff, intensity: 12, distance: 10, life: 0.42, hold: 0.04, pos: { x: at.x, y: Math.max(at.y, ground + 0.9), z: at.z } });
  // the spikes: out at once, their light running ahead of the fire
  light(spikes, HOT, 1.9, 0.26, (mesh, k) => {
    mesh.position.copy(low);
    mesh.rotation.y = turn;
    mesh.scale.setScalar(radius * (0.3 + 0.75 * (1 - (1 - k) ** 4)));
    return (1 - k) ** 1.2;
  });
  // the fire: one crown low and wide over the floor, one slower and higher that lifts off it as it cools
  light(crown, 0xffffff, 1.25, 0.45, (mesh, k) => {
    const f = 1 - (1 - k) ** 4;
    mesh.position.copy(low).setY(ground + 0.05 + 0.25 * k * k);
    mesh.rotation.y = turn + 0.35 * k;
    mesh.scale.set(radius * (0.2 + 0.8 * f), radius * (0.15 + 0.42 * f), radius * (0.2 + 0.8 * f));
    return 1 - k * k;
  });
  light(crown, 0xffe6ff, 1, 0.75, (mesh, k) => {
    const f = 1 - (1 - k) ** 3;
    mesh.position.copy(low).setY(low.y + 1.1 * k * k);
    mesh.rotation.y = turn + 1.9 - 0.6 * k;
    mesh.scale.set(radius * (0.12 + 0.48 * f), radius * (0.2 + 0.75 * f), radius * (0.12 + 0.48 * f));
    return Math.min(1, 0.4 + k * 8) * (1 - k) ** 1.5;
  });
  // the shock over the floor: soft rings, one quick to the blast's edge and one behind it
  glowRing(foot, { color: 0xc48dff, intensity: 1.5, from: 0.4, to: radius, life: 0.32 });
  glowRing(foot, { color: POWDER, intensity: 0.7, from: 0.2, to: radius * 1.1, life: 0.6 });
  // what's left on the floor: soot, a glow in it that dies, and hot cracks
  scorchMark(foot, { size: radius * 1.7, life: 8, opacity: 0.8 });
  mark(foot, { kind: 'scorch', size: radius * 0.9, colour: 0x8a3fe0, strength: 0.25, glow: 1.4, life: 1.6, fade: 1.5 });
  crackDecal(foot, { size: radius * 0.75, color: POWDER, intensity: 1.8, life: 1.9 });
  // embers thrown high that fall and bounce, gold among the violet, and the powder's smoke rolling up after the light
  burst(at, { count: 34, color: GOLD, colorEnd: 0xa02a10, intensity: 3.4, speed: 7.5, up: 6.5, life: 1.1, size: 0.13, gravity: 13, drag: 0.7, ground });
  burst(at, { count: 30, color: 0xe2bfff, colorEnd: POWDER, speed: 9.5, up: 4, life: 0.65, size: 0.12, gravity: 9, drag: 1.2, ground });
  debris(foot, { count: 16, speed: 6, size: 0.15, ground });
  smokePuff(low, { count: 9, color: 0x1d1826, alpha: 0.6, size: 0.7, sizeEnd: 2.3, life: 1.5, speed: 2.6, rise: 1.2 });
  smokePuff(low, { count: 5, color: 0x5b4a72, alpha: 0.5, size: 0.7, sizeEnd: 1.9, life: 2, speed: 0.7, rise: 2.3 });
}

/** A foe the blast took, its middle at `at`: embers clinging to it that smoke for a moment, blown on from the blast. */
export function powderSinged(at: Vec3, from: Vec3): void {
  _way.set(at.x - from.x, 0.35, at.z - from.z).normalize();
  const way = _way.clone();
  spray(at, way, 9, 6, 0.7, GOLD, SMOULDER, 0.08, 0.5);
  smokePuff(at, { count: 2, color: 0x2b2334, alpha: 0.35, size: 0.35, sizeEnd: 1, life: 0.9, speed: 0.6, rise: 1.1 });
}
