import { FACES, faceY, mouthY } from './castle/folkFace';
import { beginFaceSpeech } from './castle/folkSpeech';
import { wholeGeometryOf } from '../entities/models/wholeGeometry';
import type { SocialCue } from '../game/social';
import { listenerBlink } from '../game/neighbourSpeech';
import { clamp, smooth } from '../util';
import type { Body } from './castle/folk';
import { LOOKS } from './castle/looks';

const ease = (v: number) => smooth(clamp(v, 0, 1));

// Separate the lips only while the neighbour is talking. The original,
// shared portrait goes straight back on the head after the conversation.
export function greeting(person: Body, portrait: keyof typeof LOOKS, lively: boolean) {
  const shape = FACES[LOOKS[portrait].head!.who];
  const phase = (portrait.charCodeAt(0) * 7 + portrait.length * 13) % 29 / 29;
  let speech: ReturnType<typeof beginFaceSpeech> | undefined;
  let listening = false, lastBlink = 0, lastBrow = 0, lastSmile = 0;
  return (talk: SocialCue | null) => {
    if (!talk?.active || !person.head) {
      speech?.stop();
      speech = undefined;
      listening = false;
      return;
    }
    speech ??= beginFaceSpeech(person.head, (x, y, z) => {
      const h = faceY(y, shape, x, z);
      return 114 - (114 - h) / shape.long - mouthY(Math.abs(x) / (shape.mouthW ?? 1));
    }, wholeGeometryOf);
    const t = talk.elapsed, blink = listenerBlink(t, phase);
    const attention = ease(t / 0.33);
    const friendly = portrait === 'carrier' ? 0 : lively ? 0.16 : 0.07;
    const brow = attention * (0.1 + 0.06 * Math.sin(t * 3.1)) + (talk.brow ?? 0);
    const smile = friendly * attention + (talk.smile ?? 0);
    // A 0.006 brow change moves the highest vertex 0.034 mm. Compare
    // with the last uploaded face so small changes still accumulate.
    if (listening && !talk.speaking && blink === lastBlink && smile === lastSmile && Math.abs(brow - lastBrow) < 0.006)
      return;
    listening = !talk.speaking;
    lastBlink = blink;
    lastBrow = brow;
    lastSmile = smile;
    speech.pose(talk.speaking ? 12 * talk.open : 0, talk.speaking ? talk.round : 0, blink, brow, smile);
  };
}
