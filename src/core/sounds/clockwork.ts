// Small mechanisms in a quiet room. Reuse sources for the teeth of a wheel, so a
// fast spin costs the same number of voices as a slow one.
import { audioContext, blowAt, glide, guard, iron, playClip, soundDraws, voice } from '../audio';

type Voice = ReturnType<typeof voice>;

// Keep the noise, panning and every strike, but spend just one live source
// per piece. Serialise the short offline renders, even for a full house.
const duration = 3.65;
let preparing = Promise.resolve();

function play(make: (v: Voice) => void, wet: number) {
  let buffer: AudioBuffer | undefined;
  let generation = 0;
  let queued = false;
  function run(dry?: OfflineAudioContext) {
    const v = voice(0, wet, dry);
    make(v);
    v.out.gain.value = 3;
    v.start();
    v.stopAt(v.t + duration);
    return v;
  }
  function prepare() {
    if (buffer || queued) return;
    const live = audioContext();
    if (!live || typeof OfflineAudioContext === 'undefined') return;
    queued = true;
    const ticket = ++generation;
    preparing = preparing.then(async () => {
      if (ticket !== generation) return;
      const dry = new OfflineAudioContext(2, Math.ceil(live.sampleRate * duration), live.sampleRate);
      if (soundDraws.own) soundDraws.own(() => run(dry));
      else run(dry);
      const made = await dry.startRendering();
      if (ticket === generation) buffer = made;
    }).catch(() => { /* Fall back to live synthesis on unsupported devices. */ })
      .finally(() => { if (ticket === generation) queued = false; });
  }
  const start = guard(() => {
    if (buffer) {
      const clip = playClip(buffer, { wet, combat: true });
      if (clip) return () => clip.end(.08);
    }
    const v = run();
    return () => v.end(.08);
  });
  return Object.assign(start, {
    prepare,
    release() { generation++; queued = false; buffer = undefined; },
  });
}

// A rounded attack and two slopes on the release. Keep the body of a long sound
// audible while it builds, especially the wash and backwash of a wave.
function swell(v: Voice, to: AudioNode, at: number, rise: number, fall: number, peak: number) {
  const node = v.c.createGain(), g = node.gain, t = v.t + at;
  g.setValueAtTime(0, v.t);
  g.setValueAtTime(0, t);
  g.linearRampToValueAtTime(peak, t + rise);
  g.exponentialRampToValueAtTime(peak * .27, t + rise + fall * .46);
  g.exponentialRampToValueAtTime(.00001, t + rise + fall);
  node.connect(to);
  return node;
}

function wash(v: Voice, to: AudioNode, at: number, rise: number, fall: number,
  hz: number, end: number, q: number, level: number, grains = 0) {
  const band = glide(v, 'bandpass', q, [[at, hz], [at + rise, end], [at + rise + fall, hz * (q > 12 ? .993 : .78)]]);
  if (grains) v.crackle(band, grains);
  else v.loop(band);
  band.connect(swell(v, to, at, rise, fall, level));
}

// Click, spring and the much lighter rebound of the pawl. Alternate two teeth
// cut a little differently, each with its own pan and hollow wooden backing.
function ratchet(v: Voice, hz: number, level: number) {
  const sides = [-1, 1].map(side => {
    const pan = v.lane(1, .21 * side);
    return [1, .26].map((ratio, i) => {
      const band = glide(v, 'bandpass', i ? 5 : 2, [[0, hz * ratio * (1 + .078 * side)]]);
      v.loop(band);
      const node = v.c.createGain();
      band.connect(node).connect(pan);
      node.gain.setValueAtTime(0, v.t);
      return node.gain;
    });
  });
  let n = 0;
  return (at: number, force = 1) => {
    const [tip, box] = sides[n++ % 2], t = at + v.t;
    const tap = (gain: AudioParam, when: number, strength: number, length: number) => {
      gain.setValueAtTime(0, when);
      gain.linearRampToValueAtTime(level * strength * force, when + .001);
      gain.exponentialRampToValueAtTime(.00001, when + length);
    };
    tap(tip, t, 1, .022);
    tap(box, t + .002, 2.1, .082);
    tap(tip, t + .023, .36, .025);
  };
}

// Each mode of the metal is struck together. A short pitch bend at contact
// gives way to the wider ringing sound of the case and the room.
function ring(v: Voice, to: AudioNode, at: number, hz: number, gain: number, duration: number) {
  for (const [multiple, weight, length] of [[1, 1, 1], [1.51, .46, .72], [2.04, .53, .83], [2.79, .31, .46], [4.13, .16, .28]]) {
    const f = hz * multiple;
    const band = glide(v, 'bandpass', 21, [[at, f * 1.011], [at + .03, f], [at + duration, f * .994]]);
    v.loop(band);
    band.connect(swell(v, to, at, .003, duration * length, weight * gain));
    const strike = v.osc('sine', f * 1.025, blowAt(v, at, gain * weight * .019, .39 * length, to, .001));
    strike.frequency.setValueAtTime(f * 1.025, v.t + at);
    strike.frequency.exponentialRampToValueAtTime(f * .995, v.t + at + .022);
  }
}

// Small trapped air bubbles rise sharply in pitch as they burst.
function bubbles(v: Voice, at: number, count: number, span: number, low: number, gain: number) {
  for (let i = 0; i < count; i++) {
    const t = at + (i + Math.random() * .7) * span / count;
    const f = low * (1 + Math.random() * 2.5);
    const out = v.lane(1, Math.random() - .5);
    const pop = v.osc('sine', f, blowAt(v, t, gain * (.5 + Math.random()), .091, out, .003));
    pop.frequency.setValueAtTime(f, v.t + t);
    pop.frequency.exponentialRampToValueAtTime(f * 1.76, v.t + t + .038);
  }
}

export const clockwork = {
  apothecary: play(v => {
    const tap = ratchet(v, 1640, .18);
    for (let i = 0; i < 4; i++) {
      const t = (i + .5) * Math.PI * 2 / 13;
      tap(t);
      wash(v, v.out, t - .21, .18, .24, 360, 1160, 2, .16, .5);
    }
    bubbles(v, .32, 31, 2.58, 241, .021);
    wash(v, v.out, .52, 1.07, 1.77, 420, 1870, 2, .069);
    ring(v, v.lane(1, -.24), 1.57, 1450, .13, 1.43);
    bubbles(v, 2.97, 3, .36, 565, .014);
  }, .23),
  beacon: play(v => {
    // A glass bud opens, then a scatter of tiny facets catches the light.
    ring(v, v.out, .055, 983, .23, 1.39);
    for (const side of [-1, 1]) {
      const pan = v.lane(1, side * .58);
      wash(v, pan, .15, 1.25 + side * .24, 1.83, 315, 767, 3, .19);
      wash(v, pan, .44, 1.02, 1.72, 930, 4200, 4, .045, 1.21);
    }
    wash(v, v.out, .11, .92, 2.38, 1410, 2790, 1.2, .044);
    for (let i = 0; i < 12; i++) {
      const t = .63 + i * .17 + .04 * Math.cos(4 * i);
      const hz = 2070 + 2130 * Math.random();
      const pan = v.lane(1, .66 * Math.sin(i * 2.4));
      wash(v, pan, t, .004, .55, hz * 1.005, hz, 24, .059);
      wash(v, pan, t, .001, .21, hz * 1.43, hz * 1.43, 22, .026);
    }
    ring(v, v.out, 2.82, 805, .13, .73);
  }, .41),
  clock: play(v => {
    const tick = ratchet(v, 3230, .236);
    for (let i = 0; i < 5; i++) tick(.36 + i * .72, i % 2 ? .8 : 1);
    const wind = ratchet(v, 2780, .044);
    for (let i = 0; i < 12; i++) {
      const t = Math.acos(1 - (i + .5) / 6) * 1.44 / Math.PI;
      wind(t);
      wind(3.6 - t * .94);
    }
    wash(v, v.out, 1.44, .008, 1.91, 281, 277, 16, .42);
    iron(v, 1.422, 3, 1250, 4250, .062, .21);
    ring(v, v.out, 1.44, 554, .56, 2.13);
  }, .36),
  harp: play(v => {
    // One sweep across an open chord. The higher partials die away first.
    for (let i = 0; i < 7; i++) {
      const pan = v.lane(1, (i - 3) * .17), at = .13 + .31 * i;
      const hz = [196, 293.66, 392, 493.88, 587.33, 784, 987.77][i];
      wash(v, pan, at, .002, .065, 1150, 2600, 2, .11);
      for (const [n, gain] of [[1, .57], [2.002, .24], [3.008, .119], [5.019, .051]]) {
        const f = hz * n;
        wash(v, pan, at, .008, 1.36 / Math.sqrt(n), f, f * 1.014, 34, gain);
        const pluck = v.osc('sine', f * 1.037, blowAt(v, at, .052 * gain, .17, pan));
        pluck.frequency.setValueAtTime(f * 1.037, v.t + at);
        pluck.frequency.exponentialRampToValueAtTime(f, v.t + at + .078);
      }
      wash(v, pan, at, .013, .49, 267, 313, 7, .14);
    }
  }, .31),
  music: play(v => {
    const latch = ratchet(v, 3370, .19);
    latch(.02);
    latch(.11, .54);
    for (let i = 1; i <= 16; i++) {
      wash(v, v.out, i * Math.PI / 16, .036, .112, 430, 1420, 2, .087, .48);
    }
    // A breathy double whistle as the bird banks to each side.
    for (const [at, hz, side] of [[.54, 1510, -.51], [.68, 1890, -.45], [1.39, 1320, .17],
      [1.62, 1470, .28], [2.36, 1820, .47], [2.5, 1580, .4], [2.76, 1310, .2]]) {
      const pan = v.lane(1, side);
      const chirp = v.osc('sine', hz, swell(v, pan, at, .042, .148, .018));
      chirp.frequency.setValueAtTime(hz, v.t + at);
      chirp.frequency.exponentialRampToValueAtTime(hz * 1.47, v.t + at + .06);
      chirp.frequency.exponentialRampToValueAtTime(hz * .87, v.t + at + .16);
      wash(v, pan, at, .05, .15, hz, hz * 1.47, 12, .093);
    }
    latch(3.4);
    ring(v, v.out, 3.41, 1390, .12, .21);
  }, .23),
  orrery: play(v => {
    const click = ratchet(v, 4930, .072);
    click(.02, 1.55);
    click(.12, 1.1);
    for (let i = 1; i < 39; i++) click(Math.acos(1 - i / 20) * 3.6 / Math.PI, i % 4 ? .45 : .82);
    wash(v, v.out, .1, 1.52, 1.91, 270, 710, 7, .14, .61);
    wash(v, v.out, .27, 1.35, 1.76, 143, 370, 5, .155);
    for (const side of [-1, 1]) {
      const pan = v.lane(1, side * .53);
      wash(v, pan, .46, 1.32, 1.49, 252, 948 + side * 64, 9, .105);
      wash(v, pan, 1.61, .196, 1.42, 560, 2250, 3, .076);
    }
    iron(v, 1.8, 5, 510, 1880, .057, .93);
    click(3.34, 1.38);
    click(3.45, .88);
  }, .22),
  telescope: play(v => {
    const focus = ratchet(v, 2420, .113);
    for (let i = 0; i < 8; i++) focus(.026 + .055 * i + .004 * i * i);
    wash(v, v.out, .06, .52, .44, 336, 1450, 2, .158);
    ring(v, v.out, .76, 1880, .174, 1.38);
    // The low call rises out of the hiss of the lens and recedes to the left.
    for (const [n, gain] of [[1, .042], [2.01, .016], [3.02, .006]]) {
      const call = v.osc('sine', 135 * n, swell(v, v.out, .71, .68, 1.62, gain));
      for (const [t, f] of [[.71, 135], [1.17, 247], [1.43, 251], [1.82, 201], [2.58, 93]]) {
        call.frequency.exponentialRampToValueAtTime(f * n, v.t + t);
      }
    }
    wash(v, v.lane(1, -.48), 1.28, .97, 1.17, 397, 1560, 3, .139, .42);
    focus(3.32);
    focus(3.43, 1.45);
  }, .39),
  tideGlobe: play(v => {
    const spin = ratchet(v, 2160, .089);
    for (let i = 0; i < 22; i++) spin(.02 + .048 * i + .004 * i * i, 1 - i / 31);
    wash(v, v.out, 0, .16, 2.84, 405, 1470, 1.8, .196, .47);
    // The pin jumps two brass seams and finally seats in the compass.
    for (const t of [.42, 1.59]) {
      const pan = v.lane(1, t < 1 ? -.51 : .51);
      wash(v, pan, t - .34, .33, .96, 285, 681, 1.4, .21);
      iron(v, t, 4, 2200, 5510, .035, .28, pan);
    }
    wash(v, v.out, 1.92, .92, .64, 380, 1100, 2.3, .082);
    spin(2.98, 1.3);
    ring(v, v.out, 3.02, 1310, .16, .57);
  }, .26),
  voyager: play(v => {
    const wood = ratchet(v, 1560, .26);
    wood(0);
    wood(.084, .67);
    for (let i = 0; i < 3; i++) {
      const t = i * 1.04, pan = v.lane([.76, 1.14, .9][i], i % 2 ? .37 : -.37);
      wash(v, pan, t, .34, 1.31, 155, 265, .94, .31);
      wash(v, pan, t + .24, .24 - .036 * i, 1.02, 830, 1300 + 175 * i, .51, .057);
      wash(v, pan, t + .32, .18, .92, 1160, 3890, .85, .143, .76);
      bubbles(v, t + .29, 8, .58, 175, .012);
      wash(v, pan, t + .019, .13, .45, 465, 615, 9, .32, .14);
    }
    wood(3.39);
    wood(3.46, .44);
  }, .16),
  wheel: play(v => {
    const treadle = ratchet(v, 1290, .24), spindle = ratchet(v, 3790, .081);
    for (let i = 0; i < 48; i++) {
      const t = Math.acos(1 - (i + .5) / 24) * 3.6 / Math.PI;
      spindle(t, i % 3 ? .56 : 1);
      if (i % 6 === 0) treadle(t, i % 12 ? .64 : 1);
    }
    wash(v, v.out, .05, 1.54, 1.91, 188, 416, 4, .27, .44);
    wash(v, v.lane(1, .39), .36, 1.25, 1.65, 710, 2320, 1, .081);
    wash(v, v.lane(1, -.37), .62, 1.06, 1.57, 460, 960, 9, .12);
    treadle(3.43, .74);
  }, .18),
};
