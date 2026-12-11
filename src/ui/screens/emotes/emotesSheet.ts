// The emotes drawn by the engine (ui/kit's sheet; #973), rule for rule from `_emotes.scss`: the list X opens, a row of
// buttons centred over the screen's foot, each a glyph and a word in the village prompts' look (a finger's height on
// touch; the one playing lit, one not to be played now faded and taking no press), and on touch the round button that
// opens it, in the corner's column down the left edge, under the chat's button where that shows and in its place where
// it doesn't. Both are `emotes.ts`'s markup, written and listened to there. The row's sizes are px of the lobby's
// scale; the round button's are the touch controls' (the chat's, `chatPanels.ts`).
import { TOUCH } from '../../controlsSheet';
import { accent } from '../../diagFrame';
import { ACCENT, FRAME, alpha } from '../../kit/theme';
import { Panel, layer } from '../../kit/panel';
import { safeInsets } from '../../kit/safeArea';
import { SheetTree, type Sheet } from '../../kit/sheet';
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

/** The list's row, centred over the screen's foot (`bottom: safe + 172px`). */
const LIST: Sheet = [
  { at: '#emotes', flex: true, box: () => ({ direction: 'row', gap: 8,
    margin: [0, 0, safeInsets().bottom / uiScales.ui + 172, 0] }) },
  { at: '#emotes.hidden', box: { display: 'none' } },
  {
    at: '.em-btn',
    flex: true,
    hits: true,
    box: () => ({ direction: 'row', alignItems: 'center', justify: 'center', gap: 6, width: 92,
      height: TOUCH() ? Math.max(44 / uiScales.ui, 40) : 40, padding: [0, 8], border: 1 }),
    look: { fill: 'rgba(18,12,8,.82)', border: alpha(FRAME, 0.7), radius: 3,
      shadow: { blur: 10, color: 'rgba(0,0,0,.7)' } },
    text: { face: 'display', weight: 700, size: 15, spacing: 0.4, color: GOLD, align: 'center' },
    hover: { look: { fill: 'rgba(40,28,16,.9)', border: ACCENT } },
  },
  { at: '.em-btn .em-glyph', text: { size: 16, whole: true } },
  { at: '.em-btn.on', look: () => ({ border: accent() }) },
  { at: '.em-btn.off', hits: false, look: { opacity: 0.4 } },
];

/** Where the round button stands (px of the touch controls): under the chat's while that shows, else in its place. */
function buttonTop(): number {
  const chat = document.getElementById('btn-chat');
  const chatShown = !!chat && !chat.classList.contains('hidden');
  return CHAT_TOP + (chatShown ? BUTTON + UNDER_CHAT : 0);
}

/** The round button that opens the list (touch alone shows it). */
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

/** The list and its button drawn by the engine from now on, the page's own out of sight. */
export function drawEmotes(): void {
  if (trees.length) return;
  const list = document.getElementById('emotes'), opener = document.getElementById('emote-btn');
  if (list) {
    list.classList.toggle('kit-mirror', true);
    const room = new Panel(layer(EMOTES_LAYER),
      { position: 'absolute', inset: 0, direction: 'column', alignItems: 'center', justify: 'end' }, {}, 'ui');
    trees.push(new SheetTree(list, LIST, 'ui', room));
  }
  if (opener) {
    opener.classList.toggle('kit-mirror', true);
    const room = new Panel(layer(EMOTES_LAYER), { position: 'absolute', inset: 0 }, {}, 'touch');
    trees.push(new SheetTree(opener, OPENER, 'touch', room));
  }
}
