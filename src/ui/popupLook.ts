// The look every small card that pops up over the game shares (from Kenneth: "This UI needs to look better, for all the
// pop ups"): the pause menu's own, a warm dark panel in its gilt binding, bevelled buttons, and an octagon badge
// saying at a glance what the card is about. A card's sheet lists `popup('#its-id')` after its own rules; its markup
// starts with `<i class="pop-badge" data-badge="...">`. The cards the page paints over the loading screen take the same
// look from `@mixin popup` (`styles/_mixins.scss`).
import { cut, metal } from './bookArt';
import { bevel, bindingMarks, warmEdge } from './pauseArt';
import { uiScales } from './scale';
import type { PanelLook } from '../engine/ui';
import type { Painted, Rule, Sheet } from './kit/sheet';
import type { Mark } from './kit/sheetRules';

/** the panel under the binding: the pause menu's browns, a shadow lifting it off the world */
export const POPUP_LOOK: PanelLook = {
  fill: ['#2a1a0ffa', '#0d0906fa'],
  border: '#090604',
  radius: 12,
  shadow: { blur: 22, y: 7, color: 'rgba(0,0,0,.75)' },
};

/** the gilt binding round a card */
export const popupBinding: Mark[] = bindingMarks;

/** the binding of a card stood against the screen's right edge: its left end alone, its rails run out to the edge */
export const popupBindingLeft: Mark[] = [
  { ...bindingMarks[0], inset: [0, 0, 'auto', 17] },
  { ...bindingMarks[1], inset: ['auto', 0, 0, 17] },
  bindingMarks[2], bindingMarks[4], bindingMarks[5],
];

/** the badge's side, and the lobby-scale width under which a card has no room for it */
const BADGE = 30;
const BADGE_ROOM = 520;

/** what each badge shows, drawn round its middle within 9 px either way, in lines */
const BADGES: Record<string, string> = {
  beta: 'M-3.5 -8H3.5M-2 -8V-2.5L-7 5.5Q-7.8 8 -5.5 8H5.5Q7.8 8 7 5.5L2 -2.5V-8M-4.8 3H4.8',
  clock: 'M0 -8A8 8 0 1 1 -0.01 -8ZM0 -4.5V0L3.5 2.5',
  cloud: 'M-6 5A4 4 0 0 1 -6 -2.5A5.5 5.5 0 0 1 4.5 -3.5A4.3 4.3 0 0 1 6 5Z',
  friends: 'M-3.5 -6.5A3 3 0 1 1 -3.51 -6.5ZM-9 7Q-9 1.5 -3.5 1.5Q2 1.5 2 7M4 -5.5A2.6 2.6 0 0 1 4 -0.5M5 2Q9 2.5 9 7',
  gauge: 'M-8 5A8.5 8.5 0 1 1 8 5M0 2L4.5 -4M-6 -1L-4.8 -0.6M0 -6.5V-5M6 -1L4.8 -0.6',
  new: 'M0 -8.5L2.2 -2.2L8.5 0L2.2 2.2L0 8.5L-2.2 2.2L-8.5 0L-2.2 -2.2Z',
  swords: 'M-7.5 -7.5L4 4M7.5 -7.5L-4 4M1.5 6.5L6.5 1.5M-1.5 6.5L-6.5 1.5M4.5 4.5L7.5 7.5M-4.5 4.5L-7.5 7.5',
  trade: 'M-8 -3.5H6M3 -7L7 -3.5L3 0M8 4H-6M-3 0.5L-7 4L-3 7.5',
  window: 'M-8 -2V-7H-3M3 -7H8V-2M8 2V7H3M-3 7H-8V2',
};

/** An octagon of the binding's gold, its sign lit from under. */
function badge(element: Element, w: number, h: number): Painted {
  const shows = (element as HTMLElement).dataset.badge ?? 'new';
  return { key: 'popup-badge-' + shows, shared: true, paint(c) {
    c.save();
    const corner = w * 0.29;
    const bed = c.createRadialGradient(w / 2, h * 0.6, 0, w / 2, h / 2, w * 0.6);
    bed.addColorStop(0, '#7a3f12');
    bed.addColorStop(1, '#1a0d05');
    c.fillStyle = bed;
    c.fill(cut(w, h, 1.5, corner));
    c.strokeStyle = '#482611';
    c.lineWidth = 3;
    c.stroke(cut(w, h, 1.5, corner));
    c.strokeStyle = metal(c, w, h);
    c.lineWidth = 1.2;
    c.stroke(cut(w, h, 1.5, corner));
    c.translate(w / 2, h / 2);
    c.lineJoin = c.lineCap = 'round';
    c.strokeStyle = '#ffdc91';
    c.lineWidth = 1.6;
    c.shadowColor = '#ff9c3a';
    c.shadowBlur = 5;
    c.stroke(new Path2D(BADGES[shows]));
    c.restore();
  } };
}

/** pixels a px of a badge the page paints is drawn at: sharp at any scale the UI takes */
const PAGE_BADGE_SHARP = 4;

/** `card`'s badge painted on the page as the engine draws it, for a card the page paints itself (over the loading
 *  screen, `toastSheet.ts`'s `overLoading`). */
export function paintPageBadge(card: HTMLElement): void {
  const element = card.querySelector<HTMLElement>('.pop-badge');
  if (!element || element.style.backgroundImage) return;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = BADGE * PAGE_BADGE_SHARP;
  // (drawn by the page itself: read back off the GPU it would wait behind the boot's compiles)
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return;
  context.scale(PAGE_BADGE_SHARP, PAGE_BADGE_SHARP);
  badge(element, BADGE, BADGE).paint(context, PAGE_BADGE_SHARP);
  element.style.backgroundImage = `url(${canvas.toDataURL()})`;
}

/** A card's title, in the pause menu's display face. */
export const POPUP_TITLE: Pick<Rule, 'text'> = { text: { face: 'display', weight: 700, size: 16, spacing: 0.6,
  color: '#ffda91' } };

/** The rules that dress the card `at`: its binding, its badge and its buttons. */
export function popup(at: string): Sheet {
  return [
    { at, look: POPUP_LOOK, ring: () => '', marks: popupBinding },
    { at: `${at} .btn`, ring: () => '', paint: bevel, marks: warmEdge, look: { radius: 6 } },
    { at: `${at} .btn:not(.primary)`, look: { fill: ['#2c2113', '#0f0b07'] } },
    { at: `${at} .btn.primary`, look: { fill: ['#78450a', '#210f02'] } },
    { at: `${at} .pop-badge`, box: { width: BADGE, height: BADGE, shrink: 0 }, paint: badge },
    { at: `${at} .pop-badge`, when: () => innerWidth / uiScales.ui < BADGE_ROOM, box: { display: 'none' } },
  ];
}
