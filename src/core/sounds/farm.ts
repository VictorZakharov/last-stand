// Close sounds on the farm, in the same acoustic space as the river. A scatter of grain,
// a hollow bucket scooping, and a pour that thins out into individual droplets.
import { blowAt, glide, guard, swellAt, thump, voice } from '../audio';

export const farmSound = guard((what: 'fill' | 'pour' | 'feed', metres: number, trough: boolean) => {
  const gain = Math.max(0, 1 - metres / 13) ** 2;
  if (gain < 0.015) return;
  const v = voice(0, 0.05), lane = v.lane(gain, 0);
  if (what === 'feed') {
    const grains = glide(v, 'highpass', 0.71, [[0, 3400], [0.45, 2000]]);
    v.crackle(grains, 1.3);
    grains.connect(blowAt(v, 0, 0.055, 0.27, lane, 0.035));
    for (let k = 0; k < 7; k++) thump(v, 0.44 + Math.random() * 0.21, 1200 + Math.random() * 2400, 800, 0.013, 0.035, lane);
  } else {
    const dip = what === 'fill';
    const wash = glide(v, 'bandpass', 0.96, [[0, 560], [0.25, dip ? 790 : 1840], [1.42, 2300]]);
    v.loop(wash);
    wash.connect(swellAt(v, 0, dip ? 0.12 : 0.31, 0.11, dip ? 0.58 : 1.38, lane));
    const drops = glide(v, 'highpass', 0.75, [[0, 1900], [1, 3500]]);
    v.crackle(drops, 1.5);
    drops.connect(swellAt(v, 0.09, 0.38, 0.08, dip ? 0.61 : 1.24, lane));
    if (dip || trough) {
      for (let k = 0; k < 6; k++) thump(v, 0.08 + k * (dip ? 0.1 : 0.26), 540 + 250 * Math.random(), 245, 0.037, 0.1, lane);
    }
  }
  v.start();
  v.stopAt(v.t + (what === 'feed' ? 0.77 : 1.85));
}, 'detail');
