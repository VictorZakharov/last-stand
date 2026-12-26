// The village's animals and the archers on its towers stood there soon after the lobby shows, however busy the PC (from
// Victor's play: "animals sometimes not there on load, but on lower load, its there"). Queued behind the lobby's other
// builds, which a frame with no time to spare holds back, they came once all of those were done, with no limit on how
// late. Theirs are built ahead of the queue now, a piece at least of every `most` frames, whatever the frame has left.
import { buildOnly, queued } from './behind';
import { queueAnimals } from './villageAnimals';
import { queueWorkers } from './farmRounds';
import { queueBirds } from './villageBirds';
import { queueWatchmen, WATCHMEN } from './watchtowers';
import { G } from '../state';
import { perfClock } from '../ui/perfHud';

/** when they're begun (s into the lobby), a frame's share for them (ms), and the most frames a piece that took more
 *  than its share is paid back over. `on`: the lab's canary leaves them to the queue */
export const FOLK_SOON = { on: true, after: 1, ms: 4, most: 2 };

const KEYS = ['village animals', 'village birds', ...WATCHMEN.map((_, k) => `watchman ${k}`), 'marketGardener', 'stockman'];
let rest = 0;

/** the last frame's building of them (ms, by `perfClock`): a harness's */
export const folkFrame = { ms: 0 };

/** The next pieces of whoever isn't there yet, the animals first: called each frame the lobby shows. */
export function folkInTime(): void {
  folkFrame.ms = 0;
  if (!FOLK_SOON.on || G.time < FOLK_SOON.after) return;
  queueAnimals();
  queueWatchmen();
  queueBirds();
  queueWorkers();
  if (rest > 0) { rest--; return; }
  const key = KEYS.find(queued);
  if (!key) return;
  const at = perfClock.now();
  buildOnly(key, { ms: FOLK_SOON.ms, most: 6 });
  folkFrame.ms = perfClock.now() - at;
  rest = Math.min(FOLK_SOON.most, Math.floor(folkFrame.ms / FOLK_SOON.ms));
}
