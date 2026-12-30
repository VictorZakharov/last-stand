// `lab ui`'s `mapZoomHeldFilm` state (`../uiKit.ts` `Steps`): the village's large map in his own hands filmed at 30
// frames a second, for a PR's clip: unfolded by M, brought closer by the wheel about its left side and let back, the
// same about its right, and folded away. Its check holds that it came closer each time. (`mapZoomHeld` reads his hands
// themselves: a run of every state leaves this out.)
import { G } from '../../../../src/state';
import { forgetMapZoom, mapView } from '../../../../src/ui/villageMapGestures';
import type { Lab, Pictured } from '../lab';
import { atItsPace } from '../mapSharp';
import { asked, caught, type Steps } from '../uiKit';
import { viewBy } from '../villageHallCull';

/** the lab's 60 frames a second, one in two of them kept */
const STEPS_EACH = 2;
/** the frames kept before M, as it unfolds and lies flat, and as it folds away */
const BEFORE = 12, OPEN = 66, AFTER = 34;
/** the wheel's turns in, then out (px each), the frames kept of each and of the rest after them */
const TURN = { by: 120, turns: 4, kept: 5, rest: 18 };
/** where it's brought closer (shares of the window) */
const ABOUT = [{ name: 'its left side', x: 0.24, y: 0.45 }, { name: 'its right side', x: 0.76, y: 0.6 }];
/** the least it comes closer (times) */
const CLOSER_LEAST = 2;
const NEVER_CLOSER = { name: 'never came closer', what: 'the wheel never turned' };

const frames: Pictured[] = [];
const lines: string[] = [];
const problems: string[] = [];

/** `count` frames kept, the browser given a frame's time for each. */
async function film(lab: Lab, count: number): Promise<void> {
  for (let nth = 0; nth < count; nth++) {
    await atItsPace(lab, STEPS_EACH);
    frames.push(await lab.screenNow(`held-${String(frames.length).padStart(3, '0')}`));
  }
}

/** The map brought closer about one side of it, and let back whole. */
async function filmCloser(lab: Lab, { name, x, y }: (typeof ABOUT)[number]): Promise<void> {
  const at = { x: Math.round(innerWidth * x), y: Math.round(innerHeight * y) };
  let closest = 1;
  for (const way of [-1, 1]) {
    for (let turn = 0; turn < TURN.turns; turn++) {
      if (!asked.canary) await lab.wheel(at, way * TURN.by * devicePixelRatio);
      await film(lab, TURN.kept);
    }
    await film(lab, TURN.rest);
    closest = Math.max(closest, mapView().zoom);
  }
  lines.push(`  about ${name}: ${closest.toFixed(2)} times closer`);
  if (closest < CLOSER_LEAST) problems.push(`mapZoomHeldFilm: ${NEVER_CLOSER.name}: about ${name}`);
}

const STATE: Steps = {
  order: 157,
  whenNamed: true,
  screen: '1280x720@1',
  async open(lab) {
    frames.length = lines.length = problems.length = 0;
    await lab.reduceMotion(false);
    G.player.walkTo = null;
    await viewBy(lab, 'first');
    forgetMapZoom();
    await film(lab, BEFORE);
    await lab.press('KeyM');
    await film(lab, OPEN);
    for (const side of ABOUT) await filmCloser(lab, side);
    await lab.press('KeyM');
    await film(lab, AFTER);
  },
  async close(lab) {
    forgetMapZoom();
    await viewBy(lab, 'top');
    await lab.reduceMotion(true);
  },
  check: () => ({ lines, problems }),
  pictures: async () => frames,
  canary: caught(NEVER_CLOSER),
};
export default STATE;
