// A boot on the village paths. Keep the weight of the heel under both the scuff and the water.
import { blowAt, guard, voice } from '../audio';

export interface BootSound { side: number; force: number; wet: number; pool: number }

export const footstep = guard(({ side, force, wet, pool }: BootSound) => {
  const v = voice(0, 0.052);
  const lane = v.lane((0.67 + 0.33 * force) * (1.87 - 0.29 * wet - 0.23 * pool), side * 0.18);
  const k = 0.86 + 0.28 * Math.random();
  const heel = v.sweep('bandpass', 335 * k, 117 * k, 0.08, 0.88);
  v.loop(heel);
  heel.connect(v.hit(0.19 + wet * 0.058, 0.16, lane, 0.006));
  // The sole rolls onto the ground just after the heel. Water damps its grit.
  const scuff = v.sweep('bandpass', 1760 * k, 660 * k, 0.09, 0.78);
  v.loop(scuff);
  scuff.connect(blowAt(v, 0.018 * k, 0.036 * (1 - wet * 0.76), 0.105, lane, 0.009));
  if (wet > 0) {
    // A thin film squeezes sideways with a short hiss. Deeper water throws up a
    // broader splash, then several small, irregular impacts as the drops land.
    const spray = v.sweep('bandpass', 3300 * k, 1050 * k, 0.12, 0.74);
    v.loop(spray);
    spray.connect(blowAt(v, 0.009, 0.078 * wet + 0.042 * pool, 0.14 + pool * 0.12, lane, 0.014));
    const sole = v.sweep('bandpass', 620 * k, 1540 * k, 0.105, 1.45);
    v.loop(sole);
    sole.connect(blowAt(v, 0.023, 0.086 * wet + 0.16 * pool, 0.118 + 0.092 * pool, lane, 0.014));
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
  }
  v.start();
  v.stopAt(v.t + (pool > 0 ? 0.32 : 0.19));
}, 'detail');
