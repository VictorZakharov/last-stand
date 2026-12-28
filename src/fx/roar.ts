// Iron Bellow as it's seen: the floor gives round his boots, and the roar goes out from him, a ragged front of dust
// and lit grit torn up off the floor, as far as it reaches. It was a flat sun drawn on the floor, then clean gold hoops.
import type { Mesh, Vec3 } from '../engine/api/index.ts';
import { tunable } from '../core/tuning';
import { schedule } from '../core/timers';
import { G } from '../state';
import { rand, TAU } from '../util';
import { groundHeight } from '../world/ground';
import { addEffect } from './effects';
import { breakFloor, breakSamples } from './heavedFloor';
import { col, debris, particles } from './particles';
import { tornRing } from './thrustLane';
import { faults, platesRound } from './wrathBreaks';

type Flat = Pick<Vec3, 'x' | 'z'>;

export const ROAR = tunable('roarLook', {
  /** how far the floor breaks (m) */
  breaks: 2.6,
  /** how long its front takes out to its reach (s), how uneven it is (a share of the way), how much dust it tears up (a second), and
   *  how bright the torn band of air on it is */
  goes: 0.4, ragged: 0.16, dust: 620, light: 0.6,
});

/** The roar let out at `at`, felt out to `reach`. */
export function roarOut(at: Flat, reach: number, eyes: boolean): void {
  const { breaks, goes, light } = ROAR;
  breakFloor({
    at, lines: faults(at, breaks, 9), plates: platesRound(at, breaks * 1.25, 2, at), lit: 'gold', runs: 15, glows: 1.3, light: 0.6, strong: 0.8, eyes,
  });
  // (its front: dust and grit torn up as it goes over the floor, further on in one place than the next, with the light in it)
  const uneven = Array.from({ length: 9 }, () => rand(-1, 1));
  const frontAt = (way: number, out: number): number => {
    const on = way / TAU * uneven.length, i = Math.floor(on), t = on - i, one = uneven[i % uneven.length], next = uneven[(i + 1) % uneven.length];
    return reach * out * (1 + ROAR.ragged * (one + (next - one) * t));
  };
  const ring = tornRing(0xffc860);
  ring.rotation.set(-Math.PI / 2, 0, rand(0, TAU));
  ring.position.set(at.x, groundHeight(at.x, at.z) + 0.35, at.z);
  G.scene.add(ring);
  let clock = 0, owed = 0;
  const hot = col(0xffdc90, 2.4), cold = col(0x803000, 0.3), dust = col(0x6a5a44);
  addEffect({
    update(dt: number) {
      clock += dt;
      const t = Math.min(1, clock / goes), out = 1 - (1 - t) ** 2.2, fast = reach * 2.2 * (1 - t) ** 1.2 / goes;
      ring.scale.set(0.3 + reach * out, 0.3 + reach * out, 1);
      ring.material.opacity = light * (eyes ? 0.6 : 1) * (1 - t) ** 1.5;
      if (t >= 1) return false;
      // (half of it before his own eyes, where each puff covers far more of the view)
      for (owed += dt * ROAR.dust * (eyes ? 0.5 : 1); owed >= 1; owed--) {
        const way = rand(0, TAU), far = frontAt(way, out) + 0.3, sx = Math.sin(way), sz = Math.cos(way), x = at.x + sx * far, z = at.z + sz * far;
        const floor = groundHeight(x, z), drives = fast * rand(0.35, 0.7);
        particles.smoke.spawn({
          x, y: floor + rand(0.1, 0.5), z, vx: sx * drives, vy: rand(0.6, 2.6), vz: sz * drives,
          life: rand(0.45, 0.85), size: rand(0.8, 1.3), sizeEnd: rand(2, 3), color: dust, alpha: 0.32, drag: 3.4,
        });
        if (Math.random() < 0.35) particles.glow.spawn({
          x, y: floor + rand(0.05, 0.3), z, vx: sx * drives * 1.2 + rand(-1, 1), vy: rand(1.5, 5), vz: sz * drives * 1.2 + rand(-1, 1),
          life: rand(0.3, 0.7), size: rand(0.03, 0.07), sizeEnd: 0.01, color: hot, colorEnd: cold, gravity: 11, drag: 0.9, ground: floor,
        });
      }
      return true;
    },
    dispose() { G.scene.remove(ring); ring.material.dispose(); },
  }).update(0);
  for (let i = 0; i < 10; i++) {
    const way = TAU * (i + rand(0, 0.7)) / 10, far = reach * rand(0.45, 0.8);
    schedule(goes * 0.35 * far / reach, () => debris({ x: at.x + Math.sin(way) * far, y: 0, z: at.z + Math.cos(way) * far }, { count: 3, speed: 4 }));
  }
}

/** One of each, for the loading screen's warm-up. */
export const roarSamples = (): Mesh[] => [...breakSamples(), tornRing(0xffc860)];
