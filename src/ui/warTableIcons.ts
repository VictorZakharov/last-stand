// The war table's icons (#995): a mark for each mode on its tile and for each challenge on its card, drawn by the kit
// as pictures (`picture` in ui/warTableSheet.ts, kit/svgArt.ts). Each is lines on a 24 px grid in the table's gold,
// its paint written on its shapes, so it draws the same whatever the page's own stylesheet says.
import type { ChallengeId } from '../data/challenges';
import type { WarMode } from '../game/warTable';

/** the lines' gold, and their width on the 24 px grid */
const GOLD = '#ecc77f';
const WIDTH = 1.7;

/** An icon of these lines (`d`, one path), and any shapes besides, stroked in the table's gold. */
const lines = (d: string, more = ''): string =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="${GOLD}" stroke-width="${WIDTH}" `
  + `stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/>${more}</g></svg>`;

/** Match the skull and leaf on the miniature banners. */
export const BANNER_ICONS = {
  crypt: lines('M8 16Q3 15 3 10a9 8 0 0 1 18 0q0 5-5 6v4H8zM11 18v2m2-2v2M8 10h1m6 0h1m-4 3v1'),
  forest: lines('M4 21 16 9M6 18C0 6 14 6 20 3c0 10-2 19-14 15Zm5-5V9m0 4h5'),
};

/** the battlegrounds with a banner on the war table's map (the Sunscour has no place on the chart yet) */
export type TableBiome = keyof typeof BANNER_ICONS;
export const TABLE_BIOMES = Object.keys(BANNER_ICONS) as TableBiome[];

/** a heart's outline, the healing ones' */
const HEART = 'M12 19.5s-7.5-4.4-7.5-9.6A4.1 4.1 0 0 1 12 7.7a4.1 4.1 0 0 1 7.5 2.2c0 5.2-7.5 9.6-7.5 9.6Z';
/** an eye's outline and its pupil */
const EYE = 'M2.8 12S6.2 6.2 12 6.2 21.2 12 21.2 12 17.8 17.8 12 17.8 2.8 12 2.8 12Z'
  + 'M12 9.4a2.6 2.6 0 1 0 0 5.2a2.6 2.6 0 1 0 0-5.2Z';

/** One sword upright on the 24 px grid, its point at the top: a blade tapered to its point with a fuller down its
 *  middle, a crossguard whose arms curl down at their ends, a grip bound in three turns, a round pommel with a rivet.
 *  Filled dark bronze under its gold edges, so the sword laid over the other hides it where they cross. */
const SWORD = '<g stroke-width="1.05">'
  + '<path d="M12 1.6 13.45 4.2V15.2H10.55V4.2Z" fill="#3b2b14"/>'
  + '<path d="M12 4.4V14.2" stroke-width="0.7" opacity="0.75"/>'
  + '<path d="M7.6 15.1c0 1.2.6 1.6 1.4 1.6h6c.8 0 1.4-.4 1.4-1.6-.7.5-1.3.5-2 .5h-4.8c-.7 0-1.3 0-2-.5Z" fill="#3b2b14"/>'
  + '<path d="M11 16.8h2v3.3h-2Z" fill="#3b2b14"/>'
  + '<path d="M11 17.9h2M11 19h2" stroke-width="0.6"/>'
  + '<circle cx="12" cy="21.2" r="1.25" fill="#3b2b14"/>'
  + '<circle cx="12" cy="21.2" r="0.3" fill="' + GOLD + '" stroke="none"/>'
  + '</g>';
/** the Gauntlet's two swords crossed, each turned a quarter of a half-turn off upright about the grid's middle, their
 *  points up and out (from play, "need a better icon for the swords") */
const SWORDS = '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="' + GOLD + '" stroke-linecap="round" '
  + 'stroke-linejoin="round"><g transform="rotate(-42 12 12.4)">' + SWORD + '</g><g transform="rotate(42 12 12.4)">'
  + SWORD + '</g></g></svg>';

/** Each mode's mark: Survival an hourglass, the Gauntlet two swords crossed, the challenges a crest with its star, a
 *  custom battle the map it's planned on. */
export const MODE_ICONS: Record<WarMode, string> = {
  survival: lines('M6 3.5h12M6 20.5h12M7.5 3.5c0 5 4.5 5.8 4.5 8.5s-4.5 3.5-4.5 8.5M16.5 3.5c0 5-4.5 5.8-4.5 8.5s4.5 3.5 4.5 8.5'
    + 'M9.5 18.5h5M10.5 8.5h3'),
  gauntlet: SWORDS,
  challenge: lines('M12 3l7 2.8v5.4c0 4.7-3 7.8-7 9.8-4-2-7-5.1-7-9.8V5.8Z'
    + 'M12 8.2l1.2 2.5 2.7.3-2 1.9.6 2.7L12 14.2l-2.5 1.4.6-2.7-2-1.9 2.7-.3Z'),
  custom: lines('M3 6.5l6-2.5 6 2.5 6-2.5v13.5l-6 2.5-6-2.5-6 2.5ZM9 4v13.5M15 6.5V20'),
};

export const RULE_ICONS = {
  'opt-harm': SWORDS,
  'opt-nocd': lines('M5 8a8 8 0 1 1 0 8M5 3v5h5M12 7v5l3 2'),
  'opt-inf': lines('M12 12C3-2-2 26 12 12S26 26 12 12Z'),
  'opt-ghost': lines('M5 20V10a7 7 0 1 1 14 0v10l-4-3-3 3-3-3ZM9 10v2m6-2v2'),
};

/** Each challenge's mark, what its rule takes or gives at a glance. */
export const CHALLENGE_ICONS: Record<ChallengeId, string> = {
  // half a heart: the other half's outline faint
  weak: lines('M12 7.7a4.1 4.1 0 0 0-7.5 2.2c0 5.2 7.5 9.6 7.5 9.6Z',
    `<path d="M12 7.7a4.1 4.1 0 0 1 7.5 2.2c0 5.2-7.5 9.6-7.5 9.6" stroke-dasharray="1.6 2.2"/>`),
  noheal: lines(`${HEART}M4 4l16 16`),
  // a foe's head grown past its frame
  giants: lines('M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5M12 8.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7Z'),
  swift: lines('M13.5 3 6 13.5h5.5L10 21l8-11h-5.5Z'),
  // one plain sword
  basic: lines('M4.5 19.5 15.5 8.5M15.5 8.5l3.5-3.5M13 6.5l4.5 4.5M7 14.5l2.5 2.5M3.5 20.5l1-1'),
  timed: lines('M12 7.8a6.6 6.6 0 1 0 0 13.2a6.6 6.6 0 1 0 0-13.2ZM12 11v3.4l2.4 1.6M9.8 3h4.4M12 3v2.4M18.2 6.6l1.5-1.5'),
  // a cut gem cracked across: strong and brittle
  glass: lines('M7 4.5h10l4.5 5.5L12 20.5 2.5 10ZM2.5 10h19M9.6 4.5 8 10l4 10.5M14.4 4.5 16 10l-4 10.5',
    '<path d="M13.2 6.6 11.4 9.4l2 2.2-1.6 3.3" stroke-width="1.2"/>'),
  unseen: lines(`${EYE}M4 20 20 4`),
  armoured: lines('M12 3l7.5 3v5.6c0 4.7-3.2 7.7-7.5 9.4-4.3-1.7-7.5-4.7-7.5-9.4V6ZM12 3v18M4.5 11.3h15'),
  sight: lines('M7 12s1.9-3 5-3 5 3 5 3-1.9 3-5 3-5-3-5-3ZM12 11a1 1 0 1 0 0 2a1 1 0 1 0 0-2Z',
    '<path d="M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18Z" stroke-dasharray="2 2.6"/>'),
};
