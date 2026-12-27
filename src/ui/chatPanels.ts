// The co-op chat drawn by the engine (ui/kit; #973): its lines in the bottom left corner over the bars, each `Name:
// text` on a dark see-through strip, the name in its player's colour; quiet a while, all of them fading together;
// with the box open, every line kept to scroll back through, and the box to type in with Send; on touch, the chat
// button under the scores button. They were `#chat` and `#btn-chat`, styled by `_chat.scss`; the page's stay, out of
// sight (`.kit-mirror`): `chat.ts` writes them as before (its lines, `open`, `idle`, the field), and the panels here
// follow them each frame. Sizes are px of the HUD (the touch button's, of the touch controls).
import { Panel, onFrame, type Scaled } from './kit/panel';
import { pressable, standIn } from './kit/press';
import { RunLine, type Run, type RunStyle } from './kit/runs';
import { textField, type Field } from './kit/field';
import { scrollRoom, scrollTo, scrolls } from './kit/scroll';
import { safeInsets } from './kit/safeArea';
import { reducedMotion } from './kit/motion';
import { alpha } from './kit/theme';
import { uiScales } from './scale';
import { input } from '../core/input';
import { accent } from './diagFrame';
import { HUD_INSET, HUD_KEY, HUD_ROUND } from './hudLook';
import { voiceBar } from './voiceBar';
import { cachedId, hasKept, idOpen } from './domCache';
import { cornerKept } from './statusRowAt';
import { statusRowSpan, type RowSpan } from './statusRowPanels';
import type { Shadow, TextStyle } from './overlay/paint';

const NAME_BLUE = '#7cc0ff';
const SEND_INK = '#ffe7b0';
/** the name of one who is no player (src/dev's joined agent), in the badge's gold (`$highlight`, dev.scss) */
const NAME_ASIDE = '#f0c860';
const PANEL = 'rgba(17,11,7,.68)';
const SHADE: Shadow[] = [{ x: 0, y: 1, blur: 1, color: '#000' }, { x: 0, y: 0, blur: 3, color: 'rgba(0,0,0,.6)' }];
const LINE: RunStyle = { face: 'body', size: 15, line: 1.3, color: '#f4f1ea', shadows: SHADE };
/** the game's own words, and the word after an agent's answer: dimmed, upright (the game ships no italic face, and
 *  the canvas slanted the upright one, the letters skewed) */
const NOTE: RunStyle = { ...LINE, color: '#b8b2a6' };
/** the corner (px of the HUD; the touch controls' on touch), the chat's widest, its gap, the log's tallest */
const LEFT = 14;
const UP = 132;
const UP_TOUCH = 150;
const MOST = 360;
const MOST_TOUCH = 320;
const ROOM_CSS = 28;
const GAP = 4;
const LOG_MOST = 200;
/** shut, the newest lines alone */
const SHUT_LINES = 6;
/** the room kept between the status row and the chat's lines (css px) */
const ROW_CLEAR = 6;
/** its fade back in (s) as a line comes; out, `--chat-fade` (CHAT.fade) */
const BACK = 0.15;
/** the touch button: its side, its top and left (px of the touch controls; its left css px) */
const BUTTON = 44;
const BUTTON_TOP = 118;
const BUTTON_LEFT_CSS = 10;
/** the gaps kept right of a panel down the window's left edge (css px): the chat's and its button's */
const BESIDE_GAP_CSS = 14;
const BUTTON_BESIDE_CSS = 8;
/** how far a panel down the window's left edge reaches (css px), 0 with none: the developer panel's, open */
let besidePanel: () => number = () => 0;

/** The chat and its touch button stand right of what `reach` says a panel down the window's left edge takes (css
 *  px, 0 with none: the developer panel's, `dev/panel.ts`). Its stylesheet moved the page's chat clear of it once;
 *  drawn by the kit, the chat stood under it, its button too, and a tap on the button opened the dev panel's row. */
export function keepChatBeside(reach: () => number): void {
  besidePanel = reach;
}

/** A length of css px as px of the panel's scale. */
const css = (px: number, scaled: Scaled): number => px / uiScales[scaled];
/** A length of px of the HUD as px of the panel's scale (on touch the chat's text and corner are the touch
 *  controls', its paddings and gaps still the HUD's: `_chat.scss`). */
const hud = (px: number, scaled: Scaled): number => (px * uiScales.hud) / uiScales[scaled];
const CLEAR = 'rgba(0,0,0,0)';
/** a line's size on touch (`touch(14px)`) */
const LINE_TOUCH = 14;

/** A line's runs as the page has it: its name in its colour, its text, its tag. */
function runsOfLine(line: HTMLElement, touch: boolean): Run[] {
  const note = line.classList.contains('note');
  const size = touch ? LINE_TOUCH : LINE.size;
  const base = { ...(note ? NOTE : LINE), size };
  const runs: Run[] = [];
  for (const node of line.childNodes) {
    const text = node.textContent ?? '';
    if (node instanceof HTMLElement && node.classList.contains('chat-name')) {
      const unset = line.classList.contains('aside') ? NAME_ASIDE : NAME_BLUE;
      const colour = node.style.color ? getComputedStyle(node).color : unset;
      runs.push({ text, style: { ...base, color: colour } });
    } else if (node instanceof HTMLElement && node.classList.contains('chat-tag')) {
      runs.push({ text, style: { ...NOTE, size } });
    } else {
      runs.push(...linesOf(text, base));
    }
  }
  return runs;
}

/** A message's text as runs, a line of its own after each line break (`block`: `runsOf`'s `<br>`). */
function linesOf(text: string, style: RunStyle): Run[] {
  const lines = text.split('\n');
  return lines.map((line, at) => ({ text: line, style: at < lines.length - 1 ? { ...style, block: true } : style }));
}

interface Chat {
  voice: ReturnType<typeof voiceBar>;
  touch: boolean; root: Panel; log: Panel; lines: Map<Element, RunLine>; form: Panel; field: Field; send: Panel;
  enter: Panel; opacity: number; fade: { from: number; to: number; at: number; time: number };
}
let chat: Chat | null = null;

function makeChat(page: HTMLElement, touch: boolean): Chat {
  const scaled: Scaled = touch ? 'touch' : 'hud';
  const root = new Panel(null, { position: 'absolute', direction: 'column', gap: hud(GAP, scaled) }, {}, scaled);
  const log = new Panel(root, { direction: 'column', maxHeight: hud(LOG_MOST, scaled) });
  scrolls(log);
  const voice = voiceBar(root, page);
  const form = new Panel(root, { direction: 'row', gap: hud(6, scaled) });
  const inputEl = page.querySelector<HTMLTextAreaElement>('.chat-input')!;
  const fieldPanel = new Panel(form, { grow: 1, minWidth: 0, padding: [hud(6, scaled), hud(10, scaled)],
    border: css(1, scaled) }, HUD_INSET);
  const fieldSize = touch ? css(16, scaled) : 16;
  const words: TextStyle = { ...LINE, size: fieldSize, shadows: undefined, line: undefined };
  const field = textField(fieldPanel, inputEl, words, { ...words, color: 'rgba(244,241,234,.5)' }, true);
  const sendButton = page.querySelector<HTMLButtonElement>('.chat-send')!;
  const send = new Panel(form, { direction: 'row', alignItems: 'center', justify: 'center', gap: hud(5, scaled),
    padding: [0, hud(12, scaled)], border: css(1, scaled) }, HUD_KEY);
  pressable({ panel: send, mirror: sendButton, keepsFocus: true });
  standIn(sendButton, send);
  new Panel(send).say('Send', { face: 'body', size: touch ? css(15, scaled) : 15, color: SEND_INK });
  const enter = new Panel(send, { padding: [0, 3], border: css(1, scaled) },
    { border: alpha(SEND_INK, 0.5), radius: 3 });
  new Panel(enter).say('⏎', { face: 'body', size: 15 * 1.15, line: 1, color: SEND_INK });
  enter.show(!touch);
  if (touch) send.style({ minHeight: css(40, scaled), minWidth: css(64, scaled) });
  if (touch) fieldPanel.style({ minHeight: css(40, scaled) });
  standIn(page, root);
  standIn(page.querySelector('.chat-log')!, log);
  standIn(page.querySelector('.chat-form')!, form);
  return {
    touch, root, log, voice, lines: new Map(), form, field, send, enter, opacity: 1,
    fade: { from: 1, to: 1, at: 0, time: 0 },
  };
}

/** How many of the newest of `lines` stand in `room` css px tall, by their heights as last drawn (a line not drawn
 *  yet: as tall as the shortest drawn one), at most `SHUT_LINES`. */
function linesIn(lines: (RunLine | undefined)[], room: number): number {
  const heights = lines.map((line) => line?.panel.rect()?.h ?? 0);
  const least = Math.min(...heights.filter((h) => h > 0), Infinity);
  let used = 0;
  let count = 0;
  for (let at = lines.length - 1; at >= 0 && count < SHUT_LINES; at--) {
    used += heights[at] || (Number.isFinite(least) ? least : 0);
    if (used > room) break;
    count++;
  }
  return count;
}

/** Its lines brought up to the page's: made as they come, taken away as they go, shut showing the newest alone, as
 *  many as stand in `room` css px (on touch, under the status row: both stand in the window's left column there,
 *  and a phone's short window had its effects' lines over the chat's, `lab ui --states statusManyChatTouch`). */
/** the chat's lines as last found, and a watch on its page whose records say they were written (`rowsOf`) */
const rowsKept = new WeakMap<HTMLElement, { rows: HTMLElement[] | null; watch: MutationObserver }>();

/** `page`'s lines, found again only after its markup was written (`chat.ts` adds and drops them): found each frame,
 *  they were a query a frame of a party's fight (#1568). */
function rowsOf(page: HTMLElement): HTMLElement[] {
  let kept = rowsKept.get(page);
  if (!kept) {
    const made: { rows: HTMLElement[] | null; watch: MutationObserver } = { rows: null, watch: null! };
    made.watch = new MutationObserver(() => { made.rows = null; });
    made.watch.observe(page, { childList: true, subtree: true });
    rowsKept.set(page, made);
    kept = made;
  }
  if (kept.watch.takeRecords().length > 0) kept.rows = null;
  kept.rows ??= [...page.querySelectorAll<HTMLElement>('.chat-log .chat-line')];
  return kept.rows;
}

function followLines(c: Chat, page: HTMLElement, open: boolean, room: number): void {
  const rows = rowsOf(page);
  const shut = linesIn(rows.map((row) => c.lines.get(row)), room);
  for (const [row, line] of c.lines) {
    if (row.isConnected) continue;
    line.panel.remove();
    c.lines.delete(row);
  }
  rows.forEach((row, at) => {
    let line = c.lines.get(row);
    if (!line) {
      line = new RunLine(c.log, { shrink: 0 });
      c.lines.set(row, line);
      standIn(row, line.panel);
    }
    const shown = open || at >= rows.length - shut;
    line.panel.show(shown);
    const first = at === Math.max(0, open ? 0 : rows.length - shut);
    const last = at === rows.length - 1;
    const scaled: Scaled = c.touch ? 'touch' : 'hud';
    const [edge, side, between] = [hud(3, scaled), hud(7, scaled), hud(1, scaled)];
    line.panel.style({ padding: [first ? edge : between, side, last ? edge : between, side] });
    line.panel.look({ fill: open ? CLEAR : PANEL });
    line.set(runsOfLine(row, c.touch));
  });
}

/** A chat line as laid and drawn (css px): the width its words were broken at, and its box's width inside its
 *  padding. Words are drawn across their box, so a line laid wider than its box is drawn squeezed (a harness's:
 *  `lab invite`, from play, the agent's line squeezed in the shut chat). */
export interface LaidLine { text: string; laid: number; inside: number; seen: boolean }

/** Each drawn chat line, as laid and drawn (a harness's). */
export function chatLinesLaid(): LaidLine[] {
  if (!chat) return [];
  const scaled: Scaled = chat.touch ? 'touch' : 'hud';
  const scale = uiScales[scaled];
  const sides = 2 * hud(7, scaled) * scale;
  const laid: LaidLine[] = [];
  for (const line of chat.lines.values()) {
    const box = line.panel.rect();
    if (!box) continue;
    laid.push({ text: line.text, laid: line.panel.wrapWidth * scale, inside: box.w - sides, seen: line.panel.seen });
  }
  return laid;
}

/** Its fade: out over `--chat-fade` (eased in) once quiet, back at once as a line comes. */
function fadeTo(c: Chat, page: HTMLElement, idle: boolean): number {
  const to = idle ? 0 : 1;
  if (to !== c.fade.to) {
    const out = parseFloat(page.style.getPropertyValue('--chat-fade')) || 0.8;
    c.fade = { from: c.opacity, to, at: performance.now() / 1000, time: to === 0 ? out : BACK };
  }
  if (reducedMotion()) return (c.opacity = to);
  const t = Math.min(1, (performance.now() / 1000 - c.fade.at) / c.fade.time);
  const eased = to === 0 ? t * t * t : t;
  c.opacity = c.fade.from + (c.fade.to - c.fade.from) * eased;
  return c.opacity;
}

/** A lab canary's: the chat placed as if no status row stood in its column, as before (`lab ui --states
 *  statusManyChat`: kept clear, the chat moved with the row its canary moved onto it). */
export const CHAT_ROW = { keptClear: true };

/** Whether the status row stands in the chat's column: across the chat's width from its left edge `left` (css px). */
function rowBeside(row: RowSpan | null, left: number, wide: number): row is RowSpan {
  return !!row && row.left < left + wide && row.right > left;
}

function followChat(): void {
  const page = cachedId('chat');
  if (!page) return;
  // The passive log would cover the bottom-left word cards. Keep the
  // history and the normal Enter and touch paths for opening it.
  const shows = !hasKept(page, 'hidden') && (hasKept(page, 'open') || !idOpen('wordwatch'));
  if (!chat && !shows) return;
  const touch = input.touchMode;
  if (chat && chat.touch !== touch) {
    chat.field.stop();
    chat.voice.remove();
    chat.root.remove();
    chat = null;
  }
  chat ??= makeChat(page, touch);
  chat.root.show(shows);
  if (!shows) return;
  const scaled: Scaled = touch ? 'touch' : 'hud';
  const k = uiScales[scaled];
  const clearX = parseFloat(page.style.getPropertyValue('--clear-x')) || 0;
  // (`left: calc(hud(14px) + env(safe-area-inset-left))`, moved by the lobby's clearance, on touch too)
  // (in a fight on a desktop, right of the status row's columns where they stand in the corner: `statusRowAt.ts`)
  const own = Math.max(LEFT * uiScales.hud, touch ? 0 : cornerKept(uiScales.hud));
  const moved = own - LEFT * uiScales.hud;
  const beside = besidePanel();
  const shift = beside > 0 ? Math.max(0, beside + BESIDE_GAP_CSS - own - safeInsets().left - clearX) : 0;
  const left = (own + safeInsets().left + clearX + shift) / k;
  const most = touch
    ? Math.min(MOST_TOUCH, (innerWidth - shift - ROOM_CSS) / k)
    : Math.min(MOST, (innerWidth - clearX - shift - ROOM_CSS - moved) / k);
  const open = hasKept(page, 'open');
  // (where the status row stands in the chat's column, as on a narrow window, the chat keeps clear of it: on touch the
  // row stacks down from the top, so the chat shows the lines that stand under it; on a desktop it stands over the
  // bar, so the chat stands over the row. Both overlapped on a phone, 832x384 at 3.75: `lab ui --states
  // statusManyChat,statusManyChatTouch`)
  const row = statusRowSpan();
  const byRow = CHAT_ROW.keptClear && rowBeside(row, left * k, most * k);
  const up = touch ? UP_TOUCH : UP;
  const over = byRow && !touch ? Math.max(up, (innerHeight - row.top + ROW_CLEAR) / k) : up;
  chat.root.style({
    inset: ['auto', 'auto', over, left], maxWidth: most, width: open ? most : 'auto',
  });
  const wasAtFoot = chat.log.scrolled >= scrollRoom(chat.log) - 1;
  const voiceHeight = chat.voice.follow(most, touch, k);
  const ceiling = byRow && touch && row.top < innerHeight - up * k ? row.foot + ROW_CLEAR : 0;
  const room = innerHeight - (over + voiceHeight) * k - ceiling - (voiceHeight ? GAP * uiScales.hud : 0);
  chat.log.style({ maxHeight: Math.max(0, Math.min(hud(LOG_MOST, scaled), (room - (open ? 48 : 0)) / k)) });
  followLines(chat, page, open, room);
  chat.log.style({ justify: open ? 'start' : 'end', overflow: open ? 'scroll' : 'hidden' });
  chat.log.look({ fill: open ? PANEL : CLEAR, opacity: fadeTo(chat, page, hasKept(page, 'idle')),
    hits: open });
  chat.form.show(open);
  if (open && wasAtFoot) scrollTo(chat.log, Infinity);
}

// --- the touch button ---

interface ChatButton { root: Panel; button: Panel }
let chatButton: ChatButton | null = null;

/** The button's speech bubble (`M4 5h16v11H9l-4 4v-4H4z` on a 24 px box), drawn at `side`. */
function paintBubble(side: number, colour: string) {
  return (c: CanvasRenderingContext2D): void => {
    const unit = side / 24;
    c.fillStyle = colour;
    c.beginPath();
    const points: [number, number][] = [[4, 5], [20, 5], [20, 16], [9, 16], [5, 20], [5, 16], [4, 16]];
    points.forEach(([x, y], at) => (at ? c.lineTo(x * unit, y * unit) : c.moveTo(x * unit, y * unit)));
    c.closePath();
    c.fill();
  };
}

/** Where the touch button stands (css px): in its place down the left edge, right of the developer's panel there, or
 *  where the bag is open on a screen that shows one panel at a time, beside that panel, under an upright one's
 *  (`--clear-x`, `--clear-y`, `clearOverlays` in `menus.ts`): it lay over the bag's rail. */
function buttonAt(): { left: number; top: number } {
  const chatStyle = cachedId('chat')?.style;
  const clearOf = (name: string): number => parseFloat(chatStyle?.getPropertyValue(name) ?? '') || 0;
  const beside = Math.max(besidePanel(), clearOf('--clear-x'));
  const farthest = innerWidth - BUTTON * uiScales.touch - BUTTON_BESIDE_CSS;
  const under = clearOf('--clear-y');
  return {
    left: beside > 0 ? Math.min(beside + BUTTON_BESIDE_CSS, farthest) : BUTTON_LEFT_CSS,
    top: Math.max(BUTTON_TOP * uiScales.touch, under > 0 ? under + BUTTON_BESIDE_CSS : 0),
  };
}

function followButton(): void {
  const page = cachedId<HTMLButtonElement>('btn-chat');
  if (!page) return;
  const shows = !hasKept(page, 'hidden');
  if (!chatButton && !shows) return;
  if (!chatButton) {
    const root = new Panel(null, { position: 'absolute', inset: 0 }, {}, 'touch');
    const button = new Panel(root, { position: 'absolute', width: BUTTON, height: BUTTON, alignItems: 'center',
      justify: 'center', border: 1 }, HUD_ROUND);
    new Panel(button, { width: 20, height: 20 });
    pressable({ panel: button, mirror: page, keepsFocus: true });
    standIn(page, button);
    chatButton = { root, button };
  }
  chatButton.root.show(shows);
  if (!shows) return;
  const { left, top } = buttonAt();
  chatButton.button.style({ inset: [css(top, 'touch'), 'auto', 'auto', css(left, 'touch')] });
  const on = hasKept(page, 'on');
  chatButton.button.look({ border: on ? accent() : HUD_ROUND.border });
  const colour = accent();
  chatButton.button.inside[0].picture(`chat bubble ${colour}`, 20, 20, paintBubble(20, colour));
}

const mirrored = new WeakSet<HTMLElement>();

/** The chat drawn by the engine from now on, the page's own out of sight. */
export function drawChat(): void {
  // (each put out of sight once it's made: `ui/chat.ts` makes them as co-op first needs them; written every frame,
  // two of the frame's DOM writes, #1568)
  onFrame(() => {
    const c = cachedId('chat');
    if (c && !mirrored.has(c)) { c.classList.toggle('kit-mirror', true); mirrored.add(c); }
    const b = cachedId('btn-chat');
    if (b && !mirrored.has(b)) { b.classList.toggle('kit-mirror', true); mirrored.add(b); }
    followChat();
    followButton();
  });
}
