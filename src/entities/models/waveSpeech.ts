import { rest, timedPose } from '../../audio/hollis/poses';
import { articulate } from '../../audio/speech';
import type { Node } from '../../engine/api/index.ts';
import { FACES, mouthY } from './face';
import { heroFace, type Head } from './head';
import { rowsSurface, speakingMouth } from './speakingMouth';

// Hundredths of a second on the trimmed Hello clips, in GREETINGS order.
// The second speaker reaches the rounded vowel sooner. Let the waveform drive the jaw.
const hello = ['0x 14e 24i 35O 42u 50x', '0x 14e 19i 28O 36u 44x'];
const tracks = new WeakMap<AudioBuffer, ReturnType<typeof articulate>>();
const mouths = new WeakMap<Head, ReturnType<typeof speakingMouth>>();

export function waveSpeech(joint: Node, buffer: AudioBuffer, take: number) {
  let track = tracks.get(buffer);
  if (!track) {
    track = articulate(buffer, timedPose([0, .15, hello[take]]));
    tracks.set(buffer, track);
  }
  let last: ReturnType<typeof speakingMouth> | undefined;
  return (seconds: number) => {
    const face = heroFace(joint);
    const pose = track(seconds);
    if (last && (!face || mouths.get(face.head) !== last || !pose.open)) {
      last(rest);
      last = undefined;
    }
    if (!face || !pose.open) return;
    if (!last) {
      const { head, who } = face;
      last = mouths.get(head);
      if (!last) {
        last = speakingMouth(head, 'Wave', rowsSurface, mouthY(0) + (FACES[who].mouthUp ?? 0));
        mouths.set(head, last);
      }
    }
    last(pose);
  };
}
