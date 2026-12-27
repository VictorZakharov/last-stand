// Render contact sounds on the same clock as a filmed pose. There is
// no real-time audio output in the studio while reading the frames back.
import { playInto } from '../../src/core/audio';
import { crunch } from '../../src/core/sounds/biscuit';
import { FIRST_BITE, LAST_BITE } from '../../src/world/honeyCake';
import { base64Of, wavBytes } from '../lab/page/soundMeasure';

/** The same effects and master path as the game, sampled at review distance. */
export async function choreTrack(from: string, seconds: number) {
  const rate = 48000;
  const cues = from === 'snack' ? [FIRST_BITE, LAST_BITE].filter(at => at + 0.01 < seconds) : [];
  if (!cues.length) return;
  const ctx = new OfflineAudioContext(2, Math.ceil(rate * seconds), rate);
  const restore = playInto(ctx);
  try {
    for (const at of cues) {
      void ctx.suspend(at).then(() => {
        try { crunch(0.9, at === FIRST_BITE ? 1.06 : 0.97); } finally { void ctx.resume(); }
      });
    }
    const audio = await ctx.startRendering();
    const channels = [audio.getChannelData(0), audio.getChannelData(1)];
    for (const at of cues) {
      const start = Math.floor(at * rate), end = Math.ceil((at + 0.18) * rate);
      if (!channels[0].subarray(start, end).some(v => Math.abs(v) > 0.0001)) {
        throw new Error('Missing bite at ' + at);
      }
    }
    return base64Of(wavBytes(channels, rate));
  } finally {
    restore();
  }
}
