// Party voice in the party's frames (#395; `partyPanel.ts`): a cell at the end of each card (a teammate's sound, the
// player's own mic), Leave and a line of words beside the player's card, and while the mic is open with that card out
// of sight (a menu, the hall, the bag) a button of its own, so an open mic always shows. Drawn by the kit; the buttons
// stay on the page out of sight (`#voice`), for the keyboard and a screen reader. The words are `voiceWords.ts`'s.
import { clearVoiceTrouble, muteVoice, stopVoice, voiceState, type VoiceState } from '../net/voice';
import { joinPartyVoice, partyHasVoice, session } from '../net/session';
import { input } from '../core/input';
import { Panel, LAYERS, layer, type Scaled } from './kit/panel';
import { drawnAt, pressable, standIn, tips, type PressState } from './kit/press';
import { now, reducedMotion } from './kit/motion';
import { ACCENT, alpha, DANGER, FRAME, HIGHLIGHT, INK, INK_DIM } from './kit/theme';
import { uiScales } from './scale';
import { waveBadgeShown } from './waveBadge';
import { measure, type TextStyle } from './overlay/paint';
import { bindTooltip, hideTooltip } from './tooltip';
import { paintVoiceMark } from './voiceArt';
import { ownCell, partnerCell, sideWords, type CellWords, type SideWords, type VoiceTone } from './voiceWords';

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** a cell's width (px of the frames' layout) and the least side of what a finger presses (css px, its card's border
 *  aside) */
const CELL = 48;
const FINGER = 46;
const MARK = 19;
const CAPTION: TextStyle = { face: 'body', size: 11.5, weight: 700, line: 1.1, color: INK };
const TITLE: TextStyle = { face: 'display', size: 12, line: 1.25, color: ACCENT };
const TEXT: TextStyle = { face: 'body', size: 13, line: 1.2, color: INK };
/** `$heal`: sound going through */
const LIVE = '#4cff6a';
const INKS: Record<VoiceTone, string> = { quiet: INK_DIM, ready: ACCENT, live: LIVE, off: DANGER };
const CARD_FILL = 'rgba(8,8,12,.72)';
/** the words' width, the gaps, how long they stay up (s; the first hint and a trouble longer) and their fade */
const SIDE_WIDTH = 204;
/** the most the words stand high: a title over two lines */
const SIDE_TALL = 62;
const SIDE_GAP = 6;
const STAY = 8;
const STAY_LONG = 20;
const FADE = 0.3;
/** the room kept at the screen's right for the minimap where the words stand beside the card (css px) */
const MAP_ROOM = 170;
/** how often the state is read (ms): the talking lights follow the voice by ear, no closer */
const READ_MS = 100;
/** the talking ring's breath (s a way) and its least light */
const BREATH = 0.45;
const RING_LOW = 0.5;
const KNOWN_KEY = 'last-stand.voice-known';

/** The lab's (`lab ui --states voiceStates`): the state shown in place of the real one, and its canary, which says
 *  every state by its colour alone. */
export const VOICE_SHOWN: { state: VoiceState | null; colourAlone: boolean; /** the words never fade */ held: boolean } =
  { state: null, colourAlone: false, held: false };

let kept: VoiceState | null = null;
let readAt = -Infinity;
/** Voice as it stands, read ten times a second. */
export function voiceNow(): VoiceState {
  if (VOICE_SHOWN.state) return VOICE_SHOWN.state;
  const at = performance.now();
  if (!kept || at - readAt >= READ_MS || at < readAt) {
    kept = voiceState(session.peers);
    readAt = at;
  }
  return kept;
}
/** Whether the frames carry voice: a room that has it to join. */
export const voiceShown = (): boolean => VOICE_SHOWN.state !== null || partyHasVoice();

const act = (then: () => void) => (): void => { then(); kept = null; hideTooltip(); };

/** the words said once after a press (a teammate muted), till then */
let once: (SideWords & { until: number; of: string }) | null = null;

function pressOwn(): void {
  const state = voiceNow();
  once = null;
  if (state.phase === 'live') muteVoice(state.open);
  else if (state.phase === 'off') joinPartyVoice();
  else { stopVoice(); clearVoiceTrouble(); }
}
function pressPartner(id: string): void {
  const partner = voiceNow().partners.find((p) => p.id === id);
  if (!partner) return;
  muteVoice(!partner.muted, id);
  const line = partner.muted ? { title: `${partner.tag} unmuted`, text: 'You hear them again.' }
    : { title: `${partner.tag} muted`, text: 'Only you stop hearing them. They still hear you.' };
  once = { ...line, of: id, until: now() + STAY / 2 };
}

let page: HTMLElement | null = null;
let said: HTMLElement;
/** The buttons' place on the page, and the line a screen reader is told of each change. */
function pageOf(): HTMLElement {
  if (page) return page;
  page = document.createElement('div');
  page.id = 'voice';
  page.className = 'kit-mirror';
  page.setAttribute('role', 'group');
  page.setAttribute('aria-label', 'Party voice');
  said = document.createElement('div');
  said.setAttribute('role', 'status');
  page.append(said);
  document.body.append(page);
  return page;
}

/** A page's button and the panel that stands for it. */
export interface VoiceButton {
  panel: Panel;
  follow(words: CellWords | null, live?: boolean): void;
  remove(): void;
}

/** A button in `parent`: its mark over its caption (beside it where `across`). */
function voiceButton(parent: Panel, key: string, press: () => void, across = false): VoiceButton {
  const button = document.createElement('button');
  button.type = 'button';
  button.hidden = true;
  button.dataset.voice = key;
  button.addEventListener('click', act(press));
  // (its Enter and Space are its own, never the chat's or a skill's)
  button.addEventListener('keydown', (e) => e.stopPropagation());
  pageOf().append(button);
  const panel = new Panel(parent, {
    direction: across ? 'row' : 'column', alignItems: 'center', justify: 'center', gap: across ? 6 : 2, shrink: 0,
  });
  const mark = new Panel(panel, { width: MARK, height: MARK, shrink: 0 });
  const caption = new Panel(panel, { shrink: 0 });
  let tip = '';
  let state: PressState = 'none';
  let focused = false;
  const light = (): void => {
    const fill = state === 'down' ? 'rgba(0,0,0,.45)' : state === 'hover' || focused ? alpha(HIGHLIGHT, 0.16) : 'rgba(0,0,0,0)';
    panel.look({ fill, border: focused ? HIGHLIGHT : alpha(FRAME, 0.5) });
  };
  pressable({ panel, mirror: button, keepsFocus: true, shows: (to) => { state = to; light(); } });
  button.addEventListener('focus', () => { focused = button.matches(':focus-visible'); light(); });
  button.addEventListener('blur', () => { focused = false; light(); });
  tips(panel, button);
  bindTooltip(button, () => (tip && !input.touchMode ? { html: `<div class="tt-card">${esc(tip)}</div>`, color: ACCENT } : null));
  standIn(button, panel);
  light();
  let last = '';
  return {
    panel,
    follow(words) {
      panel.show(!!words);
      if (button.hidden === !!words) button.hidden = !words;
      if (!words) return;
      const now = JSON.stringify(words) + VOICE_SHOWN.colourAlone;
      if (now === last) return;
      last = now;
      tip = words.tip;
      button.setAttribute('aria-label', words.label);
      button.disabled = !!words.still;
      if (words.pressed === undefined) button.removeAttribute('aria-pressed');
      else button.setAttribute('aria-pressed', String(words.pressed));
      const ink = INKS[words.tone];
      const drawn = VOICE_SHOWN.colourAlone ? 'speaker' : words.mark;
      mark.picture(`voice ${drawn} ${ink}`, MARK, MARK, paintVoiceMark(drawn, ink, MARK), true);
      button.dataset.mark = drawn;
      button.dataset.caption = VOICE_SHOWN.colourAlone ? '' : words.caption;
      caption.say(button.dataset.caption, { ...CAPTION, color: ink });
    },
    remove() { button.remove(); panel.remove(); },
  };
}

/** A card's voice cell, at its right end. */
export interface VoiceCell { follow(peer: string | null, self: boolean): boolean; panel: Panel; remove(): void }
export function voiceCell(card: Panel): VoiceCell {
  let peer: string | null = null;
  let self = false;
  const button = voiceButton(card, 'cell', () => { if (self) pressOwn(); else if (peer) pressPartner(peer); });
  button.panel.style({ position: 'absolute', inset: [0, 0, 0, 'auto'], border: [0, 0, 0, 1] });
  return {
    panel: button.panel,
    /** The cell brought up to voice as it stands: whether its player is talking. */
    follow(nowPeer, nowSelf) {
      button.panel.style({ width: voiceCellWide(input.touchMode) });
      peer = nowPeer;
      self = nowSelf;
      const state = voiceNow();
      const partner = state.partners.find((p) => p.id === peer);
      const words = self ? ownCell(state) : partner ? partnerCell(partner, state) : null;
      button.follow(words);
      return self ? state.talking : !!partner?.talking;
    },
    remove: () => button.remove(),
  };
}

/** The least height of a card whose cell a finger presses (px of the touch layout), and a cell's width. */
export const voiceCardLeast = (touch: boolean): number => (touch ? Math.ceil(FINGER / uiScales.touch) : 0);
export const voiceCellWide = (touch: boolean): number => Math.max(CELL, voiceCardLeast(touch));

/** How bright the talking ring is now: it breathes, and stands still with motion reduced. */
export function talkingLight(): number {
  if (reducedMotion()) return 1;
  const t = (now() / BREATH) % 2;
  const up = t < 1 ? t : 2 - t;
  return RING_LOW + (1 - RING_LOW) * up;
}
export const TALKING_RING = LIVE;

// --- beside the player's own card: Leave, and the words ------------------------------------
interface Side { touch: boolean; leave: VoiceButton; leaveRoot: Panel; words: Panel; title: Panel; text: Panel }
let side: Side | null = null;
let words: SideWords | null = null;
let wordsAt = -Infinity;

const known = (): boolean => { try { return localStorage.getItem(KNOWN_KEY) === '1'; } catch { return false; } };
let fresh = !known();
function joinedOnce(): void {
  if (!fresh) return;
  fresh = false;
  try { localStorage.setItem(KNOWN_KEY, '1'); } catch { /* a private window: the hint shows again */ }
}

function sideOf(touch: boolean): Side {
  if (side?.touch === touch) return side;
  side?.leave.remove();
  side?.leaveRoot.remove();
  side?.words.remove();
  const scaled: Scaled = touch ? 'touch' : 'hud';
  const box = { fill: CARD_FILL, border: alpha(FRAME, 0.5), radius: 3 };
  const leaveRoot = new Panel(null, { position: 'absolute', border: 1 }, box, scaled);
  const leave = voiceButton(leaveRoot, 'leave', () => { once = null; stopVoice(); });
  leave.panel.style({ grow: 1, alignSelf: 'stretch' });
  const holder = new Panel(null, { position: 'absolute', direction: 'column', width: SIDE_WIDTH,
    padding: [5, 9, 6, 9], border: 1, gap: 1 }, box, scaled);
  standIn(said, holder);
  side = { touch, leave, leaveRoot, words: holder, title: new Panel(holder, { alignSelf: 'stretch' }),
    text: new Panel(holder, { alignSelf: 'stretch' }) };
  return side;
}

const LEAVE: CellWords = { mark: 'leave', caption: 'Leave', tone: 'ready', label: 'Leave party voice',
  tip: 'Leave voice. Your mic closes.' };

/** What to say now, and how much of it shows (it fades once read). */
function wordsNow(state: VoiceState, touch: boolean): { say: SideWords | null; opacity: number } {
  // (of someone no longer in voice, untrue)
  const of = once?.of;
  if (once && (now() > once.until || state.partners.find((p) => p.id === of)?.state !== 'on')) once = null;
  const next = once ?? sideWords(state, fresh, touch);
  if (next?.title !== words?.title || next?.text !== words?.text) {
    words = next;
    wordsAt = now();
    const line = next ? `${next.title}. ${next.text}` : '';
    if (said.textContent !== line) said.textContent = line;
  }
  if (!words) return { say: null, opacity: 0 };
  if (words.stays || VOICE_SHOWN.held) return { say: words, opacity: 1 };
  const stay = state.trouble || (fresh && state.phase === 'off') ? STAY_LONG : STAY;
  const left = wordsAt + stay + FADE - now();
  return left <= 0 ? { say: null, opacity: 0 } : { say: words, opacity: Math.min(1, left / FADE) };
}

/** A box on the screen (css px). */
export interface Spot { x: number; y: number; w: number; h: number }

/** Whether what stands beside the card up to `to`, `tall` high (css px), is clear of the wave's badge, the lobby's
 *  line about the room and the minimap. */
function clearTo(to: number, tall: number, card: Spot): boolean {
  if (to > innerWidth - MAP_ROOM) return false;
  for (const box of [waveBadgeShown()?.box, roomLine()]) {
    if (box && card.y < box.y + box.h && card.y + tall > box.y && to > box.x - SIDE_GAP) return false;
  }
  return true;
}
let roomBar: Element | null = null;
function roomLine(): Spot | null {
  roomBar ??= document.querySelector('#coop-bar');
  return roomBar && drawnAt(roomBar);
}

/** Where what's `tall` high from `top` down, its right edge at `right` (css px), starts to stand clear of the lobby's
 *  line about the room: as it is, or under the line in a window so narrow that they'd meet. */
export function underRoomLine(top: number, right: number, tall: number): number {
  const line = roomLine();
  const meets = !!line && right > line.x - SIDE_GAP && top < line.y + line.h && top + tall > line.y;
  return meets ? line.y + line.h + SIDE_GAP : top;
}

/** Leave and the words stood beside `card`, the player's own (css px), or under the column (`foot`), each where the
 *  screen has no room for it beside the card; null: the frames aren't shown. */
export function followVoiceSide(card: Spot | null, foot: number, touch: boolean): void {
  if (!card || !voiceShown()) {
    if (side) { side.leaveRoot.show(false); side.leave.follow(null); side.words.show(false); }
    return;
  }
  const state = voiceNow();
  if (state.phase === 'live' && !VOICE_SHOWN.state) joinedOnce();
  const { leave, leaveRoot, words: box, title, text } = sideOf(touch);
  const k = touch ? uiScales.touch : uiScales.hud;
  const top = card.y / k;
  const right = (card.x + card.w) / k + SIDE_GAP;
  const live = state.phase === 'live';
  leaveRoot.show(live);
  leave.follow(live ? LEAVE : null);
  const cell = voiceCellWide(touch);
  const under = underRoomLine(foot + SIDE_GAP * k, card.x + (cell + SIDE_GAP + SIDE_WIDTH) * k, card.h) / k;
  const leaveBeside = clearTo((right + cell) * k, card.h, card);
  if (live) {
    leaveRoot.style({ inset: leaveBeside ? [top, 'auto', 'auto', right] : [under, 'auto', 'auto', card.x / k],
      width: cell, height: card.h / k });
  }
  const { say, opacity } = wordsNow(state, touch);
  box.show(!!say);
  if (!say) return;
  const from = live ? right + cell + SIDE_GAP : right;
  const beside = clearTo((from + SIDE_WIDTH) * k, SIDE_TALL * k, card);
  const start = card.x / k + (live && !leaveBeside ? cell + SIDE_GAP : 0);
  box.style({ inset: beside ? [top, 'auto', 'auto', from] : [under, 'auto', 'auto', start] });
  box.look({ opacity });
  title.say(say.title, titleFitted(say.title), 'left');
  text.say(say.text, TEXT, 'left');
}
const titleFitted = (title: string): TextStyle => {
  const room = SIDE_WIDTH - 20;
  const wide = measure(title, TITLE).w;
  return wide <= room ? TITLE : { ...TITLE, size: Math.max(10, Math.floor(TITLE.size * (room / wide) * 10) / 10) };
};

// --- an open mic with the frames out of sight ----------------------------------------------
let pill: { button: VoiceButton; root: Panel; touch: boolean } | null = null;

/** The mic's own button at the top of the screen, over whatever hides the frames (`framed`: the player's cell shows). */
export function followVoicePill(framed: boolean): void {
  const touch = input.touchMode;
  const shows = !framed && voiceShown() && voiceNow().phase === 'live';
  if (pill && (pill.touch !== touch || !shows)) {
    if (!shows) { pill.root.show(false); pill.button.follow(null); return; }
    pill.button.remove();
    pill.root.remove();
    pill = null;
  }
  if (!shows) return;
  if (!pill) {
    const root = new Panel(layer(LAYERS.tooltip - 1), { position: 'absolute', border: 1 },
      { fill: '#0c0b0e', border: alpha(FRAME, 0.8), radius: 3 }, touch ? 'touch' : 'hud');
    const button = voiceButton(root, 'pill', pressOwn, true);
    button.panel.style({ padding: [4, 10, 4, 8] });
    pill = { root, button, touch };
  }
  pill.root.show(true);
  pill.root.style({ inset: [6, 'auto', 'auto', 6] });
  pill.button.panel.style({ minHeight: touch ? voiceCardLeast(true) : 26, minWidth: 78 });
  pill.button.follow(ownCell(voiceNow()));
}
