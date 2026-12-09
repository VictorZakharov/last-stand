// Where a piece's strongest onsets fall round a moment: a cutscene's hit (the chamber's beam at about 34 s of
// "chamber-awakening") is set on the onset the song really has there, measured, never on a guessed second.
import { onsetStrength } from './dsp/onset.ts';

/** samples between onset frames (5.8 ms at 44.1 kHz): an onset's time is good to about a frame */
export const ONSET_HOP = 256;
/** how far a peak must stand from a stronger one to count as one of its own (s) */
const APART = 0.08;

/** One onset: its time (s), its strength, and how much louder the quarter second after it is than before (dB). */
export interface Onset { at: number; strength: number; riseDb: number }

/** RMS level (dB) of `signal` from `from` to `to` (samples). */
function levelDb(signal: Float32Array, from: number, to: number): number {
  let sum = 0;
  const a = Math.max(0, from), b = Math.min(signal.length, to);
  for (let i = a; i < b; i++) sum += signal[i] * signal[i];
  return 10 * Math.log10(sum / Math.max(1, b - a) + 1e-12);
}

/** The strongest onsets within `within` s of `near` s, the strongest first (at most `count`). */
export function onsetsNear(mono: Float32Array, rate: number, near: number, within: number, count = 5): Onset[] {
  const strength = onsetStrength(mono, rate, ONSET_HOP);
  const frameOf = (s: number): number => Math.round((s * rate) / ONSET_HOP);
  const first = Math.max(1, frameOf(near - within)), last = Math.min(strength.length - 2, frameOf(near + within));
  // (each local peak, the strongest first, kept where no stronger one stands within `APART`)
  const peaks: number[] = [];
  for (let f = first; f <= last; f++) {
    if (strength[f] > strength[f - 1] && strength[f] >= strength[f + 1]) peaks.push(f);
  }
  peaks.sort((a, b) => strength[b] - strength[a]);
  const kept: number[] = [];
  for (const f of peaks) {
    if (kept.every((k) => Math.abs(k - f) * ONSET_HOP / rate > APART)) kept.push(f);
    if (kept.length === count) break;
  }
  const quarter = Math.round(rate / 4);
  return kept.map((f) => {
    const sample = f * ONSET_HOP;
    return {
      at: sample / rate,
      strength: strength[f],
      riseDb: levelDb(mono, sample, sample + quarter) - levelDb(mono, sample - quarter, sample),
    };
  });
}

/** `mono` with `seconds` of silence before it: the canary's shift, which the onset found must move by. */
export function padded(mono: Float32Array, rate: number, seconds: number): Float32Array {
  const pad = Math.round(seconds * rate);
  const out = new Float32Array(mono.length + pad);
  out.set(mono, pad);
  return out;
}
