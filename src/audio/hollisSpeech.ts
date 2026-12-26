// Hollis's face as he hands over the medallion, from his recording (core/hollisVoice.ts, its lines and times). Apart from
// them: the library's builder reads those in a worker, which has none of the page's modules a mouth needs (lips.ts).
import { hollisLines } from '../core/hollisVoice';
import type { Mood } from '../data/moods';
import type { SpeechPose } from './hollis/poses';
import { scenePart } from './lips';

const part = scenePart('hollis', 'medallion', [0.55, 0.3], hollisLines.map(({ text }) => text).join(' '));

/** His face by film time, so skipped frames, muted sound and the offline capture all give the same one: the recording's
 *  own sounds, and the moods marked in his lines (audio/lips.ts). */
export function hollisSpeech(time: number): [SpeechPose, Mood] {
  let line = hollisLines.length - 1;
  while (line && time < hollisLines[line].cut + hollisLines[line].delay) line--;
  const taken = time - hollisLines[line].delay;
  return [part.pose(taken), part.mood(taken)];
}
