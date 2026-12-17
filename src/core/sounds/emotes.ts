// Recordings are warmed when the hero starts the corresponding gesture.
import cheer from '../../audio/sfx/sfx-emote-cheer.mp3?url&no-inline';
import whoop from '../../audio/sfx/sfx-emote-whoop.mp3?url&no-inline';
import hurrah from '../../audio/sfx/sfx-emote-hurrah.mp3?url&no-inline';
import clap from '../../audio/sfx/sfx-emote-clap.mp3?url&no-inline';
import soft from '../../audio/sfx/sfx-emote-clap-soft.mp3?url&no-inline';
import think1 from '../../audio/sfx/sfx-emote-think-1.mp3?url&no-inline';
import think2 from '../../audio/sfx/sfx-emote-think-2.mp3?url&no-inline';
import think3 from '../../audio/sfx/sfx-emote-think-3.mp3?url&no-inline';
import think4 from '../../audio/sfx/sfx-emote-think-4.mp3?url&no-inline';
import { Clip } from '../clips';
import { guard, playClip, swellAt, voice } from '../audio';

export const CHEERS = [new Clip(cheer), new Clip(whoop), new Clip(hurrah)] as const;
export const CLAPS = [new Clip(clap), new Clip(soft)] as const;
export const HUMS = [new Clip(think1), new Clip(think2), new Clip(think3), new Clip(think4)] as const;

export const emoteSounds = {
  cheer: guard((near: number = 1, take: number = 0) => {
    const { buffer } = CHEERS[take];
    if (buffer) return playClip(buffer, {
      gain: near * [.082, .108, .097][take], wet: .075, fadeIn: .006,
    });
  }),

  think: guard((near: number = 1, take: number = 0) => {
    const { buffer } = HUMS[take];
    if (buffer) return playClip(buffer, { gain: near * [.18, .35, .39, .35][take], wet: .055, fadeIn: .01 });
  }),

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
