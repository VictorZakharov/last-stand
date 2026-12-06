// Where the choice after a wave stands with the inventory open between waves (game/gearBetweenWaves.ts): in the
// middle of the room the bag's panel leaves at the window's left, as the bottom bar does (`besideBag` in
// barRoom.ts), and no wider than that room. In the window's middle a 628 px window's bag lay over its Continue
// button (from the owner: "if we are moving skills bar when inventory open, why not move the popup too", "maybe
// even animate it to the new position when inventory opens"). It glides there and back by the page's clock, at
// once under reduced motion.
import { besideBag, roomNow } from './barRoom';
import { NARROW } from './barMeter';
import { along, easeInOut, now, reducedMotion } from './kit/motion';
import { uiScales } from './scale';

/** the glide to the room's middle and back (s) */
const GLIDE = 0.3;

/** what a harness holds: `still` has the choice jump to its place, no glide (`lab ui --states gearBetween
 *  --canary`) */
export const CHOICE_ASIDE = { still: false };

/** the glide as it stands: how far aside the choice was as it last turned (0 the window's middle, 1 the room's),
 *  where it's going, when it turned, and the room it stands in or last stood in (css px) */
const glide = { from: 0, to: 0, at: -Infinity, room: 0 };

/** How far aside the choice is now, 0 to 1. */
function share(): number {
  if (reducedMotion() || CHOICE_ASIDE.still) return glide.to;
  return glide.from + (glide.to - glide.from) * easeInOut(along(glide.at, GLIDE));
}

/** The choice's place across the window now (px of the HUD's layout): how far its row ends short of the window's
 *  right edge, and the most it may be wide there. */
export function choiceAside(): { right: number; most: number } {
  const aside = besideBag();
  const to = aside ? 1 : 0;
  if (to !== glide.to) {
    glide.from = share();
    glide.to = to;
    glide.at = now();
  }
  if (aside) glide.room = roomNow(true);
  const taken = glide.room > 0 ? (innerWidth - glide.room) * share() : 0;
  if (taken <= 0) return { right: 0, most: Infinity };
  const hud = uiScales.hud || 1;
  return { right: taken / hud, most: (innerWidth - taken - 2 * NARROW.edge) / hud };
}
