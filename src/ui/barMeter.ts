// The bottom HUD's two resources. Desktop glass and touch pills share the same readings,
// damage lag and low health pulse. Only the liquid moves inside the desktop glass.
import { qualityLevel } from '../core/quality';
import { G } from '../state';
import { Panel } from './kit/panel';
import { ease, easeOut, keyframed, now, reducedMotion } from './kit/motion';
import type { TextStyle } from './overlay/paint';
import type { Length } from '../engine/ui';
import { uiScales } from './scale';
import { hasKept, wordsKept } from './domCache';
import { paintGloss } from './barFrames';
import { BOOK_EXTRA, FAN_OUT, NECK_PIECE, ORB, ORB_FOOT, ORB_SPHERE, SURFACE_TILT } from './barPieces.ts';
import type { SculptedPictures } from './barSculptArt';
import { OrbMotion } from './orbMotion';
import { BAND, paintWater } from './sculpt/orbWater';

const FRAME = '#a07c46';
/** a bar's gold rim (the frame's gold, as the skill bar's slots) */
const FRAME_DARK = '#a57a3c';
/** a bar's colours: its well, its fill's three stops, the damage taken still shown */
const WELL: [string, string] = ['#0a0808', '#1a1414'];
const LIFE = ['#ff6a52', '#c8161f', '#5a0307'];
const ENERGY = ['#86f6ec', '#14a39a', '#053c3a'];
// The socket overlaps the key frame. Only the glass and fern reserve space.
export const ORB_ROOM = FAN_OUT + ORB;
const LAG = 'rgba(255,210,140,.45)';
/** the bottom bar's drop shadow (`filter: drop-shadow(0 6px 14px rgba(0,0,0,.85))`) */
const DROP = { blur: 14, y: 6, color: 'rgba(0,0,0,.85)' };
/** a fill's easing to a new width, the damage's after a wait, low health's pulse (s: their CSS transitions) */
const FILL_TIME = 0.1;
const LAG_TIME = 0.6;
const LAG_WAIT = 0.15;
const PULSE = 0.6;

/** A bar's size and edge, at a size of screen: the desktop's or the touch HUD's. */
export interface BarFit { w: number; h: number; border: number; radius: number; text: TextStyle }

const TEXT: TextStyle = {
  face: 'display', size: 17, weight: 700, color: '#fff',
  shadows: [{ x: 0, y: 1, blur: 2, color: '#000' }, { x: 0, y: 0, blur: 4, color: '#000' }],
};
export const DESKTOP: BarFit = { w: ORB_ROOM, h: ORB, border: 0, radius: 0, text: TEXT };
export const NARROW = { edge: 8 };
export const KEYS_OVER = 2;
export const TOGGLE = { width: BOOK_EXTRA, lapped: KEYS_OVER };
export const TOUCH: BarFit = { w: 220, h: 24, border: 1, radius: 12, text: { ...TEXT, size: 13 } };

/** A width easing to where it goes: from where it stood, from when (s), over how long. */
interface Eased { from: number; to: number; at: number; time: number; curve: (t: number) => number }

/** A bar drawn: which, its panels, its fill's and its damage's widths easing. */
export interface DrawnBar {
  life: boolean;
  whole: Panel;
  ring: Panel;
  well: Panel;
  fillClip: Panel;
  glow: Panel;
  lagClip: Panel | null;
  orb: { crown: Panel; surface: Panel; still: Panel; water: LiveWater; motion: OrbMotion | null; metal: Panel } | null;
  glass: Panel | null;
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

export function makeBar(parent: Panel, life: boolean, fit: BarFit, touch: boolean, art: SculptedPictures): DrawnBar {
  const pageEl = document.querySelector(`#bottombar .bar.${life ? 'life' : 'energy'}`);
  const eased = (time: number, curve: (t: number) => number): Eased => ({ from: 1, to: 1, at: 0, time, curve });
  const common = {
    life, fit, pageEl, filled: eased(FILL_TIME, (t) => t), lag: eased(LAG_TIME, easeOut),
    fillEl: pageEl?.querySelector<HTMLElement>('.fill') ?? null,
    lagEl: pageEl?.querySelector<HTMLElement>('.lag') ?? null,
    txtEl: pageEl?.querySelector('.txt') ?? null,
  };
  const absolute = { position: 'absolute' } as const;
  const centred = { ...absolute, inset: 0, alignItems: 'center', justify: 'center' } as const;
  if (!touch) {
    const side = life ? 'L' : 'R';
    const whole = new Panel(parent, { width: ORB_ROOM, height: ORB, shrink: 0 });
    const ring = new Panel(whole, { ...absolute, inset: [0, life ? 0 : FAN_OUT, 0, life ? FAN_OUT : 0] });
    const ball = ORB_SPHERE * 2;
    const sphere = () => new Panel(ring, { ...absolute, inset: ORB_FOOT, width: ball, height: ball });
    // The shadow covers the entire disc. Keep it behind the opaque well so
    // low health illuminates only the outside rim, never the missing health.
    const glow = sphere().look({ radius: ball / 2, shadow: { blur: 12, color: '#ff2919' }, opacity: 0 });
    const glass = sphere();
    art.show(glass, `empty${side}`, false);
    const cut = () => new Panel(ring, {
      ...absolute, inset: ['auto', ORB_FOOT, ORB_FOOT, ORB_FOOT], height: ball, overflow: 'hidden',
    });
    const full = { ...absolute, inset: ['auto', 0, 0, 0] as [Length, Length, Length, Length], width: ball, height: ball };
    const lagClip = life ? cut() : null;
    if (lagClip) art.show(new Panel(lagClip, full, { opacity: 0.45 }), 'plainL', false);
    const fillClip = cut();
    art.show(new Panel(fillClip, full), `plain${side}`, false);
    const bowl = new Panel(ring, { ...absolute, inset: ORB_FOOT, overflow: 'hidden' }, { radius: ball / 2 });
    const still = new Panel(bowl, { ...absolute, width: 0, height: 0 });
    art.show(still, `surface${side}`, false);
    const surface = new Panel(bowl, { ...absolute, width: ball, height: ball * BAND });
    const crown = sphere();
    art.show(crown, `crown${side}`, false);
    art.show(sphere(), `shine${side}`, false);
    const metal = new Panel(whole, { ...absolute, inset: [0, life ? 'auto' : 0, 'auto', life ? 0 : 'auto'] });
    art.show(metal, `neck${side}`);
    const text = new Panel(new Panel(ring, centred), {});
    const orb = { crown, surface, still, water: new LiveWater(life), motion: null, metal };
    return { ...common, whole, ring, well: glass, fillClip, lagClip, glow, orb, glass, text };
  }
  const { w, h, border: b, radius: r } = fit;
  const radii = [r - b, r - b, r - b, r - b];
  const ring = new Panel(parent, { border: 1, margin: -1 }, { border: '#000', radius: r + 1, shadow: DROP });
  const well = new Panel(ring, { position: 'relative', width: w, height: h, border: b, overflow: 'hidden' },
    { fill: WELL, border: FRAME_DARK, radius: r });
  const width = w - 2 * b, height = h - 2 * b;
  const full = { ...absolute, width, height };
  const round = { radius: r - b };
  const ground = new Panel(well, { ...full, inset: 0 }, round).picture(`well${life}${width}x${height}`, width, height,
    paintWell(width, height, radii));
  const inset: [Length, Length, Length, Length] = life ? [0, 0, 0, 'auto'] : [0, 'auto', 0, 0];
  const cut = () => new Panel(well, { ...absolute, inset, height, overflow: 'hidden' });
  const lagClip = life ? cut() : null;
  if (lagClip) new Panel(lagClip, { ...full, inset }, { ...round, fill: LAG });
  const fillClip = cut();
  const stops = life ? LIFE : ENERGY;
  const fill = new Panel(fillClip, { ...full, inset }, round).picture('fill', width, height, paintFill(stops, width, height, 1));
  const glow = new Panel(fill, { ...absolute, inset: 0 }, { ...round, opacity: 0, keepsTexts: true })
    .picture('bright', width, height, paintFill(stops, width, height, 1.8));
  new Panel(well, { ...full, inset: 0 }).picture(`gloss${width}x${height}`, width, height, paintGloss(width, height), true);
  const text = new Panel(new Panel(well, centred), {});
  return { ...common, whole: ring, ring, well: ground, fillClip, lagClip,
    glow, glass: null, orb: null, text };
}

export const sideWide = (bar: DrawnBar): number => bar.fit.w;

function shareOf(element: HTMLElement | null): number {
  const share = parseFloat(element?.style.width ?? '');
  return Number.isFinite(share) ? Math.max(0, Math.min(1, share / 100)) : 1;
}

/** One non-pooled slot per glass. Reuse its pixels, including on atlas
 *  repacks. The private label needs a new key only when the water moves. */
class LiveWater {
  private image?: ImageData;
  private fill = -1;
  private roll = 0;
  private pitch = 0;
  private rising = 0;
  private flip = false;
  private time = 0;

  constructor(private readonly red: boolean) {}

  private paint = (c: CanvasRenderingContext2D, scale: number): void => {
    const width = ORB_SPHERE * 2;
    const w = Math.ceil(width * scale), h = Math.ceil(width * BAND * scale);
    if (this.image?.width !== w || this.image.height !== h) this.image = c.createImageData(w, h);
    paintWater(this.image.data, w, h, this.red, this.fill, this.roll, this.pitch, this.rising, this.time);
    // putImageData ignores the transform. The label owns exactly w by h
    // device pixels at the atlas row's translated origin.
    const origin = c.getTransform();
    c.putImageData(this.image, origin.e, origin.f);
  };

  follow(panel: Panel, level: number, motion: OrbMotion): void {
    const ball = ORB_SPHERE * 2;
    const fill = level / ball;
    if (fill !== this.fill) {
      panel.style({ inset: [ball - level - ball * BAND / 2, 'auto', 'auto', 0] });
      panel.look({ opacity: fill > 0 && fill < 1 ? 1 : 0 });
    }
    if (fill <= 0 || fill >= 1) {
      this.fill = fill;
      return;
    }
    const roll = motion.roll.height, pitch = motion.pitch.height;
    // Stop painting a resting glass below a hundredth of a HUD pixel.
    if (fill === this.fill && Math.abs(roll - this.roll) < 0.0004 &&
        Math.abs(pitch - this.pitch) < 0.0004 && this.rising === motion.rising) return;
    this.fill = fill;
    this.roll = roll;
    this.pitch = pitch;
    this.rising = motion.rising;
    this.time = G.time;
    this.flip = !this.flip;
    panel.picture(this.flip ? 'water-a' : 'water-b', ball, ball * BAND, this.paint);
  }
}

function liquid(bar: DrawnBar, level: number, share: number): void {
  if (!bar.orb) return;
  const orb = bar.orb;
  const ball = ORB_SPHERE * 2;
  orb.crown.look({ opacity: level === ball ? 1 : 0 });
  // The effective preset follows Auto as well as explicit choices. Branch
  // before reading the hero, animation clock or camera. Only the fill sets
  // the bounds of this fixed reflection, already painted by the worker.
  const quality = qualityLevel();
  const fixed = quality === 'low' || quality === 'verylow' || reducedMotion();
  orb.surface.show(!fixed);
  orb.still.show(fixed);
  if (fixed) {
    orb.motion = null;
    const width = 2 * Math.sqrt(Math.max(0, level * (ball - level)));
    const height = Math.min(width * SURFACE_TILT, 2 * level, 2 * (ball - level));
    orb.still.style({
      inset: [ball - level - height / 2, 'auto', 'auto', (ball - width) / 2], width, height,
    });
    return;
  }
  const p = G.player;
  if (!p || !G.camera) return;
  const m = G.camera.matrixWorld.elements;
  orb.motion ??= new OrbMotion();
  orb.motion.step(G.time, p.vel.x, p.vel.z, m[0], m[2], p.phase, share, false);
  orb.water.follow(orb.surface, level, orb.motion);
}

export function followBar(bar: DrawnBar): void {
  const page = bar.pageEl;
  if (!page) return;
  const share = shareOf(bar.fillEl);
  easeTo(bar.filled, share);
  const extent = bar.orb ? ORB_SPHERE * 2 : bar.fit.w - 2 * bar.fit.border;
  const size = (value: number) => value >= 1 ? extent : Math.min(extent, bar.orb ? extent * value : Math.round(extent * value * 2) * 0.5);
  const level = size(easedNow(bar.filled));
  bar.fillClip.style(bar.orb ? { height: level } : { width: level });
  if (bar.orb) liquid(bar, level, share);
  if (bar.lagClip) {
    easeTo(bar.lag, shareOf(bar.lagEl), LAG_WAIT);
    const lag = size(easedNow(bar.lag));
    bar.lagClip.style(bar.orb ? { height: lag } : { width: lag });
  }
  const words = bar.txtEl ? wordsKept(bar.txtEl) : '';
  if (bar.orb) {
    bar.text.say(words.split('/')[0].trim(), { ...TEXT, size: 21, color: '#ffefd0' });
  } else bar.text.say(words, bar.fit.text);
  const low = hasKept(page, 'low');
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
  const metal = bar.orb?.metal.rect();
  if (!glass || !metal) return [];
  const scale = uiScales.bar;
  const whose = bar.life ? "the health's" : "the energy's";
  // (the ring's middle from its piece's outer end: the left of the health's, the right of the energy's mirrored one)
  const across = bar.life ? metal.x + NECK_PIECE.cx * scale : metal.x + metal.w - NECK_PIECE.cx * scale;
  return [
    { what: `${whose} glass`, axis: 'x', at: glass.x + glass.w / 2, middle: across },
    { what: `${whose} glass`, axis: 'y', at: glass.y + glass.h / 2, middle: metal.y + NECK_PIECE.cy * scale },
  ];
}
