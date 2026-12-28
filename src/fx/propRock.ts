// A gravestone, tomb or tree rocked on its foot by what goes off beside it (Thunder Crescent's bolts, Iron Bellow's roar, Bull Rush's
// stop): pushed over a little, back and still again in under a second, grit shaken off it. Only its look moves: its circles, its top
// and its shadow stay as they were, a few centimetres at most.
import { Mat4, Vec3 } from '../engine/api/index.ts';
import { tunable } from '../core/tuning';
import { G } from '../state';
import { rand } from '../util';
import type { Prop } from '../world/destructible';
import { groundHeight } from '../world/ground';
import { addEffect } from './effects';
import { col, particles } from './particles';

type Flat = Pick<Vec3, 'x' | 'z'>;

export const PROP_ROCK = tunable('propRock', {
  /** how far its top goes (m), and the most it leans however low it is (rad) */
  top: 0.34, leans: 0.2,
  /** how fast it rocks (rad a second), how fast that dies down (a second) and how long it goes on (s) */
  beats: 14, dies: 3.4, lasts: 1.3,
});

const rocking = new Set<Prop>();
const away = new Vec3(), back = new Mat4();

/** `prop` rocked along `way`, `strong` a share of the most. One already rocking is left to it. */
export function rockProp(prop: Prop, way: Flat, strong = 1): void {
  if (prop.broken || rocking.has(prop)) return;
  const far = Math.hypot(way.x, way.z);
  if (far < 1e-4) return;
  rocking.add(prop);
  const n = prop.parts.length, foot = new Vec3();
  for (const part of prop.parts) foot.x += part.x / n, foot.z += part.z / n;
  foot.y = groundHeight(foot.x, foot.z);
  const high = Math.max(...prop.parts.map(({ h }) => h)), wide = Math.max(...prop.parts.map(({ r }) => r));
  const most = Math.min(PROP_ROCK.leans, PROP_ROCK.top / Math.max(0.5, high)) * strong;
  // (about the line across its way, so its top goes along it)
  const axis = new Vec3(way.z / far, 0, -way.x / far), turned = new Mat4();
  for (let i = 0; i < 7; i++) {
    const round = rand(0, Math.PI * 2);
    particles.smoke.spawn({
      x: foot.x + Math.cos(round) * wide, y: foot.y + rand(0.05, Math.min(high, 2.6)), z: foot.z + Math.sin(round) * wide,
      vx: Math.cos(round) * rand(0.2, 0.9), vy: rand(-0.4, 0.3), vz: Math.sin(round) * rand(0.2, 0.9),
      life: rand(0.5, 1), size: rand(0.12, 0.25), sizeEnd: rand(0.5, 0.9), color: col(0x5a5248), alpha: 0.35 * strong, gravity: 1.2, drag: 1.6,
    });
  }
  let clock = 0;
  addEffect({
    update(dt: number) {
      clock += dt;
      if (prop.broken || clock >= PROP_ROCK.lasts) return false;
      const lean = most * Math.sin(clock * PROP_ROCK.beats) * Math.exp(-clock * PROP_ROCK.dies);
      turned.makeRotationAxis(axis, lean).setPosition(0, 0, 0);
      turned.premultiply(back.makeTranslation(foot.x, foot.y, foot.z)).multiply(back.makeTranslation(-foot.x, -foot.y, -foot.z));
      prop.turn(turned);
      return true;
    },
    dispose() {
      rocking.delete(prop);
      prop.turn(null);
    },
  });
}

/** What stands within `reach` m of `at` rocked away from it, the nearest hardest. */
export function rockNear(at: Flat, reach: number, strong = 1): void {
  for (const stone of G.arena.obstacles) {
    if (!stone.prop) continue;
    away.set(stone.x - at.x, 0, stone.z - at.z);
    const off = Math.max(0, away.length() - stone.r);
    if (off < reach) rockProp(stone.prop, away, strong * (1 - 0.65 * off / reach));
  }
}
