// A bar of the bottom bar (`bottomBar.ts`): the health's or the energy's, made at a width and brought up to the
// page's each frame. On the desktop an orb of liquid in sculpted metalwork with a glass tube run from it to the skill
// bar's frame between two rails (its pieces: `barPieces.ts`, shown by `barSculptArt.ts`), or the orb alone with its
// value in it where the window leaves no room for the tube; on touch a plain pill. Its look:
// `docs/agents/ui-bar.md`.
import { Panel } from './kit/panel';
import { ease, easeOut, keyframed, now } from './kit/motion';
import { alpha } from './kit/theme';
import type { TextStyle } from './overlay/paint';
import type { Length } from '../engine/ui';
import { uiScales } from './scale';
import { paintGloss } from './barFrames';
import {
  BAR_TALL, BAR_TUCKED, FAN_OUT, NECK_PIECE, ORB, ORB_FOOT, ORB_PIECE, ORB_SPHERE, RAILS, SURFACE_TILT, pieceSize,
  sized, type PieceName,
} from './barPieces.ts';
import { paintTube, type SculptedPictures } from './barSculptArt';

const FRAME = '#a07c46';
/** a bar's gold rim (the frame's gold, as the skill bar's slots) */
const FRAME_DARK = '#a57a3c';
/** a bar's colours: its well, its fill's three stops, the damage taken still shown */
const WELL: [string, string] = ['#0a0808', '#1a1414'];
/** how far a desktop bar's start lies under its orb's box (px of the HUD: 16 past the orb's middle) */
const ORB_OVERLAP = sized(36);
/** the dark iron under the chevron, between the energy's rails run on past its bar */
const PLATE: [string, string] = ['#1d1815', '#0b0908'];
/** how far a bar's rails lap their orb's piece (two pictures never meet end to end: `ui/AGENTS.md`) */
const LAP = 3;
const LIFE = ['#ff6a52', '#c8161f', '#5a0307'];
const ENERGY = ['#86f6ec', '#14a39a', '#053c3a'];
/** the room an orb and its scroll take beside a desktop bar (px of the HUD: the orb less the pill under it) */
export const ORB_ROOM = ORB - ORB_OVERLAP + FAN_OUT;
const LAG = 'rgba(255,210,140,.45)';
/** the bottom bar's drop shadow (`filter: drop-shadow(0 6px 14px rgba(0,0,0,.85))`) */
const DROP = { blur: 14, y: 6, color: 'rgba(0,0,0,.85)' };
/** a fill's easing to a new width, the damage's after a wait, low health's pulse (s: their CSS transitions) */
const FILL_TIME = 0.1;
const LAG_TIME = 0.6;
const LAG_WAIT = 0.15;
const PULSE = 0.6;

/** A bar's size and edge, at a size of screen: the desktop's or the touch HUD's. */
export interface BarFit { w: number; h: number; border: number; radius: number; text: TextStyle; label: boolean }

const TEXT: TextStyle = {
  face: 'display', size: 17, weight: 700, color: '#fff',
  shadows: [{ x: 0, y: 1, blur: 2, color: '#000' }, { x: 0, y: 0, blur: 4, color: '#000' }],
};
/** the value in an orb with no pill beside it (`NARROW.pill`) */
const ORB_VALUE: TextStyle = { ...TEXT, size: 20 };
const LABEL: TextStyle = {
  face: 'body', size: 10, spacing: 3, upper: true, color: 'rgba(255,240,222,.8)',
  shadows: [{ x: 0, y: 1, blur: 2, color: '#000' }],
};
/** the desktop's bar: a glass tube between the rails its orb's moulding runs on as (`barPieces.ts`), with no rim of
 *  its own, and slim beside its orb, which stands well over it */
export const DESKTOP: BarFit = { w: 300, h: BAR_TALL, border: 0, radius: 0, text: { ...TEXT, size: 19 }, label: true };
/**
 * What a narrow window leaves a desktop bar (px of the HUD): each takes half the row the keys leave, its label
 * drawn as its pill and its orb from `pill` wide, as its orb alone under it (the value alone in it: from the
 * owner, "on small screens lets collapse to just orbs, no bars, and current value inside orb, no max"; at 628 css px
 * the pills' words ran under the keys), from `bare` (below it the orbs go too and the keys stay: the least a row of
 * the keys and the two orbs alone fits in, each orb's piece `NECK_PIECE.w` wide; at 48 the orbs went 17 px of the
 * HUD a side before they had to, from the owner: "we cannot just hide them, they are important game elements"),
 * `edge` kept clear at each side of the window. At 300 each whatever the window, a window 628 css px wide cut the health's and the
 * energy's words off at its edges (from play on #975's preview: "all UI should be visible,
 * if some parts cannot be fit... they need to go, but other parts need to remain visible and functional").
 */
export const NARROW = { pill: 220, bare: Math.ceil(NECK_PIECE.w - ORB_ROOM), edge: 8 };
/** How far the keys' first and last frames lie over the bars' ends (px): a bar's glass and rails run under the
 *  frame's side, which has no end piece of its own to meet them. */
export const KEYS_OVER = 3;
/** the chevron beside the keys with the bag open (`#hud.bag #bb-toggle`): on the energy's own rails, run on under
 *  it over a dark plate (`makeMetal`; a box with gold borders of its own was a black box bolted on, and a length of
 *  metalwork of its own, end to end with the energy's or lapped over it, showed a dark hairline where the two
 *  pictures met): its width (the last key's frame lies over `KEYS_OVER` of it); its
 *  arrow (px of the art, its path drawn in a box 20 by 12), its slow beckon while the book is shut (its glow's opacity
 *  from 0.1 to 1 and back, 1.8 s a way; still at 0.7 with reduced motion) */
export const TOGGLE = { width: 40, lapped: KEYS_OVER };
/** where the plate between a neck's rails starts, from its orb's middle: under the ring round the glass, whose outer
 *  edge is past its corners there (drawn with an orb's box 104: the edge 44 px out, the corners 40) */
const NECK_PLATE = sized(32);
export const TOUCH: BarFit = { w: 220, h: 24, border: 1, radius: 12, text: { ...TEXT, size: 13 }, label: false };

/** A width easing to where it goes: from where it stood, from when (s), over how long. */
interface Eased { from: number; to: number; at: number; time: number; curve: (t: number) => number }

/** A bar drawn: which, its panels, its fill's and its damage's widths easing. */
export interface DrawnBar {
  life: boolean;
  inner: { w: number; h: number };
  /** the bar with its orb and its fan on the desktop (the ring alone on touch): what a narrow window leaves out */
  whole: Panel;
  ring: Panel;
  /** the well inside its border, as wide as a full fill */
  well: Panel;
  fillClip: Panel;
  fill: Panel;
  glow: Panel;
  lagClip: Panel | null;
  /** drawn as its orb alone, the value in it (a narrow window's: `NARROW.pill`), and the value's panel there */
  orbsOnly: boolean;
  value: Panel | null;
  /** the light at the fill's open end (none on touch), put out on a full bar */
  edge: Panel | null;
  /** which side's pieces it's made of */
  side: 'L' | 'R';
  /** how much of the well its orb hides (px: none on touch), where an empty fill starts */
  tucked: number;
  /** the orb's liquid, cut to the value's level, and the light along its surface (none on touch) */
  level: Panel | null;
  surface: Panel | null;
  /** the orb's glass and its metalwork's piece (none on touch): the glass stands in the metal's ring */
  glass: Panel | null;
  metal: Panel | null;
  text: Panel;
  fit: BarFit;
  filled: Eased;
  lag: Eased;
  pageEl: Element | null;
  fillEl: HTMLElement | null;
  lagEl: HTMLElement | null;
  txtEl: Element | null;
}

/** Where an eased width stands now. */
function easedNow(e: Eased): number {
  const t = e.time > 0 ? Math.max(0, Math.min(1, (now() - e.at) / e.time)) : 1;
  return e.from + (e.to - e.from) * e.curve(t);
}

/** `e` eased to `to` from where it stands, after `wait` s. */
function easeTo(e: Eased, to: number, wait = 0): void {
  if (e.to === to) return;
  e.from = easedNow(e);
  e.to = to;
  e.at = now() + wait;
}

/** (Painted in px of the art, as the atlas's context is scaled already: `scale` for what it doesn't scale.)
 *  A fill's three colours from top to bottom with its top's light line (`inset 0 1px 0 rgba(255,255,255,.35)`),
 *  `w` by `h` (the bar's whole width: a few px stretched across it blended at its ends with the atlas's empty
 *  pixels beside them), `bright` times as bright (low health's pulse at its height). */
function paintFill(stops: string[], w: number, h: number, bright: number) {
  return (c: CanvasRenderingContext2D, _scale: number): void => {
    const fill = c.createLinearGradient(0, 0, 0, h);
    fill.addColorStop(0, stops[0]);
    fill.addColorStop(0.35, stops[1]);
    fill.addColorStop(1, stops[2]);
    c.filter = bright === 1 ? 'none' : `brightness(${bright})`;
    c.fillStyle = fill;
    c.fillRect(0, 0, w, h);
    c.filter = 'none';
    c.fillStyle = 'rgba(255,255,255,.35)';
    c.fillRect(0, 0, w, 1);
  };
}

/** The well's inner line and its shade from the top (`inset 0 0 0 1px $frame, inset 0 8px 14px rgba(0,0,0,.6)`),
 *  painted inside the bar's border, `radius` its corners on the side it's rounded. */
function paintWell(w: number, h: number, radii: number[]) {
  return (c: CanvasRenderingContext2D, scale: number): void => {
    const [W, H] = [w, h];
    const r = radii;
    c.save();
    c.beginPath();
    c.roundRect(0, 0, W, H, r);
    c.clip();
    c.shadowColor = 'rgba(0,0,0,.6)';
    c.shadowBlur = 14 * scale;
    c.shadowOffsetY = 8 * scale;
    c.fillStyle = '#000';
    c.beginPath();
    c.rect(-W, -H * 3, W * 3, H * 7);
    c.roundRect(0, 0, W, H, r);
    c.fill('evenodd');
    c.restore();
    c.lineWidth = 1;
    c.strokeStyle = FRAME;
    c.beginPath();
    c.roundRect(0.5, 0.5, W - 1, H - 1, r.map((v) => Math.max(0, v - 0.5)));
    c.stroke();
  };
}

/** A side's metalwork made in its row `whole`, over its bar and its orb's glass: the orb's piece (its fan, its
 *  rings, the moulding run out of them as two rails, the drop under the lower), and the rails on along a bar `w`
 *  wide to the skill bar's frame (0: an orb alone, its piece a short neck to the frame). Absolute: it takes no room
 *  of the row's. The energy's rails run on by the chevron's width, over a dark plate: under the chevron with the
 *  bag open, under the last key's slot without. A neck's rails lie over a plate too, from its orb to the keys. */
function makeMetal(whole: Panel, side: 'L' | 'R', w: number, sculpted: SculptedPictures): Panel {
  const life = side === 'L';
  const at = (x: number, y: number): [Length, Length, Length, Length] =>
    (life ? [y, 'auto', 'auto', x] : [y, x, 'auto', 'auto']);
  const piece: PieceName = `${w ? 'metal' : 'neck'}${side}`;
  const box = pieceSize(piece);
  const end = w ? ORB_ROOM + w : NECK_PIECE.w;
  // (a neck's plate starts under its orb's ring: the neck's piece is rails alone, and the ground showed between them)
  const plateFrom = w ? end : NECK_PIECE.cx + NECK_PLATE;
  const plateTo = end + (life ? 0 : TOGGLE.width);
  if (plateTo > plateFrom) {
    const inset = at(plateFrom, (ORB - BAR_TALL) / 2);
    new Panel(whole, { position: 'absolute', inset, width: plateTo - plateFrom, height: BAR_TALL }, { fill: PLATE });
  }
  const from = box.w - LAP;
  // (the bar's own end is under the keys' first frame already: `KEYS_OVER`)
  const length = end - from + (life ? 0 : TOGGLE.width);
  if (length > 0) {
    for (const upper of [true, false]) {
      const rows = upper ? RAILS.upper : RAILS.lower;
      const rail = new Panel(whole, { position: 'absolute', width: length });
      // (the rails are the bar piece's own, whichever piece stands at the orb)
      // (its start under the orb's piece; its far end runs under the first key's frame, or on under the chevron)
      const run = { length, start: life ? LAP : 0, end: life ? 0 : LAP, fromEnd: !life };
      sculpted.run(rail, `metal${side}`, life, rows, run, (y, h) => rail.style({ inset: at(from, y), height: h }));
    }
  }
  const metal = new Panel(whole, { position: 'absolute', inset: at(0, 0), width: box.w, height: box.h });
  sculpted.show(metal, piece);
  return metal;
}

/** A bar made in `parent`: the health (`life`) or the energy, at `fit`. */
export function makeBar(parent: Panel, life: boolean, fit: BarFit, touch: boolean, sculpted: SculptedPictures): DrawnBar {
  const { w, h, border: b, radius: r } = fit;
  // (touch's a pill, its ends round; the desktop's a glass tube with no edge of its own, its outer end under its orb
  // and its inner run into the skill bar's frame)
  const side = life ? 'L' : 'R';
  const outer = [r, r, r, r];
  const border: [number, number, number, number] = [b, b, b, b];
  const inner = { w: w - border[1] - border[3], h: h - border[0] - border[2] };
  const radii = outer.map((v) => Math.max(0, v - b));
  // (on the desktop a row: the orb's room on the outer side (the orb over the pill's end), the pill)
  const row = { position: 'relative', direction: 'row', alignItems: 'center', shrink: 0 } as const;
  const whole = touch ? parent : new Panel(parent, row);
  const orbsOnly = !touch && w < NARROW.pill;
  const orbRoom = (): void => {
    if (!touch) new Panel(whole, { width: orbsOnly ? NECK_PIECE.w : ORB_ROOM, height: ORB, shrink: 0 });
  };
  if (life) orbRoom();
  // (touch's black ring and the bar's drop shadow, laid out as if they weren't there)
  const ring = touch
    ? new Panel(whole, { border: 1, margin: -1 }, {
      border: '#000', radius: outer.map((v) => v + 1) as [number, number, number, number], shadow: DROP,
    })
    : new Panel(whole, {});
  const bar = new Panel(ring, { position: 'relative', width: w, height: h, border, overflow: 'hidden' }, touch
    ? { fill: WELL, border: FRAME_DARK, radius: outer as [number, number, number, number] }
    : {});
  const full = { position: 'absolute', width: inner.w, height: inner.h } as const;
  // (the health filled from the left, the energy from the right, so it drains left to right (from the owner: "lets
  // make energy drain to right, left to right"): each from its orb on the desktop, the orb draining with it; touch's
  // two pills, with no orbs, as main had them: the health from the right, the energy from the left)
  const fromLeft = touch ? !life : life;
  const edge: [Length, Length, Length, Length] = fromLeft ? [0, 'auto', 0, 0] : [0, 0, 0, 'auto'];
  const anchored = { inset: edge };
  const round = { radius: radii as [number, number, number, number] };
  const well = new Panel(bar, { ...full, inset: 0 }, round).picture(`well${side}${touch}${inner.w}x${inner.h}`,
    inner.w, inner.h, touch ? paintWell(inner.w, inner.h, radii) : paintTube(side, inner.w, inner.h, false));
  let lagClip: Panel | null = null;
  if (life) {
    lagClip = new Panel(bar, { position: 'absolute', ...anchored, height: inner.h, overflow: 'hidden' });
    new Panel(lagClip, { ...full, ...anchored }, { ...round, fill: LAG });
  }
  const fillClip = new Panel(bar, { position: 'absolute', ...anchored, height: inner.h, overflow: 'hidden' });
  const stops = life ? LIFE : ENERGY;
  const fill = new Panel(fillClip, { ...full, ...anchored }, round).picture('fill', inner.w, inner.h,
    touch ? paintFill(stops, inner.w, inner.h, 1) : paintTube(side, inner.w, inner.h, true));
  // (painted ahead of low health's first pulse: `keepsTexts`)
  const unlit = { ...round, opacity: 0, keepsTexts: true };
  const glow = new Panel(fill, { position: 'absolute', inset: 0 }, unlit).picture('bright',
    inner.w, inner.h, touch ? paintFill(stops, inner.w, inner.h, 1.8) : paintTube(side, inner.w, inner.h, true, 1.8));
  // (the fill's open end lit, a meniscus of light where it stops, not a hard cut: on the desktop)
  let openEnd: Panel | null = null;
  if (!touch) {
    const atEnd = fromLeft ? [0, 0, 0, 'auto'] as const : [0, 'auto', 0, 0] as const;
    openEnd = new Panel(fillClip, { position: 'absolute', inset: [...atEnd], width: 2 }, {
      fill: alpha('#fff2dc', 0.75), shadow: { blur: 6, color: alpha(stops[0], 0.9) },
    });
  }
  // (touch: glass over the fill and the well alike, catching the light along its top; the desktop's tube has its own)
  if (touch) {
    new Panel(bar, { ...full, inset: 0 }).picture(`glossnull${inner.w}x${inner.h}`, inner.w, inner.h,
      paintGloss(inner.w, inner.h), true);
  }
  // (the number over its name, centred in what the orb leaves of the bar)
  // (what the orb's rings hide of the bar's start, along its middle: counted short, some of every fill showed past
  // them, and 5% of energy read as 8% of the bar)
  const tucked = touch ? 0 : BAR_TUCKED;
  let level: Panel | null = null;
  let surface: Panel | null = null;
  let glass: Panel | null = null;
  let metal: Panel | null = null;
  let value: Panel | null = null;
  if (orbsOnly) ring.show(false);
  const middle = new Panel(bar, {
    position: 'absolute', inset: 0, direction: 'column', alignItems: 'center', justify: 'center',
    padding: life ? [0, 0, 0, tucked] : [0, tucked, 0, 0],
  });
  const text = new Panel(middle, {});
  if (fit.label) {
    new Panel(middle, { margin: [-3, 0, 0, 0] }).say(life ? 'Health' : 'Energy', LABEL);
  }
  if (!touch) {
    if (!life) orbRoom();
    // (the orb's glass over the bar's start, then the metalwork over both: none taking room of the row's)
    const at = (left: number, top: number): [Length, Length, Length, Length] =>
      (life ? [top, 'auto', 'auto', left] : [top, left, 'auto', 'auto']);
    const orb = new Panel(whole, { position: 'absolute', inset: at(FAN_OUT, 0), width: ORB, height: ORB });
    const ball = ORB_SPHERE * 2;
    const layer = (panel: Panel, kind: 'empty' | 'liquid' | 'plain' | 'surface' | 'shine'): void => {
      const piece: PieceName = `${kind}${side}`;
      sculpted.show(panel, piece, false);
    };
    const sphere = (): Panel => new Panel(orb, { position: 'absolute', inset: ORB_FOOT, width: ball, height: ball });
    glass = sphere();
    layer(glass, 'empty');
    // (the liquid in a panel standing on the glass's foot, as tall as the value leaves it: `followBar`; its emblem
    // sunk in it, but in an orb that says its value)
    level = new Panel(orb, {
      position: 'absolute', inset: ['auto', ORB_FOOT, ORB_FOOT, ORB_FOOT], height: ball, overflow: 'hidden',
    });
    layer(new Panel(level, { position: 'absolute', inset: ['auto', 0, 0, 0], width: ball, height: ball }),
      orbsOnly ? 'plain' : 'liquid');
    // (the liquid's top, its picture stretched as wide as the glass is at that height: `followSurface`)
    surface = new Panel(orb, { position: 'absolute', inset: 0, width: 0, height: 0 });
    layer(surface, 'surface');
    layer(sphere(), 'shine');
    metal = makeMetal(whole, side, orbsOnly ? 0 : w, sculpted);
    if (orbsOnly) {
      const centred = new Panel(orb, { position: 'absolute', inset: 0, alignItems: 'center', justify: 'center' });
      value = new Panel(centred, {});
    }
  }
  const eased = (time: number, curve: (t: number) => number): Eased => ({ from: 1, to: 1, at: 0, time, curve });
  const pageEl = document.querySelector(`#bottombar .bar.${life ? 'life' : 'energy'}`);
  return {
    life, side, inner, whole: touch ? ring : whole, ring, well, fillClip, fill, glow, lagClip, orbsOnly, value,
    edge: openEnd,
    tucked,
    level, surface, glass, metal, text, fit,
    filled: eased(FILL_TIME, (t) => t), lag: eased(LAG_TIME, easeOut),
    pageEl,
    fillEl: pageEl?.querySelector<HTMLElement>('.fill') ?? null,
    lagEl: pageEl?.querySelector<HTMLElement>('.lag') ?? null,
    txtEl: pageEl?.querySelector('.txt') ?? null,
  };
}

/** How wide a bar's side of the row is: its orb's room and its bar, or its orb's neck alone. */
export const sideWide = (bar: DrawnBar): number => (bar.orbsOnly ? NECK_PIECE.w : ORB_ROOM + bar.fit.w);

/** A share of a width the page wrote (`"62.5%"`), 0 to 1. */
function shareOf(element: HTMLElement | null): number {
  const share = parseFloat(element?.style.width ?? '');
  return Number.isFinite(share) ? Math.max(0, Math.min(1, share / 100)) : 1;
}

/** A fill's width for a `share` of the bar (px, to the half): of what its orb leaves of the well, from the orb's
 *  edge (none at all when empty), so a little health still shows past the orb. */
function drawnWidth(bar: DrawnBar, share: number): number {
  const shown = share > 0 ? bar.tucked + (bar.inner.w - bar.tucked) * share : 0;
  return Math.round(shown * 2) * 0.5;
}

/** The liquid's top in a bar's orb with the liquid `level` high (px): seen from a little above, an ellipse as wide
 *  as the glass is at that height (its picture stretched over it: nothing painted as the value moves), its middle
 *  on the level, where the liquid's own picture is cut: its near half lies over the liquid, its far half over the
 *  empty glass behind. None in an empty or a full orb. A flat strip of light there was a line laid on the glass
 *  (from the owner: "the level is lame, right ?"). */
function followSurface(bar: DrawnBar, level: number): void {
  if (!bar.surface) return;
  const ball = ORB_SPHERE * 2;
  const shows = level > 0 && level < ball;
  const chord = shows ? 2 * Math.sqrt(Math.max(0, ORB_SPHERE ** 2 - (ORB_SPHERE - level) ** 2)) : 0;
  // (never past the glass's foot or its top)
  const thick = Math.min(chord * SURFACE_TILT, level * 2, (ball - level) * 2);
  bar.surface.style({
    inset: [ORB_FOOT + ball - level - thick / 2, 'auto', 'auto', ORB / 2 - chord / 2],
    width: chord,
    height: shows ? thick : 0,
  });
}

/** A bar brought up to the page's: its fill's and its damage's widths, its words, low health's pulse. */
export function followBar(bar: DrawnBar): void {
  const page = bar.pageEl;
  if (!page) return;
  easeTo(bar.filled, shareOf(bar.fillEl));
  const filled = easedNow(bar.filled);
  bar.fillClip.style({ width: drawnWidth(bar, filled) });
  bar.edge?.look({ opacity: filled > 0.995 ? 0 : 1 });
  const level = Math.round(ORB_SPHERE * 2 * filled * 2) * 0.5;
  bar.level?.style({ height: level });
  followSurface(bar, level);
  if (bar.lagClip) {
    easeTo(bar.lag, shareOf(bar.lagEl), LAG_WAIT);
    bar.lagClip.style({ width: drawnWidth(bar, easedNow(bar.lag)) });
  }
  const words = bar.txtEl?.textContent ?? '';
  if (bar.value) bar.value.say(words.split('/')[0].trim(), ORB_VALUE);
  else bar.text.say(words, bar.fit.text);
  // (`lowpulse`: its brightness to 1.8 and back, each way eased, as the page's alternating animation)
  const low = page.classList.contains('low');
  if (low) {
    const phase = (now() / PULSE) % 2;
    const pulse = keyframed([[0, 0], [1, 1]], phase < 1 ? phase : 2 - phase, ease);
    bar.glow.look({ opacity: pulse });
  } else {
    bar.glow.look({ opacity: 0 });
  }
}

/** An ornament and the middle it stands on, both as laid out (css px along `axis`): what the lab's check reads
 *  (`lab ui --states skillBar`). */
export interface Centred { what: string; axis: 'x' | 'y'; at: number; middle: number }

/** Where a bar's glass is laid, and the middle of its metalwork's ring. */
export function orbCentred(bar: DrawnBar): Centred[] {
  const glass = bar.glass?.rect();
  const metal = bar.metal?.rect();
  if (!glass || !metal) return [];
  const scale = uiScales.hud;
  const whose = bar.life ? "the health's" : "the energy's";
  // (the ring's middle from its piece's outer end: the left of the health's, the right of the energy's mirrored one)
  const across = bar.life ? metal.x + ORB_PIECE.cx * scale : metal.x + metal.w - ORB_PIECE.cx * scale;
  return [
    { what: `${whose} glass`, axis: 'x', at: glass.x + glass.w / 2, middle: across },
    { what: `${whose} glass`, axis: 'y', at: glass.y + glass.h / 2, middle: metal.y + ORB_PIECE.cy * scale },
  ];
}
