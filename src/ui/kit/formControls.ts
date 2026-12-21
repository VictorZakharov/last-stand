// Pause uses a cut amber thumb and dark enamel checkboxes. The other
// forms keep their round thumb and light boxes. The mirrored input's state is what's
// drawn; a click forwarded to it ticks it (`forward.ts`), a press dragged along a slider moves it (`altForms.ts`).
import { Panel } from './panel';
import { accent } from '../diagFrame';
import type { TextStyle } from '../overlay/paint';
import { BODY } from './sheetRules';
import { TOUCH } from '../controlsSheet';
import { draggedSlider } from '../altForms';
import { FRAME, HIGHLIGHT, WELL, alpha } from './theme';
import { along, easeInOut, now, reducedMotion } from './motion';

/** a box's border and fill unticked (Chrome's light scheme), and its tick's colour on a light accent */
const UNTICKED = { fill: '#ffffff', border: '#767676' };
const TICK = '#101010';
/** a slider's track (its height, px) and thumb (its side, px) */
const TRACK = 8;
const THUMB = 16;
/** a finger's thumb (its side, px) and core (its side, px) on touch */
const TOUCH_THUMB = 20;
const TOUCH_CORE = 8;
/** the thumb's gold core (its side, px) */
const CORE = 6;
/** a pill slider's height, its knob's side and the gap round the knob (px): an input with class `pill` (the chess
 *  Ghost's level), its knob's travel inset `PILL_INSET` each end (the page's input says so: `data-inset`) */
export const PILL = { high: 34, knob: 26, pad: 4 } as const;
export const PILL_INSET = PILL.pad + PILL.knob / 2;
/** the most steps a pill slider marks with a dot each */
const MOST_DOTS = 12;

/** A control drawn for an input: what it shows followed each frame. */
export interface Control {
  follow(): void;
}

/** Whether `element` is a box ticked (a checkbox, a radio button). */
export function isTicked(element: Element): element is HTMLInputElement {
  return element instanceof HTMLInputElement && (element.type === 'checkbox' || element.type === 'radio');
}

/** Whether `element` is a slider. */
export function isSlider(element: Element): element is HTMLInputElement {
  return element instanceof HTMLInputElement && element.type === 'range';
}

/** `input`'s box drawn across `panel`: unticked, or the accent's fill and its tick. */
export function tickBox(panel: Panel, input: HTMLInputElement): Control {
  const round = input.type === 'radio';
  const hollow = input.closest('#pause') ? { fill: '#100b08', border: '#e2be84' } : UNTICKED;
  const box = new Panel(panel, { position: 'absolute', inset: 0, border: 1, alignItems: 'center', justify: 'center' });
  const tick: TextStyle = { ...BODY, size: 12, weight: 900, color: TICK };
  let shown = '';
  let checked = input.checked;
  let pulse = -1;
  return {
    follow(): void {
      const colour = accent();
      // Only a newly selected opt-in box pulses. Opening a menu with an existing tick stays still.
      if (input.checked !== checked) {
        checked = input.checked;
        pulse = checked && input.hasAttribute('data-pulse-on-check') && !reducedMotion() ? now() : -1;
      }
      let glow = 0;
      if (pulse >= 0) {
        const t = along(pulse, 0.72);
        if (t === 1 || reducedMotion()) pulse = -1;
        else glow = easeInOut(Math.min(t / 0.24, (1 - t) / 0.76));
      }
      const key = `${checked} ${colour} ${glow}`;
      if (key === shown) return;
      if (shown && input.hasAttribute('data-pulse-on-check')) {
        box.style({ inset: -3 * glow });
        box.look({ shadow: { blur: 18 * glow, color: alpha(colour, glow) } });
      }
      shown = key;
      const radius = round ? THUMB : 2;
      box.look(input.checked ? { fill: colour, border: colour, radius } : { ...hollow, radius });
      box.say(input.checked ? (round ? '●' : '✓') : '', tick);
    },
  };
}

/** How far along its track `input`'s value stands, 0 to 1. */
function shareOf(input: HTMLInputElement): number {
  const min = Number(input.min) || 0;
  const max = input.max === '' ? 100 : Number(input.max);
  return max > min ? Math.min(1, Math.max(0, (Number(input.value) - min) / (max - min))) : 0;
}

/** `input`'s slider drawn across `panel`: a dark railed track, the gold fill to its value, and a dark thumb
 *  with a gold rim and core over it, unmistakable at rest; the thumb glows only while the pointer hovers it or drags
 *  it (`hovered`, or `altForms.ts`'s drag). The kit forwards the pointer's enter and leave to the page's input as it
 *  moves over what's drawn for it (`kit/forward.ts`), which these listeners hear. */
export function slider(panel: Panel, input: HTMLInputElement): Control {
  if (input.classList.contains('pill')) return pillSlider(panel, input);
  // (the track across the whole slider; the thumb's travel the track less its side, its middle at
  // either end half a thumb in, and the fill reaching its middle: a half thumb's cap, then a share of the travel)
  const across = new Panel(panel, { position: 'absolute', inset: 0, direction: 'column', justify: 'center' });
  const track = new Panel(across, { height: TRACK, border: 1, direction: 'row' },
    { fill: WELL, border: alpha(FRAME, 0.65), radius: TRACK / 2 });
  // (the cap a px longer, under the share's start: edge to edge, a seam showed between them)
  const cap = new Panel(track, { position: 'absolute', inset: [0, 'auto', 0, 0], width: THUMB / 2 + 1 });
  const reach = new Panel(track, { grow: 1, height: '100%', margin: [0, THUMB / 2, 0, THUMB / 2] });
  const filled = new Panel(reach, { height: '100%' });
  const travel = new Panel(panel, { position: 'absolute', inset: [0, THUMB / 2, 0, THUMB / 2] });
  const thumb = new Panel(travel, { position: 'absolute', width: THUMB, height: THUMB, border: 2 });
  const jewel = !!input.closest('#pause');
  const core = jewel ? null : new Panel(thumb, { position: 'absolute', width: CORE, height: CORE });
  if (jewel) {
    thumb.style({ border: 0 });
    thumb.picture('amber volume dial', 20, 20, (c) => {
      c.fillStyle = '#612f0e';
      c.fill(new Path2D('M10 0L20 10L10 20L0 10Z'));
      c.fillStyle = '#ffdf86';
      c.fill(new Path2D('M10 1L19 10L10 19L1 10Z'));
      c.fillStyle = '#b05d15';
      c.fill(new Path2D('M2 10L10 18L18 10L10 14Z'));
      c.fillStyle = '#fffbd5';
      c.fill(new Path2D('M10 1L1 10L10 7L16 9Z'));
      c.fillStyle = '#803b0e';
      c.fill(new Path2D('M10 6L14 10L10 14L6 10Z'));
    }, true);
  }
  let shown = '';
  let hovered = false;
  input.addEventListener('pointerenter', () => { hovered = true; });
  input.addEventListener('pointerleave', () => { hovered = false; });
  return {
    follow(): void {
      const colour = accent();
      const side = TOUCH() ? TOUCH_THUMB : THUMB;
      const dot = TOUCH() ? TOUCH_CORE : CORE;
      const lit = hovered || draggedSlider() === input;
      const share = shareOf(input);
      const key = `${share} ${colour} ${side} ${lit}`;
      if (key === shown) return;
      shown = key;
      const at = `${Number((share * 100).toFixed(3))}%` as const;
      track.look({ fill: WELL, border: alpha(FRAME, 0.65), radius: TRACK / 2 });
      cap.look({ fill: jewel ? ['#fff1b3', '#cd7c28'] : colour, radius: [TRACK / 2, 0, 0, TRACK / 2] });
      filled.style({ width: at });
      filled.look({ fill: jewel ? ['#fff1b3', '#cd7c28'] : [HIGHLIGHT, colour] });
      travel.style({ inset: [0, side / 2, 0, side / 2] });
      reach.style({ margin: [0, side / 2, 0, side / 2] });
      cap.style({ width: side / 2 + 1 });
      thumb.style({ width: side, height: side, inset: ['50%', 'auto', 'auto', at],
        margin: [-side / 2, 0, 0, -side / 2] });
      if (!core) {
        thumb.look({ shadow: { blur: lit ? 10 : 0, color: lit ? '#ffb84570' : 'transparent' } });
        return;
      }
      thumb.look({ fill: WELL[1], border: colour, radius: side / 2,
        shadow: lit ? { blur: 8, color: 'rgba(240,200,96,.55)' } : { blur: 0, color: 'rgba(0,0,0,0)' } });
      core.style({ width: dot, height: dot, inset: ['50%', 'auto', 'auto', '50%'],
        margin: [-dot / 2, 0, 0, -dot / 2] });
      core.look({ fill: colour, radius: dot / 2 });
    },
  };
}

/** `input`'s pill slider drawn across `panel`: a deep rounded well edged in the frame's bronze, filled to its knob in
 *  the colour the page's input names (`data-colour`, else the accent), a dot at each step, and a big round knob of
 *  pale gold casting a shadow, that glows under the pointer or while dragged. */
function pillSlider(panel: Panel, input: HTMLInputElement): Control {
  const { high, knob, pad } = PILL;
  const round = high / 2;
  const min = Number(input.min) || 0, max = input.max === '' ? 100 : Number(input.max);
  const step = input.step === 'any' ? 0 : Number(input.step) || 1;
  const steps = step > 0 ? Math.round((max - min) / step) : 0;
  const well = new Panel(panel, { position: 'absolute', inset: 0, border: 1 });
  // One continuous fill. The old cap was shorter than the bar, leaving a seam
  // through the first dot. Extend under the thumb, a pixel inside its rim.
  const travel = new Panel(panel, { position: 'absolute', inset: [0, PILL_INSET, 0, PILL_INSET] });
  const filled = new Panel(travel, { position: 'absolute', margin: [0, 1 - knob / 2] });
  const sheen = new Panel(filled, { position: 'absolute', width: '42%' });
  const dots = steps > 0 && steps <= MOST_DOTS ? Array.from({ length: steps + 1 }, (_, i) =>
    new Panel(travel, { position: 'absolute', width: 6, height: 6, margin: [-3, 0, 0, -3],
      inset: ['50%', 'auto', 'auto', `${Number((i / steps * 100).toFixed(3))}%`] })) : [];
  const knobbed = new Panel(travel, { position: 'absolute', width: knob, height: knob, border: 1,
    margin: [-knob / 2, 0, 0, -knob / 2] });
  let share = shareOf(input), from = share, to = share, started = -1;
  let shown = '';
  let hovered = false;
  input.addEventListener('pointerenter', () => { hovered = true; });
  input.addEventListener('pointerleave', () => { hovered = false; });
  return {
    follow(): void {
      const colour = input.dataset.colour || accent();
      const lit = hovered || draggedSlider() === input;
      const value = shareOf(input);
      if (value !== to) {
        from = share;
        to = value;
        started = now();
      }
      const still = reducedMotion();
      const t = still || started < 0 ? 1 : along(started, 0.72);
      share = t === 1 ? to : from + (to - from) * easeInOut(Math.min(1, t * 2.5));
      // A soft reflection travels through the dyed part only. Let it settle
      // between passes, and keep the empty track and thumb still.
      const wave = still || !share ? 1 : t < 1 ? t : Math.min(1, ((now() - started + 1) % 4) / 1.65);
      const key = `${share} ${colour} ${lit} ${wave}`;
      if (key === shown) return;
      shown = key;
      const at = `${Number((share * 100).toFixed(3))}%` as const;
      well.look({ fill: ['#070605', '#1a1511'], border: alpha(FRAME, 0.8), radius: round });
      const fill: [string, string] = [alpha(colour, 0.95), alpha(colour, 0.55)];
      filled.style({ inset: [pad + 1, `${(1 - share) * 100}%`, pad + 1, 0] });
      filled.look({ fill: share ? fill : 'transparent', radius: knob / 2 - 1 });
      sheen.style({ inset: [2, 'auto', 2, `${4 + 50 * wave}%`] });
      sheen.look({ fill: ['#fff7e1', 'rgba(255,247,225,0)'], radial: { y: 0.27, stop: 0.96 },
        radius: 10, opacity: wave === 1 ? 0 : Math.sin(Math.PI * wave) * (t < 1 ? 0.39 : 0.2) });
      dots.forEach((dot, i) => {
        const passed = i / steps <= share + 1e-6;
        dot.look({ fill: passed ? 'rgba(16,12,8,.55)' : alpha(FRAME, 0.7), radius: 3 });
      });
      knobbed.style({ inset: ['50%', 'auto', 'auto', at] });
      knobbed.look({ fill: ['#fff6e0', colour], radial: { y: 0.3, stop: 1 }, border: '#6b4c22', radius: knob / 2,
        shadow: lit ? { blur: 8, color: alpha(colour, 0.5) } : { blur: 6, y: 2, color: 'rgba(0,0,0,.75)' } });
    },
  };
}
