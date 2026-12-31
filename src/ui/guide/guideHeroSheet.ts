// A hero's page of the guide as the kit draws it (#973, `guideSheet.ts`; the page's own copy, out of sight, has next to
// no style of its own, `styles/_guideHero.scss`): one screen, nothing of it scrolled but the card's words. Down its left
// the hero stands in his scene (`guideHeroPaint.ts`) under the heroes' tabs and his name, over his figures; beside him a
// tab a way to fight, the way's words, the wall of his skills over the combos they make, and the card of what was
// picked last. A phone held sideways has the same page, tighter; an upright tablet has him over the rest, and the page
// scrolls. Sizes are px of the lobby's scale: they aren't `GUIDE_TEXT`'s.
import { accent } from '../diagFrame';
import { bevel } from '../pauseArt';
import { SCROLL_BAR_LOOK } from '../kit/scrollBar';
import { DANGER, FRAME, INK, INK_DIM, alpha } from '../kit/theme';
import { windowShare } from '../modalSheet';
import { mediaQuery } from '../controlsSheet';
import { colourOf } from './guideRoom';
import { HEAL } from './guidePageSheet';
import { comboPlate, ground, heroSpinner, painting, stage, type Stand } from './guideHeroPaint';
import type { Mark, Painted, Sheet, SheetText } from '../kit/sheetRules';

/** a phone held sideways */
const SHORT = mediaQuery('(max-height: 520px)');
/** Whether he stands over the rest, not beside it: a tablet held upright, a window too narrow for both. */
export const heroStacked = (): boolean => {
  const { w, h } = windowShare(1);
  return !SHORT() && (w < 1180 || h > w * 1.2);
};
const STACKED = heroStacked;
/** `wide`'s value on a desktop, `short`'s on a phone held sideways, `stacked`'s on an upright screen */
const by = <T>(wide: T, short: T, stacked: T = wide): T => (SHORT() ? short : STACKED() ? stacked : wide);

/** the scene's width beside the rest, and its height over it */
const SCENE = { wide: 430, short: 290, tall: 330 };
/** what the page's own boxes are drawn in: dark glass over the scene's light, a thin gilt edge */
const GLASS = 'rgba(10,7,5,.62)';
const EDGE = alpha(FRAME, 0.42);
const LIT_FILL: [string, string] = ['#6b390f', '#2b1708'];
const LIT_EDGE = '#f0b862';
const LIT_INK = '#ffe3a2';
const PALE = '#ffffff';
const OVER_ART = [{ x: 0, y: 1, blur: 2, color: '#000' }, { x: 0, y: 0, blur: 6, color: '#000' }];

/** `colour` (`#rrggbb`) with `share` of `other` in it */
function mixed(colour: string, share: number, other: string): string {
  const parse = (hex: string): number[] => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  if (!/^#[0-9a-f]{6}$/i.test(colour)) return colour;
  const under = parse(other);
  return `rgb(${parse(colour).map((value, at) => Math.round(value * (1 - share) + under[at] * share)).join(',')})`;
}
/** The colour of the skill (or the school) an element is part of (`--c`). */
/** The marked tab's frame, one picture for the three (at whole pixels: their widths differ by a hair), and a blank one
 *  on the others: made only as a tab was marked, it stayed hidden with the new page's own till all of that was ready. */
function tabFrame(element: Element, w: number, h: number): Painted {
  const size: [number, number] = [Math.round(w), Math.round(h)];
  if (!element.classList.contains('active')) return { key: 'guide tab', size, shared: true, paint: () => undefined };
  return { ...bevel(element, ...size), size };
}

const itsColour = (element: Element): string => colourOf(element.closest('[style*="--c"]'), INK);
const itsPale = (element: Element): string => mixed(itsColour(element), 0.26, PALE);

/** how tall the spinner in his place is till his picture's made */
const SPIN = 76;
/** where he stands in his scene */
const stand = (w: number): Stand => (STACKED() ? { across: w * 0.73, ring: SCENE.tall * 0.46, top: 10, bottom: 8,
  side: 8, shade: 0 }
  : SHORT() ? { across: w / 2, ring: 220, top: 104, bottom: 48, side: 6, shade: 178, whole: true }
    : { across: w / 2, ring: 352, top: 146, bottom: 34, side: 8, shade: 214 });

/** The page's box, and the heroes' tabs across the top of his scene. */
const FRAMING: Sheet = [
  // (the pages are before the list in the markup, so the list is drawn over them: `partOf` in `turning.ts`)
  { at: '.gd-body.heroes', box: () => ({ direction: STACKED() ? 'column-reverse' : 'row', gap: by(0, 0, 8) }) },
  { at: '.gd-body.heroes .gd-page', box: { padding: 0, overflow: 'hidden' },
    look: { fill: '#0a0706', radial: undefined, bar: undefined } },
  { at: '.gd-body.heroes .gd-page', when: STACKED, scrolls: true, box: { overflow: 'scroll' } },
  // (over the scene; over a page that scrolls they'd lie on whatever comes up under them: a row of their own there)
  { at: '.gd-body.heroes .gd-entries', box: () => ({ overflow: 'visible', direction: 'row', gap: by(6, 4, 8), padding: 0,
    border: 0, shrink: 0, ...(STACKED() ? { position: 'relative', inset: 0, width: '100%' } : { position: 'absolute',
      inset: [by(11, 7), 'auto', 'auto', by(11, 7)], width: by(SCENE.wide - 20, SCENE.short - 12) }) }) },
  { at: '.gd-body.heroes .gd-entry', paint: tabFrame, box: () => ({ grow: 1, shrink: 1, basis: 0, minWidth: 0,
    gap: by(9, 4), padding: by([3, 6, 3, 4], [2, 3, 2, 2]) }),
  look: { fill: 'rgba(8,5,4,.72)', border: alpha(FRAME, 0.35) },
  text: () => ({ face: 'display', weight: 700, size: by(15, 11.5), whole: true }) },
  // (his name in the one colour, marked or not: in the mark's own its words were painted again, after all of the new
  // page's, and two tabs stood nameless till then, `lab ui --states guideSwitch --screen 820x1180@2`)
  { at: '.gd-body.heroes .gd-entry.active', look: { fill: ['#64350d', '#2b1708'], border: 'transparent' },
    text: { color: INK } },
  { at: '.gd-body.heroes .gd-mini', box: () => ({ width: by(38, 24), height: by(38, 24) }) },
  { at: '.gh', flex: true, box: () => ({ direction: STACKED() ? 'column' : 'row', gap: by(12, 8, 0), minHeight: 0,
    ...(STACKED() ? { shrink: 0 } : { grow: 1, shrink: 1, basis: 0 }) }),
  paint: ground((w) => (STACKED() ? w * 0.73 : by(SCENE.wide, SCENE.short) / 2)) },
];

/** Himself: his scene, his name, how he plays and his figures. */
const HIMSELF: Sheet = [
  { at: '.gh-scene', flex: true, box: () => ({ position: 'relative', shrink: 0, overflow: 'hidden',
    ...(STACKED() ? { height: SCENE.tall } : { width: by(SCENE.wide, SCENE.short), minHeight: 0 }) }) },
  { at: '.gh-hero', box: { position: 'absolute', inset: 0 }, paint: stage(stand) },
  { at: '.gh-standing', box: { position: 'absolute', inset: 0 }, paint: stage(stand), ease: .25, look: { opacity: 0 } },
  { at: '.gh-hero.waiting .gh-standing', look: { opacity: 1 } },
  { at: '.gh-hero.none .gh-standing', look: { opacity: 1 } },
  { at: '.gh-pose', box: { position: 'absolute', inset: 0 }, paint: stage(stand), ease: .25 },
  { at: '.gh-hero.waiting .gh-pose', look: { opacity: 0 } },
  // (a strip across the scene at the ring's middle: how far across he stands is a share of its width on a tablet)
  { at: '.gh-spin', box: () => ({ position: 'absolute', height: SPIN, inset: [stand(0).ring - SPIN / 2, 0, 'auto', 0] }),
    paint: (element, w, h) => heroSpinner(element, stand(w).across, h) },
  { at: '.gh-name', flex: true, box: () => ({ position: 'absolute', height: by(74, 40, 70),
    width: by(74, 40, 70) * (600 / 110), inset: [by(56, 52, 16), 'auto', 'auto',
      by((SCENE.wide - 74 * (600 / 110)) / 2, (SCENE.short - 40 * (600 / 110)) / 2, 6)] }) },
  { at: '.gh-name svg', box: { position: 'absolute', inset: 0 },
    picture: () => [by(74, 40, 70) * (600 / 110), by(74, 40, 70)] },
  { at: '.gh-role', box: () => ({ position: 'absolute', inset: [by(127, 88, 86), 'auto', 'auto', 0],
    width: by(SCENE.wide, SCENE.short, 394) }),
  text: () => ({ size: by(13, 11), line: 1.2, spacing: by(3, 1.5), upper: true, align: 'center', whole: true,
    color: accent(), shadows: [{ x: 0, y: 1, blur: 3, color: '#000' }, { x: 0, y: 0, blur: 10, color: '#000' }] }) },
  { at: '.gh-foot', flex: true, box: () => ({ position: 'absolute', direction: 'column', gap: by(5, 4),
    inset: ['auto', STACKED() ? '46%' : 0, 0, 0], padding: by([0, 14, 12, 14], [0, 8, 7, 8], [0, 0, 12, 12]) }) },
  { at: '.gh-traits', flex: true, box: () => ({ direction: 'row', justify: 'between', gap: 4, border: 1,
    padding: by([5, 10, 8, 10], [3, 6, 5, 6]) }), look: { fill: 'rgba(0,0,0,.6)', border: alpha(FRAME, 0.28) } },
  { at: '.gh-trait', flex: true, box: () => ({ direction: 'column', gap: by(4, 2) }) },
  { at: '.gh-trait small', text: () => ({ size: by(12.5, 11.5), line: 1.2, spacing: by(1, 0), upper: true, color: INK,
    whole: true }) },
  { at: '.gh-trait em', flex: true, box: () => ({ direction: 'row', gap: by(3, 2) }) },
  { at: '.gh-trait i', box: () => ({ width: by(14, 9, 10), height: by(5, 4) }), look: { fill: alpha(FRAME, 0.28) } },
  { at: '.gh-trait i.on', look: () => ({ fill: accent(), shadow: { blur: 6, color: accent() } }) },
  { at: '.gh-figs', flex: true, box: () => ({ direction: 'row', wrap: true, gap: by(5, 4) }) },
  { at: '.gh-fig', flex: true, box: () => ({ direction: 'column', grow: 1, basis: '30%', minWidth: 0, border: 1,
    padding: by([4, 8, 7, 8], [2, 6, 5, 6]) }),
  look: { fill: 'rgba(0,0,0,.5)', border: alpha(FRAME, 0.28) },
  marks: (element): Mark[] => {
    const share = parseFloat((element as HTMLElement).style.getPropertyValue('--v')) || 0;
    return !share ? [] : [{ inset: ['auto', `${100 - share}%`, 0, 0], bar: { height: 3, fill: colourOf(element, FRAME) } }];
  } },
  { at: '.gh-fig small', text: () => ({ size: by(12, 12), line: 1.2, spacing: by(1, 0), upper: true, color: '#cdbfa4',
    whole: true }) },
  { at: '.gh-num', text: () => ({ size: by(13, 12.5), line: by(1.55, 1.3), color: INK_DIM, whole: true }) },
  { at: '.gh-num b', text: () => ({ face: 'display', weight: 700, size: by(19, 15), color: '#fff1cf' }) },
];

/** A tab, a tile or a plate that can be picked, and the one that is. */
const picked = (at: string): Sheet => [
  { at, look: { fill: GLASS, border: EDGE, radius: 5 } },
  { at: `${at}.active`, look: { fill: LIT_FILL, border: LIT_EDGE,
    shadow: { blur: 14, color: 'rgba(255,170,70,.35)' } } },
];

/** a side's sign, in the room left of its line */
const sign = (says: string, color: string): Mark[] =>
  [{ inset: [0, 'auto', 'auto', -16], says, text: { size: by(15, 13.5), line: 1.22, weight: 700, color } }];

/** His ways to fight: a tab each, and the words of the one chosen. */
const WAYS: Sheet = [
  { at: '.gh-main', flex: true, box: () => ({ direction: 'column', gap: by(9, 6), minWidth: 0, minHeight: 0,
    padding: by([11, 12, 11, 0], [7, 8, 7, 0], [0, 10, 12, 10]),
    ...(STACKED() ? { shrink: 0 } : { grow: 1, shrink: 1, basis: 0 }) }) },
  { at: '.gh-tabs', flex: true, box: () => ({ direction: 'row', gap: by(6, 4), shrink: 0 }) },
  ...picked('.gh-tab'),
  { at: '.gh-tab', flex: true, box: () => ({ direction: STACKED() ? 'column' : 'row', grow: 1, basis: 0, minWidth: 0,
    height: by(56, 40, 82), border: 1, padding: by([0, 8, 0, 4], [0, 4, 0, 2], [0, 0, 0, 0]), gap: by(7, 4, 3),
    alignItems: 'center', justify: 'center' }) },
  { at: '.gh-tab b', box: { shrink: 0 }, text: (element) => ({ face: 'display', weight: 700, size: by(15, 12.5, 13),
    line: 1.1, whole: true, align: 'center', color: itsColour(element) }) },
  { at: '.gh-tab.active b', text: { color: LIT_INK } },
  { at: '.gh-arms', flex: true, box: { direction: 'row', shrink: 0 } },
  { at: '.gh-item', flex: true, box: () => ({ width: by(42, 32), height: by(42, 32), shrink: 0 }) },
  { at: '.gh-item svg', picture: () => [by(42, 32), by(42, 32)] },
  { at: '.gh-arms .gh-item + .gh-item', box: () => ({ margin: [0, 0, 0, by(-16, -16)] }) },
  { at: '.gd-ic', flex: true, box: { shrink: 0 } },
  { at: '.gh-arms .gd-ic i', box: () => ({ width: by(40, 30), height: by(40, 30), border: 1 }),
    look: { border: alpha(FRAME, 0.6), radius: 4 }, paint: painting(null) },

  { at: '.gh-way', flex: true, box: () => ({ direction: 'row', wrap: STACKED(), shrink: 0, border: 1,
    overflow: 'hidden', ...(STACKED() ? {} : { height: by(116, 94) }) }),
  look: { fill: GLASS, border: EDGE, radius: 5 } },
  { at: '.gh-how', flex: true, box: () => ({ direction: 'column', minWidth: 0, gap: by(3, 1),
    padding: by([9, 14], [7, 9], [10, 14]), ...(STACKED() ? { width: '100%' } : { grow: 1.5, basis: 0 }) }) },
  { at: '.gh-how h3', box: { shrink: 0 }, text: () => ({ face: 'display', weight: 700, size: by(19, 15.5), line: 1.15,
    color: accent(), whole: true }) },
  { at: '.gh-how p', text: () => ({ size: by(15.5, 14), line: by(1.3, 1.2), color: INK }) },
  { at: '.gh-spell', flex: true, box: () => ({ direction: 'row', gap: by(14, 9), shrink: 0 }) },
  { at: '.gh-spell span', text: () => ({ size: by(14, 12), line: 1.3, color: INK_DIM, whole: true }) },
  { at: '.gh-spell b', text: () => ({ face: 'display', weight: 700, size: by(17, 14), color: LIT_INK }) },
  { at: '.gh-side', flex: true, box: () => ({ direction: 'column', grow: 1, basis: 0, minWidth: 0,
    gap: by(5, 2), padding: by([11, 12, 6, 29], [8, 6, 4, 24], [2, 12, 10, 30]),
    border: STACKED() ? 0 : [0, 0, 0, 1] }),
  look: { border: alpha(FRAME, 0.28) } },
  { at: '.gh-side li', text: () => ({ size: by(15, 13.5), line: by(1.22, 1.12), color: INK }) },
  { at: '.gh-side.good li', marks: () => sign('+', HEAL) },
  { at: '.gh-side.bad li', marks: () => sign('−', DANGER) },
];

/** a key's cap: raised, gilt-rimmed, the mouse's keys a drawn mouse with its button lit */
const CAPS: Sheet = [
  { at: '.gd-key', box: { minWidth: 26, height: 26, padding: [0, 7], border: 1, shrink: 0 },
    look: { fill: ['#3d3228', '#17120e'], border: alpha(FRAME, 0.8), radius: 5,
      shadow: { blur: 6, y: 3, color: 'rgba(0,0,0,.7)' } },
    text: () => ({ face: 'display', weight: 900, size: 16, line: 24 / 16, color: accent(), whole: true,
      align: 'center' }) },
  { at: '.gd-key.any', box: { height: 22 },
    text: { face: 'body', weight: 700, size: 12, line: 20 / 12, spacing: 0.5 } },
  { at: '.gd-key.mouse', flex: true, box: { padding: 0, alignItems: 'center', justify: 'center' } },
  { at: '.gd-mouse', picture: [15, 21] },
];

/** The wall of his skills, each its painting with its key at a corner and its name over its foot; the combos. */
const WALL: Sheet = [
  { at: '.gh-floor', flex: true, box: () => ({ direction: STACKED() ? 'column' : 'row', gap: by(10, 7), minHeight: 0,
    ...(STACKED() ? { shrink: 0 } : { grow: 1, shrink: 1, basis: 0 }) }) },
  { at: '.gh-left', flex: true, box: () => ({ direction: 'column', gap: by(8, 6), minWidth: 0, minHeight: 0,
    ...(STACKED() ? { shrink: 0 } : { grow: 1.28, shrink: 1, basis: 0 }) }) },
  { at: '.gh-wall', flex: true, box: () => ({ direction: 'column', gap: by(7, 5), minHeight: 0,
    ...(STACKED() ? { height: 380 } : { grow: 1, shrink: 1, basis: 0 }) }) },
  { at: '.gh-row', flex: true, box: () => ({ direction: 'row', gap: by(7, 5), grow: 1, shrink: 1, basis: 0,
    minHeight: 0, minWidth: 0 }) },
  { at: '.gh-tile', flex: true, box: { direction: 'column', grow: 1, shrink: 1, basis: 0, minWidth: 0, border: 1,
    overflow: 'hidden' }, look: { fill: '#060404', border: alpha(FRAME, 0.55), radius: 5 },
  paint: painting({ from: 0.46, to: 0.8, dark: 'rgba(0,0,0,.94)' }, { name: 44 }) },
  { at: '.gh-tile .gd-ic', box: { display: 'none' } },
  { at: '.gh-tile b', box: () => ({ position: 'absolute', inset: ['auto', 4, by(7, 4), 4] }),
    text: (element) => ({ face: 'display', weight: 700, size: by(15.5, 12.5, 16), line: 1.08, align: 'center',
      color: itsPale(element), shadows: OVER_ART }) },
  { at: '.gh-tile .gd-key', box: () => ({ position: 'absolute', inset: [by(5, 3), 'auto', 'auto', by(5, 3)] }) },
  { at: '.gh-tile.active', look: (element) => ({ border: '#ffd784',
    shadow: { blur: 16, color: itsColour(element) } }), ring: '#ffd784' },
  { at: '.gh-tile.none', box: { alignItems: 'center', justify: 'center', gap: 2 }, look: { dash: 4 } },
  { at: '.gh-tile.none b', box: { position: 'relative', inset: 'auto' }, text: { color: INK } },
  { at: '.gh-tile.none small', box: () => ({ display: SHORT() ? 'none' : 'flex', alignSelf: 'stretch' }),
    text: { size: 13, line: 1.2, align: 'center', color: INK_DIM } },

  { at: '.gh-head', flex: true, box: { direction: 'row', alignItems: 'center', gap: 10, shrink: 0 } },
  { at: '.gh-head i', box: { grow: 1, basis: 0, height: 1 }, look: { fill: EDGE } },
  { at: '.gh-head b', box: { shrink: 0 }, text: () => ({ face: 'display', weight: 700, size: by(14, 12), line: 1,
    spacing: 1, color: accent(), whole: true }) },
  { at: '.gh-combos', flex: true, box: () => ({ direction: SHORT() ? 'row' : 'column', gap: by(7, 5), shrink: 0,
    height: by(134, 50, 150) }) },
  { at: '.gh-combos .gh-row.n3', box: () => ({ grow: SHORT() ? 3 : 1 }) },
  { at: '.gh-combos .gh-row.n2', box: () => ({ grow: SHORT() ? 2 : 1 }) },
  { at: '.gh-combo', flex: true, box: { grow: 1, shrink: 1, basis: 0, minWidth: 0, border: 1, overflow: 'hidden' },
    look: { fill: '#060404', border: alpha(FRAME, 0.55), radius: 5 }, paint: comboPlate(() => true) },
  { at: '.gh-combo.active', look: { border: '#ffd784', shadow: { blur: 14, color: 'rgba(255,190,90,.6)' } },
    ring: '#ffd784' },
  { at: '.gh-combo b', box: () => ({ position: 'absolute', inset: ['auto', by(4, 1), by(5, 3), by(4, 1)] }),
    text: () => ({ face: 'display', weight: 700, size: by(14.5, 11), line: by(1.05, 1), color: '#f6e6c4', align: 'center',
      shadows: OVER_ART }) },
  { at: '.gh-combo.active b', text: { color: LIT_INK } },
  { at: '.gh-steps', box: { display: 'none' } },
];

const bar = { ...SCROLL_BAR_LOOK, shows: 'always', thumb: '#dba754', track: '#362210' } as const;
const SAID: SheetText = { size: 15.5, line: 1.32, color: INK };

/** The card: its three turns, and what was picked last told under its painting. */
const TOLD: Sheet = [
  { at: '.gh-cards', box: () => ({ position: 'relative', minWidth: 0, minHeight: 0,
    ...(STACKED() ? { shrink: 0 } : { grow: 1, shrink: 1, basis: 0 }) }) },
  // (on an upright tablet the card shown is as tall as what it tells, so it alone stands in the page's column)
  { at: '.gh-card', flex: true, inSteps: true, box: () => ({ direction: 'column', border: 1, overflow: 'hidden',
    ...(STACKED() ? { position: 'relative', inset: 'auto' } : { position: 'absolute', inset: 0 }) }),
  look: { fill: 'rgba(9,6,5,.82)', border: EDGE, radius: 5 } },
  { at: '.gh-card.off', look: { opacity: 0, keepsTexts: true } },
  { at: '.gh-card.off', when: STACKED, box: { position: 'absolute', inset: [0, 0, 'auto', 0] } },
  { at: '.gh-turns', flex: true, box: { direction: 'row', shrink: 0, border: [0, 0, 1, 0] }, look: { border: EDGE } },
  // (the first one's words are twice as long as the others')
  { at: '.gh-turn', box: (element) => ({ grow: element.previousElementSibling ? 1 : 1.5, basis: 0, minWidth: 0,
    padding: by([7, 2], [8, 1]) }),
    look: { fill: 'rgba(0,0,0,.35)' },
    text: () => ({ face: 'display', weight: 700, size: by(14, 12.5), line: 1.3, color: INK_DIM, whole: true,
      align: 'center' }) },
  { at: '.gh-turn.active', look: { fill: ['#5a300d', '#2b1708'] }, text: { color: LIT_INK } },
  { at: '.gh-told', flex: true, box: () => ({ direction: 'column', minHeight: 0,
    ...(STACKED() ? { shrink: 0 } : { grow: 1, shrink: 1, basis: 0, overflow: 'scroll' }) }),
  look: () => (STACKED() ? {} : { bar }) },
  { at: '.gh-fade', box: () => ({ display: STACKED() ? 'none' : 'flex', position: 'absolute', height: by(26, 20),
    inset: ['auto', 14, 0, 0] }), look: { fill: ['rgba(9,6,5,0)', 'rgba(9,6,5,.97)'] } },
  { at: '.gh-told', when: () => !STACKED(), scrolls: true },
  { at: '.gh-banner', flex: true, box: () => ({ position: 'relative', height: by(168, 88, 170), shrink: 0 }),
    paint: (element, w, h) => painting({ from: 0.3, to: 0.96, dark: '#090605' },
      { cut: 0.42, wide: STACKED() ? 0.5 : 1 })(element, w, h) },
  // (an upright tablet's has its skills large in the steps under it)
  { at: '.gh-banner.combo', box: () => (STACKED() ? { height: 62 } : {}),
    paint: (element, w, h) => (STACKED() ? null : comboPlate(() => true)(element, w, h)) },
  { at: '.gh-banner .gd-ic', box: { display: 'none' } },
  { at: '.gh-banner h3', box: () => ({ position: 'absolute', inset: ['auto', by(48, 40), by(22, 17), by(14, 10)] }),
    text: (element) => ({ face: 'display', weight: 900, size: by(26, 19), line: 1.02, color: itsPale(element),
      shadows: [{ x: 0, y: 2, blur: 4, color: '#000' }, { x: 0, y: 0, blur: 14, color: '#000' }] }) },
  { at: '.gh-banner small', box: () => ({ position: 'absolute', inset: ['auto', 'auto', by(4, 2), by(15, 11)] }),
    text: () => ({ size: by(12, 11), line: 1.2, spacing: 2, upper: true, color: '#c4b69c', whole: true }) },
  { at: '.gh-banner .gd-key', box: () => ({ position: 'absolute', inset: ['auto', by(14, 10), by(20, 15), 'auto'] }) },
  { at: '.gh-text', flex: true, box: () => ({ direction: 'column', gap: by(9, 6), shrink: 0,
    padding: by([6, 18, 26, 14], [4, 14, 20, 10], [8, 14, 14, 14]) }), text: () => ({ ...SAID, size: by(15.5, 14.5), line: by(1.32, 1.25) }) },
  { at: '.gh-text h4', text: () => ({ face: 'display', weight: 700, size: by(17, 15), line: 1.2, color: accent() }) },
  { at: '.gh-line', text: { italic: true, color: LIT_INK } },
  // (a tooltip's card laid in the page: its frame, its width and its name left to the page)
  { at: '.gd-scard', flex: true, box: { direction: 'column' } },
  { at: '.gd-scard .tt-card', box: { width: 'auto', padding: 0, border: 0 }, ring: () => '',
    look: { fill: 'rgba(0,0,0,0)', border: 'rgba(0,0,0,0)', shadow: undefined } },
  { at: '.gd-scard :is(.tt-name, .tt-type)', box: { display: 'none' } },
  { at: '.gd-scard .tt-block', box: { maxWidth: 'auto' } },
  { at: '.gd-scard .tt-desc', text: { color: INK } },
  { at: '.gd-scard :is(.tt-note, .tt-made, .tt-crit, .tt-foot)', text: { size: 13.5, color: '#c2b294' } },
  { at: '.gh-lines', flex: true, box: { direction: 'column', gap: 6, padding: [0, 0, 0, 16] } },
  { at: '.gh-lines.tips', box: { padding: [9, 0, 0, 16], border: [1, 0, 0, 0] }, look: { border: alpha(FRAME, 0.3) },
    text: { color: '#f3dfb0' } },
  { at: '.gh-lines li', marks: [{ inset: [7, 'auto', 'auto', -14], dot: { side: 5, fill: '#e2a854' } }] },
  { at: '.gh-other', flex: true, box: { direction: 'row', alignItems: 'center', gap: 8 } },
  { at: '.gh-other .gh-item', box: { width: 42, height: 42 } },
  { at: '.gh-other .gh-item svg', picture: [42, 42] },
  { at: '.gh-other > span:last-child', box: { grow: 1, basis: 0, minWidth: 0 },
    text: () => ({ size: by(14.5, 13.5), line: 1.25, color: INK }) },
  { at: '.gh-other b', text: { weight: 700, color: LIT_INK } },
  { at: '.gh-whose', text: { size: 13, line: 1.3, color: INK_DIM } },
  { at: '.gh-line-up', flex: true, box: () => ({ direction: STACKED() ? 'row' : 'column', gap: by(7, 5, 10) }) },
  { at: '.gh-step', flex: true, box: () => ({ direction: STACKED() ? 'column' : 'row', gap: by(11, 11, 8), border: 1,
    overflow: 'hidden', ...(STACKED() ? { grow: 1, basis: 0, minWidth: 0, alignItems: 'stretch', padding: [0, 0, 10, 0] }
      : { alignItems: 'center', padding: [0, 8, 0, 0] }) }), look: { fill: 'rgba(255,220,160,.05)', border: alpha(FRAME, 0.4), radius: 5 } },
  { at: '.gh-shot', flex: true, box: (element) => ({ position: 'relative', shrink: 0, width: by<number | '100%'>(112, 84, '100%'),
    height: element.closest('.gh-line-up')?.classList.contains('n3') ? by(64, 52, 170) : by(82, 60, 190) }),
  paint: painting(null) },
  { at: '.gh-shot .gd-ic', box: { display: 'none' } },
  { at: '.gh-shot .gd-key', box: { position: 'absolute', inset: [5, 'auto', 'auto', 5] } },
  { at: '.gh-does', flex: true, box: () => ({ direction: 'column', minWidth: 0, gap: 1,
    ...(STACKED() ? { padding: [0, 12] } : { grow: 1, basis: 0 }) }) },
  { at: '.gh-does b', text: (element) => ({ face: 'display', weight: 700, size: by(16, 14), line: 1.15,
    color: itsPale(element) }) },
  { at: '.gh-does small', text: () => ({ size: by(14, 13), line: 1.22, color: INK }) },
  { at: '.gh-gear', box: () => ({ padding: by([10, 18, 26, 14], [7, 14, 20, 10]) }) },
  { at: '.gh-slot', flex: true, box: { direction: 'column', gap: 3, padding: [6, 0, 0, 0], border: [1, 0, 0, 0] },
    look: { border: alpha(FRAME, 0.3) } },
  { at: '.gh-gives', flex: true, box: { direction: 'row', alignItems: 'baseline', justify: 'between', gap: 10 } },
  { at: '.gh-gives h4', box: { shrink: 0 }, text: { whole: true } },
  { at: '.gh-gives small', box: { shrink: 1, minWidth: 0 }, text: () => ({ size: by(14, 13), line: 1.2, color: HEAL,
    align: 'end' }) },
  // (columns of one width, so the pieces stand under each other from slot to slot)
  { at: '.gh-wears', flex: true, box: { direction: 'row', wrap: true, gap: [0, 2] } },
  { at: '.gh-wear', flex: true, box: () => ({ direction: 'row', alignItems: 'center', gap: 5, shrink: 0,
    width: by('33.3%', '50%', '25%') }) },
  { at: '.gh-wears.long .gh-wear', box: () => ({ width: STACKED() ? '33.3%' : '50%' }) },
  { at: '.gh-wear .gh-item', box: { width: 32, height: 32 } },
  { at: '.gh-wear .gh-item svg', picture: [32, 32] },
  { at: '.gh-worn', text: () => ({ size: by(14, 13), line: 1.2, color: INK, whole: true }) },
];

export const HERO_PAGE: Sheet = [...FRAMING, ...HIMSELF, ...WAYS, ...CAPS, ...WALL, ...TOLD];
