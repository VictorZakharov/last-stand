// The sunken stair's fallen stone (world/trials/stair.ts lays it, game/trialsQuest.ts plays these), made of
// core/audio.ts's voices, noise alone: stone on stone, never a note (Kenneth's round 15: "Rocks when you come up to them
// and interact should make a satisfying sound"; tried shut, the stair said only its line). Tried while it's shut: a
// shove against the heap, two or three heavy knocks of block on block as it rocks and settles back, a short grind, and
// grit trickling down its face after. Gone down once it's open: the heap's stones grinding and knocking aside, a deeper
// settle in the hill below, grit falling a while. Each throttled, so a held use doesn't stack them.
import { crack, glide, grit, guard, rumble, swellAt, throttle, thump, voice, whump } from '../audio';

/** how loud each is against the rest: its loudest half second some -38 dB, over the stone's -43 and under the blows'
 *  (`lab sound rubble.shut,rubble.down`; at 1 they were -29, louder than a fight's hits against the music) */
const LEVEL = 0.35;

/** Shoved while the way is shut: the heap rocks and settles back, knock on knock, grit after. */
function shut(): void {
  const v = voice(0.005, 0.35);
  // (the knocks: block on block, the first the heaviest, each a little later and lighter, each with its click)
  const knocks: [number, number][] = [
    [0, 0.5 * LEVEL], [0.16 + Math.random() * 0.04, 0.34 * LEVEL], [0.38 + Math.random() * 0.06, 0.22 * LEVEL],
  ];
  for (const [at, peak] of knocks) {
    thump(v, at, 1800, 260, peak, 0.22);
    crack(v, at, peak * 0.09, v.out, 1800 + Math.random() * 900);
  }
  // (the rock settling back: a short low grind between the knocks)
  const grind = glide(v, 'bandpass', 1.3, [[0, 180], [0.3, 260], [0.6, 150]]);
  v.loop(grind); grind.connect(swellAt(v, 0.05, 0.25, 0.05 * LEVEL, 0.5));
  grit(v, 14, 0.12, 1.1, 1400, 6000, 0.03 * LEVEL);
  v.start(); v.stopAt(v.t + 1.8);
}

/** Gone down the open way: its stones grinding and knocking aside, the hill settling deep under, grit falling. */
function down(): void {
  const v = voice(0.02, 0.5);
  const grind = glide(v, 'bandpass', 1.1, [[0, 130], [0.5, 240], [1.1, 170], [1.6, 120]]);
  v.loop(grind); grind.connect(swellAt(v, 0, 0.5, 0.07 * LEVEL, 1.2));
  thump(v, 0.35, 1400, 220, 0.32 * LEVEL, 0.3);
  thump(v, 0.8, 1200, 200, 0.22 * LEVEL, 0.3);
  whump(v, 1.05, 0.2 * LEVEL, 0.5);
  rumble(v, 0.2, 0.06 * LEVEL, 1.3);
  grit(v, 24, 0.3, 1.8, 1200, 6000, 0.025 * LEVEL);
  v.start(); v.stopAt(v.t + 2.6);
}

/** the fallen stone on the sunken stair: shoved while it's shut, and moving aside as he goes down */
export const rubbleSounds = {
  shut: guard(() => { if (throttle('rubbleShut', 700)) return; shut(); }),
  down: guard(() => { if (throttle('rubbleDown', 2000)) return; down(); }),
};
