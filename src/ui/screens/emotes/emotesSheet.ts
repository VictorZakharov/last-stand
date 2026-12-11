// The emotes drawn by the engine (ui/kit's sheet; #973), rule for rule from `_emotes.scss`: the wheel X opens, in the
// middle of the screen (from review: "maybe a wheel instead. Left 4 Dead had a wheel"), a dark disc ringed in the frame's
// gold with each emote a round slot round it, a glyph over its word (the one picked lit and larger, the one playing
// ringed in the accent, one not to be played now faded and taking no press), the picked one's name in the middle; and
// on touch the round button that opens it, in the corner's column down the left edge, under the chat's button where
// that shows and in its place where it doesn't. Both are `emotes.ts`'s markup, written and listened to there. The
// wheel's sizes are px of the lobby's scale; the round button's are the touch controls' (the chat's, `chatPanels.ts`).
import { TOUCH } from '../../controlsSheet';
import { accent } from '../../diagFrame';
import { ACCENT, FRAME, alpha } from '../../kit/theme';
import { Panel, layer } from '../../kit/panel';
import { SheetTree, type Sheet } from '../../kit/sheet';
import { EMOTES } from '../../../data/emotes';
import { uiScales } from '../../scale';

/** the layer they're drawn in (`z-index: 40` among the page's, the ale's buttons' too, under the modals') */
const EMOTES_LAYER = 39;
const GOLD = '#ffe7b0';
/** the round button: its side, and the chat button's top and its own gap under it (px of the touch controls), and
 *  its left (css px): the chat's, `chatPanels.ts` */
const BUTTON = 44;
const CHAT_TOP = 118;
const UNDER_CHAT = 8;
const LEFT_CSS = 10;

/** The wheel (px of the lobby's scale): how far each slot's middle stands from the wheel's, a slot's side (a finger's
 *  more on touch), the dead middle where the mouse picks none, the farthest a held X's mouse moves count (the ring),
 *  how long a press is a tap (s: let go sooner with none picked, the wheel stays up), and a mouse event's move past
 *  which it's the browser's (css px), not the hand's. */
export const WHEEL = { radius: 118, slot: 78, slotTouch: 84, dead: 34, tap: 0.3, jump: 160 };

/** slot `i`'s way round the wheel (rad, from straight up, clockwise): the first at the top */
export const slotAngle = (i: number): number => (2 * Math.PI * i) / EMOTES.length;

const slotSide = (): number => (TOUCH() ? WHEEL.slotTouch : WHEEL.slot);
/** the wheel's side: its slots' ring and a slot's side, and a margin for the picked one's growth */
const side = (): number => 2 * WHEEL.radius + slotSide() + 16;

/** Slot `i`'s place in the wheel (its top left, px), its side `s`. */
function slotAt(i: number, s: number): [number, number] {
  const c = side() / 2, a = slotAngle(i);
  return [c + WHEEL.radius * Math.sin(a) - s / 2, c - WHEEL.radius * Math.cos(a) - s / 2];
}

/** The wheel, centred on the screen. */
const LIST: Sheet = [
  { at: '#emotes', box: () => ({ position: 'relative', width: side(), height: side() }) },
  { at: '#emotes.hidden', box: { display: 'none' } },
  // (the disc under the slots: dark, a gold ring through the slots' middles' circle and an inner one round the name)
  {
    at: '.em-ring',
    box: () => {
      const inset = side() / 2 - WHEEL.radius - slotSide() / 2 + 2;
      return { position: 'absolute', inset: [inset, inset, inset, inset], border: 2 };
    },
    look: { fill: ['rgba(14,10,7,.78)', 'rgba(14,10,7,.55)'], radial: { y: 0.5, stop: 0.75 },
      border: alpha(FRAME, 0.55), radius: 999, shadow: { blur: 18, color: 'rgba(0,0,0,.6)' } },
  },
  {
    at: '.em-name',
    flex: true,
    box: () => ({ position: 'absolute', inset: [side() / 2 - 14, 0, 'auto', 0], height: 28, alignItems: 'center',
      justify: 'center' }),
    text: { face: 'display', weight: 700, size: 17, spacing: 0.6, color: GOLD, align: 'center' },
  },
  {
    at: '.em-btn',
    flex: true,
    hits: true,
    box: (element) => {
      const s = slotSide(), [left, top] = slotAt(Number((element as HTMLElement).dataset.slot ?? 0), s);
      return { position: 'absolute', inset: [top, 'auto', 'auto', left], width: s, height: s, direction: 'column',
        alignItems: 'center', justify: 'center', gap: 2, border: 1 };
    },
    look: { fill: 'rgba(24,16,10,.92)', border: alpha(FRAME, 0.7), radius: 999,
      shadow: { blur: 8, color: 'rgba(0,0,0,.7)' } },
    text: { face: 'display', weight: 700, size: 13, spacing: 0.4, color: GOLD, align: 'center' },
    hover: { look: { fill: 'rgba(48,32,18,.95)', border: ACCENT } },
  },
  { at: '.em-btn .em-glyph', text: { size: 24, whole: true } },
  { at: '.em-btn.sel', look: { fill: 'rgba(70,46,22,.97)', border: ACCENT, radius: 999,
    shadow: { blur: 14, color: alpha(ACCENT, 0.55) } } },
  { at: '.em-btn.on', look: () => ({ border: accent() }) },
  { at: '.em-btn.off', hits: false, look: { opacity: 0.4 } },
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
  const list = document.getElementById('emotes'), opener = document.getElementById('emote-btn');
  if (list) {
    list.classList.toggle('kit-mirror', true);
    const room = new Panel(layer(EMOTES_LAYER),
      { position: 'absolute', inset: 0, direction: 'column', alignItems: 'center', justify: 'center' }, {}, 'ui');
    trees.push(new SheetTree(list, LIST, 'ui', room));
  }
  if (opener) {
    opener.classList.toggle('kit-mirror', true);
    const room = new Panel(layer(EMOTES_LAYER), { position: 'absolute', inset: 0 }, {}, 'touch');
    trees.push(new SheetTree(opener, OPENER, 'touch', room));
  }
}
