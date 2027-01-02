// What stirs the river's water (looks: engine/looks/river.ts): rings that go out from a step, a leap or a muzzle and are
// carried down it, and the water parting round whoever stands in it (from Kenneth: "need animation for when walking in
// water, like water effect when going in water", "better ripple effects"). A hero in it, a partner's too, throws a
// splash at each step, more as he wades in, and leaves a wake.
import { rushContact } from '../../engine/looks/riverLife';
import { G } from '../../state';
import { col, particles } from '../../fx/particles';
import { wade } from '../../core/sounds/wade';
import { heroesOutdoors } from '../../net/villageLink';
import type { Player } from '../../entities/player';
import { RIVER, deckAt, landHeight, riverLine } from '../villageLand';

/** how many rings the water carries at once and how long one lasts (s), how many bodies it parts round, and how fast it runs (m/s) */
export const RINGS = 14, RING_LASTS = 2.6, WADERS = 4, RUNS = 1.9;
/** how far apart along the river its line's points are (m) */
export const STEP = Math.hypot(riverLine[1][0] - riverLine[0][0], riverLine[1][1] - riverLine[0][1]);
/** how much of its speed carries a ring along: slower than the surface shows, by the drag of the banks */
const CARRIED = 0.45;

interface Ring { x: number; z: number; age: number; strong: number; vx: number; vz: number }
const rings: Ring[] = Array.from({ length: RINGS }, () => ({ x: 0, z: 0, age: Infinity, strong: 0, vx: 0, vz: 0 }));
/** a body in the water: where, how the water goes past it (m/s) and how much of it there is (0 to 1) */
interface Wader { x: number; z: number; vx: number; vz: number; much: number }
const waders: Wader[] = Array.from({ length: WADERS }, () => ({ x: 0, z: 0, vx: 0, vz: 0, much: 0 }));

/** The point of the river's line nearest (x, z), and how far off it that is (m). */
export function nearestOfRiver(x: number, z: number): { k: number; off: number } {
  let k = 0, least = Infinity;
  for (let i = 0; i < riverLine.length; i++) {
    const d = (riverLine[i][0] - x) ** 2 + (riverLine[i][1] - z) ** 2;
    if (d < least) { least = d; k = i; }
  }
  return { k, off: Math.sqrt(least) };
}
/** The way the river runs at (x, z), a unit long. */
function runsAt(x: number, z: number): [number, number] {
  const { k } = nearestOfRiver(x, z), a = riverLine[Math.max(0, k - 1)], b = riverLine[Math.min(riverLine.length - 1, k + 1)], long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
}

/** How deep the water is at (x, z) (m), 0 on dry land and on a bridge. */
export const waterDeep = (x: number, z: number): number => (deckAt(x, z) !== null ? 0 : Math.max(0, RIVER.water - landHeight(x, z)));

/** A ring sent out over the water from (x, z), `strong` 1 for a man's step. The faintest gives way to it. */
export function ripple(x: number, z: number, strong: number): void {
  let one = rings[0];
  const left = (r: Ring): number => (r.age >= RING_LASTS ? 0 : r.strong * (1 - r.age / RING_LASTS));
  for (const r of rings) if (left(r) < left(one)) one = r;
  if (left(one) > strong) return;
  const [vx, vz] = runsAt(x, z);
  Object.assign(one, { x, z, age: 0, strong, vx: vx * RUNS * CARRIED, vz: vz * RUNS * CARRIED });
}

/** Drops thrown up at (x, z), `strong` 1 for a man's step, on along (vx, vz) (m/s). */
export function splash(x: number, z: number, strong: number, vx = 0, vz = 0): void {
  // (the village is built before there's anything to throw drops with)
  if (!particles.smoke) return;
  const lit = 1 - 0.72 * G.arena.village.night, drop = col(0xd6e4e6, lit), white = col(0xe9f1f0, lit);
  for (let k = 0, n = Math.round(5 + 9 * strong); k < n; k++) {
    const a = Math.random() * 6.283, out = (0.35 + Math.random() * 0.95) * Math.sqrt(strong), size = 0.018 + Math.random() * 0.026;
    particles.smoke.spawn({
      x: x + Math.cos(a) * 0.1, y: RIVER.water + 0.02, z: z + Math.sin(a) * 0.1, vx: Math.cos(a) * out + vx * 0.4, vy: (0.9 + Math.random() * 1.3) * Math.sqrt(strong), vz: Math.sin(a) * out + vz * 0.4,
      life: 0.3 + Math.random() * 0.25, size, sizeEnd: size * 0.5, color: drop, alpha: 0.85, gravity: 9.8, drag: 0.4, ground: RIVER.water,
    });
  }
  for (let k = 0; k < 2 + 2 * strong; k++) {
    const a = Math.random() * 6.283;
    particles.smoke.spawn({
      x: x + Math.cos(a) * 0.12, y: RIVER.water + 0.03, z: z + Math.sin(a) * 0.12, vx: Math.cos(a) * 0.3, vy: 0.25, vz: Math.sin(a) * 0.3,
      life: 0.35, size: 0.12, sizeEnd: 0.34 * Math.sqrt(strong), color: white, alpha: 0.2 * strong, drag: 2,
    });
  }
}

/** how far a hero goes in the water between two splashes, a leg's stride (m), and how deep it's a wade (m) */
const STRIDE = 0.62, WADES = 0.045;
/** each hero's wade: how far since his last splash, which leg's next, and for how long he's stood */
const wades = new WeakMap<Player, { x: number; z: number; went: number; leg: number; still: number; wet: boolean }>();

function waded(p: Player, dt: number, slot: Wader): void {
  const { x, z } = p.pos;
  let w = wades.get(p);
  if (!w) wades.set(p, w = { x, z, went: 0, leg: 1, still: 0, wet: false });
  const dx = x - w.x, dz = z - w.z, went = Math.hypot(dx, dz), jumped = went > 2;
  w.x = x;
  w.z = z;
  const deep = p.lift > 0.2 || p.ladder ? 0 : waterDeep(x, z), wet = deep > WADES, much = Math.min(1, deep / 0.26);
  slot.much = wet ? much : 0;
  if (jumped || !wet && !w.wet) { w.wet = wet; return; }
  const speed = dt > 0 ? went / dt : 0, vx = dt > 0 ? dx / dt : 0, vz = dt > 0 ? dz / dt : 0, metres = Math.hypot(x - G.player.pos.x, z - G.player.pos.z);
  const [rx, rz] = runsAt(x, z);
  // (eased: his place is told in steps)
  const ease = Math.min(1, dt * 10);
  slot.x = x;
  slot.z = z;
  slot.vx += (rx * RUNS * 0.6 - vx - slot.vx) * ease;
  slot.vz += (rz * RUNS * 0.6 - vz - slot.vz) * ease;
  const land = (strong: number, side: number): void => {
    const long = speed || 1, sx = x - vz / long * 0.13 * side + vx / long * 0.12, sz = z + vx / long * 0.13 * side + vz / long * 0.12;
    ripple(sx, sz, strong);
    splash(sx, sz, strong * (0.45 + 0.55 * much), vx, vz);
    wade.step(metres, strong);
  };
  if (wet !== w.wet) {
    // (in off the bank with a splash, and out of it with a smaller one)
    w.wet = wet;
    w.went = 0;
    if (speed > 0.4) land(wet ? Math.min(1.7, 0.8 + speed * 0.13) : 0.5, 0);
    return;
  }
  w.went += went;
  if (speed > 0.35) {
    w.still = 0;
    const stride = STRIDE + speed * 0.05;
    if (w.went < stride) return;
    w.went = Math.min(w.went - stride, stride);
    w.leg = -w.leg;
    land(Math.min(1.35, 0.5 + speed * 0.13), w.leg);
  } else {
    // (stood in it, a slow ring now and then)
    w.still += dt;
    if (w.still > 1.1) { w.still = 0; ripple(x, z, 0.24); }
  }
}

/** The water's frame. */
export function stirWater(dt: number): void {
  for (const r of rings) {
    if (r.age >= RING_LASTS) continue;
    r.age += dt;
    r.x += r.vx * dt;
    r.z += r.vz * dt;
  }
  const heroes = heroesOutdoors();
  for (let k = 0; k < WADERS; k++) {
    rushContact[4 * k] = heroes[k]?.pos.x ?? -500;
    rushContact[4 * k + 1] = heroes[k]?.pos.z ?? -500;
    if (heroes[k]) waded(heroes[k], dt, waders[k]);
    else waders[k].much = 0;
  }
}

/** The rings and the waders laid into the look's numbers from `at`: (x, z, age, strength) each, then (x, z, the water
 *  past it x and z, none where there's no one). */
export function stirred(out: Float32Array, at: number): void {
  for (const r of rings) {
    const on = r.age < RING_LASTS;
    out[at++] = on ? r.x : 0; out[at++] = on ? r.z : 0; out[at++] = on ? r.age : 0; out[at++] = on ? r.strong : 0;
  }
  for (const w of waders) { const on = w.much > 0; out[at++] = on ? w.x : 0; out[at++] = on ? w.z : 0; out[at++] = on ? w.vx * w.much : 0; out[at++] = on ? w.vz * w.much : 0; }
}
