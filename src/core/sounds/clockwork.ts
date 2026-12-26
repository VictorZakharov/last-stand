// Odo's mechanisms. Wind and surf use filtered air, the clock has a single struck bell.
import { blowAt, glide, guard, iron, swellAt, thump, voice } from '../audio';

type Voice = ReturnType<typeof voice>;

function breath(v: Voice, from: number, crest: number, fall: number, low: number, high: number, q: number, gain: number) {
  const air = glide(v, 'bandpass', q, [[from, low], [crest, high], [crest + fall, low]]);
  v.loop(air);
  air.connect(swellAt(v, from, crest, gain, fall));
}

function play(make: (v: Voice) => void) {
  return guard(() => {
    const v = voice(0, .22);
    make(v);
    v.start();
    v.stopAt(v.t + 3.65);
    return () => v.end(.08);
  });
}

export const clockwork = {
  beacon: play(v => {
    for (const side of [-1, 1]) {
      breath(v, 0, 1.76 + side * .43, 1.35, 410, 3100, 5, .12);
      breath(v, .09, .63 + side * .11, 1.72, 790, 1830, 18, .21);
    }
    iron(v, .04, 4, 1700, 4900, .031, .41);
  }),
  clock: play(v => {
    for (let i = 0; i < 5; i++) thump(v, .18 + i * .72, i % 2 ? 1540 : 1130, 370, .086, .057);
    iron(v, 1.44, 4, 960, 3600, .068, .16);
    // Slightly detuned bands give the brass a short, rough edge under the hall return.
    for (const [hz, gain, decay] of [[318, .79, 1.95], [637, .51, 1.54], [847, .33, 1.12], [1686, .23, .76]]) {
      const bell = glide(v, 'bandpass', 42, [[0, hz * 1.015], [1.44, hz * 1.015], [1.65, hz]]);
      v.loop(bell);
      bell.connect(blowAt(v, 1.44, gain, decay));
    }
  }),
  orrery: play(v => {
    iron(v, 0, 3, 760, 2510, .06, .21);
    breath(v, 0, 1.25, 2.24, 290, 1180, 4, .094);
    for (let i = 1; i < 25; i++) {
      const t = Math.acos(1 - i / 13) * 3.6 / Math.PI;
      thump(v, t, i % 2 ? 1070 : 870, 450, .036, .049);
    }
    iron(v, 3.34, 3, 650, 2100, .05, .23);
  }),
  tideGlobe: play(v => {
    thump(v, .01, 640, 155, .086, .14);
    breath(v, .02, .54, 2.75, 310, 980, 2, .105);
    for (let i = 0; i < 3; i++) breath(v, .25 + i * .81, .62 + i * .81, .87, 950, 2540, 13, .072);
    iron(v, 3.06, 3, 1450, 3550, .038, .41);
  }),
  voyager: play(v => {
    for (let i = 0; i < 3; i++) {
      const t = i * 1.04;
      breath(v, t, t + .49, .98, 420, 1900, .76, .128);
      breath(v, t + .1, t + .36, .78, 155, 370, 1.5, .19);
    }
    thump(v, 3.47, 325, 104, .092, .12);
  }),
};
