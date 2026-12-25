// A leg put down in the village's river, and a fish back in it: water pushed aside in a soft wash, a low gulp under it as
// it closes, a few drops after. Quieter the further off it is, silent past 14 m.
import { blowAt, glide, guard, voice } from '../audio';

const REACH = 14;
const near = (metres: number): number => Math.max(0, 1 - metres / REACH) ** 2;

const step = guard((metres: number = 0, strong: number = 1) => {
  const gain = near(metres) * Math.min(1.4, strong);
  if (gain < 0.02) return;
  const v = voice(0, 0.05), lane = v.lane(gain, (Math.random() - 0.5) * 0.3), k = 0.85 + Math.random() * 0.3;
  const wash = glide(v, 'bandpass', 0.8, [[0, 620 * k], [0.09, 1500 * k], [0.34, 480 * k]]);
  v.loop(wash);
  wash.connect(blowAt(v, 0, 0.1, 0.3, lane, 0.045));
  const gulp = glide(v, 'bandpass', 3.4, [[0, 210 * k], [0.12, 430 * k]]);
  v.loop(gulp);
  gulp.connect(blowAt(v, 0.03, 0.13, 0.14, lane, 0.02));
  const drops = glide(v, 'highpass', 0.7, [[0, 2600], [0.4, 3400]]);
  v.crackle(drops, 1.3);
  drops.connect(blowAt(v, 0.1, 0.1, 0.34, lane, 0.05));
  v.start();
  v.stopAt(v.t + 0.6);
}, 'detail');

const plop = guard((metres: number = 0) => {
  const gain = near(metres);
  if (gain < 0.02) return;
  const v = voice(0, 0.06), lane = v.lane(gain, (Math.random() - 0.5) * 0.6), k = 0.9 + Math.random() * 0.25;
  const deep = glide(v, 'bandpass', 3.2, [[0, 480 * k], [0.09, 1250 * k]]);
  v.loop(deep);
  deep.connect(blowAt(v, 0, 0.2, 0.12, lane, 0.004));
  const wash = glide(v, 'bandpass', 0.7, [[0, 1900], [0.25, 900]]);
  v.loop(wash);
  wash.connect(blowAt(v, 0.01, 0.05, 0.24, lane, 0.012));
  v.start();
  v.stopAt(v.t + 0.45);
}, 'detail');

export const wade = { step, plop };
