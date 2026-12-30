// A foe wrenched round by hand (combat/skills/turnabout.ts): what comes off it winds round it the way it goes, over the dust its
// feet drag up.
import type { Enemy } from '../entities/enemy';
import { rand, TAU } from '../util';
import { glowRing } from './effects';
import { col, particles } from './particles';

/** `foe` turned, `light` of its light. */
export function wrenched(foe: Enemy, light: number): void {
  if (import.meta.env?.FIGHT_SERVER) return;
  const around = foe.radius + 0.25, high = Math.min(1.9, foe.height);
  for (let i = 0; i < 90; i++) {
    const at = i / 90 * TAU * 2, x = Math.sin(at), z = Math.cos(at), fast = rand(3.2, 5.2);
    particles.glow.spawn({
      x: foe.pos.x + x * around, y: foe.worldY + high * (0.25 + 0.6 * i / 90) + rand(-0.06, 0.06), z: foe.pos.z + z * around,
      vx: z * fast - x * 1.2, vy: rand(0, 0.7), vz: -x * fast - z * 1.2, life: rand(0.28, 0.6), size: rand(0.045, 0.1), sizeEnd: 0.008,
      color: col(0x7ff0dc, 3.8 * light), colorEnd: col(0x0f8f80, 0.6 * light), drag: 2.4,
    });
  }
  glowRing(foe.pos, { color: 0x2fc8b0, intensity: 1.05 * light, from: 0.35, to: 1.5, life: 0.26 });
  for (let i = 0; i < 22; i++) {
    const at = rand(0, TAU), x = Math.sin(at), z = Math.cos(at);
    particles.smoke.spawn({ x: foe.pos.x + x * around, y: foe.worldY + 0.12, z: foe.pos.z + z * around, vx: z * 3.6 + x * 1.1, vy: rand(0.1, 0.5),
      vz: -x * 3.6 + z * 1.1, life: rand(0.4, 0.8), size: 0.22, sizeEnd: rand(0.6, 1), color: col(0x5a4c3e), alpha: 0.42, drag: 3 });
  }
}
