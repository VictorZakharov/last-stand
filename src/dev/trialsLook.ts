// The Trials looked at from set places (the pictures of a PR that changes how they look, before and after from the
// same eye): `window.__trialsLook('gate')` flies the free camera to one of `LOOKS`, the panels hidden and the ruins as
// asked (`'awake'`, the door open for this page alone; asleep as they stand otherwise), and `__trialsLook()` gives the
// game back. The hero must be in the place it looks at (`?at=ruins`, `?at=trials`, `?at=deep`; `&hour=` sets the
// village's light). Developer mode alone (a PR's preview, a dev build), so it is in no production build.
import { Vec3 } from '../engine/api/index.ts';
import { openRuinsForPage } from '../game/trialsQuest';
import { roomHere } from '../game/rooms';
import { placeFreeCam, setFreeCam, setFreeCamLabels } from './freeCam';

type Point = readonly [number, number, number];
/** a view: the place it's of (the village's when null), where the eye stands and what it looks at (m, that place's
 *  own frame) */
interface Look { room: 'trials' | 'trialsDeep' | null; eye: Point; at: Point }

/** sorted */
const LOOKS: Record<string, Look> = {
  altar: { room: 'trials', eye: [2.6, 2.3, 4.6], at: [0, 0.75, -2] },
  arch: { room: 'trials', eye: [3.4, 2.6, 5.5], at: [0, 2.2, 16] },
  colonnade: { room: null, eye: [1.7, 2.3, -36.6], at: [6.6, 1.3, -42] },
  court: { room: null, eye: [5.6, 5.4, -34.4], at: [-2.3, -0.4, -40.2] },
  deep: { room: 'trialsDeep', eye: [0, 11, 21], at: [0, 0, -4] },
  deepGuardian: { room: 'trialsDeep', eye: [4.5, 3, -7.5], at: [0, 1.7, -18] },
  deepShrine: { room: 'trialsDeep', eye: [9, 2.6, 5], at: [14.6, 1.1, 3.6] },
  door: { room: null, eye: [-1.4, -0.7, -38.7], at: [-1.5, -1.5, -43.7] },
  gate: { room: null, eye: [-0.9, 2.1, -34.1], at: [-1.6, 0.9, -44] },
  island: { room: 'trials', eye: [0, 11, 13], at: [0, 0, -3] },
  overview: { room: null, eye: [9.5, 8.5, -35], at: [-2, 0, -41.5] },
  shrine: { room: null, eye: [-5.6, 2.4, -37.4], at: [-9.3, 0.9, -42] },
};

/** `name`'s view flown to (the ruins woken for the page with `state` 'awake'), or the game's own back with none. */
function look(name?: string, state?: string): string {
  if (!name) {
    setFreeCam(false);
    document.body.classList.remove('dev-clean');
    return 'back';
  }
  const view = LOOKS[name];
  if (!view) return `no look named ${name}: ${Object.keys(LOOKS).join(', ')}`;
  if ((roomHere() ?? null) !== view.room) return `${name} is seen from ${view.room ?? 'the village'}, he is in ${roomHere() ?? 'the village'}`;
  if (state === 'awake') openRuinsForPage();
  const [x, y, z] = view.eye, dx = view.at[0] - x, dy = view.at[1] - y, dz = view.at[2] - z;
  setFreeCam(true);
  setFreeCamLabels(false);
  document.body.classList.add('dev-clean');
  placeFreeCam(new Vec3(x, y, z), Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz)), true);
  return `looking at ${name}`;
}

/** The looks handed to the page. */
export function offerTrialsLooks(): void {
  Object.assign(window, { __trialsLook: look });
}
