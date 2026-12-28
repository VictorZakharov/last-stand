// Short resonances are part of the existing impact voice. A single stop
// releases the whole sound, including an interrupted gather or a pause.
import { blowAt, glide, grit, rumble, swellAt, thump, voice, whump } from '../audio';

type Voice = ReturnType<typeof voice>;

/** The reinforced rim and the bowl of a piece of armour ring at different
 * inharmonic intervals. Change the damping and tuning with each contact. */
export function bronze(v: Voice, root: number, gain: number, decay: number, to: AudioNode = v.out, delay = 0) {
  const hz = root * (0.96 + Math.random() * 0.08);
  for (const ratio of [1, 2.71, 4.16]) {
    const f = hz * ratio;
    const ring = v.osc('sine', f, blowAt(v, delay, gain / Math.sqrt(ratio), decay / Math.sqrt(ratio), to, 0.002));
    ring.frequency.setValueAtTime(f * 1.022, v.t + delay);
    ring.frequency.exponentialRampToValueAtTime(f, v.t + delay + 0.045);
  }
}

/** A low pitched breath, coloured by a pair of moving resonances. */
export function breath(v: Voice, delay: number, span: number, gain: number, base: number, to: AudioNode = v.out) {
  const out = swellAt(v, delay, delay + span * 0.16, gain, span * 0.84, to);
  const end = delay + span;
  const low = glide(v, 'bandpass', 2.6, [[0, base], [delay, base], [end, base * 0.42]]);
  const high = glide(v, 'bandpass', 4, [[0, base * 1.8], [delay, base * 1.8], [end, base]]);
  const air = v.loop(low);
  air.connect(high);
  high.connect(out); low.connect(out);
}

/** A thrust, its point going in `lead` s on: a narrow hiss drawn tight and cut off, straight ahead, with none of a cut's
 *  air crossing from ear to ear. A great blade's is lower. */
export function thrust(lead: number, great: boolean) {
  const v = voice(0, 0.1);
  const at = Math.max(0.05, lead), from = Math.max(0, at - 0.11);
  const k = (0.94 + Math.random() * 0.12) * (great ? 0.62 : 1);
  const air = glide(v, 'bandpass', 3.4, [[0, 1300 * k], [from, 1300 * k], [at, 5200 * k], [at + 0.05, 3000 * k]]);
  v.loop(air);
  air.connect(swellAt(v, from, at, great ? 0.62 : 0.5, 0.07));
  const weight = glide(v, 'lowpass', 0.8, [[0, 180], [from, 180], [at, great ? 620 : 480], [at + 0.08, 160]]);
  v.loop(weight);
  weight.connect(swellAt(v, from, at, great ? 0.4 : 0.24, 0.1));
  v.start(); v.stopAt(v.t + at + 0.4);
}

export function drawSteel(v: Voice, time: number) {
  // The two pitches resolve just as the hands pull down.
  for (const side of [-1, 1]) {
    const start = 143 + side * 29;
    const note = v.osc('sine', start, swellAt(v, 0, time * 0.91, 0.043, 0.15, v.lane(1, side * 0.38)));
    note.frequency.setValueAtTime(start, v.t);
    note.frequency.exponentialRampToValueAtTime(318 + side * 1.3, v.t + time);
  }
}

export function leap(up: boolean) {
  const v = voice(0, up ? 0.12 : 0.32);
  if (up) {
    const gust = glide(v, 'bandpass', 1.3, [[0, 220], [0.12, 1520], [0.35, 340]]);
    v.loop(gust); gust.connect(swellAt(v, 0, 0.09, 0.32, 0.36));
    thump(v, 0, 510, 102, 0.28, 0.19);
  } else {
    whump(v, 0, 0.46, 0.32);
    thump(v, 0.027, 490, 62, 0.38, 0.48);
    grit(v, 6, 0.047, 0.28, 350, 1700, 0.19);
    rumble(v, 0.04, 0.17, 0.65);
  }
  v.start(); v.stopAt(v.t + (up ? 0.55 : 1.02));
}

/** The bare-handed rush has a quickening double heartbeat under the breath. */
export function pulseRush(brace: number, run: number) {
  const v = voice(0, 0.18);
  breath(v, 0, brace + 0.12, 0.28, 820);
  for (const at of [0, brace, brace + 0.46 * run]) {
    thump(v, at, 220, 52, 0.31, 0.235);
    whump(v, at + 0.086, 0.23, 0.17);
  }
  const pass = glide(v, 'bandpass', 0.86, [[0, 330], [brace, 2280], [brace + run, 210]]);
  v.loop(pass); pass.connect(swellAt(v, 0, brace, 0.27, run + 0.21));
  v.start(); v.stopAt(v.t + brace + run + 0.48);
}
