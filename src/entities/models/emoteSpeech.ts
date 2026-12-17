import { rest, timedPose, type SpeechPose } from '../../audio/hollis/poses';
import { articulate } from '../../audio/speech';
import type { Node } from '../../engine/api/index.ts';
import { FACES, mouthY } from './face';
import { heroFace, type Head } from './head';
import { rowsSurface, speakingMouth } from './speakingMouth';

// Hundredths of a second on the trimmed clips, in GREETINGS and CHEERS order.
const vowels = {
  wave: ['0x 14e 24i 35O 42u 50x', '0x 14e 19i 28O 36u 44x'],
  cheer: ['0u 8O 18i 30O 49o 76u 98x', '0u 9O 21i 34O 53o 74u 99x', '0x 7a 15O 36o 65u 102x'],
};
// Keep the lips together through each hum. The recording supplies both beats of the answers.
const hums = {
  think: { round: .42, smile: -.10 },
  nod: { round: .07, smile: .82 },
  shake: { round: .16, smile: -.56 },
};
type Gesture = keyof typeof vowels | keyof typeof hums;

function expression(id: Gesture, take: number) {
  if (id === 'wave' || id === 'cheer') return timedPose([0, id === 'cheer' ? .62 : .15, vowels[id][take]]);
  const { round, smile } = hums[id];
  return (seconds: number, energy: number): SpeechPose => {
    if (seconds < 0 || !energy) return rest;
    const strength = Math.min(1, energy * (id === 'think' ? 2.1 : 1.35));
    return { open: 0, round: round * strength, smile: smile * strength, brow: 0 };
  };
}

const tracks = new WeakMap<AudioBuffer, ReturnType<typeof articulate>>();
const mouths = new WeakMap<Head, ReturnType<typeof speakingMouth>>();

export function emoteSpeech(joint: Node, buffer: AudioBuffer, id: Gesture, take: number) {
  const closed = id !== 'cheer' && id !== 'wave';
  let track = tracks.get(buffer);
  if (!track) {
    track = articulate(buffer, expression(id, take));
    tracks.set(buffer, track);
  }
  let last: ReturnType<typeof speakingMouth> | undefined;
  return (seconds: number) => {
    const face = heroFace(joint);
    const pose = track(seconds);
    const active = closed ? pose.round > .005 : pose.open > .04;
    if (last && (!face || mouths.get(face.head) !== last || !active)) {
      last(rest);
      last = undefined;
    }
    if (!face || !active) return;
    if (!last) {
      const { head, who } = face;
      last = mouths.get(head);
      if (!last) {
        // Undo the lower-face stretch applied by faceY / faceData before sampling the lip paint.
        const shape = FACES[who];
        const height = 114 - (114 - mouthY(0)) * shape.long + (shape.mouthUp ?? 0);
        last = speakingMouth(head, 'Emote', rowsSurface, height);
        mouths.set(head, last);
      }
    }
    last(pose, closed);
  };
}
