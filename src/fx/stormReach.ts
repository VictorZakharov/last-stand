// What Thunder Crescent does to the place it runs through (from the owner: "need to have VFX that integrates into the environment
// more"): its bolts leap off it to the pillars, tombs and trees it passes and go to earth in the floor beside it, each lighting
// what it strikes and leaving it scorched, the rent smoulders black with arcs still crawling along it, and its light stays behind.
import { Raycaster, Vec3, type Hit } from '../engine/api/index.ts';
import { schedule } from '../core/timers';
import { tunable } from '../core/tuning';
import { G } from '../state';
import type { Obstacle } from '../types';
import { rand } from '../util';
import { inObstacle } from '../world/collision';
import { groundHeight } from '../world/ground';
import { jet } from './brokenFloor';
import { addEffect, lightning } from './effects';
import { flashFree } from './lights';
import { mark, scorchMark } from './marks';
import { col, debris, particles } from './particles';
import { rockProp } from './propRock';
import { strikeBolt } from './stormWave';

type Flat = Pick<Vec3, 'x' | 'z'>;

export const STORM_REACH = tunable('stormReach', {
  /** how far off its middle it leaps to what stands there (m), and to how many of them at most */
  leaps: 5.5, most: 7,
  /** how often a bolt goes to earth beside it (s), and how far out (m) */
  earths: 0.12, out: 3.4,
  /** how long the rent smoulders with arcs along it (s), how often one crawls (s), and how long its scar lies (s) */
  crawls: 1.5, every: 0.1, scar: 7,
  /** the light it strikes from a stone, and that left along the rent */
  struck: 7, left: 12,
});

const BLUE = 0x5a8cff, PALE = 0x9cc0ff;
const ray = new Raycaster(), aim = new Vec3();

/** Where a bolt from `from` strikes `stone`: the face it draws, or its circle where it has none of its own to meet. */
function faceOf(from: Vec3, stone: Obstacle): Vec3 {
  const foot = groundHeight(stone.x, stone.z), high = foot + Math.min(stone.h, 3.2) * rand(0.3, 0.75);
  aim.set(stone.x - from.x, high - from.y, stone.z - from.z);
  const away = Math.hypot(aim.x, aim.z) || 1, hits: Hit[] = [];
  const to = new Vec3(stone.x - aim.x / away * stone.r, high, stone.z - aim.z / away * stone.r);
  if (!stone.prop) return to;
  ray.set(from, aim.normalize());
  stone.prop.raycast(ray, hits);
  return hits.length ? hits.reduce((near, hit) => (hit.distance < near.distance ? hit : near)).point.clone() : to;
}

/** Sparks off a stone at `at`, struck from `from`: they fall and skip on the floor. */
function chips(at: Vec3, from: Vec3): void {
  const x = from.x - at.x, z = from.z - at.z, far = Math.hypot(x, z) || 1, hot = col(0xd8ecff, 2.6), cold = col(0x2040ff, 0.4);
  for (let i = 0; i < 12; i++) {
    const fast = rand(1.5, 5);
    particles.glow.spawn({
      x: at.x, y: at.y, z: at.z, vx: x / far * fast + rand(-1.6, 1.6), vy: rand(-0.5, 3.4), vz: z / far * fast + rand(-1.6, 1.6),
      life: rand(0.3, 0.75), size: rand(0.03, 0.06), sizeEnd: 0.01, color: hot, colorEnd: cold, gravity: 10, drag: 0.8, ground: groundHeight(at.x, at.z),
    });
  }
}

/** Where a bolt went into a stone at `at`, from `from`: a burst of light and stone dust, the wound glowing as it cools, smoke off it. */
function burns(at: Vec3, from: Vec3): void {
  const far = Math.hypot(from.x - at.x, from.z - at.z) || 1, x = (from.x - at.x) / far, z = (from.z - at.z) / far;
  const out = { x: at.x + x * 0.15, y: at.y, z: at.z + z * 0.15 };
  particles.glow.spawn({ ...out, vx: 0, vy: 0, vz: 0, life: 0.12, size: 0.5, sizeEnd: 0.15, color: col(0x8ab4ff, 1.6), colorEnd: col(0x3060ff, 0.5) });
  // (thrown well apart and dark: together, and pale in the flash, they were a ball of cotton on the stone)
  for (let i = 0; i < 8; i++) particles.smoke.spawn({
    ...out, vx: x * rand(1, 5) + rand(-2, 2), vy: rand(-1.2, 2.6), vz: z * rand(1, 5) + rand(-2, 2),
    life: rand(0.35, 0.7), size: rand(0.1, 0.2), sizeEnd: rand(0.5, 0.9), color: col(0x5e5a54), alpha: 0.3, drag: 3,
  });
  mark(at, { kind: 'scorch', size: 0.6, depth: 0.5, colour: 0xff7a28, strength: 0.4, glow: 1.6, life: 2.6, fade: 2.3, anyFace: true });
  for (let i = 0; i < 9; i++) schedule(0.15 + i * 0.16, () => particles.smoke.spawn({
    ...out, vx: x * 0.2 + rand(-0.1, 0.1), vy: rand(0.5, 0.9), vz: z * 0.2 + rand(-0.1, 0.1),
    life: rand(0.9, 1.5), size: rand(0.12, 0.2), sizeEnd: rand(0.5, 0.9), color: col(0x55524c), alpha: 0.22, drag: 0.6,
  }));
}

/** The storm's reach into the place as its wave goes by: told each frame where the wave is. */
export function stormReach(way: Flat) {
  const struck = new Set<Obstacle>();
  let earths = 0;
  return {
    pass(dt: number, front: Vec3): void {
      const { leaps, most, out } = STORM_REACH, at = new Vec3(front.x, groundHeight(front.x, front.z) + rand(0.5, 1.3), front.z);
      for (const stone of G.arena.obstacles) {
        if (struck.size >= most) break;
        const x = stone.x - front.x, z = stone.z - front.z, along = x * way.x + z * way.z;
        // (as it draws level: behind it, the bolt would point back at him)
        if (struck.has(stone) || stone.prop?.broken || along > 1.6 || along < -1 || Math.hypot(x, z) > leaps + stone.r) continue;
        struck.add(stone);
        const to = faceOf(at, stone);
        strikeBolt(at, to, { thick: 0.15, lasts: 0.24, forks: 3 });
        chips(to, at);
        burns(to, at);
        if (stone.prop) rockProp(stone.prop, { x: to.x - at.x, z: to.z - at.z });
        // (and stone broken off it)
        debris({ x: to.x, y: Math.max(0, to.y - groundHeight(to.x, to.z)), z: to.z }, { count: 5, speed: 3 });
        // (kept up off the floor: by a low stone it burnt a white patch into the paving)
        const lit = { x: to.x + (at.x - to.x) * 0.25, y: Math.max(to.y, groundHeight(to.x, to.z) + 1.3), z: to.z + (at.z - to.z) * 0.25 };
        flashFree({ color: BLUE, intensity: STORM_REACH.struck, distance: 5, life: 0.26, pos: lit });
        mark({ x: to.x, y: to.y, z: to.z }, { kind: 'scorch', size: 1.3, depth: 0.5, colour: 0x050406, strength: 0.95, life: STORM_REACH.scar, anyFace: true });
      }
      if ((earths -= dt) > 0) return;
      earths = STORM_REACH.earths;
      const side = Math.random() < 0.5 ? -1 : 1, off = side * rand(1.5, out), on = rand(-0.4, 1.4);
      const x = front.x + way.x * on + way.z * off, z = front.z + way.z * on - way.x * off;
      if (Math.hypot(x, z) > G.arena.radius || inObstacle({ x, z }, 0.1)) return;
      const to = new Vec3(x, groundHeight(x, z) + 0.03, z);
      strikeBolt(at, to, { thick: 0.09, lasts: 0.14, forks: 1 });
      jet(x, z, { x: way.z * side, z: -way.x * side }, 0.45, 'storm');
      scorchMark(to, { size: rand(0.5, 0.95), life: STORM_REACH.scar, opacity: 0.8 });
    },
  };
}

/** What the rent from `at` along `way` leaves as it runs `far` at `speed`: scorched stone, light, and arcs crawling in it. */
export function rentSmoulders(at: Flat, way: Flat, far: number, speed: number): void {
  const { crawls, every, scar, left } = STORM_REACH, place = (along: number, off = 0): Flat => ({ x: at.x + way.x * along + way.z * off, z: at.z + way.z * along - way.x * off });
  let clock = 0, scorched = 0, next = 0, lit = 0;
  const low = new Vec3(), high = new Vec3();
  addEffect({
    update(dt: number) {
      clock += dt;
      const head = Math.min(far, clock * speed);
      for (; scorched <= head && scorched < far; scorched += 0.85) scorchMark(place(scorched, rand(-0.18, 0.18)), { size: rand(1.3, 1.9), life: scar, opacity: 0.8 });
      // (its light left at a third and two thirds of the way: all of it rode with the wave, and the floor behind went dark at once)
      if (lit < 2 && head > far * (0.22 + 0.36 * lit)) {
        const { x, z } = place(far * (0.22 + 0.36 * lit++));
        flashFree({ color: BLUE, intensity: left, distance: 8, life: 1.1, pos: { x, y: groundHeight(x, z) + 1, z } });
      }
      if ((next -= dt) <= 0) {
        next = every * (1 + 2.5 * clock / crawls);
        const from = rand(0, head), to = Math.min(far, from + rand(0.4, 1.1)), a = place(from, rand(-0.2, 0.2)), b = place(to, rand(-0.35, 0.35));
        low.set(a.x, groundHeight(a.x, a.z) + 0.05, a.z);
        high.set(b.x, groundHeight(b.x, b.z) + rand(0.04, 0.4), b.z);
        lightning(low.clone(), high.clone(), { color: PALE, intensity: 1.9, width: 0.018, life: 0.11, segments: 7, jag: 0.12, branches: 0 });
      }
      return clock < crawls;
    },
    dispose() { /* (each of its marks and arcs is an effect of its own) */ },
  }).update(0);
}
