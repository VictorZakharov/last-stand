// A lodger's door upstairs in the Ember & Oak: its latch lifted and its iron hinges creaking as it swings, and the
// boarded leaf home in its frame, the latch dropped after it.
import { glide, guard, iron, swellAt, thump, voice } from '../audio';

/** how loud each is beside the game's other sounds close to */
const LOUD = { swing: 0.13, shut: 0.19 };

function swing(pan = 0, loud = 1): void {
  const v = voice(pan, LOUD.swing * loud);
  iron(v, 0, 3, 1100, 2900, 0.08, 0.07);
  thump(v, 0.03, 900, 210, 0.06, 0.1);
  // (dry strap hinges: two notes that slip a little as the leaf gathers way and slows)
  for (const [hz, level] of [[348, 0.15], [655, 0.09]]) {
    const hinge = glide(v, 'bandpass', 16, [[0, hz * 0.9], [0.25, hz * 1.1], [0.5, hz * 0.94], [0.85, hz * 1.04]]);
    v.loop(hinge);
    const rub = v.c.createGain();
    rub.gain.value = 0.7;
    v.lfo(17 + hz / 120, 0.3, rub.gain);
    hinge.connect(rub).connect(swellAt(v, 0.08, 0.3, level, 0.55));
  }
  v.start();
  v.stopAt(v.t + 1.1);
}

function shut(pan = 0, loud = 1): void {
  const v = voice(pan, LOUD.shut * loud);
  thump(v, 0, 760, 130, 0.3, 0.2);
  iron(v, 0.03, 3, 900, 2600, 0.07, 0.09);
  iron(v, 0.12, 2, 1500, 3300, 0.06, 0.06);
  v.start();
  v.stopAt(v.t + 0.5);
}

export const lodgerDoor = { swing: guard(swing), shut: guard(shut) };
