// Shop deliveries. The lid's catch, timber and paper play as a single short voice.
// The chime only plays when a fresh notification can be seen.
import { blowAt, glide, grit, guard, iron, swellAt, thump, voice } from '../audio';

type Voice = ReturnType<typeof voice>;

function brass(v: Voice, at: number, hz: number, level: number) {
  for (const [ratio, amp, ring] of [[1, 1, .62], [2.007, .32, .39], [3.16, .14, .23]]) {
    v.osc('sine', hz * ratio, blowAt(v, at, level * amp, ring, v.out, .008));
  }
}

function ready() {
  const v = voice(0, .19);
  iron(v, 0, 2, 1500, 3600, .026, .08);
  brass(v, 0, 659, .041);
  brass(v, .145, 988, .032);
  v.start(); v.stopAt(v.t + .92);
}

function land() {
  const v = voice(0, .08);
  thump(v, .002, 920, 145, .17, .21);
  iron(v, .024, 3, 950, 2750, .065, .11);
  thump(v, .168, 610, 175, .045, .09);
  v.start(); v.stopAt(v.t + .41);
}

function open() {
  const v = voice(0, .14);
  // The catches spring off one after the other.
  for (const at of [0, .077]) {
    iron(v, at, 4, 950, 4600, .12, .086);
    thump(v, at + .008, 1730, 430, .07, .088);
  }
  // Timber resonating under a hinge that slows near the stop.
  for (const hz of [315, 604, 910]) {
    const hinge = glide(v, 'bandpass', 14, [[0, hz], [.19, hz * .85], [.38, hz * 1.08], [.61, hz * .75]]);
    v.loop(hinge);
    const swell = swellAt(v, .13, .28, .18, .46);
    const friction = v.c.createGain();
    friction.gain.value = .75;
    v.lfo(22 + hz / 160, .24, friction.gain);
    hinge.connect(friction).connect(swell);
  }
  thump(v, .64, 940, 180, .082, .16);
  const silk = glide(v, 'bandpass', 1.3, [[0, 840], [.6, 1000], [1, 4100]]);
  v.loop(silk);
  silk.connect(swellAt(v, .52, .76, .076, .43));
  grit(v, 7, .65, .3, 1450, 5200, .055);
  brass(v, .8, 784, .025);
  brass(v, .94, 1175, .021);
  v.start(); v.stopAt(v.t + 1.64);
}

export const consignment = { land: guard(land), open: guard(open), ready: guard(ready, 'cue') };
