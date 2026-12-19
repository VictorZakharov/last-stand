// The wheel and its touch opener, drawn by the engine. The brass dial is a cached kit picture.
import { accent } from '../../diagFrame';
import { cachedId } from '../../domCache';
import { HUB_SHARE, sliceAngle, wheelArt } from './wheelArt';
import { easeOut } from '../../kit/motion';
import { Panel, layer } from '../../kit/panel';
import { SheetTree, type Sheet } from '../../kit/sheet';
import { uiScales } from '../../scale';

/** the layer they're drawn in (`z-index: 40` among the page's, the ale's buttons' too, under the modals') */
const EMOTES_LAYER = 39;
const GOLD = '#ffe7b0';
/** the wheel's side (px), at most, and the share of the shorter side of the screen it takes at most */
const WHEEL = 412;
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

/** Pointer distances in CSS pixels, including the lobby's UI scale. */
export const wheelRadius = (): number => wheelSide() * (uiScales.ui || 1) / 2;

function centred(size: number, i: number, radius: number) {
  const side = wheelSide(), angle = sliceAngle(i);
  const x = side / 2 + radius * Math.cos(angle) - size / 2;
  const y = side / 2 + radius * Math.sin(angle) - size / 2;
  return { position: 'absolute' as const, inset: [y, 'auto', 'auto', x] as [number, 'auto', 'auto', number],
    width: size, height: size, direction: 'column' as const, alignItems: 'center' as const, justify: 'center' as const };
}

const index = (e: Element) => Number((e as HTMLElement).dataset.i);
const icon = (): number => Math.min(46, wheelSide() * 0.115);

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
  { at: '.em-ring', paint: wheelArt,
    box: () => ({ position: 'absolute', inset: 0, width: wheelSide(), height: wheelSide() }) },
  { at: '.em-slice', flex: true, hits: true,
    box: (el) => centred(wheelSide() * 0.22, index(el), wheelSide() * 0.308),
    text: () => ({ face: 'display', weight: 700, size: Math.min(16, wheelSide() * 0.041), spacing: 0.5,
      color: GOLD, align: 'center', whole: true }) },
  { at: '.em-slice.pick', text: { color: '#fffbee' } },
  { at: '.em-slice.off', hits: false, look: { opacity: 0.4 } },
  { at: '.em-icon', picture: () => [icon(), icon()], box: () => ({ width: icon(), height: icon() }) },
  { at: '.em-key', flex: true,
    text: () => ({ size: wheelSide() * 0.034, color: GOLD, weight: 700, align: 'center', whole: true }),
    box: (el) => centred(wheelSide() * 0.058, index(el), wheelSide() * 0.435) },
  { at: '.em-hub', flex: true, box: () => centred(wheelSide() * HUB_SHARE * 2, 0, 0) },
  { at: '.em-hub-name', text: () => ({ face: 'display', weight: 700, size: Math.min(22, wheelSide() * 0.055),
    color: GOLD, align: 'center', whole: true }) },
  { at: '.em-hub-hint', text: () => ({ size: Math.min(13, wheelSide() * 0.033), color: '#dcc6a0', align: 'center' }) },
];

/** Where the round button stands (px of the touch controls): under the chat's while that shows, else in its place. */
function buttonTop(): number {
  const chat = cachedId('btn-chat');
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
