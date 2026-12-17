// A solo voice for a raised fist, and a fresh palm strike at each contact.
import cheer from '../../audio/sfx/sfx-emote-cheer.mp3?url&no-inline';
import whoop from '../../audio/sfx/sfx-emote-whoop.mp3?url&no-inline';
import { Clip } from '../clips';
import { blowAt, guard, playClip, swellAt, voice } from '../audio';

export const EMOTE_CLIPS = { cheer: new Clip(cheer), whoop: new Clip(whoop) };

export const emoteSounds = {
  cheer: guard((near: number = 1, high: boolean = false) => {
    const clip = high ? EMOTE_CLIPS.whoop : EMOTE_CLIPS.cheer;
    if (clip.buffer) return playClip(clip.buffer, {
      gain: near * (high ? .108 : .082), rate: (high ? 1 : .88) + .04 * Math.random(), wet: .075, fadeIn: .006,
    });
  }),

  clap: guard((near: number = 1) => {
    const v = voice(0, .145);
    const size = .91 + Math.random() * .18;
    const level = near * (.78 + Math.random() * .25);
    // The cupped palms pop first. The fingers strike unevenly a few milliseconds later.
    const palm = v.sweep('bandpass', 970 * size, 480 * size, .045, 1.35);
    v.loop(palm);
    palm.connect(v.hit(1.3 * level, .14, v.out, .0015));
    const fingers = v.sweep('bandpass', 3450 * size, 1850 * size, .065, 1.2);
    v.loop(fingers);
    for (const at of [.002, .008, .017]) {
      fingers.connect(blowAt(v, at + Math.random() * .003, .37 * level, .046, v.out, .0008));
    }
    fingers.connect(blowAt(v, .029, .108 * level, .115));
    v.start();
    v.stopAt(v.t + .16);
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
