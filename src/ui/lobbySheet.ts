// The lobby's panels as the kit's sheet takes them (#973: `styles/_lobby.scss` and `_responsive.scss`, rule for rule):
// how `#menu` lays out its panels (the key bar's column and the inventory against the screen's right edge, a short
// screen's rail and its one panel at a time, an upright tablet's), the rail, the inventory's frame and tabs, and the
// attributes. The equipment and the stash are `stashSheet.ts`, the key bar and the spellbook `loadoutSheet.ts`. Sizes
// are px of the lobby's scale (`#menu .panel`'s `zoom: var(--ui)`); `#menu`'s own gaps and padding are css px.
import { brassButton, statHeading } from './gearTrim';
import { framed, mediaQuery, SHORT_OR_UPRIGHT } from './controlsSheet';
import { accent } from './diagFrame';
import { safeInsets } from './kit/safeArea';
import { DANGER, FRAME, INK, INK_DIM, WELL, WELL_LIT, alpha } from './kit/theme';
import { calloutArt } from './controlsHelpSheet';
import { uiScales } from './scale';
import type { Sheet } from './kit/sheet';

/** a value a skill raises (`_items.scss`'s green) */
const RAISED = '#4cff6a';

/** CSS's `(orientation: portrait) and (max-width: 1000px) and (min-height: 521px)`: an upright tablet */
export const UPRIGHT = mediaQuery('(orientation: portrait) and (max-width: 1000px) and (min-height: 521px)');
/** a phone held sideways, one panel beside the rail (`SHORT_OR_UPRIGHT` but not upright) */
export const SIDEWAYS = (): boolean => SHORT_OR_UPRIGHT() && !UPRIGHT();

/** css px as px of the lobby's scale */
export const css = (px: number): number => px / uiScales.ui;

/** the inventory's width (px), and its padding and frame across */
export const RIGHT = { width: 290, across: 14 * 2 + 2 * 2 };
/** the rail's width (px): its buttons and its padding and frame */
const RAIL = 64 + 6 * 2 + 2 * 2;
/** `#menu`'s padding on a short screen (css px) */
const PAD = 8;

/** `#menu`'s padding on a short screen, the screen's safe area at its sides (px) */
function shortPadding(): [number, number, number, number] {
  const safe = safeInsets();
  return [css(PAD), css(PAD + safe.right), css(PAD), css(PAD + safe.left)];
}

/** How wide the inventory's room is on a phone held sideways (px): the screen less the rail, the gaps, its frame. */
export function sidewaysRoom(): number {
  const [, right, , left] = shortPadding();
  return innerWidth / uiScales.ui - left - right - RAIL - css(PAD) - RIGHT.across;
}

/** a row of tabs over its pages (`.tabs`, `.tab`: the inventory's, the pause menu's) */
export const TABS: Sheet = [
  { at: '.tabs', flex: true, box: { direction: 'row', gap: 4, border: [0, 0, 1, 0], margin: [0, 0, 10, 0] },
    look: { border: alpha(FRAME, 0.45) } },
  {
    at: '.tab',
    box: { grow: 1, basis: 0, padding: [8, 6], border: [1, 1, 0, 1] },
    look: { fill: WELL, border: alpha(FRAME, 0.35), radius: [3, 3, 0, 0] },
    text: { face: 'display', size: 13, weight: 700, spacing: 0.5, color: INK_DIM, whole: true, align: 'center' },
    hover: { text: { color: INK } },
  },
  { at: '.tab.active', look: { fill: WELL_LIT }, text: () => ({ color: accent() }),
    hover: { text: { color: accent() } } },
];

/** the attributes (the lobby's, and the hero selection's page of them) */
export const STATS: Sheet = [
  { at: ':is(#stats, .hs-stats)', flex: true, box: { direction: 'column', gap: 2 }, text: { size: 15 } },
  { at: ':is(#stats, .hs-stats) .grp', paint: statHeading,
    box: { margin: [10, 0, 3, 0], padding: [4, 0, 4, 31], shrink: 0 },
    text: { face: 'display', size: 14, weight: 700, spacing: 0.8, color: '#ffdda0' } },
  { at: ':is(#stats, .hs-stats) .grp:first-child', box: { margin: [0, 0, 3, 0] } },
  { at: ':is(#stats, .hs-stats) div.row', flex: true,
    box: { direction: 'row', justify: 'between', alignItems: 'center', padding: [3, 6] },
    text: { color: '#ccbea7' } },
  { at: ':is(#stats, .hs-stats) div.row:nth-child(odd)', look: { fill: 'rgba(202,155,90,.052)', radius: 3 } },
  { at: ':is(#stats, .hs-stats) div.row[data-attr]', hover: { look: { fill: 'rgba(240,200,96,.1)' }, text: { color: INK } } },
  { at: ':is(#stats, .hs-stats) b', box: { shrink: 0 }, text: { color: '#ffebc7', weight: 700 } },
  // Keep skill modifiers and positive/negative values distinct.
  { at: ':is(#stats, .hs-stats) b.up', text: { color: RAISED } },
  { at: ':is(#stats, .hs-stats) b.down', text: { color: DANGER } },
  { at: '.attr-label', flex: true, box: { direction: 'row', alignItems: 'center', gap: 6, minWidth: 0 } },
  { at: '.attr-mods', flex: true, box: { direction: 'row', alignItems: 'center', gap: 3 } },
  { at: '.attr-mods:empty', box: { display: 'none' } },
  { at: '.attr-skill', hits: true, box: { position: 'relative', width: 18, height: 18, shrink: 0, overflow: 'hidden',
    border: 1 }, look: { fill: '#0b0a0c', radius: 3, border: alpha(RAISED, 0.7) } },
  { at: '.attr-skill.down', look: { border: DANGER } },
  { at: '.attr-skill .icon', box: { position: 'absolute', inset: 0, alignItems: 'center', justify: 'center' },
    text: { size: 12 } },
  { at: '.attr-skill .icon.art', paint: calloutArt },
  { at: '.attr-skill .cd', box: { display: 'none' } },
  { at: '.attr-skill .cdt', box: { position: 'absolute', inset: 0, alignItems: 'center', justify: 'center' },
    text: { face: 'display', weight: 700, size: 10, color: '#ffffff' } },
];

export const LOBBY: Sheet = [
  {
    at: '#menu',
    flex: true,
    box: () => ({ position: 'absolute', inset: 0, direction: 'row', alignItems: 'stretch', gap: css(16), padding: 0 }),
  },
  // Keep the prepared grid laid out for the handoff frame. Collapsing its width to zero
  // wakes all 40 cells on the first I, even if every item is already in place.
  { at: '#menu', under: 'hidden', box: { display: 'none' } },
  { at: '#menu', under: 'from-hall', shut: true, look: { opacity: 0, keepsTexts: true } },
  // (the crest stays on the page: its letters are the loading screen's logo gathered into it, `logoWind.ts`; the card
  // is `villageCardPanel.ts`'s)
  { at: '.menu-crest, #vcard', apart: true },
  { at: '#menu .panel', hits: true, ease: 0.35 },
  // (stowed: a switch of the tree's own element, `under`, and shut at the panel, not `hits: false` handed down to
  // everything in it: as `#menu.stowed .panel` with `hits: false`, the bag's opening and shutting followed all 92
  // of the lobby's nodes again for these three panels' fade, `npm run lab -- bagopen`)
  { at: '#menu .panel', under: 'stowed', shut: true, look: { opacity: 0 } },
  // Returning to the hall leaves the bag stowed. Let prepareHidden paint the new hero's
  // equipment behind the invisible root, just as on a first visit. Keep the loadout shut.
  { at: '#menu .menu-right', under: 'hidden', shut: false, look: { keepsTexts: true } },
  { at: '#menu .menu-right', under: 'stowed', shift: [24, 0] },
  { at: '#menu #loadout', under: 'stowed', shift: [0, 24] },
  { at: '.menu-center', flex: true,
    box: { direction: 'column', justify: 'end', alignItems: 'center', minWidth: 0, grow: 1, basis: 0 } },
  // the inventory: the full height against the screen's edge, in the full-screen menus' ornamented frame
  {
    at: '.menu-right',
    flex: true,
    ...framed(['rgba(21,14,10,.97)', 'rgba(9,7,7,.96)']),
    box: { direction: 'column', width: RIGHT.width, padding: [12, 14, 14, 14], border: 2 },
  },
  ...TABS,
  { at: '.menu-right .tabs', look: { border: '#6e4420' } },
  { at: '.menu-right .tab', paint: brassButton, look: { fill: ['#201712', '#0f0c09'], border: '#160f09' } },
  { at: '.menu-right .tab.active', look: { fill: ['#563619', '#1a1009'] }, text: { color: '#ffe0a2' } },
  { at: '.tab-page', flex: true, box: { direction: 'column', minHeight: 0, grow: 1 } },
  { at: '.tab-page.off', box: { display: 'none' } },
  { at: '.tab-page[data-page="attrs"]', scrolls: true, box: { overflow: 'scroll' } },
  { at: '.tab-page .panel-title', box: { margin: [12, 0, 8, 0] } },
  ...STATS,
  // the rail: a short screen's or an upright tablet's, picking the one panel shown
  { at: '#lobby-rail', box: { display: 'none' } },
  // a short screen and an upright tablet: the rail, then the one panel picked
  { at: '#menu', when: SHORT_OR_UPRIGHT, box: () => ({ gap: css(PAD), padding: shortPadding() }) },
  { at: '#lobby-rail', when: SHORT_OR_UPRIGHT, flex: true,
    box: { display: 'flex', direction: 'column', gap: 6, padding: [8, 6] } },
  {
    at: '#lobby-rail button',
    when: SHORT_OR_UPRIGHT,
    box: { width: 64, padding: [7, 4], border: 1 },
    look: { fill: WELL, border: alpha(FRAME, 0.35), radius: 4 },
    text: { face: 'display', size: 12, color: INK_DIM, align: 'center' },
  },
  { at: '#lobby-rail button .ri', text: { size: 22, line: 1, block: true } },
  { at: '#lobby-rail button.active', when: SHORT_OR_UPRIGHT, look: { fill: WELL_LIT, border: alpha(FRAME, 0.6) },
    text: () => ({ color: accent() }) },
  { at: '#lobby-rail button:disabled', look: { opacity: 0.45 } },
  { at: '#rail-close', when: SHORT_OR_UPRIGHT, box: { margin: ['auto', 0, 0, 0] } },
  { at: '#menu .menu-right, #menu .menu-center', when: SHORT_OR_UPRIGHT,
    box: { display: 'none', grow: 0, basis: 'auto', minHeight: 0 } },
  { at: '#menu[data-tab="skills"] .menu-center', when: SHORT_OR_UPRIGHT, box: { display: 'flex' } },
  { at: '#menu[data-tab="gear"] .menu-right', when: SHORT_OR_UPRIGHT, box: { display: 'flex', width: 'auto' } },
  { at: '.menu-center', when: SHORT_OR_UPRIGHT, box: { justify: 'start' } },
  // an upright tablet: the panel across the width, its equipment above its stash
  { at: '#menu', when: UPRIGHT, box: { alignItems: 'start' } },
  { at: '#menu .menu-right, #menu .menu-center', when: UPRIGHT,
    box: () => ({ maxHeight: innerHeight / uiScales.ui - 40, grow: 1, basis: 0 }) },
  { at: '.menu-center', when: UPRIGHT, box: { alignItems: 'stretch' } },
];
