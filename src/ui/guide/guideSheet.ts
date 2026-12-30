// The guide drawn by the engine (ui/kit's sheet; #973), rule for rule from `styles/_guide.scss`: the bound book over
// the pause menu (its leather and gilt corners), its title, the sections' tabs and Close, the entries down its spine
// beside the page (a row over it, scrolled across, on a narrow or short screen), and the page (`guidePageSheet.ts`:
// what every page has; `guideHeroSheet.ts`: a hero's, one screen with its list over it). The page's `#guide`
// stays, out of sight, written by `index.ts` as before. Sizes are px of the lobby's scale.
import { bevel, bindingMarks, boundTabs, warmEdge } from '../pauseArt';
import { SCROLL_BAR_LOOK } from '../kit/scrollBar';
import { TABS } from '../lobbySheet';
import { drawModal, finger, windowShare } from '../modalSheet';
import { TOUCH } from '../controlsSheet';
import { accent } from '../diagFrame';
import { CARDS } from '../tooltipPanel';
import { FRAME, INK, alpha } from '../kit/theme';
import { GUIDE_TEXT, NARROW, innerOf } from './guideRoom';
import { PAGE } from './guidePageSheet';
import { HERO_PAGE } from './guideHeroSheet';
import { portrait } from './guidePaint';
import { headLine } from '../heroesPaint';
import type { TextStyle } from '../overlay/paint';
import type { Rule, Sheet, SheetTree } from '../kit/sheet';
import { textScaled } from '../kit/sheetRules';

/** the list's pictures' side, wide and narrow (`.gd-mini`, `.gd-glyph`) */
const MINI = { wide: 38, narrow: 28 };
const mini = (): number => (NARROW() ? MINI.narrow : MINI.wide);

/** a group's name in the list (`.gd-group`: `section-head` at 11 px) */
const GROUP: TextStyle = { face: 'display', weight: 700, size: 11, spacing: 2, upper: true, color: INK };

/** The book: its box, its head and the body's two parts. */
const scroll = { ...SCROLL_BAR_LOOK, shows: 'always', thumb: '#dba754', track: '#362210' } as const;
const BOOK: Sheet = [
  ...TABS,
  ...boundTabs,
  { at: '#guide :is(button, a, summary, .link)', marks: warmEdge },
  // (with no pause menu under it, the game behind as dark as the two backdrops made it)
  { at: '#guide.alone', look: { fill: 'rgba(0,0,0,.8)' } },
  {
    at: '#guide .gd-box',
    box: () => ({ width: 1440, height: windowShare(0.92).h, maxHeight: windowShare(0.94).h, overflow: 'hidden',
      padding: NARROW() ? [10, 14] : [16, 22], gap: NARROW() ? 8 : 10 }),
    look: { fill: ['#24160c', '#0a0705'], radial: { y: 0, stop: .72 }, radius: 16, border: '#090604' },
    text: { align: 'start' },
    marks: bindingMarks, ring: () => '',
  },
  { at: '.gd-head', flex: true, box: () => ({ direction: 'row', alignItems: 'center', gap: NARROW() ? 10 : 18 }) },
  { at: '.gd-head .sm-title', box: { shrink: 0 },
    text: () => ({ face: 'display', weight: 900, size: NARROW() ? 20 : 28, line: 1, color: accent() }) },
  { at: '.gd-sections', box: { grow: 1, margin: 0, minWidth: 0 } },
  { at: '.gd-sections .tab', box: () => ({ grow: 1, basis: 0, minWidth: 0, minHeight: TOUCH() ? finger(36) : 0 }) },
  { at: '#btn-guide-close', paint: bevel, ring: () => '',
    look: { fill: 'transparent', border: 'transparent', radius: 0 },
    box: () => ({ border: 0, shrink: 0, padding: [9, 15], minHeight: TOUCH() ? finger(36) : 0 }) },
  { at: '.gd-bodies', box: { position: 'relative', grow: 1, shrink: 1, basis: 0, minHeight: 0 } },
  { at: '.gd-body', flex: true, box: () => ({ direction: NARROW() ? 'column' : 'row', gap: NARROW() ? 8 : 18,
    position: 'absolute', inset: 0 }) },
  { at: '.gd-leaves', box: { position: 'relative', grow: 1, basis: 0, minWidth: 0, minHeight: 0 } },
  // (kept made: a page turned to is whole in the frame it's turned to, `turning.ts`)
  { at: '.gd-body.off', look: { opacity: 0, keepsTexts: true } },
  { at: '.gd-page.off', look: { opacity: 0, keepsTexts: true } },
];

/** The entries down the spine, or in a row scrolled across. */
const ENTRIES: Sheet = [
  // Build long lists in steps. The short boss index can be drawn together
  // without taking half of the first batch away from the page on tablets.
  { at: '.gd-entries.long', inSteps: true },
  { at: '.gd-entries', flex: true, box: { direction: 'column', gap: 2, width: 236, shrink: 0,
    minHeight: 0, padding: [0, 10, 0, 0], border: [0, 1, 0, 0] }, look: { border: alpha(FRAME, 0.3), bar: scroll } },
  // (a hero's list is three tabs over his scene: `guideHeroSheet.ts`)
  { at: '.gd-body:not(.heroes) .gd-entries', scrolls: true },
  { at: '.gd-body:not(.heroes) .gd-entries', when: NARROW, scrolls: 'across', box: { direction: 'row', width: 'auto', alignSelf: 'stretch',
    padding: [0, 0, 4, 0], border: 0 } },
  // a group's name and its line fading out after it (`section-head`)
  { at: '.gd-group', box: (_element, round) => ({ width: innerOf(round), margin: [8, 0, 4, 0] }),
    text: () => ({ ...GROUP, color: accent() }), paint: headLine(GROUP) },
  { at: '.gd-group:first-child', box: { margin: [0, 0, 4, 0] } },
  { at: '.gd-group', when: NARROW, box: { display: 'none' } },
  {
    at: '.gd-entry',
    flex: true,
    box: () => ({ direction: 'row', alignItems: 'center', justify: 'start', gap: 10, shrink: 0,
      padding: NARROW() ? [3, 8, 3, 4] : [5, 8],
      border: 1, minHeight: TOUCH() ? finger(36) : 0 }),
    look: { border: 'transparent', radius: 6, fill: ['#1c130c', '#110c08'] },
    text: () => ({ face: 'body', size: NARROW() ? 14 : 15, color: INK, whole: NARROW() }),
    hover: { look: { border: alpha(FRAME, 0.35) } },
  },
  { at: '.gd-entry.active', paint: bevel, look: { fill: ['#64350d', '#2b1708'], border: 'transparent' },
    text: { color: '#ffdf96', weight: 600 } },
  { at: '.gd-mini', box: () => ({ width: mini(), height: mini(), shrink: 0 }),
    look: { radius: MINI.wide / 2 }, ring: alpha(FRAME, 0.6), paint: portrait },
  { at: '.gd-glyph', box: () => ({ width: mini(), height: mini(), shrink: 0, border: 1 }),
    look: { fill: ['#3a3430', '#0c0a0a'], radial: { y: 0.35, stop: 0.7 }, border: alpha(FRAME, 0.5),
      radius: MINI.wide / 2 },
    text: () => ({ face: 'display', weight: 900, size: NARROW() ? 14 : 18, color: accent(),
      line: (mini() - 2) / (NARROW() ? 14 : 18), align: 'center' }) },
];

/** What a page of words is and a hero's isn't (`guideHeroSheet.ts`): scrolled, and laid out as the page's blocks are,
 *  their margins collapsed. */
const WORDS: Rule = { at: '.gd-body:not(.heroes) .gd-page', scrolls: true, blocks: true };
/** The page's box, made in steps, its top first. */
const PAGE_BOX: Rule = {
  at: '.gd-page',
  flex: true,
  inSteps: true,
  box: () => ({ direction: 'column', position: 'absolute', inset: 0, border: 1,
    padding: NARROW() ? [10, 12, 14, 12] : [16, 22, 20, 22] }),
  look: { fill: ['#25180e', '#100b08'], radial: { y: 0, stop: .85 }, border: '#634321', radius: 8, bar: scroll },
  text: { size: 15, line: 1.45, color: INK },
};
/** (what's in the page keeps its height and the page scrolls it, as a block's children do: in a flex column they
 *  shrank, and the styles' table, which hides what overflows it, to nothing) */
const PAGE_PARTS: Rule = { at: '.gd-page > *', box: { shrink: 0 } };

/** the guide's tree, once it's drawn by the engine */
let tree: SheetTree | null = null;

/** `rules` laid over the guide's own until the call it returns takes them out (a lab canary's fault, drawn where the
 *  engine draws the guide); none before it's drawn. */
export const plantInGuide = (rules: Sheet): (() => void) | null => tree?.plant(rules) ?? null;

/** Whether `page`, a page or a list of the guide's, is made whole: laid out, its words and pictures painted. */
export const pageMade = (page: Element): boolean => tree?.made(page) ?? false;

/** The guide drawn by the engine from now on, the page's out of sight. */
export function drawGuide(): void {
  const guide = textScaled([...BOOK, ...ENTRIES, PAGE_BOX, WORDS, PAGE_PARTS, ...PAGE], GUIDE_TEXT);
  // (the tooltip cards it shares are as everywhere else)
  tree = drawModal('guide', [...CARDS, ...guide, ...HERO_PAGE]);
}
