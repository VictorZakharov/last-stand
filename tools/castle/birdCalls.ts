// Hear each of Wren's breaths on the working mix without opening the
// user's speakers. The studio's context is separate from the game.
import { playInto } from '../../src/core/audio';
import { DOVE_CLIPS } from '../../src/core/sounds/dove';
import { birdLevel, playBird, type BirdCue } from '../../src/core/sounds/falconry';

async function peak(cue: BirdCue, level: number): Promise<number> {
  const studio = new OfflineAudioContext(1, 44100, 44100);
  const restore = playInto(studio);
  try {
    playBird(cue, level);
  } finally {
    restore();
  }
  const track = (await studio.startRendering()).getChannelData(0);
  let high = 0;
  for (const value of track) high = Math.max(high, Math.abs(value));
  return high;
}

/** Test both the dry offline wing sound and the decoded pavilion wings. */
export async function birdCalls(measured: string[], faults: string[]) {
  const head = { x: 0, y: 0, z: 0 };
  const clip = DOVE_CLIPS.flutter, saved = clip.buffer;
  const results = [];
  try {
    const decoder = new OfflineAudioContext(1, 1, 44100);
    const bytes = await (await fetch(clip.url)).arrayBuffer();
    const wings = await decoder.decodeAudioData(bytes);
    for (const cue of ['first', 'second', 'cry', 'launch', 'land', 'raven'] as const) {
      clip.buffer = cue === 'launch' ? null : wings;
      const level = (x: number, y = 1.55) => birdLevel(cue, { x, y, z: 0 }, head);
      const high = await peak(cue, level(1));
      results.push(cue + ' ' + high.toFixed(4));
      if (!(high > 0.001 && high < 0.4 && level(1) > level(7) && level(7) > 0 && !level(26) && !level(0, 28)))
        faults.push('Bird effect or distance ' + cue);
    }
    if (await peak('first', 0)) faults.push('Audible distant whistle');
  } finally {
    clip.buffer = saved;
  }
  measured.push('Bird peaks ' + results.join(', '));
}
