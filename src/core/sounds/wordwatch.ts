// Felt, paper and the two guild seals. All cues share the game's effects gain and voice budget.
// Only a public reveal earns a seal sound. Dealing and hovering cannot give away the key.
import { glide, grit, guard, noise, swellAt, throttle, voice } from '../audio';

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
  sun: guard(() => { stamp(870, 0.18); noise({ freq: 2050, q: 14, dur: 0.48, gain: 1.4 }); }),
  moon: guard(() => { stamp(610, 0.18); noise({ freq: 1550, q: 11, dur: 0.52, gain: 1.35 }); }),
  fog: guard(() => noise({ freq: 1450, sweep: 380, attack: 0.045, dur: 0.55, gain: 0.38 })),
  crow: guard(() => { stamp(280, 0.2); noise({ freq: 920, sweep: 320, q: 5, attack: 0.07, dur: 0.59, gain: 0.85 }); }),
  finish: guard(() => { paper(0.53, 0.21); stamp(360, 0.19); stamp(1150, 0.14); }),
};
