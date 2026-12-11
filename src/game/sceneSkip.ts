// A cutscene skipped by holding E (round 27, Kenneth: hold E to skip, with a Skip prompt, on every cutscene): the
// ruins' waking, the chamber's, the way to the Trial and back, and the Deep's intro. A press alone skips nothing (one
// tap of Space, Enter or a click skipped each before, and a press meant for something else lost a scene seen once);
// E held `SKIP_HOLD` through does, a finger held anywhere on touch the same. The prompt (`ui/sceneSkipPanel.ts`)
// shows from the scene's start, its fill running as it's held. A key held from before the scene began begins no
// hold: the ruins' waking is begun by E held at the stair.
import { isDown, spendPress, wasPressed } from '../core/input';
import { showSkip } from '../ui/sceneSkipPanel';
import { G } from '../state';

/** how long E is held to skip (s): the village's doors' hold (`HOLD_TO_USE`) */
export const SKIP_HOLD = 0.9;
/** the lab's canary: a press skips at once, as before round 27 (`lab ruinswake --canary skip`) */
export const SCENE_SKIP = { onPress: false };

/** how long the hold has gone on (s, the game's clock), and the game's time it was last stepped at */
let held = 0;
let lastAt = -1;
/** whether the hold under way began with a press within the scene */
let begun = false;
/** whether a finger is held on the screen (touch has no E), and whether it went down since the last frame */
let finger = false;
let fingerDown = false;

/** a finger's press and lift, heard on the window as it captures (the touch controls are hidden in a cutscene) */
function listenForFingers(): void {
  addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'touch') return;
    finger = true;
    fingerDown = true;
  }, true);
  const lift = (event: PointerEvent): void => {
    if (event.pointerType === 'touch') finger = false;
  };
  addEventListener('pointerup', lift, true);
  addEventListener('pointercancel', lift, true);
}
if (typeof window !== 'undefined') listenForFingers();

/** The prompt shown or put away as a scene begins or ends, the hold let go. */
export function skipShown(on: boolean): void {
  held = 0;
  begun = false;
  fingerDown = false;
  lastAt = -1;
  showSkip(on ? 0 : null);
}

/** One frame of a scene that may be skipped: whether E or a finger has been held `SKIP_HOLD` through (by the game's
 *  clock), begun by a press within the scene. The prompt shows, its fill following the hold. */
export function skipHeld(): boolean {
  const dt = lastAt < 0 ? 0 : Math.max(0, Math.min(0.1, G.time - lastAt));
  lastAt = G.time;
  const pressed = wasPressed('e') || fingerDown;
  fingerDown = false;
  // (E's press is the scene's: the village's objects never hear it)
  if (wasPressed('e')) spendPress('e');
  if (SCENE_SKIP.onPress && (pressed || wasPressed('space'))) {
    spendPress('space');
    return true;
  }
  if (!(isDown('e') || finger)) {
    held = 0;
    begun = false;
    showSkip(0);
    return false;
  }
  begun ||= pressed;
  if (!begun) return false;
  held += dt;
  showSkip(Math.min(1, held / SKIP_HOLD));
  if (held < SKIP_HOLD) return false;
  held = 0;
  begun = false;
  return true;
}

/** How far the hold is (0 to 1), for a harness. */
export const skipShare = (): number => Math.min(1, held / SKIP_HOLD);
