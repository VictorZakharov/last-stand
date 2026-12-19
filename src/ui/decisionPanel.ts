// The choice after a wave (bank or continue), drawn by the engine (ui/kit; #973). It was `#decision`, styled by
// `_hud.scss` (with `_touch.scss`'s and `_responsive.scss`'s rules for touch and short screens). Sizes are in
// px of the HUD's reference layout. The page's `#decision` stays, out of sight
// (`.kit-mirror`): `hud.ts` writes it as before, and the panel follows it each frame while it shows (its words, its
// chips, its classes: `opening`, `compact`, `closing`, `staked`), so its writers, its buttons' handlers and the
// lab's presses are as they were. A press on a drawn button clicks the page's (`kit/press.ts`).
// Its unfolding out of the wave's badge and its fold back are CSS's keyframes stepped each frame (`dc-open`,
// `dc-close`: the box clipped to the badge's circle, widened to a strip, opened down); its details fold away as
// they did (`compact`), its frame flares as it opens and a band of light sweeps across it (`dc-flare`, `dc-sweep`:
// the ring lit to the accent and a slanted band painted once and moved), and Continue's key cap turns a spinner
// while it's on its way to the host (`dc-spin`).
import { Panel, onFrame } from './kit/panel';
import { cachedId } from './domCache';
import { pressable, standIn, type PressState } from './kit/press';
import { along, bezier, ease, easeInOut, easeOut, keyframed, now, reducedMotion, spinTurn } from './kit/motion';
import { fern, metal } from './bookArt';
import { engraving } from './gearTrim';
import { uiScales } from './scale';
import { choiceAside } from './decisionAside';
import type { PanelLook } from '../engine/ui';
import { measure, type TextStyle } from './overlay/paint';

const INK = '#e6dcc8';
const INK_DIM = '#d4c5ae';
const ACCENT = '#e2c07e';
const FRAME = '#a07c46';
const FRAME_DARK = '#4a3620';
const DANGER = '#ff8977';
const ALLY_TEXT = '#9ccfff';
/** the chips' borders for the two highest rarities (`_modals.scss`) */
const CHIP_BORDERS: Record<string, string> = { ascendant: 'rgba(255,116,23,.6)', ultimate: 'rgba(255,43,69,.7)' };

const BADGE = 70;
const WIDTH = 560;
const TOP = 10;
/** its unfolding and fold back (s, their curves: `dc-open`, `dc-close`), its details folding away (`compact`) */
const OPEN = 0.9;
const CLOSE = 0.65;
const FOLD = 0.5;
const openCurve = bezier(0.5, 0, 0.2, 1);
const closeCurve = bezier(0.6, 0, 0.4, 1);
/** each part's fade in as it unfolds (s: `dc-in`, after each one's wait) */
const PART_IN = 0.45;
/** the frame's flare as it opens (s: `dc-flare`, its wait and time, its brightest a share of the way) and the band
 *  of light swept across it (`dc-sweep`: its wait and time, its width a share of the box's, its light) */
const FLARE = { wait: 0.75, time: 1.1, peak: 0.35 };
const SWEEP = { wait: 0.7, time: 1, width: 0.48, light: 'rgba(240,190,90,.22)' };
/** Continue's spinner while it's sent (px: `.cont.sending .k::after`; a turn's time, and under reduced motion) */
const SPINNER = { side: 13, width: 2, turn: 0.9, still: 3 };
/** a button's padding either side and its key cap's gap (px: `_controls.scss`, `_hud.scss`) */
const BUTTON_PAD = 18;
const KEY_GAP = 6;
/** Keep the original line (10.5 px at 1.15) plus one pixel from the padding on either side. */
const STAKE_HEIGHT = 10.5 * 1.15 + 2;
const STAKE_SIZE = 13;

/** A text style of the page's: its face, size, weight, colour, spacing, line height. */
function text(face: TextStyle['face'], size: number, color: string, more: Partial<TextStyle> = {}): TextStyle {
  return { face, size, color, ...more };
}

/** The styles a screen's rules give the choice: the desktop's, touch's, a short screen's. */
interface Fit { touch: boolean; short: boolean }

interface Button {
  root: Panel;
  ring: Panel;
  key: Panel;
  keyText: Panel;
  /** the spinner over the cap while it's sent, the cap's box kept */
  spin: Panel;
  spinArt: Panel;
  label: Panel;
  stake: Panel;
  primary: boolean;
  state: PressState;
  /** its label's size as drawn (px: 15, or less where its words are fitted to its half) */
  labelSize: number;
}

interface Choice {
  wrap: Panel;
  clip: Panel;
  box: Panel;
  ring: Panel;
  /** the band of light swept across it as it opens */
  sweep: Panel;
  details: Panel;
  inner: Panel;
  /** the title's line (as wide as the row on a short screen) and its words in it */
  title: Panel;
  titleText: Panel;
  bag: Panel;
  chips: Panel[];
  party: Panel;
  partyText: Panel;
  risk: Panel;
  riskParts: Panel[];
  buttons: Panel;
  bank: Button;
  cont: Button;
}

let choice: Choice | null = null;
/** what it's doing: shown or not, and when it began to unfold, fold back, or fold its details */
const motion = { phase: 'hidden' as 'hidden' | 'opening' | 'closing', at: -Infinity, compact: false, foldAt: -Infinity };

/** A button of the choice's: its frame, its key cap, its label and its stake under it. */
function button(parent: Panel, primary: boolean): Button {
  // (the two share the row in equal halves, whatever their words: a boss's name or a long wave's number widened one
  // past the frame, #1095; words too long for a half are drawn smaller, `fitted`)
  const root = new Panel(parent, { alignItems: 'center', justify: 'center', padding: [10, BUTTON_PAD], border: 1,
    grow: 1, basis: 0, minWidth: 0 });
  const ring = new Panel(root, { position: 'absolute', inset: 0, border: 1 },
    { border: primary ? '#ffc465' : '#85c6be', radius: 4 });
  const key = new Panel(root, { padding: [0, 4], minWidth: 20, margin: [0, KEY_GAP, 0, 0], border: 1, justify: 'center',
    shrink: 0 },
    { fill: '#100d0b', border: primary ? ACCENT : '#85c6be', radius: 3 });
  // (its letter centred in it: a cap is at least 20 px wide, and a panel's words are drawn across its box)
  const keyText = new Panel(key, {});
  const spin = new Panel(key, { position: 'absolute', inset: 0, justify: 'center', alignItems: 'center' });
  const spinArt = new Panel(spin, {});
  const labels = new Panel(root, { direction: 'column', alignItems: 'center', minWidth: 0 });
  const label = new Panel(labels, {});
  const stake = new Panel(labels, {});
  return { root, ring, key, keyText, spin, spinArt, label, stake, primary, state: 'none', labelSize: 15 };
}

/** A button's look as it shows the pointer, pressable or not: CSS's `filter: brightness()` on its fills. */
function buttonLook(b: Button, disabled: boolean): PanelLook {
  const fills = b.primary ? ['#814314', '#351707'] : ['#21504e', '#0a201f'];
  const lit = b.state === 'none' || disabled ? (disabled ? 0.85 : 1) : 1.35;
  const greyed = disabled ? 0.5 : 0;
  const [top, foot] = fills.map((fill) => shaded(fill, lit, greyed));
  return {
    fill: [top, foot], border: '#000', radius: 5,
    shadow: b.primary ? { blur: 14, color: 'rgba(240,190,90,.25)' } : { blur: 6, y: 2, color: 'rgba(0,0,0,.6)' },
  };
}

/** `hex` brightened `by` and greyed `grey` of the way, as CSS's `brightness()` and `grayscale()` filters. */
function shaded(hex: string, by: number, grey: number): string {
  const c = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  const luma = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  const out = c.map((v) => Math.min(255, Math.round((v + (luma - v) * grey) * by)));
  return `rgb(${out.join(',')})`;
}

/** The two laurels give up their room first as the wave number grows or the inventory opens. */
function laurel(title: Panel, side: -1 | 1): void {
  new Panel(title, { width: 72, minWidth: 0, height: 22, shrink: 1 })
    .picture('wave laurel ' + side, 72, 22, (c) => {
      c.save();
      // Level the fern's rising stem with the middle of the small caps, then mirror the whole sprig.
      c.translate(side < 0 ? 70 : 2, 10);
      c.scale(side, 1);
      c.rotate(Math.atan2(7, 48));
      c.strokeStyle = metal(c, 66, 0);
      c.beginPath();
      c.moveTo(48, -7);
      c.lineTo(66, -10);
      c.stroke();
      fern(c, 48);
      c.restore();
    });
}

/** Two narrow strips so the glints stay the same height while the panel folds down to its buttons. */
function trim(box: Panel, bottom: boolean): void {
  const edge = new Panel(box, { position: 'absolute', inset: bottom ? ['auto', 0, 0, 0] : [0, 0, 'auto', 0],
    height: 10, width: '100%' });
  edge.picture('wave trim ' + bottom, WIDTH, 10, (c) => {
    c.save();
    if (bottom) c.transform(1, 0, 0, -1, 0, 10);
    // The ring draws all four corners. These strips stretch horizontally as the panel narrows.
    engraving(c, WIDTH, 3);
    c.restore();
  });
}

function make(): Choice {
  const wrap = new Panel(null, { position: 'absolute', inset: [TOP, 0, 'auto', 0], justify: 'center',
    alignItems: 'start' });
  const clip = new Panel(wrap, { overflow: 'hidden', justify: 'center', alignItems: 'start', shrink: 0 });
  const box = new Panel(clip, { direction: 'column', alignItems: 'center', shrink: 0, border: 2 },
    { fill: ['#392410', '#0c0a0a'], radial: { y: 0, stop: 0.74 }, border: FRAME_DARK });
  const ring = new Panel(box, { position: 'absolute', inset: 0, border: 1 }, { border: FRAME });
  trim(box, false);
  trim(box, true);
  const sweep = new Panel(box, { position: 'absolute', inset: [0, 'auto', 0, 0] }, { opacity: 0 });
  const details = new Panel(box, { direction: 'column', alignItems: 'center', overflow: 'hidden', alignSelf: 'stretch' });
  // (as wide as the box, as the page's block is: the bag's chips wrap at its width)
  const inner = new Panel(details, { direction: 'column', alignItems: 'center', shrink: 0, alignSelf: 'stretch' });
  // (a line's words a panel of their own in it: a panel's words are drawn across its box, so a line as wide as its
  // row centres them, as the page's block does)
  const title = new Panel(inner, { alignSelf: 'stretch', alignItems: 'center', justify: 'center', gap: 10 });
  laurel(title, -1);
  const titleText = new Panel(title, { shrink: 0 });
  laurel(title, 1);
  const bag = new Panel(inner, { wrap: true, gap: 4, justify: 'center', margin: [0, 0, 10, 0], maxHeight: 120,
    overflow: 'hidden' });
  const party = new Panel(inner, { margin: [-4, 0, 10, 0], justify: 'center' });
  const partyText = new Panel(party, {});
  const risk = new Panel(inner, { alignItems: 'baseline', margin: [0, 0, 12, 0] });
  const riskParts = [new Panel(risk, {}), new Panel(risk, {}), new Panel(risk, {})];
  // (as wide as the box, for its buttons' halves of it)
  const buttons = new Panel(box, { gap: 12, justify: 'center', alignSelf: 'stretch' });
  const bank = button(buttons, false);
  const cont = button(buttons, true);
  const made: Choice = { wrap, clip, box, ring, sweep, details, inner, title, titleText, bag, chips: [], party,
    partyText,
    risk, riskParts, buttons,
    bank, cont };
  const page = document.getElementById('decision');
  // (its box as CSS measured it: whole, its clip as it unfolds left out)
  if (page) standIn(page, box);
  for (const [b, selector] of [[bank, '.bank'], [cont, '.cont']] as const) {
    const mirror = document.querySelector<HTMLButtonElement>(`#decision ${selector}`);
    if (!mirror) continue;
    pressable({ panel: b.root, mirror, shows: (state) => { b.state = state; } });
  }
  return made;
}

/** The screen's rules for the choice now. */
function fit(): Fit {
  return { touch: document.body.classList.contains('touch'), short: innerHeight <= 520 };
}

/** Whether the page's HUD shows the choice: the run's, not the lobby's. */
function hudShows(): boolean {
  const hud = document.getElementById('hud');
  return !!hud && !hud.classList.contains('hidden') && !hud.classList.contains('lobby');
}

/** `el`'s text, or '' where it's hidden or missing. */
function shownText(el: Element | null): string {
  return el && !el.classList.contains('hidden') ? (el.textContent ?? '').trim() : '';
}

/** The chips of the bag as the page has them: each one's words, colour, rarity, and whether it's the sealed note. */
function chipsOf(mirror: HTMLElement): { text: string; color: string; rarity: string; sealed: boolean }[] {
  const bag = mirror.querySelector('.dc-bag');
  if (!bag) return [];
  const spans = [...bag.querySelectorAll<HTMLElement>('.chip')];
  // (training's bag is a line of its own, no chips)
  if (!spans.length && bag.textContent) return [{ text: bag.textContent, color: INK, rarity: '', sealed: false }];
  return spans.map((span) => ({
    text: span.textContent ?? '', color: span.style.color || INK, rarity: span.dataset.r ?? '',
    sealed: span.classList.contains('sealed'),
  }));
}

/** The bag's chips brought up to the page's. */
function followChips(c: Choice, mirror: HTMLElement, f: Fit): void {
  const chips = chipsOf(mirror).filter((chip) => !(f.short && chip.sealed));
  while (c.chips.length > chips.length) c.chips.pop()!.remove();
  chips.forEach((chip, i) => {
    const panel = c.chips[i] ?? new Panel(c.bag, { padding: [2, 7], border: 1 });
    c.chips[i] = panel;
    panel.look({ fill: '#0b0908', radius: 4, border: CHIP_BORDERS[chip.rarity] ?? '#635037' });
    panel.say(chip.text, text('body', 13, chip.sealed || !chip.rarity ? INK_DIM : chip.color));
  });
}

/** The risk's line brought up to the page's: its words before, in bold and after its count. */
function followRisk(c: Choice, mirror: HTMLElement, f: Fit): void {
  const risk = mirror.querySelector('.dc-risk');
  const shown = !!risk && !risk.classList.contains('hidden') && !!risk.textContent;
  c.risk.show(shown);
  if (!risk || !shown) return;
  const bold = risk.querySelector('b')?.textContent ?? '';
  const [before, after] = (risk.textContent ?? '').split(bold);
  const size = f.short ? 14 : 15;
  c.riskParts[0].say(before ?? '', text('body', size, DANGER));
  c.riskParts[1].say(bold, text('body', size, '#ffb09d', { weight: 700 }));
  c.riskParts[2].say(after ?? '', text('body', size, DANGER));
  c.risk.style({ margin: [0, 0, f.short ? 0 : 12, 0] });
}

/** The room for a button's words (px of the HUD's layout) as it was last laid out: its half of the row less its
 *  padding, its border and its key cap; none before its first layout. */
function roomOf(b: Button, keyShown: boolean): number | null {
  const hud = uiScales.hud || 1;
  const w = b.root.width();
  if (!w) return null;
  const key = keyShown ? (b.key.width() ?? 0) / hud + KEY_GAP : 0;
  return w / hud - 2 * BUTTON_PAD - 2 - key;
}

/** `style` for `words` in `room`: as it is where they fit, else smaller till they do, its line as tall as before so
 *  the button keeps its height. */
function fitted(words: string, style: TextStyle, room: number | null): TextStyle {
  if (room === null || !words) return style;
  const w = measure(words, style).w;
  if (w <= room) return style;
  const size = Math.floor(style.size * (room / w) * 10) / 10;
  const tall = style.line ? style.line * style.size : measure(words, style).h;
  return { ...style, size, line: tall / size };
}

/** A button brought up to the page's: its key, label and stake, and how it shows the pointer. */
function followButton(b: Button, mirror: HTMLButtonElement | null, f: Fit, staked: boolean): void {
  if (!mirror) return;
  const sending = mirror.classList.contains('sending');
  const keyShown = !f.touch || sending;
  b.key.show(keyShown);
  const room = roomOf(b, keyShown);
  const keyStyle = text('display', 12, b.primary ? ACCENT : '#bdf5ed', { weight: 700, spacing: 1 });
  // (sent, the cap keeps its letter's box, unseen, and the spinner turns over it)
  const letter = mirror.querySelector('.k')?.textContent ?? '';
  b.keyText.say(letter, sending ? { ...keyStyle, color: 'rgba(0,0,0,0)' } : keyStyle);
  b.spin.show(sending);
  if (sending) {
    const turn = spinTurn(SPINNER.turn, SPINNER.still);
    b.spinArt.picture(`decision spinner ${turn.toFixed(2)}`, SPINNER.side, SPINNER.side, (c) => spinner(c, turn));
  }
  const label = mirror.querySelector('.bank-label, .cont-label')?.textContent ?? '';
  const color = b.primary ? '#fff1c6' : '#dbfffa';
  const labelStyle = fitted(label, text('display', 15, color, { weight: 700, spacing: 1, line: staked ? 1.1 : undefined }),
    room);
  b.label.say(label, labelStyle);
  b.labelSize = labelStyle.size;
  const stake = mirror.querySelector('.stake')?.textContent ?? '';
  b.stake.show(stake !== '');
  const stakeStyle = text('body', STAKE_SIZE, b.primary ? '#ffe0af' : '#bbe5dd', { line: STAKE_HEIGHT / STAKE_SIZE });
  b.stake.say(stake, fitted(stake, stakeStyle, room));
  const tall = f.touch ? 32 / uiScales.hud : 0;
  b.root.style({ padding: [staked ? 5 : 10, BUTTON_PAD], minHeight: tall || 'auto' });
  b.root.look(buttonLook(b, mirror.disabled));
}

/** Continue's spinner, its bright half `turn` round (a ring of white, its top and right sides lit). */
function spinner(c: CanvasRenderingContext2D, turn: number): void {
  const middle = SPINNER.side / 2;
  const r = middle - SPINNER.width / 2;
  c.lineWidth = SPINNER.width;
  c.strokeStyle = 'rgba(255,255,255,.12)';
  c.beginPath();
  c.arc(middle, middle, r, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = '#fff';
  c.beginPath();
  c.arc(middle, middle, r, turn - Math.PI * 0.75, turn + Math.PI * 0.25);
  c.stroke();
}

/** The band of light swept across the box (`dc-sweep`'s gradient at 105°: clear, the light, clear), `w` by `h`. */
function sweepBand(c: CanvasRenderingContext2D, w: number, h: number): void {
  // (slanted 15° off upright: its middle line runs from (w/2 + lean, 0) to (w/2 - lean, h))
  const lean = Math.tan((15 * Math.PI) / 180) * h / 2;
  const band = c.createLinearGradient(lean, 0, w - lean, 0);
  band.addColorStop(0, 'rgba(240,190,90,0)');
  band.addColorStop(0.5, SWEEP.light);
  band.addColorStop(1, 'rgba(240,190,90,0)');
  c.fillStyle = band;
  c.beginPath();
  c.moveTo(lean * 2, 0);
  c.lineTo(w, 0);
  c.lineTo(w - lean * 2, h);
  c.lineTo(0, h);
  c.closePath();
  c.fill();
}

/** The frame's flare and the band swept across it, as the box unfolds (none once it's opened, or folding back). */
function flare(c: Choice, full: { w: number; h: number }): void {
  const opening = motion.phase === 'opening' && !reducedMotion();
  const lit = opening ? along(motion.at + FLARE.wait, FLARE.time) : 1;
  const glow = lit > 0 && lit < 1 ? keyframed([[0, 0], [FLARE.peak, 1], [1, 0]], lit, easeOut) : 0;
  c.ring.look({ border: glow ? mix(FRAME, ACCENT, glow) : FRAME });
  const swept = opening ? along(motion.at + SWEEP.wait, SWEEP.time) : 1;
  if (swept <= 0 || swept >= 1) {
    c.sweep.look({ opacity: 0 });
    return;
  }
  // (its middle from half the box's width left of it to half past its right, as the gradient's 300% wide picture
  // runs from its right to its left)
  const w = Math.round(full.w * SWEEP.width);
  const h = Math.round(full.h);
  const middle = -full.w / 2 + 2 * full.w * easeInOut(swept);
  c.sweep.style({ inset: [0, 'auto', 0, middle - w / 2], width: w });
  c.sweep.picture(`decision sweep ${w}x${h}`, w, h, (context) => sweepBand(context, w, h));
  c.sweep.look({ opacity: 1 });
}

/** `a` toward `b` by `k` (two `#rrggbb` colours). */
function mix(a: string, b: string, k: number): string {
  const channel = (hex: string, at: number) => parseInt(hex.slice(1 + at * 2, 3 + at * 2), 16);
  const parts = [0, 1, 2].map((at) => Math.round(channel(a, at) + (channel(b, at) - channel(a, at)) * k));
  return `rgb(${parts.join(',')})`;
}

/** the touch HUD's buttons along the top right, which the choice keeps clear of where they stand beside it */
const RIGHT_BUTTONS = ['btn-pause', 'btn-full', 'touch-village'];
/** the least room the choice takes beside the bars (px of the HUD's layout), else it stands under them */
const TOUCH_LEAST = 460;

/** A place for the choice: its top, its most width, and the room it's centred in (its insets from the window's left
 *  and right: px of the HUD's layout). */
interface Place { top: number; most: number; left: number; right: number }

/** The left edge (css px) of the touch buttons along the top right that reach down beside the choice, whose box
 *  reached `bottom` (css px) when last drawn; the window's right edge where none does. Their page elements are laid
 *  out and read each frame already (`touchPanels.ts`), so the read lays nothing out. */
function rightButtonsFrom(bottom: number): number {
  let from = innerWidth;
  for (const id of RIGHT_BUTTONS) {
    const element = document.getElementById(id);
    if (!element?.checkVisibility()) continue;
    const box = element.getBoundingClientRect();
    if (box.width < 1 || box.top >= bottom) continue;
    from = Math.min(from, box.left);
  }
  return from;
}

/** The touch rules' place and width for the choice, clear of the bars on its left and of the buttons on its right
 *  (`_touch.scss`): between them while that leaves it its least, centred there, and under the bars otherwise. Between
 *  waves the Bag stands under pause and full screen, a column further in than the bars' mirror (on a phone held
 *  sideways the choice centred on the window lay over it). */
function touchPlace(c: Choice): Place {
  const css = getComputedStyle(document.documentElement);
  const touch = parseFloat(css.getPropertyValue('--touch')) || 1;
  const hud = uiScales.hud || 1;
  const bar = parseFloat(css.getPropertyValue('--touch-bar')) || 220;
  const beside = 10 + 54 * touch + (bar + 10) * touch;
  // (its foot as it would stand at the top, wherever it stands now: read where it stands, under the bars it cleared
  // the buttons, went back up beside them and lay over them again, frame by frame)
  const drawn = c.box.rect();
  const bottom = drawn ? TOP * hud + drawn.h : innerHeight;
  const right = Math.max(beside, innerWidth - rightButtonsFrom(bottom) + 10 * touch);
  const room = innerWidth - beside - right;
  if (room >= TOUCH_LEAST * hud) return { top: TOP, most: room / hud, left: beside / hud, right: right / hud };
  // (under the bars where the room beside them is less than its least: a step, as the page's clamp() made it)
  const under = 12 + 60 * touch;
  return { top: TOP + under / hud, most: Math.max(TOUCH_LEAST, (innerWidth - 2 * beside) / hud), left: 0, right: 0 };
}

/** A padding the page's choice has set on its own inline (top and bottom, then the sides: px), if any. */
function paddingSet(mirror: HTMLElement): [number, number] | null {
  const parts = mirror.style.padding.split(/\s+/).map(parseFloat).filter(Number.isFinite);
  return parts.length ? [parts[0], parts[1] ?? parts[0]] : null;
}

/** Each part's layout as the screen's rules have it now (and a width the page's sets on its own inline: the lab's
 *  canary narrows it so). */
function followFit(c: Choice, mirror: HTMLElement, f: Fit, compact: boolean): void {
  const place: Place = f.touch ? touchPlace(c) : { top: TOP, most: Infinity, left: 0, right: 0 };
  // (beside the bag's panel with the inventory open between waves, a desktop's: `decisionAside.ts`)
  const wanted = Math.min(f.touch && f.short ? 500 : WIDTH, place.most);
  const aside = f.touch ? { right: place.right, most: Infinity } : choiceAside(wanted);
  c.wrap.style({ inset: [place.top, aside.right, 'auto', place.left] });
  const set = parseFloat(mirror.style.width);
  const width = Number.isFinite(set) ? set : Math.min(wanted, aside.most);
  const pad: [number, number] = paddingSet(mirror) ?? (f.short ? [8, 14] : [compact ? 10 : 18, 22]);
  c.box.style({ width, padding: [pad[0], pad[1], pad[0], pad[1]] });
  c.inner.style(f.short
    ? { direction: 'row', wrap: true, justify: 'center', alignItems: 'center', gap: [10, 0], padding: [0, 0, 8, 0] }
    : { direction: 'column', wrap: false, alignItems: 'center', gap: 0, padding: 0 });
  c.title.style({ margin: [0, 0, f.short ? 4 : 10, 0], basis: f.short ? '100%' : 'auto' });
  c.party.style({ basis: f.short ? '100%' : 'auto' });
  c.bag.style({ margin: [0, 0, f.short ? 0 : 10, 0] });
  c.buttons.style({ wrap: f.touch });
}

/** The choice brought up to its mirror on the page, and its animations a step on. */
function follow(): void {
  const mirror = cachedId('decision');
  if (!mirror) return;
  const hidden = mirror.classList.contains('hidden') || !hudShows();
  if (!choice && hidden) return;
  choice ??= make();
  const c = choice;
  const phase = hidden ? 'hidden' : mirror.classList.contains('closing') ? 'closing' : 'opening';
  if (phase !== motion.phase) {
    motion.phase = phase;
    motion.at = now();
  }
  const compact = mirror.classList.contains('compact');
  if (compact !== motion.compact) {
    motion.compact = compact;
    motion.foldAt = now();
  }
  c.wrap.show(phase !== 'hidden');
  if (phase === 'hidden') return;
  const f = fit();
  const staked = mirror.classList.contains('staked');
  followFit(c, mirror, f, compact);
  const short = f.short;
  c.titleText.say(shownText(mirror.querySelector('.dc-title')),
    text('display', short ? 20 : 26, '#ffe4a1', { weight: 700, spacing: 1, line: short ? 1.15 : undefined }));
  followChips(c, mirror, f);
  const party = shownText(mirror.querySelector('.dc-party'));
  c.party.show(party !== '');
  c.partyText.say(party, text('body', 15, ALLY_TEXT));
  followRisk(c, mirror, f);
  followButton(c.bank, mirror.querySelector<HTMLButtonElement>('.bank'), f, staked);
  followButton(c.cont, mirror.querySelector<HTMLButtonElement>('.cont'), f, staked);
  animate(c);
}

/** The box's clip as the unfolding or fold back has it now: its width and height (px) and corners, and how much of it
 *  shows. */
function clipNow(full: { w: number; h: number }): { w: number; h: number; r: number; opacity: number } {
  const still = reducedMotion();
  const half = BADGE / 2;
  if (motion.phase === 'opening') {
    const t = still ? 1 : along(motion.at, OPEN);
    return {
      w: keyframed([[0, BADGE], [0.22, BADGE], [0.55, full.w], [1, full.w]], t, openCurve),
      h: keyframed([[0, BADGE], [0.55, BADGE], [1, full.h]], t, openCurve),
      r: keyframed([[0, half], [0.55, half], [1, 4]], t, openCurve),
      opacity: keyframed([[0, 0], [0.12, 1]], t, openCurve),
    };
  }
  const t = still ? 1 : along(motion.at, CLOSE);
  return {
    w: keyframed([[0, full.w], [0.5, full.w], [0.85, BADGE]], t, closeCurve),
    h: keyframed([[0, full.h], [0.5, BADGE]], t, closeCurve),
    r: keyframed([[0, 4], [0.5, half]], t, closeCurve),
    opacity: keyframed([[0, 1], [0.85, 1], [1, 0]], t, closeCurve),
  };
}

/** Its clip, its details' fold and its parts' fades a step on. */
function animate(c: Choice): void {
  const still = reducedMotion();
  const hud = uiScales.hud || 1;
  const boxRect = c.box.rect();
  const innerRect = c.inner.rect();
  // (the details fold to nothing as they go compact, and open again: their whole height eased)
  const whole = innerRect ? innerRect.h / hud : 0;
  const folded = still ? 1 : ease(along(motion.foldAt, FOLD));
  const shut = motion.compact ? folded : 1 - folded;
  c.details.style({ height: motion.foldAt === -Infinity ? 'auto' : Math.round(whole * (1 - shut) * 100) / 100 });
  c.details.look({ opacity: 1 - Math.min(1, shut * FOLD / 0.3) });
  const full = boxRect ? { w: boxRect.w / hud, h: boxRect.h / hud } : { w: WIDTH, h: 200 };
  const clip = clipNow(full);
  flare(c, full);
  c.clip.style({ width: Math.min(clip.w, full.w), height: Math.min(clip.h, full.h) });
  c.clip.look({ radius: clip.r, opacity: clip.opacity, hits: true });
  const closing = motion.phase === 'closing';
  const partsShow = closing ? 1 - (still ? 1 : along(motion.at, 0.15)) : 1;
  // (each part fades in after its wait as it unfolds: the title, the bag, the party and risk, the buttons)
  const waits: [Panel, number][] = [[c.title, 0.5], [c.bag, 0.7], [c.party, 0.78], [c.risk, 0.78], [c.buttons, 0.86]];
  for (const [part, wait] of waits) {
    const shown = motion.phase === 'opening' && !still ? ease(along(motion.at + wait, PART_IN)) : 1;
    part.look({ opacity: Math.min(shown, partsShow) });
  }
}

/** The choice drawn by the engine from now on, its page's own put out of sight. */
export function drawDecision(): void {
  document.getElementById('decision')?.classList.toggle('kit-mirror', true);
  onFrame(follow);
}

type Box = { x: number; y: number; w: number; h: number };
/** A button as drawn: its words and its, its label's, its stake's and its key's boxes (css px). */
export interface DrawnButton { label: string; stake: string; box: Box | null; labelBox: Box | null;
  stakeBox: Box | null; keyBox: Box | null; labelSize: number }

/** The choice as drawn, if it's shown (the lab reads it): its box, the room inside it, and each button. */
export function decisionShown(): { box: Box | null; inner: Box | null; buttons: DrawnButton[] } | null {
  if (!choice || motion.phase === 'hidden') return null;
  const c = choice;
  return {
    box: c.clip.rect(),
    inner: c.details.rect(),
    buttons: [c.bank, c.cont].map((b) => ({
      label: b.label.said, stake: b.stake.said, box: b.root.rect(), labelBox: b.label.rect(),
      stakeBox: b.stake.said ? b.stake.rect() : null, keyBox: b.key.rect(), labelSize: b.labelSize,
    })),
  };
}
