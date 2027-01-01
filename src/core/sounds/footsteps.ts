// Only the water displaced by a boot. Dry paths and sheltered floors keep their usual sound.
import { blowAt, guard, voice } from '../audio';

export interface BootSound { side: number; force: number; wet: number; pool: number }

export const footstep = guard(({ side, force, wet, pool }: BootSound) => {
  if (wet <= 0) return;
  const v = voice(0, 0.038);
  const lane = v.lane(0.42 + 0.58 * force, side * 0.18);
  const k = 0.86 + 0.28 * Math.random();
  // A thin film squeezes sideways with a short hiss. Standing water adds the
  // broader splash, then several small, irregular impacts as the drops land.
  const spray = v.sweep('bandpass', 3300 * k, 1050 * k, 0.12, 0.74);
  v.loop(spray);
  spray.connect(blowAt(v, 0.009, 0.068 * wet + 0.05 * pool, 0.14 + pool * 0.12, lane, 0.016));
  const sole = v.sweep('bandpass', 620 * k, 1540 * k, 0.105, 1.45);
  v.loop(sole);
  sole.connect(blowAt(v, 0.023, 0.068 * wet + 0.16 * pool, 0.118 + 0.092 * pool, lane, 0.019));
  if (pool > 0) {
    const drops = v.sweep('bandpass', 1770 * k, 680 * k, 0.26, 3.6);
    v.loop(drops);
    for (let i = 0; i < 5; i++) {
      const at = 0.05 + (i + Math.random()) * 0.039;
      const gain = pool * (0.146 - i * 0.017);
      drops.connect(blowAt(v, at, gain, 0.046 * k, lane, 0.003));
      spray.connect(blowAt(v, at, gain * 0.55, 0.035, lane, 0.002));
    }
  }
  v.start();
  v.stopAt(v.t + (pool > 0 ? 0.32 : 0.19));
}, 'detail');
