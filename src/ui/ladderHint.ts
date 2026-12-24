// The prompt on a watchtower's ladder (game/watchtowers.ts): what climbs it, on the rungs before him while he holds
// still there. The village's objects' own prompt (`promptArt`), as the seats' (ui/sitHint.ts).
import { heldStill } from '../game/watchtowers';
import { anchorLabel, promptArt } from './floaters';
import { ORDER, type Label } from './overlay/layer';
import { isTouch } from './touch';

const LOOK = { face: 'display', size: 14, weight: 700, spacing: 0.5, color: '#ffe7b0' } as const;

let label: Label | null = null;
let shownFor = '';

/** Sets the prompt going the first time he holds still on a ladder: placed each frame by the overlay from then on. */
export function updateLadderHint(): void {
  if (!heldStill()) return;
  const key = isTouch() ? 'Stick' : 'W / S';
  if (key === shownFor) return;
  shownFor = key;
  label ??= anchorLabel(ORDER.tag, heldStill, true);
  label.ay = 0.5;
  label.show(promptArt(key, 'Climb up / down', LOOK));
}
