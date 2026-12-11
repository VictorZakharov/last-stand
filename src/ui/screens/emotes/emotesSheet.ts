// The emotes drawn by the engine (ui/kit's sheet; #973), rule for rule from `_emotes.scss`: the wheel held X opens, a
// dimmed screen under a ring of five round slices (a figure in the emote's pose and its word, its number over it) round
// a hub that names the one aimed at; the one aimed at lit, the one playing ringed in the accent, one not to be played
// now faded and taking no press. And on touch the round button that opens it, in the corner's column down the left
// edge, under the chat's button where that shows and in its place where it doesn't. Both are `emotes.ts`'s markup,
// written and listened to there. The wheel's sizes are px of the lobby's scale, shrunk to fit a short screen; the round
// button's are the touch controls' (the chat's, `chatPanels.ts`).
import { EMOTES } from '../../../data/emotes';
import { accent } from '../../diagFrame';
import { ACCENT, FRAME, alpha } from '../../kit/theme';
import { easeOut } from '../../kit/motion';
import { Panel, layer } from '../../kit/panel';
import { SheetTree, type Sheet } from '../../kit/sheet';
import { EMOTES } from '../../../data/emotes';
import { uiScales } from '../../scale';

/** the layer they're drawn in (`z-index: 40` among the page's, the ale's buttons' too, under the modals') */
const EMOTES_LAYER = 39;
const GOLD = '#ffe7b0';
/** the wheel's side (px), at most, and the share of the shorter side of the screen it takes at most */
const WHEEL = 340;
const SCREEN_SHARE = 0.86;
/** the round button: its side, and the chat button's top and its own gap under it (px of the touch controls), and
 *  its left (css px): the chat's, `chatPanels.ts` */
const BUTTON = 44;
const CHAT_TOP = 118;
const UNDER_CHAT = 8;
const LEFT_CSS = 10;

/** The wheel's side now (px of the lobby's scale): its own, shrunk to what a short screen has room for. */
export const wheelSide = (): number =>
  Math.min(WHEEL, (SCREEN_SHARE * Math.min(innerWidth, innerHeight)) / (uiScales.ui || 1));

/** The slice at `index` as the wheel's ring has it: its middle's angle (rad, the first at the top, clockwise). */
export const sliceAngle = (index: number): number => (index / EMOTES.length) * Math.PI * 2 - Math.PI / 2;

/** A slice's box: round, on the ring at its angle (a share of the wheel's side its size and its distance). */
function sliceBox(element: Element) {
  const side = wheelSide(), size = side * 0.27, radius = side * 0.355;
  const angle = sliceAngle(Number((element as HTMLElement).dataset.i) || 0);
  return {
    position: 'absolute' as const,
    inset: [side / 2 + radius * Math.sin(angle) - size / 2, 'auto', 'auto', side / 2 + radius * Math.cos(angle) - size / 2] as [number, 'auto', 'auto', number],
    width: size, height: size, direction: 'column' as const, alignItems: 'center' as const, justify: 'center' as const,
    gap: 1, border: 1,
  };
}

/** The wheel: a dimmed screen, the ring, five slices and the hub, centred over the screen. */
const WHEEL_SHEET: Sheet = [
  { at: '#emotes', flex: true, box: { position: 'absolute', inset: 0, direction: 'column', alignItems: 'center', justify: 'center' } },
  { at: '#emotes.hidden', box: { display: 'none' } },
  { at: '.em-scrim', hits: true, box: { position: 'absolute', inset: 0 }, look: { fill: 'rgba(4,3,6,.5)' } },
  // (absolute, as the scrim is: a positioned box is hit over an in-flow one, and the scrim took every press)
  { at: '.em-wheel', flex: true, box: () => ({ position: 'absolute',
    inset: [(innerHeight / (uiScales.ui || 1) - wheelSide()) / 2, 'auto', 'auto', (innerWidth / (uiScales.ui || 1) - wheelSide()) / 2],
    width: wheelSide(), height: wheelSide() }),
    enters: { time: 0.16, opacity: 0, shift: [0, 10], curve: easeOut } },
  { at: '.em-ring', picture: () => [wheelSide(), wheelSide()],
    box: () => ({ position: 'absolute', inset: 0, width: wheelSide(), height: wheelSide() }) },
  {
    at: '.em-slice',
    flex: true,
    hits: true,
    box: sliceBox,
    look: { fill: 'rgba(18,12,8,.9)', border: alpha(FRAME, 0.7), radius: 80, shadow: { blur: 10, color: 'rgba(0,0,0,.7)' } },
    text: { face: 'display', weight: 700, size: 13, spacing: 0.4, color: GOLD, align: 'center', whole: true },
    hover: { look: { fill: 'rgba(52,36,18,.95)', border: ACCENT } },
  },
  { at: '.em-slice.pick', look: () => ({ fill: 'rgba(52,36,18,.95)', border: accent(), radius: 80,
    shadow: { blur: 16, color: 'rgba(240,190,90,.5)' } }) },
  { at: '.em-slice.on', look: () => ({ fill: 'rgba(18,12,8,.9)', border: accent(), radius: 80 }) },
  { at: '.em-slice.on.pick', look: () => ({ fill: 'rgba(52,36,18,.95)', border: accent(), radius: 80,
    shadow: { blur: 16, color: 'rgba(240,190,90,.5)' } }) },
  { at: '.em-slice.off', hits: false, look: { opacity: 0.4 } },
  { at: '.em-icon', picture: [34, 34], box: { width: 34, height: 34 } },
  { at: '.em-key', text: { size: 10, color: '#9a8f7c', weight: 400, align: 'center', whole: true },
    box: { position: 'absolute', inset: [4, 'auto', 'auto', 'auto'] } },
  {
    at: '.em-hub',
    flex: true,
    box: () => {
      const side = wheelSide(), size = side * 0.29;
      return { position: 'absolute', inset: [side / 2 - size / 2, 'auto', 'auto', side / 2 - size / 2], width: size,
        height: size, direction: 'column', alignItems: 'center', justify: 'center', border: 1, padding: [0, 6] };
    },
    look: { fill: 'rgba(10,8,6,.92)', border: alpha(FRAME, 0.5), radius: 80 },
  },
  { at: '.em-hub-name', text: { face: 'display', weight: 700, size: 17, color: GOLD, align: 'center', whole: true } },
  { at: '.em-hub-hint', text: { size: 10, color: '#9a8f7c', align: 'center' } },
];

/** Where the round button stands (px of the touch controls): under the chat's while that shows, else in its place. */
function buttonTop(): number {
  const chat = document.getElementById('btn-chat');
  const chatShown = !!chat && !chat.classList.contains('hidden');
  return CHAT_TOP + (chatShown ? BUTTON + UNDER_CHAT : 0);
}

/** The round button that opens the wheel (touch alone shows it). */
const OPENER: Sheet = [
  {
    at: '#emote-btn',
    flex: true,
    hits: true,
    box: () => ({ position: 'absolute', inset: [buttonTop(), 'auto', 'auto', LEFT_CSS / uiScales.touch], width: BUTTON,
      height: BUTTON, alignItems: 'center', justify: 'center', border: 1 }),
    look: { fill: 'rgba(10,9,11,.75)', border: 'rgba(160,124,70,.6)', radius: BUTTON / 2 },
    text: () => ({ size: 24, color: accent(), align: 'center', whole: true }),
  },
  { at: '#emote-btn.on', look: () => ({ fill: 'rgba(10,9,11,.75)', border: accent(), radius: BUTTON / 2 }) },
  { at: '#emote-btn.hidden', box: { display: 'none' } },
];

const trees: SheetTree[] = [];

/** The wheel and its button drawn by the engine from now on, the page's own out of sight. */
export function drawEmotes(): void {
  if (trees.length) return;
  const wheel = document.getElementById('emotes'), opener = document.getElementById('emote-btn');
  if (wheel) {
    wheel.classList.toggle('kit-mirror', true);
    const room = new Panel(layer(EMOTES_LAYER),
      { position: 'absolute', inset: 0, direction: 'column', alignItems: 'center', justify: 'center' }, {}, 'ui');
    trees.push(new SheetTree(wheel, WHEEL_SHEET, 'ui', room));
  }
  if (opener) {
    opener.classList.toggle('kit-mirror', true);
    const room = new Panel(layer(EMOTES_LAYER), { position: 'absolute', inset: 0 }, {}, 'touch');
    trees.push(new SheetTree(opener, OPENER, 'touch', room));
  }
}
