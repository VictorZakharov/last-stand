// `lab ui`'s `summaryLong` state (`../uiKit.ts` `Steps`; from play, wave 47 banked with some 120 items: "Issue, gear
// does not load, loads eventually when you wait for a bit though"): a long night's bank, the summary left alone, no
// mouse moved and nothing pressed. Read off the panels the engine draws, frame by frame: the first chip must be drawn
// within `FIRST_MOST_S` of Bank and the last within `LAST_MOST_S`. The kit's tree rested once the box's fade was done
// and no chip waiting on the clock opened until something woke it (a mouse moved). Return to the Sanctuary must be
// drawn inside the window, the list scrolling inside the box: the whole box scrolled, and with 120 items the button
// stood below the screen (from the owner: "where is continue button ?"). Its canary plants both (`summaryPlant` in
// `src/ui/summaryPanel.ts`): the tree at rest, which must leave chips undrawn, and the box scrolling whole, with the
// bank's items listed one a chip (`groupPlant` in `src/ui/bankGroups.ts`): shown as groups since #1190, a rarity a
// chip, 120 items are 7 chips, a list too short to push the button anywhere, and the box scrolling whole went
// unseen at every screen.
import { G } from '../../../../src/state';
import { rollDrop } from '../../../../src/loot/items';
import { hideSummary, showSummary } from '../../../../src/ui/menus';
import { drawnFor } from '../../../../src/ui/kit/press';
// (by its namespace: an A/B runs this on main, whose panel has no plant, and a named import stopped it loading)
import * as summaryPanel from '../../../../src/ui/summaryPanel';
import * as bankGroups from '../../../../src/ui/bankGroups';
import { boxOf } from '../lab';
import { asked, caught } from '../uiKit';
import type { Found, Steps } from '../uiKit';
import type { Item } from '../../../../src/types';

/** the bag banked, and the wave it was banked at: the player's */
const BAG = 120;
const WAVE = 47;
/** the most from Bank to the first chip drawn, and to the last (s): the reveal's own 0.3 s and a pop's half, and its
 *  `REVEAL_MOST` with them */
const FIRST_MOST_S = 0.8;
const LAST_MOST_S = 4.3;
/** how long it's watched (s of the page's clock) */
const WATCHED_S = 6;
/** the problems the canary must raise */
const RESTS = { name: 'not drawn', what: 'the tree left at rest as its chips wait' };
const SCROLLS_WHOLE = { name: 'Return to the Sanctuary', what: 'the box scrolled whole, its button under the list' };

let firstAt = Infinity;
let lastAt = Infinity;
let drawnAtEnd = 0;
/** the summary's chips: an item each, or a group each where the game groups a long bank (`ui/bankGroups.ts`) */
let chipCount = 0;
/** the button's box as drawn once the reveal is done (css px) */
let button = new DOMRect();

/** A bag rolled as wave `WAVE` drops it. */
const longBag = (): Item[] => Array.from({ length: BAG }, () => rollDrop(G.player.cls, WAVE));

/** The summary's chips the engine draws now: their panels with some opacity. */
function chipsDrawn(): number {
  const chips = document.querySelectorAll<HTMLElement>('#summary .sm-items .chip');
  let drawn = 0;
  for (const chip of chips) if ((drawnFor(chip)?.opacity ?? 0) > 0) drawn++;
  return drawn;
}

/** The canary's plant set, where the tree has it: the items listed one a chip, so the list is long enough to push
 *  the button out of the window if the box scrolls whole. */
function plant(on: boolean): void {
  if ('summaryPlant' in summaryPanel) Object.assign(summaryPanel.summaryPlant, { rests: on, scrollsWhole: on });
  if ('groupPlant' in bankGroups) bankGroups.groupPlant.off = on;
}

/** The bank's overflow when both stores filled with a large bag. */
const STASH_OVER = 269;

const STATE: Steps = {
  order: 487,
  inRun: true,
  async open(lab) {
    // (the reveal is the motion: with reduced motion asked for there's none, every chip shown at once)
    await lab.reduceMotion(false);
    plant(asked.canary);
    firstAt = lastAt = Infinity;
    const began = performance.now();
    // (both stores full, as the player's were: the subtitle at its longest, its red line over the list)
    const bag = longBag();
    showSummary({
      outcome: 'banked',
      wave: WAVE,
      score: 9_390,
      kills: 127,
      bag,
      bank: { inventory: 40, stash: 40, discarded: STASH_OVER },
    });
    chipCount = document.querySelectorAll('#summary .sm-items .chip').length;
    // (no input at all: the player who waited)
    await lab.until(() => {
      const drawn = chipsDrawn();
      const at = (performance.now() - began) / 1000;
      if (drawn > 0 && at < firstAt) firstAt = at;
      if (drawn >= chipCount && at < lastAt) lastAt = at;
      drawnAtEnd = drawn;
      return at >= WATCHED_S;
    }, Math.ceil(WATCHED_S * 240), 'the summary watched');
    button = boxOf(document.getElementById('btn-summary')!);
  },
  async close(lab) {
    plant(false);
    hideSummary();
    await lab.reduceMotion(true);
  },
  check(): Found {
    const seconds = (at: number): string => (Number.isFinite(at) ? `${at.toFixed(2)} s` : 'never');
    const lines = [
      `  ${BAG} items banked at wave ${WAVE} (${chipCount} chips), nothing pressed: the first drawn at `
        + `${seconds(firstAt)} (at most `
        + `${FIRST_MOST_S}), the last at ${seconds(lastAt)} (at most ${LAST_MOST_S}); ${drawnAtEnd} drawn after `
        + `${WATCHED_S} s`,
      `  Return to the Sanctuary: ${Math.round(button.top)} to ${Math.round(button.bottom)} px of the window's `
        + `${innerHeight}`,
    ];
    const problems: string[] = [];
    if (!chipCount) problems.push(`summaryLong: no chips for ${BAG} items`);
    if (!(firstAt <= FIRST_MOST_S)) problems.push(`summaryLong: the first item not drawn till ${seconds(firstAt)}`);
    if (!(lastAt <= LAST_MOST_S)) {
      problems.push(`summaryLong: ${chipCount - drawnAtEnd} of ${chipCount} chips not drawn after ${WATCHED_S} s `
        + `(the last at ${seconds(lastAt)})`);
    }
    if (button.height <= 0 || button.top < 0 || button.bottom > innerHeight) {
      problems.push('summaryLong: Return to the Sanctuary is not inside the window');
    }
    return { lines, problems };
  },
  canary: caught(RESTS, SCROLLS_WHOLE),
};
export default STATE;
