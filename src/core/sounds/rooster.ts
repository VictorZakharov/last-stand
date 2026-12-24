// The yard's roosters: a crow of four notes, the last one long and falling, rough as a throat and not as a flute; and the
// beat of wings as two of them leap at each other. Both fall off with how far away he is.
import { blowAt, glide, guard, voice } from '../audio';

/** How loud one is heard from `metres` off. */
const near = (metres: number): number => Math.max(0, 1 - metres / 30) ** 2 / (1 + 0.05 * metres);
/** each note: when it begins and ends (s), and its pitch as it goes (Hz) */
const NOTES = [
  { from: 0.02, to: 0.17, pitch: [430, 610, 560] }, { from: 0.23, to: 0.42, pitch: [600, 700, 610] },
  { from: 0.47, to: 0.6, pitch: [560, 640, 590] }, { from: 0.66, to: 1.6, pitch: [640, 790, 700, 420] },
];

/** A crow heard from `metres` off, `pitch` times as high (each rooster his own). */
const crow = guard((metres: number, pitch: number = 1) => {
  const loud = near(metres);
  if (loud < 0.01) return;
  const v = voice(0, 0.22), { c, t } = v;
  // (a rough voice through a throat: two bands of it, and breath)
  const throat = c.createGain();
  for (const [hz, q, share] of [[1050, 3.2, 1], [2300, 4.5, 0.6], [640, 1.6, 0.5]]) {
    const band = c.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = hz * pitch;
    band.Q.value = q;
    const part = c.createGain();
    part.gain.value = share * 0.2 * loud;
    throat.connect(band).connect(part).connect(v.out);
  }
  const breath = c.createGain();
  breath.gain.setValueAtTime(0.0001, t);
  breath.connect(throat);
  const note = v.osc('sawtooth', NOTES[0].pitch[0] * pitch, breath);
  const rasp = c.createGain();
  rasp.gain.value = 0.5;
  v.loop(rasp);
  rasp.connect(breath);
  for (const { from, to, pitch: way } of NOTES) {
    breath.gain.setValueAtTime(0.0001, t + from);
    breath.gain.exponentialRampToValueAtTime(1, t + from + 0.035);
    breath.gain.setValueAtTime(1, t + from + (to - from) * 0.6);
    breath.gain.exponentialRampToValueAtTime(0.0001, t + to);
    note.frequency.setValueAtTime(way[0] * pitch, t + from);
    way.slice(1).forEach((hz, k) => note.frequency.exponentialRampToValueAtTime(hz * pitch, t + from + (to - from) * (k + 1) / (way.length - 1)));
  }
  v.lfo(31, 14, note.frequency);
  v.start();
  v.stopAt(t + 1.65);
}, 'detail');

/** His wings beating through a leap. */
const wings = guard((metres: number) => {
  const loud = near(metres);
  if (loud < 0.01) return;
  const v = voice(0, 0.05), air = glide(v, 'bandpass', 0.8, [[0, 900], [0.3, 520], [0.8, 760]]);
  v.loop(air);
  for (const at of [0.03, 0.26, 0.49, 0.72]) air.connect(blowAt(v, at, 0.16 * loud, 0.1, v.out, 0.03));
  v.start();
  v.stopAt(v.t + 0.95);
}, 'detail');

export const roosters = { crow, wings };
