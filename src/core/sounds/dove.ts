// Two quiet one-shots. No repeat timer outside the bird's own pose clock.
import coo from '../../audio/sfx/sfx-dove-coo.mp3?url&no-inline';
import flutter from '../../audio/sfx/sfx-dove-flutter.mp3?url&no-inline';
import { Clip } from '../clips';
import { playClip } from '../audio';

export const DOVE_CLIPS = { coo: new Clip(coo), flutter: new Clip(flutter) };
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
export const DOVE_CUES = { coo: .63, flutter: 5.06 };
