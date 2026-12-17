// Felt, paper and the two guild seals. All cues share the game's effects gain and voice budget.
// Only a public reveal earns a seal sound. Dealing and hovering cannot give away the key.
import flip from '../../audio/sfx/sfx-wordwatch-flip.mp3?url&no-inline';
import hover from '../../audio/sfx/sfx-wordwatch-hover.mp3?url&no-inline';
import note from '../../audio/sfx/sfx-wordwatch-note.mp3?url&no-inline';
import pick from '../../audio/sfx/sfx-wordwatch-pick.mp3?url&no-inline';
import wrong from '../../audio/sfx/sfx-wordwatch-wrong.mp3?url&no-inline';
import { glide, grit, guard, noise, playClip, swellAt, throttle, voice } from '../audio';
import { Clip } from '../clips';

const cards = {
  flip: new Clip(flip), hover: new Clip(hover), note: new Clip(note), pick: new Clip(pick), wrong: new Clip(wrong),
};

/** All five together on entering a deal, independent of role and of the key. */
export async function loadCardSounds(): Promise<boolean> {
  const clips = Object.values(cards);
  await Promise.all(clips.map(clip => clip.want()));
  return clips.every(clip => clip.buffer);
}

function paper(length: number, peak: number): void {
  const v = voice(0, 0.08);
  const brush = glide(v, 'bandpass', 1.65, [[0, 1100], [length * 0.56, 4200], [length, 1650]]);
  v.loop(brush);
  brush.connect(swellAt(v, 0, length * 0.35, peak, length * 0.65));
  grit(v, 5, 0, length, 1800, 5900, peak * 0.38);
  v.start();
  v.stopAt(v.t + length + 0.06);
}

function stamp(hz: number, gain: number): void {
  gain *= 7;
  noise({ freq: hz, sweep: hz * 0.62, q: 4, attack: 0.002, dur: 0.16, gain });
  noise({ freq: hz * 2.48, q: 2.5, dur: 0.09, gain: gain * 0.32 });
}

export const watchSounds = {
  hover: guard(() => {
    if (throttle('wordwatchHover', 85)) return;
    if (cards.hover.buffer) playClip(cards.hover.buffer, { gain: .17, wet: .015 });
    else noise({ freq: 2400, dur: .032, q: 3, gain: .065 });
  }),
  pick: guard(() => {
    if (cards.pick.buffer) playClip(cards.pick.buffer, { gain: .33, wet: .035 });
    else stamp(720, .09);
  }),
  reveal: guard((correct: boolean, crow: boolean) => {
    if (cards.flip.buffer) playClip(cards.flip.buffer, { gain: .34, wet: .035 });
    else paper(.15, .16);
    if (correct && cards.note.buffer) {
      // Play the same mallet strike a fifth higher as the seal settles.
      playClip(cards.note.buffer, { gain: .33, rate: 1.25, delay: .07, wet: .12 });
      playClip(cards.note.buffer, { gain: .38, rate: 1.875, delay: .18, wet: .14 });
    } else if (!correct && cards.wrong.buffer) {
      playClip(cards.wrong.buffer, { gain: .29, rate: crow ? .76 : 1, delay: .07, wet: .09 });
    } else {
      const v = voice(0, .09);
      v.osc('sine', correct ? 440 : 330, swellAt(v, .07, .08, .055, .15));
      v.osc('sine', correct ? 660 : 220, swellAt(v, .18, .19, .05, .24));
      v.start();
      v.stopAt(v.t + .46);
    }
  }, 'cue'),
  shuffle: guard(() => { paper(0.36, 0.2); stamp(420, 0.095); }),
  deal: guard(() => {
    if (throttle('wordwatchDeal', 54)) return;
    noise({ freq: 2400, sweep: 1000, attack: 0.003, q: 1, dur: 0.075, gain: 0.3 });
    noise({ freq: 570, q: 3, dur: 0.072, gain: 0.52 });
  }),
  seat: guard(() => stamp(640, 0.37)),
  clue: guard(() => { paper(0.21, 0.19); stamp(1240, 0.21); }),
  yourTurn: guard(() => {
    const v = voice(0, .06);
    v.osc('sine', 660, swellAt(v, .04, .055, .075, .28));
    v.osc('sine', 990, swellAt(v, .17, .185, .065, .4));
    v.start();
    v.stopAt(v.t + .61);
  }, 'cue'),
  turn: guard(() => paper(0.18, 0.23)),
  finish: guard(() => { paper(0.53, 0.21); stamp(360, 0.19); stamp(1150, 0.14); }),
};
