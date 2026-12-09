// The Deepstone Guardian's own sounds (entities/deepstone.ts plays them): the light gathering into its lantern before its
// beam and its falling lights. Made of core/audio.ts's voices, noise alone: a rush of air drawn in and the stone of
// its chest groaning under it, never a note and never a crackle (round 17, Kenneth: the Void Lance's charge it borrowed
// was a static hiss that went on past the attack, as nothing ever stopped it).
import { guard, voice } from '../audio';

/** how loud it is against the rest (`lab sound deepstoneBeam,deepstoneCut,deepstoneLeft`) */
const LEVEL = 0.9;
/** how long past its warning it may sound at the most (s): whatever happens to the attack, it ends by itself */
const OUTLIVES = 0.6;
/** how long it takes to close to dark once let go (s) */
const LET_GO = 0.25;

/** how loud it starts, a share of its peak: heard from the warning's start, swelling as the lantern fills */
const FROM = 0.25;

/** A gain swelling from `FROM` of `peak` to `peak` over `dur` s, then dying away over `OUTLIVES`, into `to`. */
function gathering(v: ReturnType<typeof voice>, dur: number, peak: number, to: AudioNode = v.out): GainNode {
  const gain = v.c.createGain();
  gain.gain.setValueAtTime(peak * FROM, v.t);
  gain.gain.linearRampToValueAtTime(peak, v.t + dur);
  gain.gain.exponentialRampToValueAtTime(0.0001, v.t + dur + OUTLIVES);
  gain.connect(to);
  return gain;
}

/** every gathering still sounding, each its stop: all of them hushed as the trial's foes are taken away */
const sounding = new Set<() => void>();

/** The gathering, `dur` s long: air rushing in, opening from dark to brighter as the lantern fills, and a low groan
 *  of stone under it. Returns its stop, which winds it down; it stops by itself `OUTLIVES` s after `dur` regardless. */
function charge(dur: number): () => void {
  const v = voice(0.08, 0.35);
  const { c, t } = v;
  // the rush: noise through a band opening upward, each ear its own, swelling in as it fills
  const rushes: BiquadFilterNode[] = [];
  for (const [pan, from, to] of [[-0.5, 260, 1400], [0.5, 320, 1700]]) {
    const band = v.sweep('bandpass', from, to, dur, 0.9);
    v.loop(band);
    band.connect(gathering(v, dur, 0.5 * LEVEL, v.lane(1, pan)));
    rushes.push(band);
  }
  // the groan: dark noise, its band slowly wandering, swelling under the rush (no pitch to climb)
  const groan = c.createBiquadFilter();
  groan.type = 'lowpass';
  groan.frequency.value = 140;
  groan.Q.value = 1.2;
  v.lfo(0.7, 40, groan.frequency);
  v.loop(groan);
  groan.connect(gathering(v, dur, 0.9 * LEVEL));
  v.start();
  v.stopAt(t + dur + OUTLIVES);
  let stopped = false;
  const stop = (): void => {
    if (stopped) return;
    stopped = true;
    sounding.delete(stop);
    const now = v.end(LET_GO);
    for (const band of rushes) {
      band.frequency.cancelScheduledValues(now);
      band.frequency.setValueAtTime(band.frequency.value, now);
      band.frequency.setTargetAtTime(180, now, 0.08);
    }
  };
  sounding.add(stop);
  // (gone from the set as it ends by itself, so a later hush finds nothing of it)
  setTimeout(() => sounding.delete(stop), (dur + OUTLIVES) * 1000 + 100);
  return stop;
}

/** what the Guardian sounds; `charge` returns nothing where the sound is held back (no audio, over its budget) */
export const deepstoneSounds = {
  charge: guard((dur: number) => charge(dur), 'cue'),
};

/** Every gathering still sounding wound down (the foes taken away: a fall, a win, the trial called off or left). Kept
 *  out of `deepstoneSounds`, whose every function `lab sound` reads as a sound. */
export function hushDeepstone(): void {
  for (const stop of [...sounding]) stop();
}

/** For a harness (tools/lab): how many gatherings are sounding. */
export const deepstoneSounding = (): number => sounding.size;
