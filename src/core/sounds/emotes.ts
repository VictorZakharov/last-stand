// Recordings are warmed when the hero starts the corresponding gesture.
import clap from '../../audio/sfx/sfx-emote-clap.mp3?url&no-inline';
import soft from '../../audio/sfx/sfx-emote-clap-soft.mp3?url&no-inline';
import { voiceFiles } from '../../audio/voiceDecode';
import { Clip } from '../clips';
import { guard, playClip, swellAt, voice } from '../audio';

const urls = import.meta.glob<string>('../../audio/sfx/sfx-emote-*.{webm,mp3}',
  { eager: true, query: '?url&no-inline', import: 'default' });

function reaction(name: string): Clip {
  const { url, fallback } = voiceFiles(urls, '../../audio/sfx/sfx-emote-' + name);
  return new Clip(url, fallback);
}

export const CHEERS = [reaction('cheer'), reaction('whoop'), reaction('hurrah')] as const;
export const CLAPS = [new Clip(clap), new Clip(soft)] as const;
export const GREETINGS = [reaction('hello-2'), reaction('hello-3')] as const;
export const HUMS = [reaction('think-1'), reaction('think-2'), reaction('think-3'), reaction('think-4')] as const;
export const NODS = [reaction('nod-2'), reaction('nod-4')] as const;
export const SHAKES = [reaction('shake-1'), reaction('shake-2'), reaction('shake-3'), reaction('shake-4')] as const;

function vocal(clips: readonly Clip[], gains: readonly number[], wet = .055) {
  return guard((near: number = 1, take: number = 0) => {
    const { buffer } = clips[take];
    if (buffer) return playClip(buffer, { gain: near * gains[take], wet, fadeIn: .006 });
  });
}

export const emoteSounds = {
  cheer: vocal(CHEERS, [.082, .108, .097], .075),
  nod: vocal(NODS, [.066, .081]),
  shake: vocal(SHAKES, [.198, .147, .125, .19]),
  think: vocal(HUMS, [.18, .35, .39, .35]),
  wave: vocal(GREETINGS, [.205, .21]),

  clap: guard((near: number = 1, strike: number = 0) => {
    const take = strike % CLAPS.length;
    const { buffer } = CLAPS[take];
    if (buffer) playClip(buffer, {
      gain: near * (take ? .46 : .68), rate: .96 + Math.random() * .08, wet: .09,
    });
  }),

  cloth: guard((near: number = 1) => {
    const v = voice(.005, .045);
    const fold = v.sweep('bandpass', 590, 1580, .16, .9);
    v.loop(fold);
    fold.connect(swellAt(v, 0, .075, .28 * near, .18));
    v.start();
    v.stopAt(v.t + .28);
  }),
};
