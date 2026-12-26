import { articulate, timedPose } from '../../audio/heroMouth';
import { rest, type SpeechPose } from '../../audio/hollis/poses';
import type { Model } from '../../types';
import { speakingHeroes } from '../heroEmote';
import { wholeGeometryOf } from './wholeGeometry';
import { FACES, faceY, mouthY } from './face';
import { heroFace } from './head';
import { beginFaceSpeech } from './faceSpeech';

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

export function emoteSpeech(model: Model, buffer: AudioBuffer, id: Gesture, take: number) {
  let track = tracks.get(buffer);
  if (!track) {
    track = articulate(buffer, expression(id, take));
    tracks.set(buffer, track);
  }
  let speech: ReturnType<typeof beginFaceSpeech> | undefined;
  function stop() {
    if (!speech) return;
    speech.stop();
    speech = undefined;
    speakingHeroes.delete(model);
  }
  return (seconds: number) => {
    if (seconds < 0 || seconds >= buffer.duration) {
      stop();
      return;
    }
    const pose = track(seconds);
    if (!speech) {
      if (!pose.open && !pose.round && !pose.smile) return;
      const face = model.joints && heroFace(model.joints.head);
      if (!face) return;
      // Match faceData's painted seam, including preset-specific face length,
      // mouth width and the shape of the upper lip.
      const shape = FACES[face.who];
      speech = beginFaceSpeech(face.head, (x, y, z) => {
        const h = faceY(y, shape, x, z);
        return 114 - (114 - h) / shape.long - mouthY(Math.abs(x) / (shape.mouthW ?? 1));
      }, wholeGeometryOf);
      speech.interior.name = 'Emote mouth interior';
      speakingHeroes.set(model, stop);
    }
    speech.pose(pose.open * 14, pose.round, 0, 0, pose.smile);
  };
}
