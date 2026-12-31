// The co-op party's frames drawn by the engine (ui/kit; #973): top left (below the bars on touch), the local
// player's first, each a card with its portrait (a spinner while a chosen one loads, the class's default if none), the host's star over its bottom-left
// corner and the class's icon over its bottom-right (the warrior's hammer, the ranger's bow, the mage's staff), the
// name in full (smaller where a long one wouldn't fit), the life bar and under it a line saying how it stands (down,
// banked, watching, readying...), kept empty when there's nothing to say, so every card is as tall as every other
// (from the owner: "all coop cards need to be same height"); a partner being healed has a
// breathing green light over the bar and a + over the portrait's corner. They were `#party`'s `.pf`, styled by
// `_coop.scss`; the page's stay, out of sight (`.kit-mirror`): `coop.ts` writes them as before, and the panels here
// follow them each frame. Where the room has voice each card is wider by a voice cell (`voiceControls.ts`), and the
// portrait of whoever is talking has a light round it.
import { Panel, onFrame, type Scaled } from './kit/panel';
import type { PanelStyle } from '../engine/ui';
import { followVoicePill, followVoiceSide, TALKING_RING, talkingLight, underRoomLine, voiceCardLeast, voiceCell,
  voiceCellWide, voiceShown, type VoiceCell } from './voiceControls';
import { standIn } from './kit/press';
import { input } from '../core/input';
import { uiScales } from './scale';
import { waveBadgeShown } from './waveBadge';
import { playsMobs, possessedHere } from '../net/versus';
import { now, reducedMotion, spinTurn } from './kit/motion';
import { measure, type TextStyle } from './overlay/paint';
import { shownOnPage } from './kit/shownOnPage';
import { cachedId, childrenKept } from './domCache';
import { classDefault, hasClassDefault, paintBust, paintClassIcon, paintLoading, paintMend, paintPlusDisc }
  from './partyArt';

const FRAME_RGB = '160,124,70';
const ALLY_BORDER = 'rgba(106,184,255,.4)';
const HEAL_BORDER = 'rgba(76,255,106,.8)';
const DANGER = '#ff5a4a';
const HIGHLIGHT = '#f0c860';
const OUTLINE = [
  { x: 1, y: 1, blur: 0, color: '#000' }, { x: -1, y: -1, blur: 0, color: '#000' },
  { x: 1, y: -1, blur: 0, color: '#000' }, { x: -1, y: 1, blur: 0, color: '#000' },
];
const NAME: TextStyle = { face: 'display', size: 13, color: '#cfe6ff' };
/** the status, in the heading's face as the name and the class are (in the body's beside them it read as a stray
 *  font, from play: "lets fix coop card fonts... all states"); its colour says how it stands */
const STATE: TextStyle = { face: 'display', size: 11, color: '#9a8f7c' };
/** the status line's height, times its size */
const STATE_LINE = 1.25;
/** For the lab (`lab ui --states partyStates`): its canary lays the card out as it was, the status's line there only
 *  while it says something and stretched across the frame (from play: "Watching" drawn wide, cut off at the frame's
 *  foot, the frame grown), and no portrait's box without a picture. */
export const PARTY_LOOK = { asBefore: false };
const STAR: TextStyle = { face: 'body', size: 14, line: 1, color: HIGHLIGHT, shadows: OUTLINE };
const PLUS: TextStyle = { face: 'display', size: 19, weight: 700, line: 1, color: '#eafff0',
  shadows: [{ x: 0, y: 0, blur: 4, color: '#063' }] };
/** a card's sizes as a screen has them: its padding, the portrait's side, the heading's size, the bar's height and
 *  its gap over it, the state line's size (a phone held sideways in touch mode: tighter, `_coop.scss`) */
interface Fit { padding: [number, number, number, number]; portrait: number; heading: number; bar: number;
  barGap: number; state: number; line?: number }
const ROOMY: Fit = { padding: [5, 8, 6, 8], portrait: 36, heading: 13, bar: 8, barGap: 3, state: 11 };
const TIGHT: Fit = { padding: [4, 6, 4, 6], portrait: 28, heading: 12, bar: 6, barGap: 2, state: 10, line: 1.1 };
const SHORT_PX = 520;
/** The status line's height (px of its layout): kept whether it says anything or not. */
function lineOf(fit: Fit): number {
  return Math.ceil(fit.state * STATE_LINE);
}

/** A card's padding: the player's own, with its left border alone, takes the top and bottom borders' px into it, so
 *  every card is as tall as every other. */
function paddingOf(fit: Fit, self: boolean): [number, number, number, number] {
  const [top, right, bottom, left] = fit.padding;
  return self ? [top + 1, right + 1, bottom + 1, left] : fit.padding;
}
/** the class icon's side, a share of the portrait's, and how far past the portrait's edge it reaches (px of its
 *  layout) */
const ICON_SHARE = 0.46;
const ICON_OUT = 2;
const iconOf = (fit: Fit): number => Math.round(fit.portrait * ICON_SHARE);
/** the gap between the portrait and the words */
const CARD_GAP = 7;
/** a portrait's spinner while it loads: a turn's time, and under reduced motion (s) */
const LOADING_TURN = 0.9;
const LOADING_STILL = 3;
/** the cards' width and the gap between them; where the column stands (px of the HUD's layout, or the touch
 *  controls' on touch: beside the left corner's buttons, below the bars) */
const WIDTH = 200;
const GAP = 6;
const CORNER = 14;
const TOUCH_EDGE = 10;
const TOUCH_BUTTON = 54;
const TOUCH_DOWN = 104;
/** Whether the cards take the bars' room on touch while a Versus mob player holds no foe, and so has no bars (the
 *  lab's canary leaves them where they stand under bars). */
export const PARTY_UP = { on: true };
/** the healed light's breath (s a way, its least and most) and its still share with motion reduced */
const BREATH = 0.9;
const MEND_LOW = 0.15;
const MEND_HIGH = 0.6;
const MEND_STILL = 0.4;

/** A card as the page has it. */
interface Card {
  self: boolean; down: boolean; out: boolean; healed: boolean; host: boolean; accent: string;
  /** a Versus foe player's card: his hero's Health means nothing, so its bar is kept empty of sight (its room kept) */
  foes: boolean;
  name: string; cls: string; classId: string; fill: number; state: string; image: HTMLImageElement | null;
  /** its player's id in the room (none: the player's own, an AI hero's) */
  peer: string | null;
}

/** A card drawn: its panels. */
interface Drawn {
  card: Panel; portrait: Panel; star: Panel; content: Panel; heading: Panel; nameBox: Panel; name: Panel; cls: Panel;
  classIcon: Panel;
  fill: Panel; mend: Panel; bar: Panel; state: Panel; plus: Panel;
  /** the light round a talking player's portrait, and the voice cell where the room has voice */
  ring: Panel; voice: VoiceCell | null;
}

let root: Panel | null = null;
let rootTouch = false;
let rootFit: Fit = ROOMY;
let cards: Drawn[] = [];

/** A card's parts on the page, found once: `ui/coop.ts` makes each card whole and keeps it (`tagFor`). Found
 *  afresh each frame, they were six `querySelector`s a card a frame (#1568). */
interface CardParts {
  portrait: HTMLElement | null;
  fill: HTMLElement | null;
  name: HTMLElement | null;
  cls: HTMLElement | null;
  state: HTMLElement | null;
}
const partsKept = new WeakMap<Element, CardParts>();

/** `frame`'s parts, found the first time it's asked of. */
function partsOf(frame: HTMLElement): CardParts {
  let parts = partsKept.get(frame);
  if (parts) return parts;
  const part = (selector: string): HTMLElement | null => frame.querySelector<HTMLElement>(selector);
  parts = {
    portrait: part('.pf-portrait'), fill: part('.pf-fill'), name: part('.pf-name'), cls: part('.pf-class'),
    state: part('.pf-state'),
  };
  partsKept.set(frame, parts);
  return parts;
}

/** Whether a class list read as one string (`className`) has `name`. */
const hasClass = (classes: string, name: string): boolean => ` ${classes} `.includes(` ${name} `);

/** The page's card frames: `#party`'s children, every one a card (`tagFor` in `ui/coop.ts`). */
const framesOf = (page: HTMLElement): readonly HTMLElement[] => childrenKept(page) as readonly HTMLElement[];

/** the cards as last read, and a watch on the page whose records say it was written (`cardsOf`) */
let cardsKept: { page: HTMLElement; cards: Card[] | null; watch: MutationObserver } | null = null;

/** The cards as the page has them, read again only after `ui/coop.ts` wrote them: read each frame, a party of four
 *  was some 40 reads of the page a frame (#1568). */
function cardsOf(page: HTMLElement): Card[] {
  if (cardsKept?.page !== page) {
    cardsKept?.watch.disconnect();
    const made: { page: HTMLElement; cards: Card[] | null; watch: MutationObserver } = {
      page, cards: null, watch: null!,
    };
    made.watch = new MutationObserver(() => { made.cards = null; });
    made.watch.observe(page, { subtree: true, attributes: true, childList: true, characterData: true });
    cardsKept = made;
  }
  if (cardsKept.watch.takeRecords().length > 0) cardsKept.cards = null;
  cardsKept.cards ??= readCards(page);
  return cardsKept.cards;
}

/** The cards read off the page. */
function readCards(page: HTMLElement): Card[] {
  return framesOf(page).map((frame) => {
    const classes = frame.className;
    const { portrait, fill, name, cls, state } = partsOf(frame);
    const picture = portrait?.firstElementChild;
    return {
      self: hasClass(classes, 'self'), down: hasClass(classes, 'down'),
      out: hasClass(classes, 'out'), healed: hasClass(classes, 'healed'), foes: hasClass(classes, 'foes'),
      host: !!portrait && hasClass(portrait.className, 'host'),
      accent: frame.style.getPropertyValue('--class-colour') || '#fff',
      name: name?.textContent ?? '', cls: cls?.textContent ?? '',
      classId: frame.dataset.cls ?? (cls?.textContent ?? '').toLowerCase(),
      fill: (parseFloat(fill?.style.width ?? '') || 0) / 100,
      state: state?.textContent ?? '',
      peer: frame.dataset.peer ?? null,
      image: portrait?.hidden || !(picture instanceof HTMLImageElement) ? null : picture,
    };
  });
}

/** The name at the heading's size, or smaller where all of it wouldn't fit `room` (its line kept as tall). */
function nameFitted(name: string, style: TextStyle, room: number): TextStyle {
  const wide = measure(name, style).w;
  if (!name || wide <= room) return style;
  const size = Math.floor(style.size * (room / wide) * 10) / 10;
  const tall = style.line ? style.line * style.size : measure(name, style).h;
  return { ...style, size, line: tall / size };
}

/** The room a card's name has (px of its layout): the card's width less its borders, padding, portrait and gap. */
function nameRoom(fit: Fit, self: boolean): number {
  const [, right, , left] = paddingOf(fit, self);
  const borders = self ? 3 : 2;
  return WIDTH - borders - left - right - (fit.portrait + 2) - CARD_GAP;
}

/** A card's panels in the column. */
function cardIn(column: Panel, fit: Fit): Drawn {
  const card = new Panel(column, {
    width: WIDTH, padding: fit.padding, border: 1, direction: 'row', alignItems: 'center', gap: CARD_GAP,
  }, { fill: 'rgba(8,8,12,.72)', border: ALLY_BORDER, radius: 3 });
  const portraitBox = new Panel(card, { position: 'relative', shrink: 0 });
  const portrait = new Panel(portraitBox, {
    width: fit.portrait + 2, height: fit.portrait + 2, border: 1,
  }, { border: `rgba(${FRAME_RGB},.65)`, radius: 3 });
  const talking = new Panel(portraitBox, { position: 'absolute', inset: -2, border: 2 },
    { border: TALKING_RING, radius: 4 }).show(false);
  const star = new Panel(portraitBox, { position: 'absolute', inset: ['auto', 'auto', 0, 1] });
  // (the class, over the portrait's bottom-right corner: the host's star has its bottom-left, the healed + its top)
  const iconSide = iconOf(fit);
  const classIcon = new Panel(portraitBox, {
    position: 'absolute', inset: ['auto', -ICON_OUT, -ICON_OUT, 'auto'], width: iconSide, height: iconSide,
  });
  const content = new Panel(card, { grow: 1, basis: 0, minWidth: 0, direction: 'column' });
  const heading = new Panel(content, { direction: 'row', alignItems: 'baseline' });
  const nameBox = new Panel(heading, { shrink: 1, minWidth: 0, overflow: 'hidden' });
  const name = new Panel(nameBox, { shrink: 0 });
  // (the class said in words on the heading's line, as it was: the canary's, `PARTY_LOOK.asBefore`)
  const cls = new Panel(heading, { shrink: 0, margin: [0, 0, 0, 6] });
  // (its frame's ring round the bar, laid out as if it weren't there, as CSS's box-shadow was)
  const ring = new Panel(content, { border: 1, margin: [fit.barGap - 1, -1, -1, -1], direction: 'column' }, {
    border: `rgba(${FRAME_RGB},.35)`,
  });
  const bar = new Panel(ring, { height: fit.bar, alignSelf: 'stretch', position: 'relative' },
    { fill: 'rgba(0,0,0,.8)' });
  const fill = new Panel(bar, { position: 'absolute', inset: [0, 'auto', 0, 0] }, { fill: ['#ff5a4a', '#8a0c10'] });
  const mend = new Panel(bar, { position: 'absolute', inset: 0 });
  // (how it stands, a line under the bar kept whether it says anything or not, so no frame grows or shrinks as a
  // status comes and goes; at its start, as a text stretched across the column was drawn across it, wide and cut off
  // at the frame's foot: the kit draws a panel's words across its box)
  const state = new Panel(content, { alignSelf: 'start', height: lineOf(fit), margin: [fit.barGap, 0, 0, 0] });
  const plus = new Panel(card, {
    position: 'absolute', inset: [-4, 'auto', 'auto', 32], width: 22, height: 22, alignItems: 'center',
    justify: 'center',
  }).picture('plus disc', 22, 22, paintPlusDisc);
  new Panel(plus).say('+', PLUS);
  return { card, portrait, star, content, heading, nameBox, name, cls, classIcon, fill, mend, bar: ring, state, plus,
    ring: talking, voice: null };
}

/** A card's width, padding and least height, its voice cell made or taken away and followed: the cell takes room of
 *  its own at the card's end, so the name and the bar keep theirs. */
function withVoice(drawn: Drawn, card: Card, padding: [number, number, number, number]): PanelStyle {
  if (!voiceShown()) {
    drawn.voice?.remove();
    drawn.voice = null;
    drawn.ring.show(false);
    return { width: WIDTH, padding, minHeight: 'auto' };
  }
  drawn.voice ??= voiceCell(drawn.card);
  const talking = drawn.voice.follow(card.peer, card.self);
  drawn.ring.show(talking);
  if (talking) drawn.ring.look({ opacity: talkingLight() });
  const [top, right, bottom, left] = padding;
  const cell = voiceCellWide(rootTouch);
  return { width: WIDTH + cell, padding: [top, right + cell, bottom, left], minHeight: voiceCardLeast(rootTouch) };
}

/** A card taken away, its voice button with it. */
function dropCard(drawn: Drawn): void {
  drawn.voice?.remove();
  drawn.card.remove();
}

/** A card brought up to the page's. */
function followCard(drawn: Drawn, card: Card, fit: Fit): void {
  const border = card.healed ? HEAL_BORDER : card.down ? DANGER : card.self ? HIGHLIGHT : ALLY_BORDER;
  const before = PARTY_LOOK.asBefore;
  const padding = before ? fit.padding : paddingOf(fit, card.self);
  drawn.card.style({ border: card.self ? [0, 0, 0, 3] : 1, ...withVoice(drawn, card, padding) });
  drawn.card.look({ border, opacity: card.out ? 0.55 : 1 });
  const chosen = card.image;
  const ready = !!chosen && chosen.complete && chosen.naturalWidth > 0;
  // (a portrait the player chose is fetched; the class's default is inlined, so it shows at once)
  const fetching = !!chosen && !ready && !chosen.classList.contains('outline');
  const image = ready ? chosen : before || fetching ? null : classDefault(card.classId);
  const side = fit.portrait;
  // (its box kept while the picture loads, so every card is laid out alike: the page's is the player's portrait or
  // the class's default, `syncPortrait`, written a frame after the card is made, and till then the default's drawn)
  drawn.portrait.show(!!chosen || !before);
  if (image) {
    drawn.portrait.picture(`portrait ${image.src.slice(-80)} ${side}`, side, side, (c) => {
      c.drawImage(image, 0, 0, side, side);
    });
  } else if (before) {
    // (as it was: the box empty while the picture loads)
  } else if (fetching || hasClassDefault(card.classId)) {
    const turn = spinTurn(LOADING_TURN, LOADING_STILL);
    drawn.portrait.picture(`portrait loading ${side} ${turn.toFixed(2)}`, side, side, paintLoading(side, turn));
  } else drawn.portrait.picture(`portrait bust ${side}`, side, side, paintBust(side));
  drawn.star.show(card.host && (!!chosen || !before));
  drawn.star.say('★', STAR);
  const line = fit.line;
  const named: TextStyle = { ...NAME, size: fit.heading, line };
  drawn.name.say(card.name, before ? named : nameFitted(card.name, named, nameRoom(fit, card.self)));
  drawn.heading.style({ justify: before ? 'between' : 'start' });
  drawn.cls.show(before);
  drawn.cls.say(card.cls, { ...NAME, size: fit.heading, line, color: card.accent });
  const iconSide = iconOf(fit);
  drawn.classIcon.show(!before);
  drawn.classIcon.picture(`class ${card.classId} ${card.accent} ${iconSide}`, iconSide, iconSide,
    paintClassIcon(card.classId, card.accent, iconSide));
  drawn.fill.style({ width: `${Math.round(card.fill * 1000) / 10}%` });
  drawn.bar.look({ opacity: card.foes ? 0 : 1 });
  drawn.state.style(before ? { alignSelf: 'stretch', height: 'auto' } : { alignSelf: 'start', height: lineOf(fit) });
  drawn.state.show(!before || !!card.state);
  const color = card.down ? DANGER : STATE.color;
  // (a space where there's nothing to say: its line laid out as a said one's, the card as tall either way)
  const said = card.state || (before ? '' : '\u00a0');
  drawn.state.say(said, { ...STATE, size: fit.state, line: before ? undefined : STATE_LINE, color });
  drawn.mend.show(card.healed);
  drawn.plus.show(card.healed);
  if (!card.healed) return;
  const breath = reducedMotion() ? MEND_STILL : MEND_LOW + (MEND_HIGH - MEND_LOW) * pingPong(now() / BREATH);
  drawn.mend.picture(`mend ${WIDTH}`, WIDTH, fit.bar, paintMend(WIDTH, fit.bar)).look({ opacity: breath });
}

/** 0 to 1 and back, each way a whole number of `t`'s steps, eased in and out (`ease-in-out ... alternate`). */
function pingPong(t: number): number {
  const along = t % 2 < 1 ? t % 1 : 1 - (t % 1);
  return along * along * (3 - 2 * along);
}

/** How far down the column stands on touch: below the bars, or at the top with none shown, where it clears the wave's
 *  badge (a narrow upright screen's reaches it). */
function touchDown(left: number): number {
  if (!PARTY_UP.on || !playsMobs() || possessedHere()) return TOUCH_DOWN;
  const badge = waveBadgeShown()?.box;
  return badge && (left + WIDTH + GAP) * uiScales.touch > badge.x ? TOUCH_DOWN : TOUCH_EDGE;
}

/** Where the column stands now, in px of its scale. */
function placeNow(touch: boolean): [number, 'auto', 'auto', number] {
  const place = placeAlone(touch);
  const box = root?.rect();
  if (!box) return place;
  const k = touch ? uiScales.touch : uiScales.hud;
  place[0] = underRoomLine(place[0] * k, box.x + box.w, box.h) / k;
  return place;
}

/** Where it stands with nothing else at the top of the screen. */
function placeAlone(touch: boolean): [number, 'auto', 'auto', number] {
  if (!touch) return [CORNER, 'auto', 'auto', CORNER];
  const left = (TOUCH_EDGE + TOUCH_BUTTON * uiScales.touch) / uiScales.touch;
  return [touchDown(left), 'auto', 'auto', left];
}

/** The frames brought up to the page's. */
function follow(): void {
  const page = cachedId('party');
  if (!page) return;
  const framed = followCards(page);
  const own = framed ? cards[0]?.card.rect() ?? null : null;
  const box = framed ? root!.rect() : null;
  if (!voiceShown()) followVoiceSide(null, 0, rootTouch);
  else followVoiceSide(own, box ? box.y + box.h : 0, rootTouch);
  followVoicePill(framed);
}

/** The cards brought up to the page's; whether they show, the player's own first. */
function followCards(page: HTMLElement): boolean {
  if (page.childElementCount === 0) {
    if (root) root.show(false);
    return false;
  }
  const all = cardsOf(page);
  const shows = all.length > 0 && shownOnPage(page);
  if (!root && !shows) return false;
  const touch = input.touchMode;
  const fit = touch && innerHeight <= SHORT_PX ? TIGHT : ROOMY;
  if (root && (rootTouch !== touch || rootFit !== fit)) {
    for (const drawn of cards) drawn.voice?.remove();
    root.remove();
    root = null;
    cards = [];
  }
  if (!root) {
    const scaled: Scaled = touch ? 'touch' : 'hud';
    root = new Panel(null, { position: 'absolute', direction: 'column', gap: GAP }, {}, scaled);
    rootTouch = touch;
    rootFit = fit;
    standIn(page, root);
  }
  root.show(shows);
  if (!shows) return false;
  root.style({ inset: placeNow(touch) });
  while (cards.length > all.length) dropCard(cards.pop()!);
  while (cards.length < all.length) cards.push(cardIn(root, fit));
  const frames = framesOf(page);
  all.forEach((card, at) => {
    followCard(cards[at], card, fit);
    standIn(frames[at], cards[at].card);
  });
  return all[0].self;
}

/** A box (css px), or none. */
type Box = { x: number; y: number; w: number; h: number } | null;

/** A card as drawn, for the lab (`tools/lab/page/portraits.ts`): its parts' boxes (css px), its borders' widths (top,
 *  right, bottom, left: px of its layout) and colour, its class's colour. */
export interface CardDrawn {
  card: Box; content: Box; name: Box; cls: Box; portrait: Box; star: Box; bar: Box; state: Box;
  /** the name as it shows, cut at its box (a long one runs on under its box's edge) */
  nameShown: Box;
  /** its voice cell, where the room has voice */
  voice: Box;
  border: number[]; borderColour: string; clsColour: string;
}

/** The cards as drawn now, in the page's order. */
export function partyCardsDrawn(): CardDrawn[] {
  const page = cachedId('party');
  const all = page ? cardsOf(page) : [];
  return cards.slice(0, all.length).map((drawn, at) => {
    const border = drawn.card.styled.border ?? 0;
    const sides = Array.isArray(border) ? border : [border, border, border, border];
    return {
      card: drawn.card.rect(), content: drawn.content.rect(), name: drawn.name.rect(),
      cls: (PARTY_LOOK.asBefore ? drawn.cls : drawn.classIcon).rect(),
      nameShown: drawn.nameBox.rect(),
      portrait: drawn.portrait.rect(), star: drawn.star.rect(), bar: drawn.bar.rect(),
      state: drawn.state.rect(), voice: drawn.voice?.panel.seen ? drawn.voice.panel.rect() : null,
      border: sides,
      borderColour: drawn.card.looked.border ?? '', clsColour: all[at].accent,
    };
  });
}

/** The party's frames drawn by the engine from now on, the page's own out of sight. */
export function drawParty(): void {
  cachedId('party')?.classList.toggle('kit-mirror', true);
  onFrame(follow);
}
