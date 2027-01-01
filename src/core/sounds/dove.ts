// Two quiet one-shots. No repeat timer outside the bird's own pose clock.
import { Clip } from '../clips';
import { playClip } from '../audio';

export const DOVE_CLIPS = { coo: new Clip('dove-coo'), flutter: new Clip('dove-flutter') };
export const doveCalls = {
  coo(near = 1) {
    const buffer = DOVE_CLIPS.coo.buffer;
    return buffer && playClip(buffer, { gain: .126 * near, wet: .09 });
  },
  flutter(near = 1) {
    const buffer = DOVE_CLIPS.flutter.buffer;
    return buffer && playClip(buffer, { gain: .37 * near, wet: .06 });
  },
};
export { DOVE_CUES } from './birdCues';
