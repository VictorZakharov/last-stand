// Render contact sounds on the same clock as a filmed pose. There is
// no real-time audio output in the studio while reading the frames back.
import { playInto } from '../../src/core/audio';
import { crunch } from '../../src/core/sounds/biscuit';
import { cider } from '../../src/core/sounds/cider';
import { pressSounds } from '../../src/world/applePress';
import { clothCues } from '../../src/world/clothStroke';
import { rubbing } from '../../src/core/sounds/rubbing';
import { stirSoup } from '../../src/core/sounds/stew';
import { stirCues } from '../../src/world/stew';
import { FIRST_BITE, LAST_BITE } from '../../src/world/honeyCake';
import { base64Of, wavBytes } from '../lab/page/soundMeasure';

/** The same effects and master path as the game, sampled at review distance. */
export async function choreTrack(from: string, seconds: number) {
  const rate = 48000;
  const cues: { at: number; play: () => void }[] = [];
  if (from === 'stir') stirCues(0, seconds - 0.01, 12, at => {
    cues.push({ at, play: () => stirSoup(0.9, 1 + Math.sin(at) * 0.064) });
  });
  if (from === 'snack') for (const at of [FIRST_BITE, LAST_BITE]) {
    if (at + 0.01 < seconds) cues.push({ at, play: () => crunch(0.9, at === FIRST_BITE ? 1.06 : 0.97) });
  }
  if (from === 'press') pressSounds(0, seconds - 0.01, 8, (at, splash) => {
    cues.push({ at, play: () => cider(0.9, 1 + Math.sin(at) * 0.046, splash) });
  });
  if (from === 'wipe' || from === 'scrub') {
    const scrub = from === 'scrub';
    clothCues(0, seconds - 0.01, scrub ? 9 : 5, scrub, at => {
      cues.push({ at, play: () => rubbing(0.9, 1 + Math.sin(at * 3) * 0.055, scrub) });
    });
  }
  if (!cues.length) return;
  const ctx = new OfflineAudioContext(2, Math.ceil(rate * seconds), rate);
  const restore = playInto(ctx);
  try {
    for (const { at, play } of cues) {
      void ctx.suspend(at).then(() => {
        try { play(); } finally { void ctx.resume(); }
      });
    }
    const audio = await ctx.startRendering();
    const channels = [audio.getChannelData(0), audio.getChannelData(1)];
    for (const { at } of cues) {
      const start = Math.floor(at * rate), end = Math.ceil((at + 0.18) * rate);
      if (!channels[0].subarray(start, end).some(v => Math.abs(v) > 0.0001)) {
        throw new Error('Missing ' + from + ' cue at ' + at);
      }
    }
    return base64Of(wavBytes(channels, rate));
  } finally {
    restore();
  }
}
